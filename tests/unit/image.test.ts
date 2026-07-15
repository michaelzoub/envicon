import { describe, it, expect, beforeAll } from 'vitest'
import sharp from 'sharp'
import { join } from 'path'
import { generateFavicon, isPng, colorIsPresent, imagesDiffer, getImageStats } from '../../src/image/generator'
import { DEFAULT_CUSTOMIZATION } from '../../src/shared/constants'

const FIXTURE_FAVICON = join(__dirname, '../../fixtures/next-app-router/app/favicon.png')
const DEV_COLOR = '#F97316'
const PREVIEW_COLOR = '#7C3AED'

describe('image generation', () => {
  let devBuffer: Buffer
  let previewBuffer: Buffer

  beforeAll(async () => {
    devBuffer = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'dev.png',
      color: DEV_COLOR,
      customization: DEFAULT_CUSTOMIZATION,
      size: 128
    })
    previewBuffer = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'preview.png',
      color: PREVIEW_COLOR,
      customization: DEFAULT_CUSTOMIZATION,
      size: 128
    })
  })

  it('produces a valid PNG', async () => {
    expect(await isPng(devBuffer)).toBe(true)
    expect(await isPng(previewBuffer)).toBe(true)
  })

  it('has correct dimensions (128x128)', async () => {
    const devStats = await getImageStats(devBuffer)
    expect(devStats.width).toBe(128)
    expect(devStats.height).toBe(128)

    const previewStats = await getImageStats(previewBuffer)
    expect(previewStats.width).toBe(128)
    expect(previewStats.height).toBe(128)
  })

  it('contains the environment color in the output', async () => {
    const devHasColor = await colorIsPresent(devBuffer, 0xF9, 0x73, 0x16, 25)
    expect(devHasColor).toBe(true)

    const previewHasColor = await colorIsPresent(previewBuffer, 0x7C, 0x3A, 0xED, 25)
    expect(previewHasColor).toBe(true)
  })

  it('development and preview outputs differ', async () => {
    const differ = await imagesDiffer(devBuffer, previewBuffer)
    expect(differ).toBe(true)
  })

  it('is deterministic for identical input', async () => {
    const buf1 = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'det1.png',
      color: DEV_COLOR,
      customization: DEFAULT_CUSTOMIZATION,
      size: 128
    })
    const buf2 = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'det2.png',
      color: DEV_COLOR,
      customization: DEFAULT_CUSTOMIZATION,
      size: 128
    })
    expect(buf1.equals(buf2)).toBe(true)
  })

  it('supports circle background style', async () => {
    const buf = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'circle.png',
      color: DEV_COLOR,
      customization: { ...DEFAULT_CUSTOMIZATION, backgroundStyle: 'circle' },
      size: 128
    })
    expect(await isPng(buf)).toBe(true)
    const stats = await getImageStats(buf)
    expect(stats.width).toBe(128)
    expect(stats.height).toBe(128)
  })

  it('supports border background style', async () => {
    const buf = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'border.png',
      color: DEV_COLOR,
      customization: { ...DEFAULT_CUSTOMIZATION, backgroundStyle: 'border', borderWidth: 4 },
      size: 128
    })
    expect(await isPng(buf)).toBe(true)
  })

  it('supports environment labels', async () => {
    const buf = await generateFavicon({
      sourcePath: FIXTURE_FAVICON,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'label.png',
      color: DEV_COLOR,
      customization: { ...DEFAULT_CUSTOMIZATION, showLabel: true },
      labelChar: 'D',
      size: 128
    })
    expect(await isPng(buf)).toBe(true)
    const stats = await getImageStats(buf)
    expect(stats.width).toBe(128)
  })

  it('works with ICO source', async () => {
    const icoPath = join(__dirname, '../../fixtures/next-app-router/app/favicon.ico')
    const buf = await generateFavicon({
      sourcePath: icoPath,
      outputDir: '/tmp/envicon-test',
      outputFileName: 'ico-source.png',
      color: DEV_COLOR,
      customization: DEFAULT_CUSTOMIZATION,
      size: 128
    })
    expect(await isPng(buf)).toBe(true)
  })

  it('preserves transparency', async () => {
    const stats = await getImageStats(devBuffer)
    expect(stats.hasAlpha).toBe(true)
  })
})
