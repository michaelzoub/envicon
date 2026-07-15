import sharp from 'sharp'
import { readFile, writeFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { decodeImage } from './decoder'
import { parseHex, getLabelColor } from '@shared/color'
import type { CustomizationOptions } from '@shared/types'
import { ASSET_SIZE, ASSET_PADDING_RATIO } from '@shared/constants'

export interface GenerateOptions {
  sourcePath: string
  outputDir: string
  outputFileName: string
  color: string
  customization: CustomizationOptions
  labelChar?: string
  size?: number
}

export async function generateFavicon(opts: GenerateOptions): Promise<Buffer> {
  const size = opts.size || ASSET_SIZE
  const decoded = await decodeImage(opts.sourcePath)

  const rgb = parseHex(opts.color)
  if (!rgb) {
    throw new Error(`Invalid color: ${opts.color}`)
  }

  const padding = Math.round(size * ASSET_PADDING_RATIO)
  const iconSize = Math.round(size * opts.customization.iconScale)
  const innerPadding = Math.round((size - iconSize) / 2)

  // Prepare the original icon - resize to fit within the icon area
  const iconLayer = await sharp(decoded.buffer)
    .resize(iconSize, iconSize, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toBuffer()

  // Create background based on style
  let backgroundLayer: sharp.Sharp

  const { backgroundStyle, borderWidth, showLabel, labelChar } = opts.customization

  if (backgroundStyle === 'border') {
    // Transparent background with colored border
    const borderW = Math.max(2, Math.round(size * (borderWidth / 100 || 0.04)))
    const innerRadius = Math.round((size - borderW * 2) * 0.2)

    // Create a rounded square mask with transparent center
    const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${borderW}" y="${borderW}" width="${size - borderW * 2}" height="${size - borderW * 2}"
        rx="${innerRadius}" ry="${innerRadius}"
        fill="none" stroke="${opts.color}" stroke-width="${borderW * 2}"/>
    </svg>`
    backgroundLayer = sharp(Buffer.from(svg)).png()
  } else if (backgroundStyle === 'circle') {
    const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="${opts.color}"/>
    </svg>`
    backgroundLayer = sharp(Buffer.from(svg)).png()
  } else {
    // rounded-square (default)
    const radius = Math.round(size * 0.22)
    const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="${opts.color}"/>
    </svg>`
    backgroundLayer = sharp(Buffer.from(svg)).png()
  }

  const bgBuffer = await backgroundLayer.png().toBuffer()

  // Composite background + icon
  const layers: Array<{ input: Buffer; top: number; left: number }> = [
    { input: bgBuffer, top: 0, left: 0 },
    { input: iconLayer, top: innerPadding, left: innerPadding }
  ]

  // Add label if enabled
  if (showLabel && labelChar && labelChar.length > 0) {
    const labelColor = getLabelColor(opts.color)
    const fontSize = Math.round(size * 0.3)
    const labelSvg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <text x="${size - fontSize * 0.35}" y="${size - fontSize * 0.2}"
        font-family="-apple-system, Helvetica, Arial, sans-serif"
        font-size="${fontSize}" font-weight="bold"
        fill="${labelColor}" text-anchor="middle">${escapeXml(labelChar)}</text>
    </svg>`
    const labelBuffer = await sharp(Buffer.from(labelSvg)).png().toBuffer()
    layers.push({ input: labelBuffer, top: 0, left: 0 })
  }

  const result = await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  })
    .composite(layers)
    .png()
    .toBuffer()

  return result
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export async function generateAndSaveFavicon(opts: GenerateOptions): Promise<string> {
  const buffer = await generateFavicon(opts)
  const outputPath = join(opts.outputDir, opts.outputFileName)
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, buffer)
  return outputPath
}

export async function generatePreviewBuffer(
  sourcePath: string,
  color: string,
  customization: CustomizationOptions,
  size: number,
  labelChar?: string
): Promise<Buffer> {
  return generateFavicon({
    sourcePath,
    outputDir: '/tmp/envicon-preview',
    outputFileName: 'preview.png',
    color,
    customization,
    labelChar,
    size
  })
}

export async function generateAllPreviews(
  sourcePath: string,
  color: string,
  customization: CustomizationOptions,
  labelChar?: string
): Promise<Array<{ size: number; buffer: Buffer }>> {
  const sizes = [16, 32, 64]
  const results: Array<{ size: number; buffer: Buffer }> = []
  for (const size of sizes) {
    const buffer = await generatePreviewBuffer(sourcePath, color, customization, size, labelChar)
    results.push({ size, buffer })
  }
  return results
}

export async function getImageStats(buffer: Buffer): Promise<{
  width: number
  height: number
  format: string
  hasAlpha: boolean
  dominantColors: number[]
}> {
  const metadata = await sharp(buffer).metadata()
  const { dominant } = await sharp(buffer).stats()
  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || 'unknown',
    hasAlpha: metadata.hasAlpha || false,
    dominantColors: [dominant.r, dominant.g, dominant.b]
  }
}

export function colorIsPresent(buffer: Buffer, targetR: number, targetG: number, targetB: number, tolerance: number = 30): Promise<boolean> {
  return sharp(buffer).raw().toBuffer().then((raw) => {
    const channels = 4 // PNG has 4 channels
    let count = 0
    const totalPixels = raw.length / channels
    for (let i = 0; i < raw.length; i += channels) {
      const r = raw[i]
      const g = raw[i + 1]
      const b = raw[i + 2]
      if (Math.abs(r - targetR) <= tolerance && Math.abs(g - targetG) <= tolerance && Math.abs(b - targetB) <= tolerance) {
        count++
      }
    }
    return count / totalPixels > 0.05 // At least 5% of pixels match
  })
}

export function imagesDiffer(buf1: Buffer, buf2: Buffer): Promise<boolean> {
  return Promise.resolve(!buf1.equals(buf2))
}

export async function isPng(buffer: Buffer): Promise<boolean> {
  // PNG magic number: 89 50 4E 47 0D 0A 1A 0A
  if (buffer.length < 8) return false
  return (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  )
}
