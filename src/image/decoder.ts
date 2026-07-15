import sharp from 'sharp'
import { readFile } from 'fs/promises'
import { basename } from 'path'

export interface DecodedImage {
  buffer: Buffer
  width: number
  height: number
  format: string
  hasAlpha: boolean
}

export async function decodeImage(filePath: string): Promise<DecodedImage> {
  const ext = filePath.toLowerCase().split('.').pop()

  if (ext === 'svg') {
    return decodeSvg(filePath)
  }

  if (ext === 'ico') {
    return decodeIco(filePath)
  }

  // PNG, JPEG, and other formats supported by sharp
  const data = await readFile(filePath)
  const metadata = await sharp(data).metadata()
  return {
    buffer: data,
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || 'unknown',
    hasAlpha: metadata.hasAlpha || metadata.channels === 4
  }
}

async function decodeSvg(filePath: string): Promise<DecodedImage> {
  const svgContent = await readFile(filePath, 'utf-8')
  // Rasterize SVG to 128x128
  const buffer = Buffer.from(svgContent)
  const rasterized = await sharp(buffer, { density: 384 }).resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
  const metadata = await sharp(rasterized).metadata()
  return {
    buffer: rasterized,
    width: metadata.width || 128,
    height: metadata.height || 128,
    format: 'png',
    hasAlpha: true
  }
}

async function decodeIco(filePath: string): Promise<DecodedImage> {
  const data = await readFile(filePath)

  // ICO files can contain multiple frames. Try to extract the best one.
  // ICO header: first 6 bytes
  if (data.length < 6) {
    throw new Error('Invalid ICO file: too short')
  }

  const reserved = data.readUInt16LE(0)
  const type = data.readUInt16LE(2)
  const count = data.readUInt16LE(4)

  if (reserved !== 0 || type !== 1) {
    // Not a valid ICO, try passing directly to sharp
    try {
      const metadata = await sharp(data).metadata()
      return {
        buffer: data,
        width: metadata.width || 0,
        height: metadata.height || 0,
        format: metadata.format || 'ico',
        hasAlpha: metadata.hasAlpha || false
      }
    } catch {
      throw new Error('Invalid ICO file: could not parse')
    }
  }

  // Find the largest frame
  let bestWidth = 0
  let bestOffset = 0
  let bestSize = 0

  for (let i = 0; i < count; i++) {
    const offset = 6 + i * 16
    if (offset + 16 > data.length) break

    let width = data.readUInt8(offset)
    if (width === 0) width = 256
    const imageSize = data.readUInt32LE(offset + 8)
    const imageOffset = data.readUInt32LE(offset + 12)

    if (width > bestWidth || (width === bestWidth && imageSize > bestSize)) {
      bestWidth = width
      bestOffset = imageOffset
      bestSize = imageSize
    }
  }

  if (bestOffset === 0 || bestOffset + bestSize > data.length) {
    throw new Error('Invalid ICO file: could not find valid frame')
  }

  const frameData = data.subarray(bestOffset, bestOffset + bestSize)

  // ICO frames can be PNG or BMP
  const isPng = frameData.length >= 4 && frameData.readUInt32BE(0) === 0x89504e47
  if (isPng) {
    const metadata = await sharp(frameData).metadata()
    return {
      buffer: frameData,
      width: metadata.width || bestWidth,
      height: metadata.height || bestWidth,
      format: 'png',
      hasAlpha: metadata.hasAlpha || true
    }
  }

  // BMP frame - sharp can handle BMP
  try {
    // ICO BMP frames have a different header. We need to add a proper BMP file header.
    // BMP header is 14 bytes, ICO stores image data starting from BITMAPINFOHEADER (40 bytes)
    // But the height field in ICO BITMAPINFOHEADER is doubled (includes AND mask)
    const bmpInfoHeaderSize = frameData.readUInt32LE(0)
    const originalHeight = frameData.readUInt32LE(8)
    const actualHeight = originalHeight / 2

    // Create a proper BMP file
    const bmpFileHeader = Buffer.alloc(14)
    bmpFileHeader.writeUInt8(0x42, 0) // B
    bmpFileHeader.writeUInt8(0x4D, 1) // M
    bmpFileHeader.writeUInt32LE(14 + frameData.length, 2) // File size
    bmpFileHeader.writeUInt32LE(14 + bmpInfoHeaderSize, 10) // Pixel data offset

    // Fix the height in the info header (remove the AND mask doubling)
    const fixedFrame = Buffer.from(frameData)
    fixedFrame.writeUInt32LE(actualHeight, 8)

    const fullBmp = Buffer.concat([bmpFileHeader, fixedFrame])
    const pngBuffer = await sharp(fullBmp).resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const metadata = await sharp(pngBuffer).metadata()

    return {
      buffer: pngBuffer,
      width: metadata.width || 128,
      height: metadata.height || 128,
      format: 'png',
      hasAlpha: true
    }
  } catch (e) {
    throw new Error(`Failed to decode ICO BMP frame: ${e}`)
  }
}

export function isSupportedFormat(filePath: string): boolean {
  const ext = filePath.toLowerCase().split('.').pop()
  return ['png', 'svg', 'ico', 'jpg', 'jpeg'].includes(ext || '')
}
