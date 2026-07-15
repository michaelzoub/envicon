import { join, relative, basename } from 'path'
import { rename } from 'fs/promises'
import { SyntaxKind, VariableDeclarationKind } from 'ts-morph'
import type {
  SourceFile,
  ObjectLiteralExpression,
  ReturnStatement,
  ArrowFunction,
  Block,
  ParenthesizedExpression,
  VariableStatement,
  FunctionDeclaration
} from 'ts-morph'
import type {
  FrameworkAdapter,
  ProjectSnapshot,
  DetectionResult,
  ProjectIntegration,
  ApplyInput,
  ChangePlan,
  FileChange,
  ApplyResult,
  VerificationResult,
  AppliedChangeRecord,
  RevertResult,
  FaviconCandidate
} from '@shared/types'
import {
  DEV_ASSET_NAME,
  PREVIEW_ASSET_NAME,
  FAVICON_CANDIDATE_PATHS
} from '@shared/constants'
import {
  exists,
  readText,
  getPublicDir,
  ensureDir,
  generateAssets,
  createEnvResolutionCode,
  getOriginalFaviconUrl,
  hasEnviconMarker,
  replaceEnviconBlock,
  createTsMorphProject,
  addOrGetSourceFile
} from './shared'
import {
  createRecoveryRecord,
  saveRecoveryRecord,
  writeAtomic,
  writeBinaryAtomic,
  rollbackFiles
} from '../planning/recovery'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Candidate layout file paths, ordered by priority (src/app first, then app). */
const LAYOUT_PATHS = [
  'src/app/layout.tsx',
  'src/app/layout.jsx',
  'app/layout.tsx',
  'app/layout.jsx'
]

/**
 * File-based favicon paths in Next.js App Router that override metadata icons.
 * These need to be migrated to public/ so metadata icons take effect.
 */
const FILE_BASED_FAVICON_PATHS = [
  'app/favicon.ico',
  'src/app/favicon.ico',
  'app/icon.png',
  'src/app/icon.png'
]

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

function getFaviconFormat(filePath: string): FaviconCandidate['format'] {
  const ext = filePath.split('.').pop()?.toLowerCase() || ''
  if (ext === 'ico') return 'ico'
  if (ext === 'png') return 'png'
  if (ext === 'svg') return 'svg'
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg'
  return 'unknown'
}

async function findLayoutFile(rootPath: string): Promise<string | null> {
  for (const layoutPath of LAYOUT_PATHS) {
    const fullPath = join(rootPath, layoutPath)
    if (await exists(fullPath)) {
      return fullPath
    }
  }
  return null
}

async function findFileBasedFavicon(
  rootPath: string
): Promise<{ fullPath: string; relativePath: string } | null> {
  for (const faviconPath of FILE_BASED_FAVICON_PATHS) {
    const fullPath = join(rootPath, faviconPath)
    if (await exists(fullPath)) {
      return { fullPath, relativePath: faviconPath }
    }
  }
  return null
}

function isInDirectoryStructure(path: string, structure: string[]): boolean {
  return structure.some(s => s === path || s === `./${path}`)
}

function isExportedStatement(stmt: { getModifiers(): ReadonlyArray<{ getKind(): SyntaxKind }> }): boolean {
  return stmt.getModifiers().some(m => m.getKind() === SyntaxKind.ExportKeyword)
}

// ---------------------------------------------------------------------------
// ts-morph helper functions
// ---------------------------------------------------------------------------

/**
 * Ensures that `import type { Metadata } from 'next'` is present in the source file.
 * If an existing import from 'next' exists, `Metadata` is added to it.
 */
function ensureMetadataImport(sourceFile: SourceFile): void {
  const imports = sourceFile.getImportDeclarations()

  for (const imp of imports) {
    if (imp.getModuleSpecifierValue() === 'next') {
      const hasMetadata = imp.getNamedImports().some(ni => ni.getName() === 'Metadata')
      if (!hasMetadata) {
        imp.addNamedImport({ name: 'Metadata', isTypeOnly: true })
      }
      return
    }
  }

  // No existing import from 'next' — create a new type-only import
  sourceFile.addImportDeclaration({
    moduleSpecifier: 'next',
    isTypeOnly: true,
    namedImports: ['Metadata']
  })
}

/**
 * Adds or replaces the `icons` property in an object literal expression.
 */
function addOrUpdateIconsInObjectLiteral(obj: ObjectLiteralExpression): void {
  const existingIcons = obj.getProperty('icons')
  if (existingIcons) {
    existingIcons.remove()
  }
  obj.addPropertyAssignment({
    name: 'icons',
    initializer: '[{ url: _enviconIcon.url }]'
  })
}

/**
 * Recursively unwraps parenthesized expressions to find an object literal.
 * Handles cases like `() => ({ ... })` where the body is a parenthesized expression.
 */
function getAsObjectLiteral(
  expr: { getKind(): SyntaxKind } | undefined
): ObjectLiteralExpression | null {
  if (!expr) return null
  if (expr.getKind() === SyntaxKind.ObjectLiteralExpression) {
    return expr as ObjectLiteralExpression
  }
  if (expr.getKind() === SyntaxKind.ParenthesizedExpression) {
    const inner = (expr as ParenthesizedExpression).getExpression()
    return getAsObjectLiteral(inner)
  }
  return null
}

/**
 * Finds all return-statement object literals inside a block and adds icons to each.
 */
function addIconsToBlockReturns(block: Block, warnings: string[]): void {
  for (const stmt of block.getStatements()) {
    if (stmt.getKind() === SyntaxKind.ReturnStatement) {
      const ret = stmt as ReturnStatement
      const expr = ret.getExpression()
      const objLit = getAsObjectLiteral(expr)
      if (objLit) {
        addOrUpdateIconsInObjectLiteral(objLit)
      } else {
        warnings.push(
          'generateMetadata has a return statement with a non-object value; could not add icons field'
        )
      }
    }
  }
}

/**
 * Adds icons to the return value of an arrow function (either block body or implicit return).
 */
function addIconsToArrowFunction(arrow: ArrowFunction, warnings: string[]): void {
  const body = arrow.getBody()
  if (!body) {
    warnings.push('generateMetadata arrow function has no body')
    return
  }
  if (body.getKind() === SyntaxKind.Block) {
    addIconsToBlockReturns(body as Block, warnings)
  } else {
    const objLit = getAsObjectLiteral(body)
    if (objLit) {
      addOrUpdateIconsInObjectLiteral(objLit)
    } else {
      warnings.push(
        'generateMetadata arrow function has a non-object implicit return; could not add icons field'
      )
    }
  }
}

/**
 * Finds the statement index at which to insert the envicon code block.
 * Inserts before the metadata/generateMetadata export, or before the default
 * export, or at the end of the file.
 */
function findInsertIndex(sourceFile: SourceFile): number {
  const statements = sourceFile.getStatements()

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i]

    // Check for export const metadata / export const generateMetadata
    if (stmt.getKind() === SyntaxKind.VariableStatement) {
      const vs = stmt as VariableStatement
      if (!isExportedStatement(vs)) continue
      for (const decl of vs.getDeclarations()) {
        if (decl.getName() === 'metadata' || decl.getName() === 'generateMetadata') {
          return i
        }
      }
    }

    // Check for export function generateMetadata
    if (stmt.getKind() === SyntaxKind.FunctionDeclaration) {
      const func = stmt as FunctionDeclaration
      if (func.getName() === 'generateMetadata' && isExportedStatement(func)) {
        return i
      }
    }

    // Insert before default export
    if (
      stmt.getKind() === SyntaxKind.ExportAssignment ||
      stmt.getKind() === SyntaxKind.ExportDeclaration
    ) {
      return i
    }
  }

  return statements.length
}

interface MetadataModificationResult {
  warnings: string[]
}

/**
 * Modifies the source file to add environment-aware icons to metadata.
 *
 * - If `export const metadata` exists, adds/updates the `icons` field.
 * - If `export function generateMetadata` exists, adds `icons` to its return value.
 * - If `export const generateMetadata` (arrow function) exists, adds `icons` to its return value.
 * - If none of the above exist, creates a new `export const metadata: Metadata = { icons: [...] }`
 *   and adds `import type { Metadata } from 'next'` if needed.
 */
function modifyMetadataInSourceFile(sourceFile: SourceFile): MetadataModificationResult {
  const warnings: string[] = []
  let metadataFound = false
  let generateMetadataFound = false

  // Process variable statements: metadata and generateMetadata (arrow)
  for (const vs of sourceFile.getVariableStatements()) {
    if (!isExportedStatement(vs)) continue

    for (const decl of vs.getDeclarations()) {
      const name = decl.getName()

      if (name === 'metadata') {
        metadataFound = true
        const initializer = decl.getInitializer()
        if (initializer && initializer.getKind() === SyntaxKind.ObjectLiteralExpression) {
          addOrUpdateIconsInObjectLiteral(initializer as ObjectLiteralExpression)
        } else {
          warnings.push(
            'metadata export has a non-object initializer; could not add icons field automatically'
          )
        }
      }

      if (name === 'generateMetadata') {
        generateMetadataFound = true
        const initializer = decl.getInitializer()
        if (initializer && initializer.getKind() === SyntaxKind.ArrowFunction) {
          addIconsToArrowFunction(initializer as ArrowFunction, warnings)
        } else {
          warnings.push(
            'generateMetadata is not an arrow function; could not add icons field automatically'
          )
        }
      }
    }
  }

  // Process function declarations: generateMetadata
  for (const func of sourceFile.getFunctions()) {
    if (func.getName() === 'generateMetadata' && isExportedStatement(func)) {
      generateMetadataFound = true
      const body = func.getBody()
      if (body && body.getKind() === SyntaxKind.Block) {
        addIconsToBlockReturns(body as Block, warnings)
      } else {
        warnings.push(
          'generateMetadata function has an unexpected body; could not add icons field automatically'
        )
      }
    }
  }

  // If neither metadata nor generateMetadata exists, create a new metadata export
  if (!metadataFound && !generateMetadataFound) {
    ensureMetadataImport(sourceFile)
    sourceFile.addVariableStatement({
      declarationKind: VariableDeclarationKind.Const,
      isExported: true,
      declarations: [
        {
          name: 'metadata',
          type: 'Metadata',
          initializer: '{ icons: [{ url: _enviconIcon.url }] }'
        }
      ]
    })
  }

  return { warnings }
}

// ---------------------------------------------------------------------------
// Adapter
// ---------------------------------------------------------------------------

export const nextAppRouterAdapter: FrameworkAdapter = {
  id: 'next-app-router',
  displayName: 'Next.js (App Router)',

  // -------------------------------------------------------------------------
  // detect
  // -------------------------------------------------------------------------

  detect(project: ProjectSnapshot): DetectionResult {
    const hasNextDep =
      'next' in project.dependencies || 'next' in project.devDependencies
    const hasNextConfig = project.configFiles.some(
      f => f === 'next.config.js' || f === 'next.config.mjs' || f === 'next.config.ts'
    )
    const hasAppDir = project.directoryStructure.some(
      s =>
        s.startsWith('app/') ||
        s.startsWith('src/app/') ||
        s === 'app' ||
        s === 'src/app'
    )

    // Find favicon candidates from directory structure
    const faviconCandidates: FaviconCandidate[] = []
    for (const candidatePath of FAVICON_CANDIDATE_PATHS) {
      if (isInDirectoryStructure(candidatePath, project.directoryStructure)) {
        faviconCandidates.push({
          path: join(project.rootPath, candidatePath),
          relativePath: candidatePath,
          source: candidatePath,
          confidence:
            candidatePath.startsWith('app/') || candidatePath.startsWith('src/app/')
              ? 0.9
              : 0.7,
          format: getFaviconFormat(candidatePath)
        })
      }
    }

    // Find layout file in directory structure for integration hint
    let faviconIntegrationFile: string | null = null
    for (const layoutPath of LAYOUT_PATHS) {
      if (isInDirectoryStructure(layoutPath, project.directoryStructure)) {
        faviconIntegrationFile = join(project.rootPath, layoutPath)
        break
      }
    }

    // Determine confidence level
    let confidence: 'high' | 'multiple' | 'manual' = 'manual'
    if (hasNextDep && hasAppDir) {
      confidence = 'high'
    } else if (hasNextDep || hasNextConfig || hasAppDir) {
      confidence = 'multiple'
    }

    // Sort candidates by confidence (highest first)
    faviconCandidates.sort((a, b) => b.confidence - a.confidence)
    const faviconSource =
      faviconCandidates.length > 0 ? faviconCandidates[0].path : null

    const warnings: string[] = []
    if (!hasNextDep && !hasNextConfig) {
      warnings.push('Next.js dependency not found in package.json')
    }
    if (!hasAppDir) {
      warnings.push('App Router directory structure (app/ or src/app/) not detected')
    }

    return {
      frameworkId: 'next-app-router',
      displayName: 'Next.js (App Router)',
      confidence,
      faviconCandidates,
      faviconSource,
      faviconIntegrationFile,
      environmentStrategy:
        'process.env.APP_ENV || process.env.VERCEL_TARGET_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV',
      warnings
    }
  },

  // -------------------------------------------------------------------------
  // inspect
  // -------------------------------------------------------------------------

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    const rootPath = project.rootPath
    const layoutFile = await findLayoutFile(rootPath)

    const metadataExports: string[] = []
    const existingIcons: string[] = []
    let faviconSource = ''
    let faviconFormat = 'unknown'
    const migrationDetails: string[] = []
    let needsMigration = false

    // Check for file-based favicon that overrides metadata icons
    const fileBasedFavicon = await findFileBasedFavicon(rootPath)
    if (fileBasedFavicon) {
      needsMigration = true
      faviconSource = fileBasedFavicon.fullPath
      faviconFormat = getFaviconFormat(fileBasedFavicon.relativePath)

      const destName = basename(fileBasedFavicon.relativePath)
      const destRelative = `public/${destName}`
      migrationDetails.push(
        `${fileBasedFavicon.relativePath} needs to be moved to ${destRelative} so metadata icons take effect`
      )
    } else {
      // No file-based favicon — check public/ for existing favicon
      for (const candidatePath of FAVICON_CANDIDATE_PATHS) {
        if (candidatePath.startsWith('public/')) {
          const fullPath = join(rootPath, candidatePath)
          if (await exists(fullPath)) {
            faviconSource = fullPath
            faviconFormat = getFaviconFormat(candidatePath)
            break
          }
        }
      }
    }

    // Parse layout file with ts-morph to find metadata exports and existing icons
    if (layoutFile) {
      try {
        const tsProject = createTsMorphProject(rootPath)
        const sourceFile = addOrGetSourceFile(tsProject, layoutFile)

        // Check for export const metadata
        for (const vs of sourceFile.getVariableStatements()) {
          if (!isExportedStatement(vs)) continue
          for (const decl of vs.getDeclarations()) {
            if (decl.getName() === 'metadata') {
              if (!metadataExports.includes('metadata')) {
                metadataExports.push('metadata')
              }
              // Check for existing icons in the metadata object
              const initializer = decl.getInitializer()
              if (
                initializer &&
                initializer.getKind() === SyntaxKind.ObjectLiteralExpression
              ) {
                const obj = initializer as ObjectLiteralExpression
                const iconsProp = obj.getProperty('icons')
                if (iconsProp) {
                  existingIcons.push(iconsProp.getText())
                }
              }
            }
            if (decl.getName() === 'generateMetadata') {
              if (!metadataExports.includes('generateMetadata')) {
                metadataExports.push('generateMetadata')
              }
            }
          }
        }

        // Check for export function generateMetadata
        for (const func of sourceFile.getFunctions()) {
          if (func.getName() === 'generateMetadata' && isExportedStatement(func)) {
            if (!metadataExports.includes('generateMetadata')) {
              metadataExports.push('generateMetadata')
            }
          }
        }
      } catch {
        // Layout file could not be parsed — continue with defaults
      }
    }

    return {
      frameworkId: 'next-app-router',
      layoutFile,
      documentFile: null,
      htmlFile: null,
      metadataExports,
      existingIcons,
      faviconSource,
      faviconFormat,
      needsMigration,
      migrationDetails
    }
  },

  // -------------------------------------------------------------------------
  // plan
  // -------------------------------------------------------------------------

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const rootPath = input.project.rootPath
    const integration = input.integration
    const publicDir = getPublicDir(rootPath)

    const devAssetPath = join(publicDir, DEV_ASSET_NAME)
    const previewAssetPath = join(publicDir, PREVIEW_ASSET_NAME)

    const filesToCreate: FileChange[] = [
      {
        type: 'create',
        path: devAssetPath,
        relativePath: `public/${DEV_ASSET_NAME}`,
        description: 'Development environment favicon (128x128 PNG)'
      },
      {
        type: 'create',
        path: previewAssetPath,
        relativePath: `public/${PREVIEW_ASSET_NAME}`,
        description: 'Preview/Staging environment favicon (128x128 PNG)'
      }
    ]

    const filesToModify: FileChange[] = []
    const filesToMove: FileChange[] = []
    const warnings: string[] = []

    // Layout file modification
    if (integration.layoutFile) {
      let originalContent = ''
      try {
        originalContent = await readText(integration.layoutFile)
      } catch {
        // File might not be readable yet
      }

      filesToModify.push({
        type: 'modify',
        path: integration.layoutFile,
        relativePath: relative(rootPath, integration.layoutFile),
        description: 'Add environment-aware favicon icons to metadata export',
        originalContent
      })
    } else {
      warnings.push('No layout file found. Manual integration required.')
    }

    // Favicon migration
    if (integration.needsMigration) {
      const fileBasedFavicon = await findFileBasedFavicon(rootPath)
      if (fileBasedFavicon) {
        const destName = basename(fileBasedFavicon.relativePath)
        const destPath = join(publicDir, destName)

        filesToMove.push({
          type: 'move',
          path: fileBasedFavicon.fullPath,
          relativePath: fileBasedFavicon.relativePath,
          description:
            'Move file-based favicon to public/ to avoid overriding metadata icons',
          fromPath: fileBasedFavicon.fullPath,
          toPath: destPath
        })

        if (destName !== 'favicon.ico') {
          warnings.push(
            `Production favicon will use /favicon.ico, but the migrated file is ${destName}. ` +
              'Ensure public/favicon.ico exists for production.'
          )
        }
      }
    }

    // Existing icons warning
    if (integration.existingIcons.length > 0) {
      warnings.push(
        'Existing icons found in metadata and will be replaced with environment-aware icons.'
      )
    }

    const prodFaviconUrl = getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId)
    const integrationCode = createEnvResolutionCode('next-metadata', prodFaviconUrl)

    // Build a human-readable diff
    const diffLines: string[] = []
    diffLines.push('Files to create:')
    for (const f of filesToCreate) {
      diffLines.push(`  + ${f.relativePath}`)
    }
    if (filesToModify.length > 0) {
      diffLines.push('Files to modify:')
      for (const f of filesToModify) {
        diffLines.push(`  ~ ${f.relativePath}: ${f.description}`)
      }
    }
    if (filesToMove.length > 0) {
      diffLines.push('Files to move:')
      for (const f of filesToMove) {
        diffLines.push(`  ${f.relativePath} -> ${relative(rootPath, f.toPath!)}`)
      }
    }
    diffLines.push('')
    diffLines.push('Integration code to insert:')
    diffLines.push(integrationCode)

    return {
      filesToCreate,
      filesToModify,
      filesToMove,
      warnings,
      reversible: true,
      diff: diffLines.join('\n'),
      integrationCode
    }
  },

  // -------------------------------------------------------------------------
  // apply
  // -------------------------------------------------------------------------

  async apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    const rootPath = input.project.rootPath
    const integration = input.integration
    const errors: string[] = []
    const createdFiles: string[] = []
    const modifiedFiles: string[] = []
    const movedFiles: Array<{ from: string; to: string }> = []
    const filesToBackup: Array<{ path: string; content: string }> = []

    try {
      const layoutFile = integration.layoutFile
      if (!layoutFile) {
        return {
          success: false,
          createdFiles,
          modifiedFiles,
          movedFiles,
          errors: ['No layout file found for Next.js App Router project'],
          recoveryRecordPath: ''
        }
      }

      // Read original layout content for backup
      const originalLayoutContent = await readText(layoutFile)
      filesToBackup.push({ path: layoutFile, content: originalLayoutContent })

      // Generate favicon assets
      const { devPath, previewPath, devBuffer, previewBuffer } =
        await generateAssets(input)

      // Ensure public directory exists and write assets
      const publicDir = getPublicDir(rootPath)
      await ensureDir(publicDir)
      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)
      createdFiles.push(devPath, previewPath)

      // Handle favicon migration (move file-based favicon to public/)
      if (integration.needsMigration) {
        const fileBasedFavicon = await findFileBasedFavicon(rootPath)
        if (fileBasedFavicon) {
          const destName = basename(fileBasedFavicon.relativePath)
          const destPath = join(publicDir, destName)

          // Back up existing destination file if it exists
          if (await exists(destPath)) {
            try {
              const existingContent = await readText(destPath)
              filesToBackup.push({ path: destPath, content: existingContent })
            } catch {
              // Binary file or unreadable — still track the move for rollback
            }
          }

          await ensureDir(publicDir)
          await rename(fileBasedFavicon.fullPath, destPath)
          movedFiles.push({ from: fileBasedFavicon.fullPath, to: destPath })
        }
      }

      // Modify layout file with ts-morph
      const enviconCode = createEnvResolutionCode('next-metadata', getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))
      let workingContent = originalLayoutContent
      const hadMarkers = hasEnviconMarker(workingContent)

      if (hadMarkers) {
        // Idempotency: replace existing envicon block instead of duplicating
        workingContent = replaceEnviconBlock(workingContent, enviconCode)
      }

      // Create ts-morph project and source file from (possibly modified) content
      const tsProject = createTsMorphProject(rootPath)
      const sourceFile = tsProject.createSourceFile(layoutFile, workingContent, {
        overwrite: true
      })

      if (!hadMarkers) {
        // Insert the envicon code block before the metadata export (or at end)
        const insertIndex = findInsertIndex(sourceFile)
        sourceFile.insertStatements(insertIndex, enviconCode)
      }

      // Modify metadata to add environment-aware icons
      const result = modifyMetadataInSourceFile(sourceFile)
      errors.push(...result.warnings)

      // Save the modified layout file atomically
      const newContent = sourceFile.getFullText()
      await writeAtomic(layoutFile, newContent)
      modifiedFiles.push(layoutFile)

      // Save recovery record
      const record = await createRecoveryRecord(
        rootPath,
        'next-app-router',
        filesToBackup,
        movedFiles,
        [devPath, previewPath],
        input.devColor,
        input.previewColor,
        input.customization
      )
      const recordPath = await saveRecoveryRecord(record)

      return {
        success: true,
        createdFiles,
        modifiedFiles,
        movedFiles,
        errors,
        recoveryRecordPath: recordPath
      }
    } catch (e: any) {
      return {
        success: false,
        createdFiles,
        modifiedFiles,
        movedFiles,
        errors: [...errors, e.message || String(e)],
        recoveryRecordPath: ''
      }
    }
  },

  // -------------------------------------------------------------------------
  // verify
  // -------------------------------------------------------------------------

  async verify(project: ProjectSnapshot): Promise<VerificationResult> {
    const rootPath = project.rootPath
    const issues: string[] = []

    // Find layout file
    const layoutFile = await findLayoutFile(rootPath)
    if (!layoutFile) {
      return {
        valid: false,
        issues: ['Layout file not found'],
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    // Check layout file content
    let hasMarkers = false
    let hasIconsReference = false
    let parses = false

    try {
      const content = await readText(layoutFile)
      hasMarkers = hasEnviconMarker(content)
      hasIconsReference = content.includes('_enviconIcon')

      // Try parsing with ts-morph
      const tsProject = createTsMorphProject(rootPath)
      addOrGetSourceFile(tsProject, layoutFile)
      parses = true
    } catch (e: any) {
      issues.push(`Layout file parse error: ${e.message || String(e)}`)
    }

    if (parses && !hasMarkers) {
      issues.push('Envicon markers not found in layout file')
    }
    if (parses && !hasIconsReference) {
      issues.push('Icons field does not reference _enviconIcon')
    }

    // Check generated asset files exist
    const publicDir = getPublicDir(rootPath)
    const devAssetPath = join(publicDir, DEV_ASSET_NAME)
    const previewAssetPath = join(publicDir, PREVIEW_ASSET_NAME)
    const productionFaviconPath = join(publicDir, 'favicon.ico')

    const devFaviconCorrect = await exists(devAssetPath)
    const previewFaviconCorrect = await exists(previewAssetPath)
    const productionFaviconCorrect = await exists(productionFaviconPath)

    if (!devFaviconCorrect) {
      issues.push(`Development favicon not found at ${devAssetPath}`)
    }
    if (!previewFaviconCorrect) {
      issues.push(`Preview favicon not found at ${previewAssetPath}`)
    }
    if (!productionFaviconCorrect) {
      issues.push(`Production favicon not found at ${productionFaviconPath}`)
    }

    return {
      valid: issues.length === 0,
      issues,
      devFaviconCorrect,
      previewFaviconCorrect,
      productionFaviconCorrect
    }
  },

  // -------------------------------------------------------------------------
  // revert
  // -------------------------------------------------------------------------

  async revert(record: AppliedChangeRecord): Promise<RevertResult> {
    const { restoredFiles, removedFiles, errors } = await rollbackFiles(record)
    return {
      success: errors.length === 0,
      revertedFiles: [...restoredFiles, ...removedFiles],
      removedFiles,
      restoredFiles,
      errors
    }
  }
}
