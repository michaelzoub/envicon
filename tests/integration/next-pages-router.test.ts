import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { rm, readFile } from 'fs/promises'
import { setupAdapterTest, applyToProject, revertProject, fileExists, compareDirectories } from './helpers'
import { analyzeProject } from '../../src/main/project/detector'
import { loadRecoveryRecord } from '../../src/planning/recovery'
import { copyFixture, getTempDir } from '../helpers/fixture'

describe('Next.js Pages Router adapter', () => {
  let tempDir: string

  afterEach(async () => {
    if (tempDir) await rm(tempDir, { recursive: true, force: true })
  })

  it('detects Next.js Pages Router framework', async () => {
    tempDir = (await setupAdapterTest('next-pages-router')).tempDir
    const detection = await analyzeProject(tempDir)
    expect(detection.frameworkId).toBe('next-pages-router')
  })

  it('applies changes and creates favicon assets', async () => {
    const ctx = await setupAdapterTest('next-pages-router')
    tempDir = ctx.tempDir
    const result = await applyToProject(ctx.input)

    expect(result.success).toBe(true)
    expect(await fileExists(join(tempDir, 'public/env-favicon-development.png'))).toBe(true)
    expect(await fileExists(join(tempDir, 'public/env-favicon-preview.png'))).toBe(true)
  })

  it('is idempotent - applying twice does not duplicate', async () => {
    const ctx = await setupAdapterTest('next-pages-router')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const result2 = await applyToProject(ctx.input)
    expect(result2.success).toBe(true)

    const docPath = join(tempDir, 'pages/_document.tsx')
    const content = await readFile(docPath, 'utf-8')
    const startCount = (content.match(/envicon:start/g) || []).length
    const endCount = (content.match(/envicon:end/g) || []).length
    expect(startCount).toBe(1)
    expect(endCount).toBe(1)
  })

  it('reapplying with new color updates same files', async () => {
    const ctx = await setupAdapterTest('next-pages-router')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const result2 = await applyToProject({ ...ctx.input, previewColor: '#3B82F6' })
    expect(result2.success).toBe(true)
    expect(result2.createdFiles.length).toBeLessThanOrEqual(2)
  })

  it('reverts to original state', async () => {
    const ctx = await setupAdapterTest('next-pages-router')
    tempDir = ctx.tempDir

    await applyToProject(ctx.input)
    const revertResult = await revertProject(tempDir)
    expect(revertResult.errors.length).toBe(0)

    const cleanDir = await getTempDir('next-pages-router-clean')
    await copyFixture('next-pages-router', cleanDir)
    const comparison = await compareDirectories(cleanDir, tempDir)
    const significantDiffs = comparison.differences.filter((d) => !d.includes('env-favicon'))
    expect(significantDiffs).toEqual([])

    await rm(cleanDir, { recursive: true, force: true })
  })
})
