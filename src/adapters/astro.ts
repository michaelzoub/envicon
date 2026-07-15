import { join, basename, extname, relative } from 'path'
import { readdir } from 'fs/promises'
import { existsSync } from 'fs'
import type {
  FrameworkAdapter,
  ProjectSnapshot,
  DetectionResult,
  ProjectIntegration,
  ApplyInput,
  ChangePlan,
  ApplyResult,
  VerificationResult,
  AppliedChangeRecord,
  RevertResult,
  FileChange,
  FaviconCandidate,
  ConfidenceLevel
} from '@shared/types'
import { DEV_ASSET_NAME, PREVIEW_ASSET_NAME, FAVICON_CANDIDATE_PATHS } from '@shared/constants'
import {
  exists,
  readText,
  getPublicDir,
  generateAssets,
  createEnvResolutionCode,
  getOriginalFaviconUrl,
  hasEnviconMarker,
  replaceEnviconBlock
} from './shared'
import {
  createRecoveryRecord,
  saveRecoveryRecord,
  writeBinaryAtomic,
  writeAtomic,
  rollbackFiles
} from '../planning/recovery'

const FAVICON_LINK = '<link rel="icon" href={_enviconIcon} />'
const FAVICON_LINK_REGEX = /<link\s+rel=["']?icon["']?\s+href=\{_enviconIcon\}\s*\/?>/i

function getAstroEnviconBlock(originalFaviconUrl?: string): string {
  return createEnvResolutionCode('astro', originalFaviconUrl)
    .replace(/^---\s*\n/, '')
    .replace(/\n\s*---\s*$/, '')
}

async function findLayoutFiles(rootPath: string): Promise<string[]> {
  const layoutsDir = join(rootPath, 'src', 'layouts')
  if (!(await exists(layoutsDir))) return []
  const entries = await readdir(layoutsDir, { withFileTypes: true })
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.astro'))
    .map((e) => join(layoutsDir, e.name))
    .sort()
}

function identifyPrimaryLayout(layoutFiles: string[]): {
  path: string | null
  warning: string | null
} {
  if (layoutFiles.length === 0) {
    return { path: null, warning: 'No Astro layout files found in src/layouts.' }
  }
  if (layoutFiles.length === 1) {
    return { path: layoutFiles[0], warning: null }
  }

  const layoutFile = layoutFiles.find((p) => basename(p).toLowerCase() === 'layout.astro')
  if (layoutFile) return { path: layoutFile, warning: null }

  const baseLayoutFile = layoutFiles.find((p) => basename(p).toLowerCase() === 'baselayout.astro')
  if (baseLayoutFile) return { path: baseLayoutFile, warning: null }

  return {
    path: null,
    warning: `Multiple Astro layouts found (${layoutFiles.map((p) => basename(p)).join(', ')}). Could not confidently identify the primary shared layout.`
  }
}

function hasAstroConfig(project: ProjectSnapshot): boolean {
  return project.configFiles.some((f) => /^astro\.config\.(mjs|js|ts)$/i.test(basename(f)))
}

function hasAstroDependency(project: ProjectSnapshot): boolean {
  return 'astro' in project.dependencies || 'astro' in project.devDependencies
}

function findFaviconCandidatesSync(project: ProjectSnapshot): FaviconCandidate[] {
  const candidates: FaviconCandidate[] = []
  for (const relativePath of FAVICON_CANDIDATE_PATHS) {
    const fullPath = join(project.rootPath, relativePath)
    if (!existsSync(fullPath)) continue

    const ext = extname(relativePath).slice(1).toLowerCase()
    const format: FaviconCandidate['format'] =
      ext === 'ico' ? 'ico' : ext === 'png' ? 'png' : ext === 'svg' ? 'svg' : ext === 'jpeg' || ext === 'jpg' ? 'jpeg' : 'unknown'

    candidates.push({
      path: fullPath,
      relativePath,
      source: relativePath,
      confidence: relativePath.startsWith('public/') || relativePath.startsWith('static/') ? 0.9 : 0.6,
      format
    })
  }
  return candidates
}

function extractExistingIconPaths(content: string): string[] {
  const paths: string[] = []
  const regex = /<link[^>]+rel=["']?(?:icon|shortcut\s*icon)["']?[^>]*href=["']?([^"'\s>]+)["']?[^>]*>/gi
  let match: RegExpExecArray | null
  while ((match = regex.exec(content)) !== null) {
    paths.push(match[1])
  }
  return paths
}

function insertOrUpdateFrontmatter(content: string, originalFaviconUrl?: string): string {
  const enviconBlock = getAstroEnviconBlock(originalFaviconUrl)
  if (hasEnviconMarker(content)) {
    return replaceEnviconBlock(content, enviconBlock)
  }

  const frontmatterStart = content.match(/^---\n/)
  if (frontmatterStart) {
    const insertIndex = frontmatterStart.index! + frontmatterStart[0].length
    return content.slice(0, insertIndex) + enviconBlock + '\n' + content.slice(insertIndex)
  }

  return `---\n${enviconBlock}\n---\n${content}`
}

function addFaviconLink(content: string): string {
  if (FAVICON_LINK_REGEX.test(content)) return content

  const headMatch = content.match(/<head[^>]*>/i)
  if (headMatch) {
    const insertIndex = headMatch.index! + headMatch[0].length
    return content.slice(0, insertIndex) + '\n' + FAVICON_LINK + content.slice(insertIndex)
  }

  const htmlMatch = content.match(/<html[^>]*>/i)
  if (htmlMatch) {
    const insertIndex = htmlMatch.index! + htmlMatch[0].length
    return (
      content.slice(0, insertIndex) + '\n<head>\n' + FAVICON_LINK + '\n</head>' + content.slice(insertIndex)
    )
  }

  const frontmatterMatch = content.match(/^---\n[\s\S]*?\n---/)
  if (frontmatterMatch) {
    const insertIndex = frontmatterMatch.index! + frontmatterMatch[0].length
    return (
      content.slice(0, insertIndex) + '\n<head>\n' + FAVICON_LINK + '\n</head>' + content.slice(insertIndex)
    )
  }

  return '<head>\n' + FAVICON_LINK + '\n</head>\n' + content
}

function modifyLayoutContent(content: string, originalFaviconUrl?: string): string {
  return addFaviconLink(insertOrUpdateFrontmatter(content, originalFaviconUrl))
}

function generateDiff(original: string, modified: string): string {
  if (original === modified) return 'No changes'
  const originalLines = original.split('\n')
  const modifiedLines = modified.split('\n')
  let diff = ''
  let o = 0
  let m = 0
  while (m < modifiedLines.length) {
    if (o >= originalLines.length || originalLines[o] !== modifiedLines[m]) {
      diff += `+ ${modifiedLines[m]}\n`
      m++
    } else {
      o++
      m++
    }
  }
  while (o < originalLines.length) {
    diff += `- ${originalLines[o]}\n`
    o++
  }
  return diff || 'No changes'
}

export const astroAdapter: FrameworkAdapter = {
  id: 'astro',
  displayName: 'Astro',

  detect(project: ProjectSnapshot): DetectionResult {
    const hasAstroDep = hasAstroDependency(project)
    const hasConfig = hasAstroConfig(project)

    let confidence: ConfidenceLevel = 'manual'
    if (hasAstroDep && hasConfig) confidence = 'high'
    else if (hasAstroDep || hasConfig) confidence = 'multiple'

    const warnings: string[] = []
    if (!hasAstroDep) warnings.push('Astro dependency not found in package.json')
    if (!hasConfig) warnings.push('astro.config file not found')

    const faviconCandidates = findFaviconCandidatesSync(project)
    const faviconSource = faviconCandidates[0]?.path || null

    return {
      frameworkId: 'astro',
      displayName: 'Astro',
      confidence,
      faviconCandidates,
      faviconSource,
      faviconIntegrationFile: null,
      environmentStrategy: 'Astro frontmatter with import.meta.env and dynamic favicon link in layout head',
      warnings
    }
  },

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    const layoutFiles = await findLayoutFiles(project.rootPath)
    const { path: primaryLayout, warning } = identifyPrimaryLayout(layoutFiles)
    const hasConfig = hasAstroConfig(project)

    const warnings: string[] = []
    if (warning) warnings.push(warning)
    if (!hasConfig) warnings.push('astro.config file not found')

    let existingIcons: string[] = []
    if (primaryLayout) {
      const content = await readText(primaryLayout)
      existingIcons = extractExistingIconPaths(content)
    }

    const faviconSource = existingIcons[0] || ''
    const faviconFormat = faviconSource ? extname(faviconSource).slice(1) || 'unknown' : 'unknown'

    return {
      frameworkId: 'astro',
      layoutFile: primaryLayout,
      documentFile: null,
      htmlFile: null,
      metadataExports: [],
      existingIcons,
      faviconSource,
      faviconFormat,
      needsMigration: false,
      migrationDetails: warnings
    }
  },

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const { devPath, previewPath } = await generateAssets(input)
    const layoutFile = input.integration.layoutFile

    const filesToCreate: FileChange[] = [
      {
        type: 'create',
        path: devPath,
        relativePath: join('public', DEV_ASSET_NAME),
        description: 'Development environment favicon (128x128 PNG)'
      },
      {
        type: 'create',
        path: previewPath,
        relativePath: join('public', PREVIEW_ASSET_NAME),
        description: 'Preview/Staging environment favicon (128x128 PNG)'
      }
    ]

    const filesToModify: FileChange[] = []
    const warnings: string[] = []

    if (layoutFile) {
      const originalContent = await readText(layoutFile)
      const newContent = modifyLayoutContent(originalContent, getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))
      filesToModify.push({
        type: 'modify',
        path: layoutFile,
        relativePath: relative(input.project.rootPath, layoutFile),
        description: 'Add environment-aware favicon link to Astro layout',
        originalContent,
        newContent
      })
    } else {
      warnings.push(
        'No primary Astro layout identified. Favicon assets will be generated but not automatically linked in a layout.'
      )
    }

    const createdDiff = filesToCreate.map((f) => `+ ${f.relativePath}`).join('\n')
    const modifiedDiff = filesToModify
      .map((f) => `M ${f.relativePath}\n${generateDiff(f.originalContent || '', f.newContent || '')}`)
      .join('\n\n')
    const diff = [createdDiff, modifiedDiff].filter(Boolean).join('\n\n')

    const integrationCode = layoutFile
      ? `---\n${getAstroEnviconBlock(getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))}\n---\n\n<head>\n  ${FAVICON_LINK}\n</head>`
      : 'Manual integration required: add generated favicon assets to your public directory and link them using import.meta.env in your layout.'

    return {
      filesToCreate,
      filesToModify,
      filesToMove: [],
      warnings,
      reversible: true,
      diff,
      integrationCode
    }
  },

  async apply(_plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    const createdFiles: string[] = []
    const modifiedFiles: string[] = []
    const errors: string[] = []
    const filesToBackup: Array<{ path: string; content: string }> = []

    try {
      const { devPath, previewPath, devBuffer, previewBuffer } = await generateAssets(input)

      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)
      createdFiles.push(devPath, previewPath)

      const layoutFile = input.integration.layoutFile
      if (layoutFile) {
        const originalContent = await readText(layoutFile)
        const newContent = modifyLayoutContent(originalContent, getOriginalFaviconUrl(input.faviconSourcePath, input.project.rootPath, input.detection.frameworkId))

        if (newContent !== originalContent) {
          await writeAtomic(layoutFile, newContent)
          modifiedFiles.push(layoutFile)
          filesToBackup.push({ path: layoutFile, content: originalContent })
        }
      }

      const record = await createRecoveryRecord(
        input.project.rootPath,
        'astro',
        filesToBackup,
        [],
        createdFiles,
        input.devColor,
        input.previewColor,
        input.customization
      )
      const recordPath = await saveRecoveryRecord(record)

      return {
        success: errors.length === 0,
        createdFiles,
        modifiedFiles,
        movedFiles: [],
        errors,
        recoveryRecordPath: recordPath
      }
    } catch (e: any) {
      errors.push(e.message || String(e))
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
    const issues: string[] = []
    const layoutFiles = await findLayoutFiles(project.rootPath)
    const { path: primaryLayout } = identifyPrimaryLayout(layoutFiles)

    const publicDir = getPublicDir(project.rootPath)
    const devAssetPath = join(publicDir, DEV_ASSET_NAME)
    const previewAssetPath = join(publicDir, PREVIEW_ASSET_NAME)

    const devFaviconExists = await exists(devAssetPath)
    const previewFaviconExists = await exists(previewAssetPath)

    let markersPresent = false
    let linkPresent = false

    if (primaryLayout) {
      const content = await readText(primaryLayout)
      markersPresent = hasEnviconMarker(content)
      linkPresent = FAVICON_LINK_REGEX.test(content)

      if (!markersPresent) issues.push(`Envicon markers missing in ${primaryLayout}`)
      if (!linkPresent) issues.push(`Favicon link referencing _enviconIcon missing in ${primaryLayout}`)
    } else {
      issues.push('No primary Astro layout identified for verification')
    }

    if (!devFaviconExists) issues.push(`Development favicon asset not found at ${devAssetPath}`)
    if (!previewFaviconExists) issues.push(`Preview favicon asset not found at ${previewAssetPath}`)

    return {
      valid: issues.length === 0,
      issues,
      devFaviconCorrect: devFaviconExists,
      previewFaviconCorrect: previewFaviconExists,
      productionFaviconCorrect: true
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
