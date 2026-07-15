import { readFile, readdir, stat, access } from 'fs/promises'
import { join, relative, basename, dirname } from 'path'
import { fileURLToPath } from 'url'
import type {
  ProjectSnapshot,
  FaviconCandidate,
  DetectionResult,
  ConfidenceLevel
} from '@shared/types'
import {
  FAVICON_CANDIDATE_PATHS,
  FRAMEWORK_CONFIG_FILES
} from '@shared/constants'

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function readJson(path: string): Promise<any> {
  try {
    const content = await readFile(path, 'utf-8')
    return JSON.parse(content)
  } catch {
    return null
  }
}

async function getDirectoryStructure(rootPath: string, maxDepth: number = 3): Promise<string[]> {
  const result: string[] = []
  const ignore = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.output', '.svelte-kit', '.cache'])

  async function walk(dir: string, depth: number) {
    if (depth > maxDepth) return
    try {
      const entries = await readdir(dir, { withFileTypes: true })
      for (const entry of entries) {
        if (ignore.has(entry.name)) continue
        const fullPath = join(dir, entry.name)
        const rel = relative(rootPath, fullPath)
        result.push(rel)
        if (entry.isDirectory()) {
          await walk(fullPath, depth + 1)
        }
      }
    } catch {
      // Permission errors, etc.
    }
  }

  await walk(rootPath, 0)
  return result.sort()
}

async function getLockfile(rootPath: string): Promise<string | null> {
  const lockfiles = ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', 'bun.lockb', 'bun.lock']
  for (const lf of lockfiles) {
    if (await exists(join(rootPath, lf))) {
      return lf
    }
  }
  return null
}

async function detectPackageManager(rootPath: string, lockfile: string | null): Promise<string | null> {
  if (lockfile === 'pnpm-lock.yaml') return 'pnpm'
  if (lockfile === 'package-lock.json') return 'npm'
  if (lockfile === 'yarn.lock') return 'yarn'
  if (lockfile === 'bun.lockb' || lockfile === 'bun.lock') return 'bun'
  return null
}

async function checkIsGitRepo(rootPath: string): Promise<boolean> {
  return exists(join(rootPath, '.git'))
}

async function getConfigFiles(rootPath: string): Promise<string[]> {
  const found: string[] = []
  for (const cf of FRAMEWORK_CONFIG_FILES) {
    if (await exists(join(rootPath, cf))) {
      found.push(cf)
    }
  }
  return found
}

function getImageFormat(filePath: string): FaviconCandidate['format'] {
  const ext = filePath.toLowerCase().split('.').pop()
  if (ext === 'ico') return 'ico'
  if (ext === 'png') return 'png'
  if (ext === 'svg') return 'svg'
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg'
  return 'unknown'
}

// Resolve a web URL path (e.g. "/w_logo.svg") to an actual file on disk.
// Next.js App Router serves app/favicon.ico at /favicon.ico, so app dirs are also probed.
async function resolveWebUrl(rootPath: string, webPath: string): Promise<string | null> {
  const cleanHref = webPath.replace(/^\.\//, '').replace(/^\//, '')
  const candidates = [
    join(rootPath, cleanHref),
    join(rootPath, 'public', cleanHref),
    join(rootPath, 'static', cleanHref),
    join(rootPath, 'app', cleanHref),
    join(rootPath, 'src/app', cleanHref),
  ]
  for (const c of candidates) {
    if (await exists(c)) return c
  }
  return null
}

// Sources that represent a favicon actually wired into the app's entry/integration
// file (layout.tsx, index.html, an Astro layout, or _document). These take
// precedence over bare file-system conventions when selecting the source favicon.
const REFERENCE_SOURCES = new Set(['layout-metadata', 'html-link', 'astro-layout', 'document-link'])

function rankFaviconCandidate(candidate: FaviconCandidate): number {
  let score = candidate.confidence
  // A favicon referenced in the framework integration file is the source of truth:
  // it must outrank any favicon merely found on disk by naming convention.
  if (REFERENCE_SOURCES.has(candidate.source)) score += 100
  // Prefer PNG over ICO over SVG for compositing reliability
  if (candidate.format === 'png') score += 5
  if (candidate.format === 'svg') score += 3
  if (candidate.format === 'ico') score += 2
  if (candidate.format === 'jpeg') score += 1
  // Prefer shorter paths (more canonical locations)
  if (candidate.relativePath.startsWith('app/') || candidate.relativePath.startsWith('src/app/')) {
    score += 3
  }
  if (candidate.relativePath.startsWith('public/')) {
    score += 2
  }
  return score
}

export async function createProjectSnapshot(rootPath: string): Promise<ProjectSnapshot> {
  const pkg = await readJson(join(rootPath, 'package.json'))
  const lockfile = await getLockfile(rootPath)
  const packageManager = await detectPackageManager(rootPath, lockfile)
  const directoryStructure = await getDirectoryStructure(rootPath)
  const configFiles = await getConfigFiles(rootPath)
  const isGitRepo = await checkIsGitRepo(rootPath)

  const canonicalPath = rootPath.replace(/\/+$/, '')

  return {
    rootPath,
    canonicalPath,
    displayName: basename(rootPath),
    packageManager,
    hasPackageJson: pkg !== null,
    dependencies: pkg?.dependencies || {},
    devDependencies: pkg?.devDependencies || {},
    lockfile,
    directoryStructure,
    configFiles,
    isGitRepo
  }
}

export async function findFaviconCandidates(rootPath: string): Promise<FaviconCandidate[]> {
  const candidates: FaviconCandidate[] = []

  for (const relPath of FAVICON_CANDIDATE_PATHS) {
    const fullPath = join(rootPath, relPath)
    if (await exists(fullPath)) {
      const format = getImageFormat(relPath)
      let confidence = 50
      // Higher confidence for well-known paths
      if (relPath === 'app/favicon.ico' || relPath === 'src/app/favicon.ico') confidence = 90
      if (relPath === 'app/icon.png' || relPath === 'src/app/icon.png') confidence = 85
      if (relPath === 'public/favicon.ico') confidence = 80
      if (relPath === 'public/favicon.png') confidence = 75
      if (relPath === 'public/favicon.svg') confidence = 70

      candidates.push({
        path: fullPath,
        relativePath: relPath,
        source: 'file-convention',
        confidence,
        format
      })
    }
  }

  // Also check HTML files for link rel="icon" references
  const htmlFiles = ['index.html', 'public/index.html', 'src/index.html']
  for (const htmlRel of htmlFiles) {
    const htmlPath = join(rootPath, htmlRel)
    if (await exists(htmlPath)) {
      try {
        const content = await readFile(htmlPath, 'utf-8')
        const iconMatch = content.match(/<link[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi)
        if (iconMatch) {
          for (const linkTag of iconMatch) {
            const hrefMatch = linkTag.match(/href=["']([^"']+)["']/i)
            if (hrefMatch) {
              const href = hrefMatch[1]
              if (!href.startsWith('http') && !href.startsWith('data:')) {
                const resolved = await resolveWebUrl(rootPath, href)
                if (resolved) {
                  const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '')
                  const format = getImageFormat(cleanHref)
                  const rel = relative(rootPath, resolved)
                  candidates.push({
                    path: resolved,
                    relativePath: rel,
                    source: 'html-link',
                    confidence: 92,
                    format
                  })
                }
              }
            }
          }
        }
      } catch {
        // Ignore parse errors
      }
    }
  }

  // Check Next.js Pages Router _document files for <link rel="icon"> references
  const documentFiles = [
    'pages/_document.tsx', 'pages/_document.jsx',
    'src/pages/_document.tsx', 'src/pages/_document.jsx'
  ]
  for (const docRel of documentFiles) {
    const docPath = join(rootPath, docRel)
    if (await exists(docPath)) {
      try {
        const content = await readFile(docPath, 'utf-8')
        const iconMatch = content.match(/<link[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi)
        if (iconMatch) {
          for (const linkTag of iconMatch) {
            const hrefMatch = linkTag.match(/href=["']([^"']+)["']/i)
            if (hrefMatch) {
              const href = hrefMatch[1]
              if (!href.startsWith('http') && !href.startsWith('data:')) {
                const resolved = await resolveWebUrl(rootPath, href)
                if (resolved) {
                  const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '')
                  const format = getImageFormat(cleanHref)
                  const rel = relative(rootPath, resolved)
                  candidates.push({
                    path: resolved,
                    relativePath: rel,
                    source: 'document-link',
                    confidence: 92,
                    format
                  })
                }
              }
            }
          }
        }
      } catch {
        // Ignore parse errors
      }
    }
  }

  // Check layout files for metadata icons references (Next.js App Router)
  const layoutFiles = [
    'app/layout.tsx', 'app/layout.jsx',
    'src/app/layout.tsx', 'src/app/layout.jsx'
  ]
  for (const layoutRel of layoutFiles) {
    const layoutPath = join(rootPath, layoutRel)
    if (await exists(layoutPath)) {
      try {
        const content = await readFile(layoutPath, 'utf-8')
        // Look for icons metadata: icons: { icon: '/path' } or icons: [{ url: '/path' }]
        // Only match keys that look like favicon references (icon, url inside icons block)
        const iconsBlockMatch = content.match(/icons\s*:\s*\{[\s\S]*?\}/)
        const searchContent = iconsBlockMatch ? iconsBlockMatch[0] : content
        const iconUrlMatches = searchContent.matchAll(/(?:icon|url)\s*:\s*['"`]([^'"`]+)['"`]/gi)
        for (const match of iconUrlMatches) {
          const href = match[1]
          if (!href.startsWith('http') && !href.startsWith('data:')) {
            const resolved = await resolveWebUrl(rootPath, href)
            if (resolved) {
              const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '')
              const format = getImageFormat(cleanHref)
              const rel = relative(rootPath, resolved)
              candidates.push({
                path: resolved,
                relativePath: rel,
                source: 'layout-metadata',
                confidence: 95,
                format
              })
            }
          }
        }
      } catch {
        // Ignore parse errors
      }
    }
  }

  // Check Astro layout files for favicon link references
  try {
    const layoutsDir = join(rootPath, 'src/layouts')
    if (await exists(layoutsDir)) {
      const entries = await readdir(layoutsDir)
      for (const entry of entries) {
        if (entry.endsWith('.astro')) {
          const astroPath = join(layoutsDir, entry)
          const content = await readFile(astroPath, 'utf-8')
          const iconMatch = content.match(/<link[^>]*rel=["'](?:icon|shortcut icon)["'][^>]*>/gi)
          if (iconMatch) {
            for (const linkTag of iconMatch) {
              const hrefMatch = linkTag.match(/href=["']([^"']+)["']/i)
              if (hrefMatch) {
                const href = hrefMatch[1]
                if (!href.startsWith('http') && !href.startsWith('data:')) {
                  const resolved = await resolveWebUrl(rootPath, href)
                  if (resolved) {
                    const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '')
                    const format = getImageFormat(cleanHref)
                    const rel = relative(rootPath, resolved)
                    candidates.push({
                      path: resolved,
                      relativePath: rel,
                      source: 'astro-layout',
                      confidence: 92,
                      format
                    })
                  }
                }
              }
            }
          }
        }
      }
    }
  } catch {
    // Ignore errors
  }

  // Deduplicate by path (keep highest confidence)
  const seen = new Map<string, FaviconCandidate>()
  for (const c of candidates) {
    const existing = seen.get(c.path)
    if (!existing || c.confidence > existing.confidence) {
      seen.set(c.path, c)
    }
  }

  // Sort by ranked score
  return Array.from(seen.values()).sort((a, b) => rankFaviconCandidate(b) - rankFaviconCandidate(a))
}

export function getConfidenceLevel(candidates: FaviconCandidate[]): ConfidenceLevel {
  if (candidates.length === 0) return 'manual'
  if (candidates.length === 1) return 'high'
  const top = candidates[0]
  const second = candidates[1]
  if (top.confidence - second.confidence >= 15) return 'high'
  return 'multiple'
}

export function detectFramework(snapshot: ProjectSnapshot): {
  frameworkId: string
  displayName: string
  confidence: ConfidenceLevel
  environmentStrategy: string
  warnings: string[]
} {
  const deps = { ...snapshot.dependencies, ...snapshot.devDependencies }
  const configFiles = snapshot.configFiles
  const structure = snapshot.directoryStructure
  const warnings: string[] = []

  // Next.js App Router
  const hasNext = 'next' in deps || configFiles.some((f) => f.startsWith('next.config'))
  const hasAppRouter = structure.some((s) =>
    s === 'app/layout.tsx' ||
    s === 'app/layout.jsx' ||
    s === 'src/app/layout.tsx' ||
    s === 'src/app/layout.jsx'
  )
  const hasPagesRouter = structure.some((s) =>
    s === 'pages/_document.tsx' ||
    s === 'pages/_document.jsx' ||
    s === 'src/pages/_document.tsx' ||
    s === 'src/pages/_document.jsx'
  )

  if (hasNext && hasAppRouter) {
    return {
      frameworkId: 'next-app-router',
      displayName: 'Next.js (App Router)',
      confidence: 'high',
      environmentStrategy: 'Metadata export with environment-aware icon selection',
      warnings
    }
  }

  if (hasNext && hasPagesRouter) {
    return {
      frameworkId: 'next-pages-router',
      displayName: 'Next.js (Pages Router)',
      confidence: 'high',
      environmentStrategy: 'Document-level link tag with environment-aware href',
      warnings
    }
  }

  if (hasNext) {
    // Next.js but can't determine router type
    warnings.push('Next.js detected but router type could not be determined. Will attempt App Router.')
    return {
      frameworkId: 'next-app-router',
      displayName: 'Next.js (App Router, inferred)',
      confidence: 'multiple',
      environmentStrategy: 'Metadata export with environment-aware icon selection',
      warnings
    }
  }

  // Vite React
  const hasVite = 'vite' in deps || configFiles.some((f) => f.startsWith('vite.config'))
  const hasReact = 'react' in deps
  if (hasVite && hasReact) {
    return {
      frameworkId: 'vite-react',
      displayName: 'Vite + React',
      confidence: 'high',
      environmentStrategy: 'Build-time environment selection via import.meta.env',
      warnings
    }
  }

  if (hasVite) {
    return {
      frameworkId: 'vite-react',
      displayName: 'Vite',
      confidence: 'high',
      environmentStrategy: 'Build-time environment selection via import.meta.env',
      warnings
    }
  }

  // Astro
  const hasAstro = 'astro' in deps || configFiles.some((f) => f.startsWith('astro.config'))
  if (hasAstro) {
    return {
      frameworkId: 'astro',
      displayName: 'Astro',
      confidence: 'high',
      environmentStrategy: 'Layout-level environment-aware favicon link',
      warnings
    }
  }

  // Plain HTML
  const hasHtml = structure.includes('index.html') || structure.includes('public/index.html')
  if (hasHtml && !hasNext && !hasVite && !hasAstro) {
    return {
      frameworkId: 'plain-html',
      displayName: 'Plain HTML',
      confidence: 'high',
      environmentStrategy: 'Inline script with hostname-based environment detection',
      warnings: ['Hostname-based detection is a fallback and is less reliable than build-time environment variables.']
    }
  }

  // Unsupported
  warnings.push('This project does not match any supported framework. You can still generate favicon assets.')
  return {
    frameworkId: 'unsupported',
    displayName: 'Unsupported or unknown',
    confidence: 'manual',
    environmentStrategy: 'Manual integration required',
    warnings
  }
}

export async function analyzeProject(rootPath: string): Promise<DetectionResult> {
  const snapshot = await createProjectSnapshot(rootPath)
  const framework = detectFramework(snapshot)
  const faviconCandidates = await findFaviconCandidates(rootPath)
  const confidence = getConfidenceLevel(faviconCandidates)

  let faviconSource: string | null = null
  let faviconIntegrationFile: string | null = null

  if (faviconCandidates.length > 0) {
    faviconSource = faviconCandidates[0].path
  }

  // Determine integration file based on framework
  switch (framework.frameworkId) {
    case 'next-app-router':
      for (const f of ['src/app/layout.tsx', 'src/app/layout.jsx', 'app/layout.tsx', 'app/layout.jsx']) {
        if (snapshot.directoryStructure.includes(f)) {
          faviconIntegrationFile = join(rootPath, f)
          break
        }
      }
      break
    case 'next-pages-router':
      for (const f of ['src/pages/_document.tsx', 'src/pages/_document.jsx', 'pages/_document.tsx', 'pages/_document.jsx']) {
        if (snapshot.directoryStructure.includes(f)) {
          faviconIntegrationFile = join(rootPath, f)
          break
        }
      }
      break
    case 'vite-react':
      faviconIntegrationFile = join(rootPath, 'index.html')
      break
    case 'astro':
      for (const s of snapshot.directoryStructure) {
        if (s.startsWith('src/layouts/') && (s.endsWith('.astro'))) {
          faviconIntegrationFile = join(rootPath, s)
          break
        }
      }
      break
    case 'plain-html':
      faviconIntegrationFile = join(rootPath, 'index.html')
      break
  }

  return {
    frameworkId: framework.frameworkId,
    displayName: framework.displayName,
    confidence: framework.confidence === 'manual' || confidence === 'manual' ? 'manual' : framework.confidence,
    faviconCandidates,
    faviconSource,
    faviconIntegrationFile,
    environmentStrategy: framework.environmentStrategy,
    warnings: [...framework.warnings, ...(faviconCandidates.length === 0 ? ['No favicon found. You can choose an image manually.'] : [])]
  }
}
