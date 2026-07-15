import type { NormalizedEnv, RawEnvValue } from './types'

const ENV_MAP: Record<string, NormalizedEnv> = {
  development: 'development',
  dev: 'development',
  local: 'development',
  preview: 'preview',
  staging: 'preview',
  test: 'preview',
  production: 'production',
  prod: 'production'
}

const ENV_LABELS: Record<NormalizedEnv, string> = {
  development: 'Development',
  preview: 'Staging / Preview',
  production: 'Production'
}

const KNOWN_ENV_VALUES = new Set([
  'development', 'dev', 'local',
  'preview', 'staging', 'test',
  'production', 'prod'
])

export function isKnownEnv(value: string): boolean {
  return KNOWN_ENV_VALUES.has(value.toLowerCase())
}

export function normalizeEnv(value: string | undefined | null): NormalizedEnv {
  if (!value || value.trim() === '') {
    return 'development'
  }
  const lower = value.toLowerCase().trim()
  const mapped = ENV_MAP[lower]
  if (mapped) {
    return mapped
  }
  // Unknown values default to preview (never production)
  return 'preview'
}

export interface EnvResolutionResult {
  normalized: NormalizedEnv
  source: string
  rawValue: string
  warning?: string
}

export function resolveEnvironment(envVars: Record<string, string | undefined>): EnvResolutionResult {
  const sources: Array<{ key: string; value: string | undefined }> = [
    { key: 'APP_ENV', value: envVars.APP_ENV },
    { key: 'VERCEL_TARGET_ENV', value: envVars.VERCEL_TARGET_ENV },
    { key: 'VERCEL_ENV', value: envVars.VERCEL_ENV },
    { key: 'FRAMEWORK_ENV', value: envVars.FRAMEWORK_ENV },
    { key: 'NODE_ENV', value: envVars.NODE_ENV }
  ]

  for (const { key, value } of sources) {
    if (value && value.trim() !== '') {
      const lower = value.toLowerCase().trim()
      if (KNOWN_ENV_VALUES.has(lower)) {
        return {
          normalized: normalizeEnv(value),
          source: key,
          rawValue: value
        }
      }
      // Unknown value found - use preview and warn
      return {
        normalized: 'preview',
        source: key,
        rawValue: value,
        warning: `Unknown environment value "${value}" from ${key}. Defaulting to Preview favicon.`
      }
    }
  }

  // Safe fallback
  return {
    normalized: 'development',
    source: 'fallback',
    rawValue: ''
  }
}

export function getEnvLabel(env: NormalizedEnv): string {
  return ENV_LABELS[env]
}

export function getEnvLabelChar(env: NormalizedEnv): string {
  if (env === 'development') return 'D'
  if (env === 'preview') return 'P'
  return ''
}

export function getDefaultColor(env: NormalizedEnv): string {
  if (env === 'development') return '#F97316'
  if (env === 'preview') return '#7C3AED'
  return '#10B981'
}
