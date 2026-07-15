import { join, relative, extname } from 'path'
import { existsSync } from 'fs'
import { Project, SourceFile, SyntaxKind, Node, JsxElement } from 'ts-morph'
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
  FaviconCandidate,
  ConfidenceLevel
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
  createTsMorphProject,
  addOrGetSourceFile
} from './shared'
import {
  createRecoveryRecord,
  saveRecoveryRecord,
  rollbackFiles,
  writeAtomic,
  writeBinaryAtomic
} from '../planning/recovery'

const DOCUMENT_EXTENSIONS = ['.tsx', '.jsx', '.ts', '.js']
const DOCUMENT_PATHS = ['pages/_document', 'src/pages/_document']
const APP_PATHS = ['pages/_app', 'src/pages/_app']

function findNextDocumentFile(rootPath: string): string | null {
  for (const base of DOCUMENT_PATHS) {
    for (const ext of DOCUMENT_EXTENSIONS) {
      const candidate = join(rootPath, `${base}${ext}`)
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}

function findNextAppFile(rootPath: string): string | null {
  for (const base of APP_PATHS) {
    for (const ext of DOCUMENT_EXTENSIONS) {
      const candidate = join(rootPath, `${base}${ext}`)
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}

function hasPagesDir(rootPath: string): boolean {
  return (
    existsSync(join(rootPath, 'pages')) ||
    existsSync(join(rootPath, 'src/pages'))
  )
}

function getFaviconFormat(filePath: string): FaviconCandidate['format'] {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.ico') return 'ico'
  if (ext === '.png') return 'png'
  if (ext === '.svg') return 'svg'
  if (ext === '.jpg' || ext === '.jpeg') return 'jpeg'
  return 'unknown'
}

function findFaviconCandidates(rootPath: string): FaviconCandidate[] {
  const candidates: FaviconCandidate[] = []
  for (const relativePath of FAVICON_CANDIDATE_PATHS) {
    const filePath = join(rootPath, relativePath)
    if (existsSync(filePath)) {
      const source = relativePath.startsWith('public/')
        ? 'public'
        : relativePath.startsWith('static/')
        ? 'static'
        : 'source'
      candidates.push({
        path: filePath,
        relativePath,
        source,
        confidence: source === 'public' ? 0.9 : source === 'static' ? 0.7 : 0.5,
        format: getFaviconFormat(filePath)
      })
    }
  }
  return candidates.sort((a, b) => b.confidence - a.confidence)
}

function findHeadElements(sourceFile: SourceFile): JsxElement[] {
  return sourceFile
    .getDescendantsOfKind(SyntaxKind.JsxElement)
    .filter((el) => {
      const tagName = el.getOpeningElement().getTagNameNode().getText()
      return tagName === 'Head' || tagName === 'head'
    })
}

function getJsxTagName(node: Node): string | null {
  if (node.isKind(SyntaxKind.JsxElement)) {
    return node.getOpeningElement().getTagNameNode().getText()
  }
  if (node.isKind(SyntaxKind.JsxSelfClosingElement)) {
    return node.getTagNameNode().getText()
  }
  return null
}

function getJsxAttributeValue(node: Node, attrName: string): string | null {
  let attr
  if (node.isKind(SyntaxKind.JsxElement)) {
    attr = node.getOpeningElement().getAttribute(attrName)
  } else if (node.isKind(SyntaxKind.JsxSelfClosingElement)) {
    attr = node.getAttribute(attrName)
  }
  if (!attr) return null
  if (attr.getKind() !== SyntaxKind.JsxAttribute) return null
  const initializer = (attr as import('ts-morph').JsxAttribute).getInitializer()
  return initializer ? initializer.getText() : null
}

function isLinkRelIcon(node: Node): boolean {
  if (getJsxTagName(node) !== 'link') return false
  const rel = getJsxAttributeValue(node, 'rel')
  return typeof rel === 'string' && rel.includes('icon')
}

function findExistingIconLinks(sourceFile: SourceFile): string[] {
  const links: string[] = []
  for (const head of findHeadElements(sourceFile)) {
    for (const child of head.getJsxChildren()) {
      if (isLinkRelIcon(child)) {
        const href = getJsxAttributeValue(child, 'href')
        if (href) links.push(href)
      }
    }
  }
  return links
}

function hasNextHeadFaviconLink(sourceFile: SourceFile): boolean {
  const hasNextHead = sourceFile.getImportDeclarations().some((decl) => {
    return decl.getModuleSpecifierValue() === 'next/head'
  })
  if (!hasNextHead) return false

  return findHeadElements(sourceFile).some((head) =>
    head.getJsxChildren().some((child) => isLinkRelIcon(child))
  )
}

function addHeadImportIfMissing(sourceFile: SourceFile): boolean {
  const hasHeadImport = sourceFile.getImportDeclarations().some((decl) => {
    const specifier = decl.getModuleSpecifierValue()
    if (specifier !== 'next/head' && specifier !== 'next/document') {
      return false
    }
    const namedHead = decl.getNamedImports().some((n) => n.getName() === 'Head')
    const defaultImport = decl.getDefaultImport()
    const defaultHead = defaultImport ? defaultImport.getText() === 'Head' : false
    return namedHead || defaultHead
  })

  if (!hasHeadImport) {
    sourceFile.addImportDeclaration({
      defaultImport: 'Head',
      moduleSpecifier: 'next/head'
    })
    return true
  }
  return false
}

function addEnvResolutionCode(sourceFile: SourceFile, originalFaviconUrl?: string): boolean {
  if (sourceFile.getVariableDeclaration('_enviconIcon')) {
    return false
  }

  const imports = sourceFile.getImportDeclarations()
  const insertIndex = imports.length
  sourceFile.insertStatements(
    insertIndex,
    createEnvResolutionCode('next-metadata', originalFaviconUrl)
  )
  return true
}

function addEnviconLinkToHead(
  sourceFile: SourceFile
): { added: boolean; headFound: boolean } {
  const heads = findHeadElements(sourceFile)
  if (heads.length === 0) {
    return { added: false, headFound: false }
  }

  const head = heads[0]
  const hasLink = head.getJsxChildren().some((child) => {
    const href = getJsxAttributeValue(child, 'href')
    return href ? href.includes('_enviconIcon') : false
  })

  if (hasLink) {
    return { added: false, headFound: true }
  }

  const insertPos = head.getOpeningElement().getEnd()
  const childIndent = head.getChildIndentationText()
  sourceFile.replaceText(
    [insertPos, insertPos],
    `\n${childIndent}<link rel="icon" href={_enviconIcon.url} />`
  )
  return { added: true, headFound: true }
}

function modifyDocumentSourceFile(sourceFile: SourceFile, originalFaviconUrl?: string): {
  changed: boolean
  headFound: boolean
  linkAdded: boolean
} {
  const importAdded = addHeadImportIfMissing(sourceFile)
  const codeAdded = addEnvResolutionCode(sourceFile, originalFaviconUrl)
  const linkResult = addEnviconLinkToHead(sourceFile)
  return {
    changed: importAdded || codeAdded || linkResult.added,
    headFound: linkResult.headFound,
    linkAdded: linkResult.added
  }
}

async function buildNewDocumentContent(
  documentFile: string,
  originalContent: string,
  originalFaviconUrl?: string
): Promise<string> {
  const project = createTsMorphProject('')
  const sourceFile = project.createSourceFile(documentFile, originalContent, {
    overwrite: true
  })
  modifyDocumentSourceFile(sourceFile, originalFaviconUrl)
  return sourceFile.getFullText()
}

export const nextPagesRouterAdapter: FrameworkAdapter = {
  id: 'next-pages-router',
  displayName: 'Next.js Pages Router',

  detect(project: ProjectSnapshot): DetectionResult {
    const deps = { ...project.dependencies, ...project.devDependencies }
    const hasNext = 'next' in deps
    const documentFile = findNextDocumentFile(project.rootPath)
    const pagesDir = hasPagesDir(project.rootPath)

    const candidates = findFaviconCandidates(project.rootPath)
    const faviconSource = candidates[0]?.relativePath ?? null

    let confidence: ConfidenceLevel
    if (hasNext && documentFile) {
      confidence = 'high'
    } else if (hasNext && pagesDir) {
      confidence = 'multiple'
    } else if (hasNext) {
      confidence = 'multiple'
    } else {
      confidence = 'manual'
    }

    const warnings: string[] = []
    if (!hasNext) {
      warnings.push('No Next.js dependency detected.')
    }
    if (hasNext && !documentFile) {
      warnings.push(
        'No pages/_document.tsx found. A custom _document is required for automatic integration.'
      )
    }

    return {
      frameworkId: 'next-pages-router',
      displayName: 'Next.js Pages Router',
      confidence,
      faviconCandidates: candidates,
      faviconSource,
      faviconIntegrationFile: documentFile,
      environmentStrategy: 'process.env with pages/_document.tsx',
      warnings
    }
  },

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    const documentFile = findNextDocumentFile(project.rootPath)
    const appFile = findNextAppFile(project.rootPath)

    const candidates = findFaviconCandidates(project.rootPath)
    const faviconSource = candidates[0]?.path ?? join(project.rootPath, 'public/favicon.ico')
    const faviconFormat = candidates[0]?.format ?? 'unknown'

    const existingIcons: string[] = []
    const migrationDetails: string[] = []
    let needsMigration = false

    if (documentFile) {
      const tsProject = createTsMorphProject(project.rootPath)
      const sourceFile = addOrGetSourceFile(tsProject, documentFile)
      existingIcons.push(...findExistingIconLinks(sourceFile))
    }

    if (appFile) {
      const tsProject = createTsMorphProject(project.rootPath)
      const sourceFile = addOrGetSourceFile(tsProject, appFile)
      if (hasNextHeadFaviconLink(sourceFile)) {
        needsMigration = true
        migrationDetails.push(
          `Favicon link found in ${relative(project.rootPath, appFile)} via next/head; it should be moved to pages/_document.tsx for environment-aware switching.`
        )
      }
    }

    if (!documentFile) {
      needsMigration = true
      migrationDetails.push(
        'No pages/_document.tsx found; one must be created to integrate environment-aware favicons.'
      )
    }

    return {
      frameworkId: 'next-pages-router',
      layoutFile: null,
      documentFile,
      htmlFile: null,
      metadataExports: [],
      existingIcons,
      faviconSource,
      faviconFormat,
      needsMigration,
      migrationDetails
    }
  },

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const documentFile = input.integration.documentFile
    const publicDir = getPublicDir(input.project.rootPath)
    const devPath = join(publicDir, DEV_ASSET_NAME)
    const previewPath = join(publicDir, PREVIEW_ASSET_NAME)

    const filesToCreate: FileChange[] = [
      {
        type: 'create',
        path: devPath,
        relativePath: `public/${DEV_ASSET_NAME}`,
        description: 'Development environment favicon (128x128 PNG)'
      },
      {
        type: 'create',
        path: previewPath,
        relativePath: `public/${PREVIEW_ASSET_NAME}`,
        description: 'Preview/Staging environment favicon (128x128 PNG)'
      }
    ]

    const filesToModify: FileChange[] = []
    const warnings: string[] = []

    if (documentFile) {
      const originalContent = await readText(documentFile)
      const newContent = await buildNewDocumentContent(documentFile, originalContent, getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))
      filesToModify.push({
        type: 'modify',
        path: documentFile,
        relativePath: relative(input.project.rootPath, documentFile),
        description:
          'Add environment-aware favicon resolution to the <Head> section of pages/_document',
        originalContent,
        newContent
      })
    } else {
      warnings.push(
        'No pages/_document.tsx found. The integration cannot be applied automatically until a custom _document is created.'
      )
    }

    const diff = [
      'Create public/env-favicon-development.png',
      'Create public/env-favicon-preview.png',
      documentFile
        ? `Modify ${relative(input.project.rootPath, documentFile)} to inject environment-aware favicon link`
        : 'No _document file to modify'
    ].join('\n')

    return {
      filesToCreate,
      filesToModify,
      filesToMove: [],
      warnings,
      reversible: true,
      diff,
      integrationCode: createEnvResolutionCode('next-metadata', getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))
    }
  },

  async apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    const createdFiles: string[] = []
    const modifiedFiles: string[] = []
    const errors: string[] = []

    const publicDir = getPublicDir(input.project.rootPath)
    await ensureDir(publicDir)

    let devPath: string
    let previewPath: string
    let devBuffer: Buffer
    let previewBuffer: Buffer

    try {
      const generated = await generateAssets(input)
      devPath = generated.devPath
      previewPath = generated.previewPath
      devBuffer = generated.devBuffer
      previewBuffer = generated.previewBuffer

      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)
      createdFiles.push(devPath, previewPath)
    } catch (e: any) {
      errors.push(`Failed to generate favicon assets: ${e.message || String(e)}`)
      return {
        success: false,
        createdFiles: [],
        modifiedFiles: [],
        movedFiles: [],
        errors,
        recoveryRecordPath: ''
      }
    }

    const documentFile = input.integration.documentFile
    let originalDocumentContent: string | null = null

    if (documentFile) {
      try {
        originalDocumentContent = await readText(documentFile)
        const project = createTsMorphProject(input.project.rootPath)
        const sourceFile = addOrGetSourceFile(project, documentFile)
        const result = modifyDocumentSourceFile(sourceFile, getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))

        if (!result.headFound) {
          errors.push(
            `No <Head> element found in ${documentFile}; cannot add favicon link.`
          )
        } else {
          const newContent = sourceFile.getFullText()
          if (newContent !== originalDocumentContent) {
            await writeAtomic(documentFile, newContent)
            modifiedFiles.push(documentFile)
          }
        }
      } catch (e: any) {
        errors.push(
          `Failed to modify ${documentFile}: ${e.message || String(e)}`
        )
      }
    } else {
      errors.push(
        'No pages/_document.tsx found; cannot integrate environment-aware favicon link.'
      )
    }

    const filesToBackup = originalDocumentContent
      ? [{ path: documentFile as string, content: originalDocumentContent }]
      : []

    try {
      const record = await createRecoveryRecord(
        input.project.rootPath,
        'next-pages-router',
        filesToBackup,
        [],
        [devPath, previewPath],
        input.devColor,
        input.previewColor,
        input.customization
      )
      const recoveryRecordPath = await saveRecoveryRecord(record)

      return {
        success: errors.length === 0,
        createdFiles,
        modifiedFiles,
        movedFiles: [],
        errors,
        recoveryRecordPath
      }
    } catch (e: any) {
      errors.push(
        `Failed to save recovery record: ${e.message || String(e)}`
      )
      return {
        success: false,
        createdFiles,
        modifiedFiles,
        movedFiles: [],
        errors,
        recoveryRecordPath: ''
      }
    }
  },

  async verify(project: ProjectSnapshot): Promise<VerificationResult> {
    const documentFile = findNextDocumentFile(project.rootPath)
    const publicDir = getPublicDir(project.rootPath)
    const devPath = join(publicDir, DEV_ASSET_NAME)
    const previewPath = join(publicDir, PREVIEW_ASSET_NAME)
    const prodPath = join(publicDir, 'favicon.ico')

    const issues: string[] = []

    if (!documentFile) {
      issues.push('No pages/_document.tsx found.')
      return {
        valid: false,
        issues,
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    const tsProject = createTsMorphProject(project.rootPath)
    let sourceFile: SourceFile
    try {
      sourceFile = addOrGetSourceFile(tsProject, documentFile)
    } catch (e: any) {
      issues.push(`Failed to parse ${documentFile}: ${e.message || String(e)}`)
      return {
        valid: false,
        issues,
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    const syntaxDiagnostics = tsProject
      .getProgram()
      .getSyntacticDiagnostics(sourceFile)
    for (const diagnostic of syntaxDiagnostics) {
      const message = diagnostic.getMessageText()
      issues.push(
        typeof message === 'string' ? message : message.getMessageText()
      )
    }

    const content = await readText(documentFile)
    if (!hasEnviconMarker(content)) {
      issues.push('Envicon marker block is missing from pages/_document.')
    }

    let referencesEnvicon = false
    for (const head of findHeadElements(sourceFile)) {
      for (const child of head.getJsxChildren()) {
        if (isLinkRelIcon(child)) {
          const href = getJsxAttributeValue(child, 'href')
          if (href && href.includes('_enviconIcon')) {
            referencesEnvicon = true
          }
        }
      }
    }

    if (!referencesEnvicon) {
      issues.push(
        'No favicon link referencing _enviconIcon found in the <Head> section.'
      )
    }

    const devExists = await exists(devPath)
    const previewExists = await exists(previewPath)
    const prodExists = await exists(prodPath)

    const markersPresent = hasEnviconMarker(content)
    const devFaviconCorrect =
      markersPresent && referencesEnvicon && devExists
    const previewFaviconCorrect =
      markersPresent && referencesEnvicon && previewExists
    const productionFaviconCorrect =
      markersPresent && referencesEnvicon && prodExists

    return {
      valid: issues.length === 0,
      issues,
      devFaviconCorrect,
      previewFaviconCorrect,
      productionFaviconCorrect
    }
  },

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
