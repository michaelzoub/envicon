import { describe, it, expect, afterEach } from 'vitest'
import { join } from 'path'
import { rm, readFile } from 'fs/promises'
import { setupAdapterTest, applyToProject, revertProject, fileExists, compareDirectories } from './helpers'
import { analyzeProject } from '../../src/main/project/detector'
import { copyFixture, getTempDir } from '../helpers/fixture'

describe('Vite React adapter', () => {
  let tempDir: string

  afterEach(async () => {
    if (tempDir) await rm(tempDir, { recursive: true, force: true })
  })

  it('detects Vite React framework', async () => {
    tempDir = (await setupAdapterTest('vite-react')).tempDir
    const detection = await analyzeProject(tempDir)
    expect(detection.frameworkId).toBe('vite-react')
  })

  it('applies changes and creates favicon assets', async () => {
    const ctx = await setupAdapterTest('vite-react')
    tempDir = ctx.tempDir
    const result = await applyToProject(ctx.input)

    expect(result.success).toBe(true)
    expect(await fileExists(join(tempDir, 'public/env-favicon-development.png'))).toBe(true)
    expect(await fileExists(join(tempDir, 'public/env-favicon-preview.png'))).toBe(true)
  })

  it('is idempotent - applying twice does not duplicate', async () => {
    const ctx = await setupAdapterTest('vite-react')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const result2 = await applyToProject(ctx.input)
    expect(result2.success).toBe(true)

    const htmlPath = join(tempDir, 'index.html')
    const content = await readFile(htmlPath, 'utf-8')
    const startCount = (content.match(/envicon:start/g) || []).length
    const endCount = (content.match(/envicon:end/g) || []).length
    expect(startCount).toBe(1)
    expect(endCount).toBe(1)
  })

  it('reapplying with new color updates same files', async () => {
    const ctx = await setupAdapterTest('vite-react')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const result2 = await applyToProject({ ...ctx.input, previewColor: '#3B82F6' })
    expect(result2.success).toBe(true)
    expect(result2.createdFiles.length).toBeLessThanOrEqual(2)
  })

  it('reverts to original state', async () => {
    const ctx = await setupAdapterTest('vite-react')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const revertResult = await revertProject(tempDir)
    expect(revertResult.errors.length).toBe(0)

    const cleanDir = await getTempDir('vite-react-clean')
    await copyFixture('vite-react', cleanDir)
    const comparison = await compareDirectories(cleanDir, tempDir)
    const significantDiffs = comparison.differences.filter((d) => !d.includes('env-favicon'))
    expect(significantDiffs).toEqual([])

    await rm(cleanDir, { recursive: true, force: true })
  })
})
