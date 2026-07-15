import { join } from 'path'
import * as parse5 from 'parse5'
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
  FaviconCandidate
} from '@shared/types'
import { DEV_ASSET_NAME, PREVIEW_ASSET_NAME, ENVICON_MARKERS } from '@shared/constants'
import {
  exists,
  readText,
  getPublicDir,
  generateAssets
} from './shared'
import { createRecoveryRecord, saveRecoveryRecord, rollbackFiles, writeAtomic, writeBinaryAtomic } from '../planning/recovery'

// Minimal parse5 node interface used for AST traversal.
interface Parse5Node {
  nodeName: string
  tagName?: string
  attrs?: Array<{ name: string; value: string }>
  childNodes?: Parse5Node[]
  data?: string
  parentNode?: Parse5Node
  value?: string
  namespaceURI?: string
}

export const viteReactAdapter: FrameworkAdapter = {
  id: 'vite-react',
  displayName: 'Vite + React',

  detect(project: ProjectSnapshot): DetectionResult {
    const deps = { ...project.dependencies, ...project.devDependencies }
    const hasViteConfig = ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'].some(
      (file) => project.configFiles.includes(file) || project.directoryStructure.includes(file)
    )
    const hasVite = 'vite' in deps || hasViteConfig
    const hasReact = 'react' in deps

    const warnings: string[] = []
    let confidence: DetectionResult['confidence'] = 'manual'
    if (hasVite && hasReact) {
      confidence = 'high'
    } else if (hasVite || hasReact) {
      confidence = 'multiple'
      warnings.push('Vite + React detection was ambiguous; one of the expected dependencies/config files was missing.')
    }

    const faviconCandidates: FaviconCandidate[] = []
    for (const relPath of [
      'public/favicon.ico',
      'public/favicon.png',
      'public/favicon.svg',
      'public/icon.png',
      'public/icon.svg'
    ]) {
      if (project.directoryStructure.includes(relPath)) {
        const ext = relPath.split('.').pop() || 'unknown'
        faviconCandidates.push({
          path: join(project.rootPath, relPath),
          relativePath: relPath,
          source: 'public directory',
          confidence: 80,
          format: ext as FaviconCandidate['format']
        })
      }
    }

    return {
      frameworkId: 'vite-react',
      displayName: 'Vite + React',
      confidence,
      faviconCandidates,
      faviconSource: faviconCandidates.length > 0 ? faviconCandidates[0].path : null,
      faviconIntegrationFile: 'index.html',
      environmentStrategy: 'Inline script in index.html using Vite environment variables and import.meta.env.MODE',
      warnings
    }
  },

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    const htmlPath = join(project.rootPath, 'index.html')
    const htmlExists = await exists(htmlPath)

    const viteConfigExists = await Promise.all([
      exists(join(project.rootPath, 'vite.config.ts')),
      exists(join(project.rootPath, 'vite.config.js')),
      exists(join(project.rootPath, 'vite.config.mjs'))
    ]).then((results) => results.some(Boolean))

    const existingIcons: string[] = []
    let faviconSource = ''
    let faviconFormat: ProjectIntegration['faviconFormat'] = 'unknown'

    if (htmlExists) {
      const content = await readText(htmlPath)
      const document = parse5.parse(content) as Parse5Node
      const head = findHead(document)
      if (head?.childNodes) {
        for (const node of head.childNodes) {
          if (node.tagName === 'link') {
            const rel = getAttr(node, 'rel') || ''
            if (rel.includes('icon') || rel.includes('shortcut')) {
              const href = getAttr(node, 'href')
              if (href) {
                existingIcons.push(href)
                if (!faviconSource) {
                  faviconSource = href
                  faviconFormat = formatFromHref(href)
                }
              }
            }
          }
        }
      }
    }

    // Fallback to public favicon files when no link tag exists.
    if (!faviconSource) {
      const publicDir = getPublicDir(project.rootPath)
      for (const candidate of [
        { path: join(publicDir, 'favicon.ico'), format: 'ico' as const },
        { path: join(publicDir, 'favicon.png'), format: 'png' as const },
        { path: join(publicDir, 'favicon.svg'), format: 'svg' as const }
      ]) {
        if (await exists(candidate.path)) {
          faviconSource = candidate.path
          faviconFormat = candidate.format
          existingIcons.push(candidate.path)
          break
        }
      }
    }

    return {
      frameworkId: 'vite-react',
      layoutFile: null,
      documentFile: null,
      htmlFile: htmlExists ? htmlPath : null,
      metadataExports: [],
      existingIcons,
      faviconSource,
      faviconFormat,
      needsMigration: false,
      migrationDetails: [
        ...(htmlExists ? [] : ['index.html not found.']),
        ...(viteConfigExists ? [] : ['vite.config.ts/js/mjs not found.'])
      ]
    }
  },

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const htmlPath = join(input.project.rootPath, 'index.html')
    const htmlContent = await readText(htmlPath)
    const { devPath, previewPath } = await generateAssets(input)

    const originalFaviconHref = findOriginalFaviconHrefInHtml(htmlContent)
    const newHtmlContent = buildModifiedHtml(htmlContent, originalFaviconHref)

    const filesToCreate = [
      {
        type: 'create' as const,
        path: devPath,
        relativePath: `public/${DEV_ASSET_NAME}`,
        description: 'Development environment favicon (128x128 PNG)'
      },
      {
        type: 'create' as const,
        path: previewPath,
        relativePath: `public/${PREVIEW_ASSET_NAME}`,
        description: 'Preview/Staging environment favicon (128x128 PNG)'
      }
    ]

    const filesToModify = [
      {
        type: 'modify' as const,
        path: htmlPath,
        relativePath: 'index.html',
        description: 'Insert envicon inline script for environment-specific favicon selection',
        originalContent: htmlContent,
        newContent: newHtmlContent
      }
    ]

    return {
      filesToCreate,
      filesToModify,
      filesToMove: [],
      warnings: [],
      reversible: true,
      diff: `Create ${filesToCreate.map((f) => f.relativePath).join(', ')}
Modify index.html to add envicon inline script`,
      integrationCode: buildInlineScript(originalFaviconHref)
    }
  },

  async apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    const errors: string[] = []
    const createdFiles: string[] = []
    const modifiedFiles: string[] = []

    try {
      const htmlPath = join(input.project.rootPath, 'index.html')
      const htmlContent = await readText(htmlPath)
      const originalFaviconHref = findOriginalFaviconHrefInHtml(htmlContent)
      const newHtmlContent = buildModifiedHtml(htmlContent, originalFaviconHref)

      // Generate assets first so that HTML modification is rolled back if asset generation fails.
      const { devPath, previewPath, devBuffer, previewBuffer } = await generateAssets(input)
      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)
      createdFiles.push(devPath, previewPath)

      await writeAtomic(htmlPath, newHtmlContent)
      modifiedFiles.push(htmlPath)

      const filesToBackup = plan.filesToModify.map((file) => ({
        path: file.path,
        content: file.originalContent || ''
      }))

      const record = await createRecoveryRecord(
        input.project.rootPath,
        'vite-react',
        filesToBackup,
        [],
        [devPath, previewPath],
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
    const htmlPath = join(project.rootPath, 'index.html')

    let parses = false
    let hasMarkers = false
    let hasScript = false

    try {
      const content = await readText(htmlPath)
      const document = parse5.parse(content) as Parse5Node
      parses = true
      const head = findHead(document)
      if (!head) {
        issues.push('No <head> element found in index.html')
      } else {
        hasMarkers = hasMarkerComments(head)
        hasScript = hasEnviconScript(head)
        if (!hasMarkers) {
          issues.push('Envicon marker comments not found in index.html')
        }
        if (!hasScript) {
          issues.push('Envicon favicon selection script not found in index.html')
        }
      }
    } catch (e: any) {
      issues.push(`Failed to parse index.html: ${e.message || String(e)}`)
    }

    return {
      valid: parses && hasMarkers && hasScript,
      issues,
      devFaviconCorrect: parses && hasMarkers && hasScript,
      previewFaviconCorrect: parses && hasMarkers && hasScript,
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

// --- parse5 helpers ---

function findHead(document: Parse5Node): Parse5Node | null {
  for (const child of document.childNodes || []) {
    if (child.tagName === 'html') {
      for (const htmlChild of child.childNodes || []) {
        if (htmlChild.tagName === 'head') {
          return htmlChild
        }
      }
    }
  }
  return null
}

function getAttr(node: Parse5Node, name: string): string | undefined {
  return node.attrs?.find((attr) => attr.name === name)?.value
}

function findOriginalFaviconHrefInHtml(htmlContent: string): string {
  const document = parse5.parse(htmlContent) as Parse5Node
  const head = findHead(document)
  if (!head?.childNodes) return '/favicon.ico'
  for (const node of head.childNodes) {
    if (node.tagName === 'link') {
      const rel = getAttr(node, 'rel') || ''
      if (rel.includes('icon') || rel.includes('shortcut')) {
        const href = getAttr(node, 'href')
        if (href) return href
      }
    }
  }
  return '/favicon.ico'
}

function hasMarkerComments(head: Parse5Node): boolean {
  let hasStart = false
  let hasEnd = false
  for (const node of head.childNodes || []) {
    if (node.nodeName === '#comment') {
      if (node.data === ENVICON_MARKERS.start) hasStart = true
      if (node.data === ENVICON_MARKERS.end) hasEnd = true
    }
  }
  return hasStart && hasEnd
}

function hasEnviconScript(head: Parse5Node): boolean {
  for (const node of head.childNodes || []) {
    if (node.tagName === 'script') {
      const text = getScriptText(node)
      if (text.includes('env-favicon-development.png') || text.includes('env-favicon-preview.png')) {
        return true
      }
    }
  }
  return false
}

function getScriptText(node: Parse5Node): string {
  if (!node.childNodes) return ''
  return node.childNodes
    .filter((child) => child.nodeName === '#text')
    .map((child) => child.value || '')
    .join('')
}

function buildModifiedHtml(htmlContent: string, originalFaviconHref: string): string {
  const document = parse5.parse(htmlContent) as Parse5Node
  const head = findHead(document)
  if (!head) {
    throw new Error('Could not find <head> element in index.html')
  }

  const inlineScript = buildInlineScript(originalFaviconHref)
  const newBlock = `<!-- ${ENVICON_MARKERS.start} -->\n${inlineScript}\n<!-- ${ENVICON_MARKERS.end} -->`
  const fragment = parse5.parseFragment(newBlock) as Parse5Node
  const blockNodes = fragment.childNodes || []

  // Idempotency: remove an existing envicon block if present.
  const startIndex = findCommentIndex(head.childNodes || [], ENVICON_MARKERS.start)
  if (startIndex !== -1) {
    const endIndex = findCommentIndex(head.childNodes || [], ENVICON_MARKERS.end, startIndex + 1)
    if (endIndex !== -1) {
      head.childNodes!.splice(startIndex, endIndex - startIndex + 1)
    }
  }

  // Insert the new block at the end of <head>, which places it before </head>.
  for (const node of blockNodes) {
    (node as any).parentNode = head
    head.childNodes!.push(node as any)
  }

  return parse5.serialize(document as any)
}

function findCommentIndex(nodes: Parse5Node[], marker: string, startIndex = 0): number {
  for (let i = startIndex; i < nodes.length; i++) {
    const node = nodes[i]
    if (node.nodeName === '#comment' && (node.data || '').trim() === marker) {
      return i
    }
  }
  return -1
}

function buildInlineScript(originalFaviconHref: string): string {
  const escapedHref = originalFaviconHref.replace(/'/g, "\\'")
  return `<script>(function(){var e="development";if(typeof import.meta!=="undefined"&&import.meta.env){e=import.meta.env.VITE_APP_ENV||import.meta.env.APP_ENV||import.meta.env.VERCEL_ENV||import.meta.env.MODE||e}if(typeof process!=="undefined"&&process.env){e=process.env.VITE_APP_ENV||process.env.APP_ENV||process.env.VERCEL_ENV||process.env.NODE_ENV||e}var d=document,l=d.querySelector('link[rel="icon"],link[rel="shortcut icon"]');if(!l){l=d.createElement('link');l.rel='icon';d.head.appendChild(l)}var u=e==='production'||e==='prod'?'${escapedHref}':e==='preview'||e==='staging'||e==='test'?'/${PREVIEW_ASSET_NAME}':'/${DEV_ASSET_NAME}';l.href=u})()</script>`
}

function formatFromHref(href: string): FaviconCandidate['format'] {
  const ext = href.toLowerCase().split('.').pop()
  if (ext === 'ico') return 'ico'
  if (ext === 'png') return 'png'
  if (ext === 'svg') return 'svg'
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg'
  return 'unknown'
}
