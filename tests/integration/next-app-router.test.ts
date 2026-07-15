import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { rm } from 'fs/promises'
import { setupAdapterTest, applyToProject, revertProject, fileExists, compareDirectories } from './helpers'
import { getAdapter } from '../../src/adapters/registry'
import { analyzeProject } from '../../src/main/project/detector'
import { loadRecoveryRecord } from '../../src/planning/recovery'

describe('Next.js App Router adapter', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = (await setupAdapterTest('next-app-router')).tempDir
  })

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true })
    // Also clean up recovery record
    const record = await loadRecoveryRecord(tempDir).catch(() => null)
    if (record) {
      // Recovery record already handled by revert in tests
    }
  })

  it('detects Next.js App Router framework', async () => {
    const detection = await analyzeProject(tempDir)
    expect(detection.frameworkId).toBe('next-app-router')
  })

  it('finds favicon candidates', async () => {
    const detection = await analyzeProject(tempDir)
    expect(detection.faviconCandidates.length).toBeGreaterThan(0)
  })

  it('applies changes and creates favicon assets', async () => {
    const ctx = await setupAdapterTest('next-app-router')
    tempDir = ctx.tempDir
    const result = await applyToProject(ctx.input)

    expect(result.success).toBe(true)
    expect(result.createdFiles.length).toBeGreaterThan(0)

    const devPath = join(tempDir, 'public/env-favicon-development.png')
    const previewPath = join(tempDir, 'public/env-favicon-preview.png')
    expect(await fileExists(devPath)).toBe(true)
    expect(await fileExists(previewPath)).toBe(true)
  })

  it('modifies expected source files', async () => {
    const ctx = await setupAdapterTest('next-app-router')
    tempDir = ctx.tempDir
    const result = await applyToProject(ctx.input)

    expect(result.success).toBe(true)
    expect(result.modifiedFiles.length).toBeGreaterThan(0)
  })

  it('is idempotent - applying twice does not duplicate', async () => {
    const ctx = await setupAdapterTest('next-app-router')
    tempDir = ctx.tempDir

    const result1 = await applyToProject(ctx.input)
    expect(result1.success).toBe(true)

    // Re-detect project after first apply (favicon may have been migrated)
    const detection2 = await analyzeProject(tempDir)
    const input2 = { ...ctx.input, detection: detection2, faviconSourcePath: detection2.faviconSource || ctx.input.faviconSourcePath }
    const result2 = await applyToProject(input2)
    expect(result2.success).toBe(true)

    // Check that no extra files were created
    expect(result2.createdFiles.length).toBeLessThanOrEqual(result1.createdFiles.length)

    // Check layout file doesn't have duplicate markers
    const { readFile } = await import('fs/promises')
    const layoutPath = join(tempDir, 'app/layout.tsx')
    const layoutContent = await readFile(layoutPath, 'utf-8')
    const startCount = (layoutContent.match(/envicon:start/g) || []).length
    const endCount = (layoutContent.match(/envicon:end/g) || []).length
    expect(startCount).toBe(1)
    expect(endCount).toBe(1)
  })

  it('reapplying with new color updates same files', async () => {
    const ctx = await setupAdapterTest('next-app-router')
    tempDir = ctx.tempDir

    const result1 = await applyToProject(ctx.input)
    expect(result1.success).toBe(true)

    // Re-detect after first apply (favicon may have been migrated)
    const detection2 = await analyzeProject(tempDir)
    const input2 = { ...ctx.input, detection: detection2, faviconSourcePath: detection2.faviconSource || ctx.input.faviconSourcePath, previewColor: '#3B82F6' }
    const result2 = await applyToProject(input2)
    expect(result2.success).toBe(true)

    // Should modify the same files, not create new ones
    const result2Created = result2.createdFiles || []
    expect(result2Created.length).toBeLessThanOrEqual(2) // Only the two PNG assets
  })

  it('reverts to original state', async () => {
    const ctx = await setupAdapterTest('next-app-router')
    tempDir = ctx.tempDir

    const result = await applyToProject(ctx.input)
    expect(result.success).toBe(true)

    // Revert
    const revertResult = await revertProject(tempDir)
    expect(revertResult.errors.length).toBe(0)

    // Compare with original fixture
    const { copyFixture, getTempDir } = await import('../helpers/fixture')
    const cleanDir = await getTempDir('next-app-router-clean')
    await copyFixture('next-app-router', cleanDir)
    const comparison = await compareDirectories(cleanDir, tempDir)

    // Allow env-favicon files to be missing in original (they were generated)
    // but everything else should match
    const significantDiffs = comparison.differences.filter(
      (d) => !d.includes('env-favicon')
    )
    expect(significantDiffs).toEqual([])

    await rm(cleanDir, { recursive: true, force: true })
  })
})
