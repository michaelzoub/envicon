import { describe, it, expect } from 'vitest'
import {
  parseHex,
  rgbToHex,
  isValidHex,
  normalizeHex,
  getLuminance,
  getContrastRatio,
  getContrastWithWhite,
  getContrastWithBlack,
  hasSufficientContrast,
  getLabelColor
} from '../../src/shared/color'

describe('parseHex', () => {
  it('parses a 6-digit hex', () => {
    expect(parseHex('#FF5733')).toEqual({ r: 255, g: 87, b: 51 })
  })

  it('is case-insensitive', () => {
    expect(parseHex('#ff5733')).toEqual({ r: 255, g: 87, b: 51 })
  })

  it('parses a 3-digit hex by doubling each nibble', () => {
    expect(parseHex('#F53')).toEqual({ r: 255, g: 85, b: 51 })
  })

  it('parses without a leading hash', () => {
    expect(parseHex('FF5733')).toEqual({ r: 255, g: 87, b: 51 })
  })

  it('returns null for invalid strings', () => {
    expect(parseHex('invalid')).toBeNull()
    expect(parseHex('#GGGGGG')).toBeNull()
    expect(parseHex('#FF57')).toBeNull()
    expect(parseHex('')).toBeNull()
  })
})

describe('rgbToHex', () => {
  it('converts RGB back to an uppercase hex', () => {
    expect(rgbToHex(255, 87, 51)).toBe('#FF5733')
  })

  it('pads single-digit channels', () => {
    expect(rgbToHex(0, 0, 0)).toBe('#000000')
    expect(rgbToHex(1, 2, 3)).toBe('#010203')
  })

  it('clamps and rounds out-of-range values', () => {
    expect(rgbToHex(-10, 300, 127.6)).toBe('#00FF80')
  })

  it('round-trips with parseHex', () => {
    const rgb = parseHex('#3B82F6')!
    expect(rgbToHex(rgb.r, rgb.g, rgb.b)).toBe('#3B82F6')
  })
})

describe('isValidHex', () => {
  it('returns true for valid hex values', () => {
    expect(isValidHex('#FF5733')).toBe(true)
    expect(isValidHex('#F53')).toBe(true)
    expect(isValidHex('abcdef')).toBe(true)
  })

  it('returns false for invalid hex values', () => {
    expect(isValidHex('invalid')).toBe(false)
    expect(isValidHex('#GGGGGG')).toBe(false)
    expect(isValidHex('#12')).toBe(false)
  })
})

describe('normalizeHex', () => {
  it('normalizes case and format', () => {
    expect(normalizeHex('#ff5733')).toBe('#FF5733')
    expect(normalizeHex('f53')).toBe('#FF5533')
  })

  it('returns null for invalid input', () => {
    expect(normalizeHex('nope')).toBeNull()
  })
})

describe('getLuminance', () => {
  it('is 0 for black', () => {
    expect(getLuminance(0, 0, 0)).toBeCloseTo(0, 5)
  })

  it('is 1 for white', () => {
    expect(getLuminance(255, 255, 255)).toBeCloseTo(1, 5)
  })

  it('is between 0 and 1 for a mid-tone', () => {
    const lum = getLuminance(128, 128, 128)
    expect(lum).toBeGreaterThan(0)
    expect(lum).toBeLessThan(1)
  })
})

describe('getContrastRatio', () => {
  it('is 21 for black vs white', () => {
    const ratio = getContrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })
    expect(ratio).toBeCloseTo(21, 1)
  })

  it('is 1 for identical colors', () => {
    const ratio = getContrastRatio({ r: 120, g: 120, b: 120 }, { r: 120, g: 120, b: 120 })
    expect(ratio).toBeCloseTo(1, 5)
  })

  it('is symmetric', () => {
    const a = { r: 20, g: 60, b: 200 }
    const b = { r: 240, g: 240, b: 240 }
    expect(getContrastRatio(a, b)).toBeCloseTo(getContrastRatio(b, a), 5)
  })
})

describe('getContrastWithWhite / getContrastWithBlack', () => {
  it('computes contrast against white', () => {
    expect(getContrastWithWhite('#000000')).toBeCloseTo(21, 1)
    expect(getContrastWithWhite('#FFFFFF')).toBeCloseTo(1, 5)
  })

  it('computes contrast against black', () => {
    expect(getContrastWithBlack('#FFFFFF')).toBeCloseTo(21, 1)
    expect(getContrastWithBlack('#000000')).toBeCloseTo(1, 5)
  })

  it('returns 0 for invalid hex', () => {
    expect(getContrastWithWhite('nope')).toBe(0)
    expect(getContrastWithBlack('nope')).toBe(0)
  })
})

describe('hasSufficientContrast', () => {
  it('is true for dark colors (contrast with white)', () => {
    expect(hasSufficientContrast('#000000')).toBe(true)
    expect(hasSufficientContrast('#7C3AED')).toBe(true)
  })

  it('is true for light colors (contrast with black)', () => {
    expect(hasSufficientContrast('#FFFFFF')).toBe(true)
  })

  it('is true for mid-tone gray (contrast with black exceeds threshold)', () => {
    expect(hasSufficientContrast('#808080')).toBe(true)
  })
})

describe('getLabelColor', () => {
  it('returns white for dark backgrounds', () => {
    expect(getLabelColor('#000000')).toBe('#FFFFFF')
    expect(getLabelColor('#7C3AED')).toBe('#FFFFFF')
  })

  it('returns black for light backgrounds', () => {
    expect(getLabelColor('#FFFFFF')).toBe('#000000')
    expect(getLabelColor('#EAB308')).toBe('#000000')
  })

  it('defaults to white for invalid hex', () => {
    expect(getLabelColor('nope')).toBe('#FFFFFF')
  })
})
