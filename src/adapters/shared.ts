import { readFile, writeFile, access, rename, mkdir, unlink, stat } from 'fs/promises'
import { join, dirname, basename, relative } from 'path'
import { Project, SourceFile, SyntaxKind } from 'ts-morph'
import * as parse5 from 'parse5'
import { hashContent, hashFile, writeAtomic, writeBinaryAtomic } from '../planning/recovery'
import { generateFavicon } from '../image/generator'
import { DEV_ASSET_NAME, PREVIEW_ASSET_NAME, ENVICON_MARKERS, ASSET_SIZE } from '@shared/constants'
import type {
  ChangePlan,
  FileChange,
  ApplyInput,
  ApplyResult,
  ProjectIntegration,
  ProjectSnapshot,
  DetectionResult
} from '@shared/types'

export async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function readText(path: string): Promise<string> {
  return readFile(path, 'utf-8')
}

export function getPublicDir(rootPath: string): string {
  return join(rootPath, 'public')
}

export async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true })
}

export interface GeneratedAssets {
  devPath: string
  previewPath: string
  devBuffer: Buffer
  previewBuffer: Buffer
}

export async function generateAssets(
  input: ApplyInput
): Promise<GeneratedAssets> {
  const publicDir = getPublicDir(input.project.rootPath)
  const devPath = join(publicDir, DEV_ASSET_NAME)
  const previewPath = join(publicDir, PREVIEW_ASSET_NAME)

  const devLabelChar = input.customization.showLabel ? 'D' : undefined
  const previewLabelChar = input.customization.showLabel ? 'P' : undefined

  const devBuffer = await generateFavicon({
    sourcePath: input.faviconSourcePath,
    outputDir: publicDir,
    outputFileName: DEV_ASSET_NAME,
    color: input.devColor,
    customization: input.customization,
    labelChar: devLabelChar,
    size: ASSET_SIZE
  })

  const previewBuffer = await generateFavicon({
    sourcePath: input.faviconSourcePath,
    outputDir: publicDir,
    outputFileName: PREVIEW_ASSET_NAME,
    color: input.previewColor,
    customization: input.customization,
    labelChar: previewLabelChar,
    size: ASSET_SIZE
  })

  return { devPath, previewPath, devBuffer, previewBuffer }
}

export function createEnvResolutionCode(format: 'next-metadata' | 'html-inline' | 'astro' | 'generic', originalFaviconUrl?: string): string {
  const marker = `// ${ENVICON_MARKERS.start}`
  const prodUrl = originalFaviconUrl || '/favicon.ico'

  if (format === 'next-metadata') {
    return `${marker}
const _enviconEnv = process.env.APP_ENV || process.env.VERCEL_TARGET_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV || 'development';
const _enviconIcon = _enviconEnv === 'production' || _enviconEnv === 'prod'
  ? { url: '${prodUrl}' }
  : _enviconEnv === 'preview' || _enviconEnv === 'staging' || _enviconEnv === 'test'
    ? { url: '/${PREVIEW_ASSET_NAME}' }
    : { url: '/${DEV_ASSET_NAME}' };
// ${ENVICON_MARKERS.end}`
  }

  if (format === 'html-inline') {
    return `<!-- ${ENVICON_MARKERS.start} -->
<script>(function(){var e=typeof import.meta!=="undefined"&&import.meta.env?import.meta.env.MODE:"development";if(typeof process!=="undefined"&&process.env){e=process.env.APP_ENV||process.env.VERCEL_TARGET_ENV||process.env.VERCEL_ENV||process.env.NODE_ENV||e}var d=document,l=d.querySelector('link[rel="icon"],link[rel="shortcut icon"]');if(!l){l=d.createElement('link');l.rel='icon';d.head.appendChild(l)}var u=e==='production'||e==='prod'?'${prodUrl}':e==='preview'||e==='staging'||e==='test'?'/${PREVIEW_ASSET_NAME}':'/${DEV_ASSET_NAME}';l.href=u})()</script>
<!-- ${ENVICON_MARKERS.end} -->`
  }

  if (format === 'astro') {
    return `---
// ${ENVICON_MARKERS.start}
const _enviconEnv = import.meta.env.APP_ENV || import.meta.env.VERCEL_TARGET_ENV || import.meta.env.VERCEL_ENV || import.meta.env.MODE || 'development';
const _enviconIcon = _enviconEnv === 'production' || _enviconEnv === 'prod'
  ? '${prodUrl}'
  : _enviconEnv === 'preview' || _enviconEnv === 'staging' || _enviconEnv === 'test'
    ? '/${PREVIEW_ASSET_NAME}'
    : '/${DEV_ASSET_NAME}';
// ${ENVICON_MARKERS.end}
---`
  }

  // generic
  return `${marker}
const _enviconEnv = process.env.APP_ENV || process.env.VERCEL_TARGET_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV || 'development';
const _enviconIcon = _enviconEnv === 'production' || _enviconEnv === 'prod'
  ? '${prodUrl}'
  : _enviconEnv === 'preview' || _enviconEnv === 'staging' || _enviconEnv === 'test'
    ? '/${PREVIEW_ASSET_NAME}'
    : '/${DEV_ASSET_NAME}';
// ${ENVICON_MARKERS.end}`
}

export function getOriginalFaviconUrl(faviconSourcePath: string, rootPath: string, frameworkId?: string): string {
  const rel = relative(rootPath, faviconSourcePath)

  // Next.js file conventions: app/favicon.ico -> /favicon.ico, app/icon.png -> /icon.png
  if (rel.startsWith('app/') || rel.startsWith('src/app/')) {
    const filename = basename(rel)
    return '/' + filename
  }

  // Files in public/ -> /filename
  if (rel.startsWith('public/')) {
    return '/' + rel.slice('public/'.length)
  }

  // Files in static/ -> /filename (some frameworks)
  if (rel.startsWith('static/')) {
    return '/' + rel.slice('static/'.length)
  }

  // Default: use /favicon.ico
  return '/favicon.ico'
}

export function hasEnviconMarker(content: string): boolean {
  return content.includes(ENVICON_MARKERS.start) && content.includes(ENVICON_MARKERS.end)
}

export function extractEnviconBlock(content: string): { before: string; block: string; after: string } | null {
  const startMarker = `// ${ENVICON_MARKERS.start}`
  const endMarker = `// ${ENVICON_MARKERS.end}`
  const startIdx = content.indexOf(startMarker)
  if (startIdx === -1) return null
  const endIdx = content.indexOf(endMarker, startIdx)
  if (endIdx === -1) return null
  const endOfLine = content.indexOf('\n', endIdx)
  const actualEnd = endOfLine === -1 ? content.length : endOfLine + 1
  return {
    before: content.slice(0, startIdx),
    block: content.slice(startIdx, actualEnd),
    after: content.slice(actualEnd)
  }
}

export function replaceEnviconBlock(content: string, newBlock: string): string {
  const parts = extractEnviconBlock(content)
  if (!parts) return content
  return parts.before + newBlock + '\n' + parts.after
}

export function extractHtmlEnviconBlock(content: string): { before: string; block: string; after: string } | null {
  const startMarker = `<!-- ${ENVICON_MARKERS.start} -->`
  const endMarker = `<!-- ${ENVICON_MARKERS.end} -->`
  const startIdx = content.indexOf(startMarker)
  if (startIdx === -1) return null
  const endIdx = content.indexOf(endMarker, startIdx)
  if (endIdx === -1) return null
  const actualEnd = endIdx + endMarker.length
  return {
    before: content.slice(0, startIdx),
    block: content.slice(startIdx, actualEnd),
    after: content.slice(actualEnd)
  }
}

export function replaceHtmlEnviconBlock(content: string, newBlock: string): string {
  const parts = extractHtmlEnviconBlock(content)
  if (!parts) return content
  return parts.before + newBlock + '\n' + parts.after
}

export function hasHtmlEnviconMarker(content: string): boolean {
  return content.includes(`<!-- ${ENVICON_MARKERS.start} -->`) && content.includes(`<!-- ${ENVICON_MARKERS.end} -->`)
}

// Create a ts-morph project for AST manipulation
export function createTsMorphProject(rootPath: string): Project {
  return new Project({
    tsConfigFilePath: undefined,
    useInMemoryFileSystem: false,
    compilerOptions: {
      allowJs: true,
      jsx: 2, // React
      target: 99, // ESNext
      module: 99, // ESNext
      moduleResolution: 99, // Bundler
    },
    skipFileDependencyResolution: true,
  })
}

export function addOrGetSourceFile(project: Project, filePath: string): SourceFile {
  const existing = project.getSourceFile(filePath)
  if (existing) return existing
  return project.addSourceFileAtPath(filePath)
}
