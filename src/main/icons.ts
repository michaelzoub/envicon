import { nativeImage } from 'electron'
import sharp from 'sharp'

/**
 * Generates a monochrome template-image tray icon from the Envicon logo
 * (outer ring + inner filled dot). Template images on macOS automatically
 * adapt to the menu bar's light/dark appearance.
 *
 * The icon is rendered at 32x32px with scaleFactor 2.0, giving a 16x16pt
 * logical size — the standard macOS menu-bar icon dimension.
 */
export async function createTrayIcon(): Promise<Electron.NativeImage> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 16 16">
  <circle cx="8" cy="8" r="6" fill="none" stroke="#000" stroke-width="1.5" />
  <circle cx="8" cy="8" r="2.5" fill="#000" />
</svg>`

  const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer()

  const image = nativeImage.createFromBuffer(pngBuffer, { scaleFactor: 2.0 })
  image.setTemplateImage(true)
  return image
}
