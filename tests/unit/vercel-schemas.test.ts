import { describe, it, expect } from 'vitest'
import {
  vercelTokenSchema,
  vercelEnvVarInputSchema,
  vercelCreateEnvVarSchema,
  vercelUpdateEnvVarSchema,
  vercelDeleteEnvVarSchema,
  vercelListProjectsSchema,
  vercelProjectDetailSchema,
  vercelListEnvVarsSchema,
  vercelEnvTargetSchema,
  vercelEnvTypeSchema
} from '../../src/shared/schemas'

describe('vercelTokenSchema', () => {
  it('accepts a non-empty string', () => {
    expect(vercelTokenSchema.parse('vercel_abc123')).toBe('vercel_abc123')
  })

  it('rejects an empty string', () => {
    expect(() => vercelTokenSchema.parse('')).toThrow()
  })
})

describe('vercelEnvTargetSchema', () => {
  it('accepts valid targets', () => {
    expect(vercelEnvTargetSchema.parse('production')).toBe('production')
    expect(vercelEnvTargetSchema.parse('preview')).toBe('preview')
    expect(vercelEnvTargetSchema.parse('development')).toBe('development')
  })

  it('rejects invalid targets', () => {
    expect(() => vercelEnvTargetSchema.parse('staging')).toThrow()
    expect(() => vercelEnvTargetSchema.parse('custom')).toThrow()
  })
})

describe('vercelEnvTypeSchema', () => {
  it('accepts encrypted and plain', () => {
    expect(vercelEnvTypeSchema.parse('encrypted')).toBe('encrypted')
    expect(vercelEnvTypeSchema.parse('plain')).toBe('plain')
  })

  it('rejects sensitive and system', () => {
    expect(() => vercelEnvTypeSchema.parse('sensitive')).toThrow()
    expect(() => vercelEnvTypeSchema.parse('system')).toThrow()
  })
})

describe('vercelEnvVarInputSchema', () => {
  const valid = {
    key: 'DATABASE_URL',
    value: 'postgres://localhost:5432/db',
    type: 'encrypted' as const,
    target: ['production', 'preview']
  }

  it('validates a complete input', () => {
    const parsed = vercelEnvVarInputSchema.parse(valid)
    expect(parsed.key).toBe('DATABASE_URL')
    expect(parsed.type).toBe('encrypted')
    expect(parsed.target).toEqual(['production', 'preview'])
  })

  it('accepts customEnvironmentIds', () => {
    const parsed = vercelEnvVarInputSchema.parse({
      ...valid,
      customEnvironmentIds: ['env_abc123']
    })
    expect(parsed.customEnvironmentIds).toEqual(['env_abc123'])
  })

  it('rejects an empty key', () => {
    expect(() => vercelEnvVarInputSchema.parse({ ...valid, key: '' })).toThrow()
  })

  it('rejects an empty target array', () => {
    expect(() => vercelEnvVarInputSchema.parse({ ...valid, target: [] })).toThrow()
  })

  it('rejects an invalid target value', () => {
    expect(() => vercelEnvVarInputSchema.parse({ ...valid, target: ['staging'] })).toThrow()
  })

  it('rejects an invalid type', () => {
    expect(() => vercelEnvVarInputSchema.parse({ ...valid, type: 'sensitive' })).toThrow()
  })
})

describe('vercelListProjectsSchema', () => {
  it('validates with a teamId', () => {
    expect(vercelListProjectsSchema.parse({ teamId: 'team_123' }).teamId).toBe('team_123')
  })

  it('rejects an empty teamId', () => {
    expect(() => vercelListProjectsSchema.parse({ teamId: '' })).toThrow()
  })
})

describe('vercelProjectDetailSchema', () => {
  it('validates with projectId and teamId', () => {
    const parsed = vercelProjectDetailSchema.parse({ projectId: 'prj_123', teamId: 'team_123' })
    expect(parsed.projectId).toBe('prj_123')
    expect(parsed.teamId).toBe('team_123')
  })
})

describe('vercelListEnvVarsSchema', () => {
  it('validates with projectId and teamId', () => {
    const parsed = vercelListEnvVarsSchema.parse({ projectId: 'prj_123', teamId: 'team_123' })
    expect(parsed.projectId).toBe('prj_123')
  })
})

describe('vercelCreateEnvVarSchema', () => {
  it('validates a complete create request', () => {
    const parsed = vercelCreateEnvVarSchema.parse({
      projectId: 'prj_123',
      teamId: 'team_123',
      input: {
        key: 'API_KEY',
        value: 'secret123',
        type: 'encrypted',
        target: ['preview']
      }
    })
    expect(parsed.input.key).toBe('API_KEY')
    expect(parsed.input.type).toBe('encrypted')
  })

  it('rejects when input is missing', () => {
    expect(() => vercelCreateEnvVarSchema.parse({ projectId: 'prj_123', teamId: 'team_123' })).toThrow()
  })
})

describe('vercelUpdateEnvVarSchema', () => {
  it('validates a complete update request', () => {
    const parsed = vercelUpdateEnvVarSchema.parse({
      projectId: 'prj_123',
      teamId: 'team_123',
      envId: 'env_abc',
      input: {
        key: 'API_KEY',
        value: 'newsecret',
        type: 'encrypted',
        target: ['production']
      }
    })
    expect(parsed.envId).toBe('env_abc')
    expect(parsed.input.value).toBe('newsecret')
  })

  it('rejects when envId is missing', () => {
    expect(() => vercelUpdateEnvVarSchema.parse({
      projectId: 'prj_123',
      teamId: 'team_123',
      input: { key: 'K', value: 'v', type: 'encrypted', target: ['production'] }
    })).toThrow()
  })
})

describe('vercelDeleteEnvVarSchema', () => {
  it('validates with all three IDs', () => {
    const parsed = vercelDeleteEnvVarSchema.parse({
      projectId: 'prj_123',
      teamId: 'team_123',
      envId: 'env_abc'
    })
    expect(parsed.envId).toBe('env_abc')
  })

  it('rejects when envId is empty', () => {
    expect(() => vercelDeleteEnvVarSchema.parse({
      projectId: 'prj_123',
      teamId: 'team_123',
      envId: ''
    })).toThrow()
  })
})
