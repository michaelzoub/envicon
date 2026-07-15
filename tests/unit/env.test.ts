import { describe, it, expect } from 'vitest'
import {
  normalizeEnv,
  resolveEnvironment,
  isKnownEnv,
  getEnvLabel,
  getEnvLabelChar,
  getDefaultColor
} from '../../src/shared/env'

describe('normalizeEnv', () => {
  it('maps development aliases to development', () => {
    expect(normalizeEnv('development')).toBe('development')
    expect(normalizeEnv('dev')).toBe('development')
    expect(normalizeEnv('local')).toBe('development')
  })

  it('maps preview aliases to preview', () => {
    expect(normalizeEnv('preview')).toBe('preview')
    expect(normalizeEnv('staging')).toBe('preview')
    expect(normalizeEnv('test')).toBe('preview')
  })

  it('maps production aliases to production', () => {
    expect(normalizeEnv('production')).toBe('production')
    expect(normalizeEnv('prod')).toBe('production')
  })

  it('defaults unknown values to preview (never production)', () => {
    expect(normalizeEnv('unknown')).toBe('preview')
    expect(normalizeEnv('qa')).toBe('preview')
    expect(normalizeEnv('some-random-value')).toBe('preview')
  })

  it('falls back to development for empty and nullish values', () => {
    expect(normalizeEnv('')).toBe('development')
    expect(normalizeEnv('   ')).toBe('development')
    expect(normalizeEnv(null)).toBe('development')
    expect(normalizeEnv(undefined)).toBe('development')
  })

  it('is case-insensitive and trims whitespace', () => {
    expect(normalizeEnv('  Production ')).toBe('production')
    expect(normalizeEnv('PREVIEW')).toBe('preview')
    expect(normalizeEnv('Dev')).toBe('development')
  })
})

describe('resolveEnvironment', () => {
  it('resolves from APP_ENV', () => {
    const result = resolveEnvironment({ APP_ENV: 'preview' })
    expect(result.normalized).toBe('preview')
    expect(result.source).toBe('APP_ENV')
    expect(result.rawValue).toBe('preview')
    expect(result.warning).toBeUndefined()
  })

  it('prefers APP_ENV over other sources', () => {
    const result = resolveEnvironment({
      APP_ENV: 'production',
      VERCEL_ENV: 'preview',
      NODE_ENV: 'development'
    })
    expect(result.normalized).toBe('production')
    expect(result.source).toBe('APP_ENV')
  })

  it('lets VERCEL_TARGET_ENV override VERCEL_ENV', () => {
    const result = resolveEnvironment({
      VERCEL_TARGET_ENV: 'production',
      VERCEL_ENV: 'preview'
    })
    expect(result.normalized).toBe('production')
    expect(result.source).toBe('VERCEL_TARGET_ENV')
    expect(result.rawValue).toBe('production')
  })

  it('emits a warning and defaults to preview for unknown values', () => {
    const result = resolveEnvironment({ APP_ENV: 'weird-value' })
    expect(result.normalized).toBe('preview')
    expect(result.source).toBe('APP_ENV')
    expect(result.rawValue).toBe('weird-value')
    expect(result.warning).toBeDefined()
    expect(result.warning).toContain('weird-value')
    expect(result.warning).toContain('APP_ENV')
  })

  it('falls back to development when no env vars are set', () => {
    const result = resolveEnvironment({})
    expect(result.normalized).toBe('development')
    expect(result.source).toBe('fallback')
    expect(result.rawValue).toBe('')
  })

  it('ignores empty string values and continues to next source', () => {
    const result = resolveEnvironment({
      APP_ENV: '',
      VERCEL_ENV: 'production'
    })
    expect(result.normalized).toBe('production')
    expect(result.source).toBe('VERCEL_ENV')
  })

  it('resolves from NODE_ENV as the last source', () => {
    const result = resolveEnvironment({ NODE_ENV: 'production' })
    expect(result.normalized).toBe('production')
    expect(result.source).toBe('NODE_ENV')
  })
})

describe('isKnownEnv', () => {
  it('returns true for all known values', () => {
    for (const value of ['development', 'dev', 'local', 'preview', 'staging', 'test', 'production', 'prod']) {
      expect(isKnownEnv(value)).toBe(true)
    }
  })

  it('is case-insensitive', () => {
    expect(isKnownEnv('PRODUCTION')).toBe(true)
    expect(isKnownEnv('Dev')).toBe(true)
  })

  it('returns false for unknown values', () => {
    expect(isKnownEnv('unknown')).toBe(false)
    expect(isKnownEnv('qa')).toBe(false)
    expect(isKnownEnv('')).toBe(false)
  })
})

describe('getEnvLabel', () => {
  it('returns human-readable labels', () => {
    expect(getEnvLabel('development')).toBe('Development')
    expect(getEnvLabel('preview')).toBe('Staging / Preview')
    expect(getEnvLabel('production')).toBe('Production')
  })
})

describe('getEnvLabelChar', () => {
  it('returns the label character per environment', () => {
    expect(getEnvLabelChar('development')).toBe('D')
    expect(getEnvLabelChar('preview')).toBe('P')
    expect(getEnvLabelChar('production')).toBe('')
  })
})

describe('getDefaultColor', () => {
  it('returns default colors per environment', () => {
    expect(getDefaultColor('development')).toBe('#F97316')
    expect(getDefaultColor('preview')).toBe('#7C3AED')
    expect(getDefaultColor('production')).toBe('#10B981')
  })
})
