import { join, dirname, relative } from 'path'
import { existsSync } from 'fs'
import * as parse5 from 'parse5'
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
  RevertResult
} from '@shared/types'
import {
  DEV_ASSET_NAME,
  PREVIEW_ASSET_NAME,
  ENVICON_MARKERS,
  FAVICON_CANDIDATE_PATHS,
  FRAMEWORK_CONFIG_FILES
} from '@shared/constants'
import {
  exists,
  readText,
  getPublicDir,
  ensureDir,
  generateAssets
} from './shared'
import {
  createRecoveryRecord,
  saveRecoveryRecord,
  writeAtomic,
  writeBinaryAtomic,
  rollbackFiles
} from '../planning/recovery'

const START_COMMENT = `<!-- ${ENVICON_MARKERS.start} -->`
const END_COMMENT = `<!-- ${ENVICON_MARKERS.end} -->`

const HOSTNAME_DETECTION_SCRIPT = `(function(){
  var env = 'production';
  if (typeof process !== 'undefined' && process.env) {
    env = process.env.APP_ENV || process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV || process.env.NODE_ENV || env;
  }
  env = (env || '').toString().toLowerCase();
  if (
    env !== 'development' && env !== 'dev' && env !== 'local' && env !== 'test' &&
    env !== 'preview' && env !== 'staging' &&
    env !== 'production' && env !== 'prod'
  ) {
    var host = (typeof location !== 'undefined' ? location.hostname : '').toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      env = 'development';
    } else if (
      host !== 'vercel.app' && (
        host.slice(-12) === '.vercel.app' ||
        host.indexOf('preview') !== -1 ||
        host.indexOf('staging') !== -1
      )
    ) {
      env = 'preview';
    } else {
      env = 'production';
    }
  }
  var link = document.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    if (document.head) document.head.appendChild(link);
    link.href = '/favicon.ico';
  }
  if (env === 'development' || env === 'dev' || env === 'local' || env === 'test') {
    link.href = '/${DEV_ASSET_NAME}';
  } else if (env === 'preview' || env === 'staging') {
    link.href = '/${PREVIEW_ASSET_NAME}';
  }
})();`

function findIndexHtmlPath(project: ProjectSnapshot): string | null {
  const rootIndex = join(project.rootPath, 'index.html')
  const publicIndex = join(project.rootPath, 'public', 'index.html')
  if (existsSync(rootIndex)) return rootIndex
  if (existsSync(publicIndex)) return publicIndex
  return null
}

async function findIndexHtmlPathAsync(project: ProjectSnapshot): Promise<string | null> {
  const rootIndex = join(project.rootPath, 'index.html')
  const publicIndex = join(project.rootPath, 'public', 'index.html')
  if (await exists(rootIndex)) return rootIndex
  if (await exists(publicIndex)) return publicIndex
  return null
}

async function determineAssetDirectory(project: ProjectSnapshot): Promise<string> {
  const publicDir = getPublicDir(project.rootPath)
  if (await exists(publicDir)) {
    return publicDir
  }
  const indexHtml = await findIndexHtmlPathAsync(project)
  if (indexHtml) {
    return dirname(indexHtml)
  }
  return publicDir
}

async function getAssetPaths(input: ApplyInput): Promise<{ devPath: string; previewPath: string; assetDir: string }> {
  const assetDir = await determineAssetDirectory(input.project)
  return {
    devPath: join(assetDir, DEV_ASSET_NAME),
    previewPath: join(assetDir, PREVIEW_ASSET_NAME),
    assetDir
  }
}

function collectExistingFaviconPaths(project: ProjectSnapshot): string[] {
  const existing: string[] = []
  for (const candidate of FAVICON_CANDIDATE_PATHS) {
    const fullPath = join(project.rootPath, candidate)
    if (existsSync(fullPath)) {
      existing.push(fullPath)
    }
  }
  return existing
}

function hasFrameworkConfig(project: ProjectSnapshot): boolean {
  return project.configFiles.some((file) =>
    FRAMEWORK_CONFIG_FILES.some((frameworkFile) => file.endsWith(frameworkFile))
  )
}

function findHeadNode(node: any): any {
  if (node.nodeName === 'head') {
    return node
  }
  if (node.childNodes && Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) {
      const found = findHeadNode(child)
      if (found) return found
    }
  }
  return null
}

function findMarkerIndices(head: any, treeAdapter: any): { startIndex: number; endIndex: number } {
  const children = treeAdapter.getChildNodes(head)
  let startIndex = -1
  let endIndex = -1
  for (let i = 0; i < children.length; i++) {
    const child = children[i]
    if (child.nodeName === '#comment') {
      const content = (treeAdapter.getCommentNodeContent(child) || '').trim()
      if (content === ENVICON_MARKERS.start) {
        startIndex = i
      } else if (content === ENVICON_MARKERS.end) {
        endIndex = i
      }
    }
  }
  return { startIndex, endIndex }
}

function createEnviconBlockNodes(treeAdapter: any, scriptContent: string): any[] {
  const startComment = treeAdapter.createCommentNode(ENVICON_MARKERS.start)
  const scriptEl = treeAdapter.createElement('script', 'http://www.w3.org/1999/xhtml', [])
  const scriptText = treeAdapter.createTextNode(scriptContent)
  treeAdapter.appendChild(scriptEl, scriptText)
  const endComment = treeAdapter.createCommentNode(ENVICON_MARKERS.end)
  return [startComment, scriptEl, endComment]
}

function insertEnviconBlock(head: any, treeAdapter: any, nodes: any[], startIndex: number): void {
  const children = treeAdapter.getChildNodes(head)
  if (startIndex >= 0 && startIndex < children.length) {
    const referenceNode = children[startIndex]
    // Insert in forward order before the reference node so the final order is correct.
    for (const node of nodes) {
      treeAdapter.insertBefore(head, node, referenceNode)
    }
  } else {
    for (const node of nodes) {
      treeAdapter.appendChild(head, node)
    }
  }
}

function removeEnviconBlock(head: any, treeAdapter: any, startIndex: number, endIndex: number): void {
  const children = treeAdapter.getChildNodes(head)
  for (let i = endIndex; i >= startIndex; i--) {
    treeAdapter.detachNode(children[i])
  }
}

async function modifyIndexHtml(htmlPath: string, scriptContent: string): Promise<string> {
  const html = await readText(htmlPath)
  const document = parse5.parse(html)
  const treeAdapter = parse5.defaultTreeAdapter
  const head = findHeadNode(document)
  if (!head) {
    throw new Error(`No <head> element found in ${htmlPath}`)
  }

  const newBlockNodes = createEnviconBlockNodes(treeAdapter, scriptContent)
  const { startIndex, endIndex } = findMarkerIndices(head, treeAdapter)

  if (startIndex !== -1 && endIndex !== -1 && startIndex <= endIndex) {
    removeEnviconBlock(head, treeAdapter, startIndex, endIndex)
    insertEnviconBlock(head, treeAdapter, newBlockNodes, startIndex)
  } else {
    insertEnviconBlock(head, treeAdapter, newBlockNodes, -1)
  }

  return parse5.serialize(document)
}

function buildIntegrationCode(scriptContent: string): string {
  return `${START_COMMENT}\n<script>${scriptContent}</script>\n${END_COMMENT}`
}

function getRelativePathDescription(rootPath: string, filePath: string): string {
  return relative(rootPath, filePath) || filePath
}

export const plainHtmlAdapter: FrameworkAdapter = {
  id: 'plain-html',
  displayName: 'Plain HTML',

  detect(project: ProjectSnapshot): DetectionResult {
    const indexHtml = findIndexHtmlPath(project)
    const existingFavicons = collectExistingFaviconPaths(project)
    const frameworkDetected = hasFrameworkConfig(project)

    if (!indexHtml || frameworkDetected) {
      return {
        frameworkId: 'plain-html',
        displayName: 'Plain HTML',
        confidence: 'manual',
        faviconCandidates: [],
        faviconSource: null,
        faviconIntegrationFile: null,
        environmentStrategy: 'Hostname-based detection via inline script',
        warnings: frameworkDetected
          ? ['A framework-specific configuration file was detected. Plain HTML integration is a fallback.']
          : []
      }
    }

    const faviconSource = existingFavicons[0] || null
    const faviconCandidates: any[] = existingFavicons.map((path) => ({
      path,
      relativePath: relative(project.rootPath, path),
      source: 'filesystem',
      confidence: 0.8,
      format: inferFaviconFormat(path)
    }))

    return {
      frameworkId: 'plain-html',
      displayName: 'Plain HTML',
      confidence: 'high',
      faviconCandidates,
      faviconSource,
      faviconIntegrationFile: indexHtml,
      environmentStrategy: 'Hostname-based detection via inline script in index.html',
      warnings: [
        'Hostname-based environment detection is a fallback and less reliable than build-time environment variables.',
        'If you inject build-time variables such as APP_ENV or VERCEL_ENV, the inline script will prefer them over hostname detection.'
      ]
    }
  },

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    const indexHtml = await findIndexHtmlPathAsync(project)
    const existingFavicons: string[] = []
    const migrationDetails: string[] = []
    let faviconSource = ''
    let faviconFormat = 'unknown'
    let htmlFile: string | null = null

    if (indexHtml) {
      htmlFile = indexHtml
      const content = await readText(indexHtml)
      const document = parse5.parse(content)
      const head = findHeadNode(document)
      if (head) {
        const treeAdapter = parse5.defaultTreeAdapter
        const children = treeAdapter.getChildNodes(head)
        for (const child of children) {
          if (child.nodeName === 'link') {
            const attrs = treeAdapter.getAttrList(child)
            const rel = getAttrValue(attrs, 'rel')
            if (rel && (rel.includes('icon') || rel.includes('shortcut'))) {
              const href = getAttrValue(attrs, 'href')
              if (href) {
                existingFavicons.push(href)
                const resolvedPath = resolveHrefPath(project.rootPath, indexHtml, href)
                if (resolvedPath && existsSync(resolvedPath)) {
                  faviconSource = resolvedPath
                  faviconFormat = inferFaviconFormat(resolvedPath)
                }
                if (href.includes('/')) {
                  const dir = dirname(href)
                  if (dir && dir !== '.' && dir !== '/') {
                    migrationDetails.push(`Existing favicon is referenced from a subdirectory: ${href}`)
                  }
                }
              }
            }
          }
        }
      }
    }

    if (!faviconSource) {
      const candidates = collectExistingFaviconPaths(project)
      if (candidates.length > 0) {
        faviconSource = candidates[0]
        faviconFormat = inferFaviconFormat(faviconSource)
      }
    }

    return {
      frameworkId: 'plain-html',
      layoutFile: null,
      documentFile: null,
      htmlFile,
      metadataExports: [],
      existingIcons: existingFavicons,
      faviconSource,
      faviconFormat,
      needsMigration: false,
      migrationDetails
    }
  },

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const { devPath, previewPath, assetDir } = await getAssetPaths(input)
    const indexHtml = await findIndexHtmlPathAsync(input.project)
    if (!indexHtml) {
      throw new Error('No index.html found in project root or public directory')
    }

    const assetDirDescription = getRelativePathDescription(input.project.rootPath, assetDir)
    const integrationCode = buildIntegrationCode(HOSTNAME_DETECTION_SCRIPT)

    const filesToCreate: FileChange[] = [
      {
        type: 'create',
        path: devPath,
        relativePath: relative(input.project.rootPath, devPath),
        description: `Development environment favicon (128x128 PNG) in ${assetDirDescription}`
      },
      {
        type: 'create',
        path: previewPath,
        relativePath: relative(input.project.rootPath, previewPath),
        description: `Preview/Staging environment favicon (128x128 PNG) in ${assetDirDescription}`
      }
    ]

    const originalHtml = await readText(indexHtml)
    const newHtml = await modifyIndexHtml(indexHtml, HOSTNAME_DETECTION_SCRIPT)

    const filesToModify: FileChange[] = [
      {
        type: 'modify',
        path: indexHtml,
        relativePath: relative(input.project.rootPath, indexHtml),
        description: 'Insert inline environment detection script before </head>',
        originalContent: originalHtml,
        newContent: newHtml
      }
    ]

    const warnings: string[] = [
      'Hostname-based environment detection is a fallback and less reliable than build-time environment variables such as APP_ENV or VERCEL_ENV.',
      'The inline script assumes the generated favicon assets are served from the site root (e.g. /env-favicon-development.png).',
      'Build-time environment variables (APP_ENV, VERCEL_ENV, VERCEL_TARGET_ENV, NODE_ENV) are preferred when available.'
    ]

    const diff = [
      `Create: ${filesToCreate[0].relativePath}`,
      `Create: ${filesToCreate[1].relativePath}`,
      `Modify: ${filesToModify[0].relativePath}`,
      '',
      'Added inline script block:',
      integrationCode
    ].join('\n')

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

  async apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    const createdFiles: string[] = []
    const modifiedFiles: string[] = []
    const errors: string[] = []

    try {
      const { devPath, previewPath } = await getAssetPaths(input)
      const indexHtml = await findIndexHtmlPathAsync(input.project)
      if (!indexHtml) {
        throw new Error('No index.html found in project root or public directory')
      }

      const { devBuffer, previewBuffer } = await generateAssets(input)

      await ensureDir(dirname(devPath))
      await ensureDir(dirname(previewPath))
      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)
      createdFiles.push(devPath, previewPath)

      const originalHtml = await readText(indexHtml)
      const newHtml = await modifyIndexHtml(indexHtml, HOSTNAME_DETECTION_SCRIPT)
      await writeAtomic(indexHtml, newHtml)
      modifiedFiles.push(indexHtml)

      const filesToBackup = [{ path: indexHtml, content: originalHtml }]
      const record = await createRecoveryRecord(
        input.project.rootPath,
        'plain-html',
        filesToBackup,
        [],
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
    const indexHtml = await findIndexHtmlPathAsync(project)
    if (!indexHtml) {
      return {
        valid: false,
        issues: ['No index.html found in project root or public directory'],
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    const content = await readText(indexHtml)
    let parsed: any
    try {
      parsed = parse5.parse(content)
    } catch (e: any) {
      return {
        valid: false,
        issues: [`Failed to parse index.html: ${e.message || String(e)}`],
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    const head = findHeadNode(parsed)
    if (!head) {
      return {
        valid: false,
        issues: ['No <head> element found in index.html'],
        devFaviconCorrect: false,
        previewFaviconCorrect: false,
        productionFaviconCorrect: false
      }
    }

    const treeAdapter = parse5.defaultTreeAdapter
    const children = treeAdapter.getChildNodes(head)
    let startFound = false
    let endFound = false
    let scriptFound = false

    for (const child of children) {
      if (treeAdapter.isCommentNode(child)) {
        const commentContent = (treeAdapter.getCommentNodeContent(child) || '').trim()
        if (commentContent === ENVICON_MARKERS.start) {
          startFound = true
        } else if (commentContent === ENVICON_MARKERS.end) {
          endFound = true
        }
      } else if (treeAdapter.isElementNode(child) && child.nodeName === 'script') {
        const scriptChildren = treeAdapter.getChildNodes(child)
        for (const scriptChild of scriptChildren) {
          if (treeAdapter.isTextNode(scriptChild)) {
            const text = treeAdapter.getTextNodeContent(scriptChild)
            if (text && text.includes('env-favicon-development')) {
              scriptFound = true
            }
          }
        }
      }
    }

    const issues: string[] = []
    if (!startFound) issues.push('Missing envicon:start marker comment')
    if (!endFound) issues.push('Missing envicon:end marker comment')
    if (!scriptFound) issues.push('Missing envicon environment detection script')

    const { devPath, previewPath } = await getAssetPaths({
      project,
      integration: {} as any,
      detection: {} as any,
      devColor: '',
      previewColor: '',
      customization: {} as any,
      faviconSourcePath: ''
    })

    const devExists = await exists(devPath)
    const previewExists = await exists(previewPath)

    if (!devExists) issues.push(`Development favicon not found at ${devPath}`)
    if (!previewExists) issues.push(`Preview favicon not found at ${previewPath}`)

    return {
      valid: issues.length === 0,
      issues,
      devFaviconCorrect: startFound && endFound && scriptFound && devExists,
      previewFaviconCorrect: startFound && endFound && scriptFound && previewExists,
      productionFaviconCorrect: startFound && endFound && scriptFound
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

function inferFaviconFormat(path: string): 'ico' | 'png' | 'svg' | 'jpeg' | 'unknown' {
  const lower = path.toLowerCase()
  if (lower.endsWith('.ico')) return 'ico'
  if (lower.endsWith('.png')) return 'png'
  if (lower.endsWith('.svg')) return 'svg'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpeg'
  return 'unknown'
}

function getAttrValue(attrs: any[], name: string): string | null {
  for (const attr of attrs) {
    if (attr.name === name) return attr.value
  }
  return null
}

function resolveHrefPath(rootPath: string, htmlPath: string, href: string): string | null {
  if (!href) return null
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('data:') || href.startsWith('//')) {
    return null
  }
  if (href.startsWith('/')) {
    return join(rootPath, href)
  }
  return join(dirname(htmlPath), href)
}
