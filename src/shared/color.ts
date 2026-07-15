export interface RGB {
  r: number
  g: number
  b: number
}

export function parseHex(hex: string): RGB | null {
  const cleaned = hex.replace(/^#/, '').trim()
  if (cleaned.length === 6 && /^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16)
    const g = parseInt(cleaned.slice(2, 4), 16)
    const b = parseInt(cleaned.slice(4, 6), 16)
    return { r, g, b }
  }
  if (cleaned.length === 3 && /^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16)
    const g = parseInt(cleaned[1] + cleaned[1], 16)
    const b = parseInt(cleaned[2] + cleaned[2], 16)
    return { r, g, b }
  }
  return null
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function isValidHex(hex: string): boolean {
  return parseHex(hex) !== null
}

export function normalizeHex(hex: string): string | null {
  const rgb = parseHex(hex)
  if (!rgb) return null
  return rgbToHex(rgb.r, rgb.g, rgb.b)
}

export function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

export function getContrastRatio(rgb1: RGB, rgb2: RGB): number {
  const l1 = getLuminance(rgb1.r, rgb1.g, rgb1.b)
  const l2 = getLuminance(rgb2.r, rgb2.g, rgb2.b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function getContrastWithWhite(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0
  return getContrastRatio(rgb, { r: 255, g: 255, b: 255 })
}

export function getContrastWithBlack(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0
  return getContrastRatio(rgb, { r: 0, g: 0, b: 0 })
}

export function hasSufficientContrast(hex: string): boolean {
  const withWhite = getContrastWithWhite(hex)
  const withBlack = getContrastWithBlack(hex)
  return withWhite >= 3 || withBlack >= 3
}

export function adjustForContrast(hex: string, minRatio: number = 3): string {
  const rgb = parseHex(hex)
  if (!rgb) return hex
  const withWhite = getContrastWithWhite(hex)
  if (withWhite >= minRatio) return hex
  const withBlack = getContrastWithBlack(hex)
  if (withBlack >= minRatio) return hex
  // Darken the color to improve contrast with white
  const factor = 0.6
  return rgbToHex(rgb.r * factor, rgb.g * factor, rgb.b * factor)
}

export function getLabelColor(bgHex: string): string {
  const rgb = parseHex(bgHex)
  if (!rgb) return '#FFFFFF'
  const withWhite = getContrastWithWhite(bgHex)
  const withBlack = getContrastWithBlack(bgHex)
  return withWhite >= withBlack ? '#FFFFFF' : '#000000'
}
