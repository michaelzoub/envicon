import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdir, writeFile, rm } from 'fs/promises'
import { join } from 'path'
import {
  analyzeProject,
  createProjectSnapshot,
  detectFramework,
  findFaviconCandidates,
  getConfidenceLevel
} from '../../src/main/project/detector'
import type { FaviconCandidate } from '../../src/shared/types'
import { getFixturePath } from '../helpers/fixture'

describe('detectFramework across fixtures', () => {
  it('detects next-app-router', async () => {
    const snapshot = await createProjectSnapshot(getFixturePath('next-app-router'))
    expect(detectFramework(snapshot).frameworkId).toBe('next-app-router')
  })

  it('detects next-pages-router', async () => {
    const snapshot = await createProjectSnapshot(getFixturePath('next-pages-router'))
    expect(detectFramework(snapshot).frameworkId).toBe('next-pages-router')
  })

  it('detects vite-react', async () => {
    const snapshot = await createProjectSnapshot(getFixturePath('vite-react'))
    expect(detectFramework(snapshot).frameworkId).toBe('vite-react')
  })

  it('detects astro', async () => {
    const snapshot = await createProjectSnapshot(getFixturePath('astro'))
    expect(detectFramework(snapshot).frameworkId).toBe('astro')
  })

  it('detects plain-html', async () => {
    const snapshot = await createProjectSnapshot(getFixturePath('plain-html'))
    expect(detectFramework(snapshot).frameworkId).toBe('plain-html')
  })
})

describe('findFaviconCandidates', () => {
  it('finds favicons in the next-app-router fixture', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('next-app-router'))
    expect(candidates.length).toBeGreaterThan(0)
    expect(candidates.some((c) => c.relativePath.endsWith('favicon.ico') || c.relativePath.endsWith('favicon.png'))).toBe(true)
  })

  it('finds favicons in the plain-html fixture', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('plain-html'))
    expect(candidates.length).toBeGreaterThan(0)
    expect(candidates.some((c) => c.relativePath.includes('favicon'))).toBe(true)
  })

  it('returns candidates sorted so the top has the highest rank', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('vite-react'))
    expect(candidates.length).toBeGreaterThan(0)
    expect(candidates[0].confidence).toBeGreaterThanOrEqual(candidates[candidates.length - 1].confidence)
  })
})

describe('favicon selection is based on the framework reference', () => {
  it('next-app-router: picks the favicon referenced in layout.tsx metadata', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('next-app-router'))
    expect(candidates[0].source).toBe('layout-metadata')
    expect(candidates[0].relativePath).toContain('favicon.ico')
  })

  it('vite-react: picks the favicon referenced in index.html', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('vite-react'))
    expect(candidates[0].source).toBe('html-link')
  })

  it('plain-html: picks the favicon referenced in index.html', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('plain-html'))
    expect(candidates[0].source).toBe('html-link')
  })

  it('astro: picks the favicon referenced in the layout', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('astro'))
    expect(candidates[0].source).toBe('astro-layout')
  })

  it('next-pages-router: picks the favicon referenced in _document', async () => {
    const candidates = await findFaviconCandidates(getFixturePath('next-pages-router'))
    expect(candidates[0].source).toBe('document-link')
  })

  it('analyzeProject uses the referenced favicon as the source', async () => {
    const result = await analyzeProject(getFixturePath('vite-react'))
    const top = result.faviconCandidates[0]
    expect(result.faviconSource).toBe(top.path)
    expect(top.source).toBe('html-link')
  })
})

describe('getConfidenceLevel', () => {
  const make = (confidence: number): FaviconCandidate => ({
    path: '/x',
    relativePath: 'x',
    source: 'file-convention',
    confidence,
    format: 'png'
  })

  it('is manual with zero candidates', () => {
    expect(getConfidenceLevel([])).toBe('manual')
  })

  it('is high with a single candidate', () => {
    expect(getConfidenceLevel([make(90)])).toBe('high')
  })

  it('is high when the top candidate clearly outranks the second', () => {
    expect(getConfidenceLevel([make(90), make(50)])).toBe('high')
  })

  it('is multiple when top candidates are close', () => {
    expect(getConfidenceLevel([make(80), make(75)])).toBe('multiple')
  })
})

describe('detectFramework with an unsupported project', () => {
  const tmpDir = join(process.env.TMPDIR || '/tmp', `envicon-detector-unsupported-${Date.now()}`)

  beforeAll(async () => {
    await mkdir(tmpDir, { recursive: true })
    await writeFile(join(tmpDir, 'package.json'), JSON.stringify({ name: 'nothing', dependencies: {} }), 'utf-8')
  })

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true })
  })

  it('returns unsupported for a project with no known framework', async () => {
    const snapshot = await createProjectSnapshot(tmpDir)
    const result = detectFramework(snapshot)
    expect(result.frameworkId).toBe('unsupported')
    expect(result.confidence).toBe('manual')
    expect(result.warnings.length).toBeGreaterThan(0)
  })
})
