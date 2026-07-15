import { describe, it, expect } from 'vitest'
import {
  colorHexSchema,
  customizationSchema,
  previewParamsSchema,
  applyInputSchema,
  storedProjectSchema
} from '../../src/shared/schemas'

const validCustomization = {
  backgroundStyle: 'rounded-square' as const,
  borderWidth: 0,
  iconScale: 0.76,
  showLabel: false
}

describe('colorHexSchema', () => {
  it('accepts a valid hex and uppercases it', () => {
    expect(colorHexSchema.parse('#ff5733')).toBe('#FF5733')
  })

  it('rejects invalid hex', () => {
    expect(() => colorHexSchema.parse('FF5733')).toThrow()
    expect(() => colorHexSchema.parse('#F53')).toThrow()
    expect(() => colorHexSchema.parse('#GGGGGG')).toThrow()
  })
})

describe('customizationSchema', () => {
  it('validates a correct customization object', () => {
    expect(customizationSchema.parse(validCustomization)).toMatchObject(validCustomization)
  })

  it('accepts an optional labelChar', () => {
    const parsed = customizationSchema.parse({ ...validCustomization, showLabel: true, labelChar: 'D' })
    expect(parsed.labelChar).toBe('D')
  })

  it('rejects an invalid backgroundStyle', () => {
    expect(() => customizationSchema.parse({ ...validCustomization, backgroundStyle: 'triangle' })).toThrow()
  })

  it('rejects out-of-range borderWidth and iconScale', () => {
    expect(() => customizationSchema.parse({ ...validCustomization, borderWidth: 21 })).toThrow()
    expect(() => customizationSchema.parse({ ...validCustomization, iconScale: 0 })).toThrow()
    expect(() => customizationSchema.parse({ ...validCustomization, iconScale: 1.5 })).toThrow()
  })

  it('rejects a labelChar longer than 2 characters', () => {
    expect(() => customizationSchema.parse({ ...validCustomization, labelChar: 'DEV' })).toThrow()
  })
})

describe('previewParamsSchema', () => {
  const valid = {
    faviconSourcePath: '/tmp/favicon.png',
    color: '#ff5733',
    customization: validCustomization,
    size: 128
  }

  it('validates correct params and transforms color', () => {
    const parsed = previewParamsSchema.parse(valid)
    expect(parsed.color).toBe('#FF5733')
    expect(parsed.size).toBe(128)
  })

  it('rejects missing required fields', () => {
    const { faviconSourcePath, ...rest } = valid
    expect(() => previewParamsSchema.parse(rest)).toThrow()
  })

  it('rejects out-of-range sizes', () => {
    expect(() => previewParamsSchema.parse({ ...valid, size: 8 })).toThrow()
    expect(() => previewParamsSchema.parse({ ...valid, size: 512 })).toThrow()
  })
})

describe('applyInputSchema', () => {
  const validInput = {
    project: {
      rootPath: '/tmp/project',
      canonicalPath: '/tmp/project',
      displayName: 'project',
      packageManager: 'pnpm',
      hasPackageJson: true,
      dependencies: { next: '14.0.0' },
      devDependencies: {},
      lockfile: 'pnpm-lock.yaml',
      directoryStructure: ['app/layout.tsx'],
      configFiles: ['next.config.js'],
      isGitRepo: true
    },
    integration: {
      frameworkId: 'next-app-router',
      layoutFile: '/tmp/project/app/layout.tsx',
      documentFile: null,
      htmlFile: null,
      metadataExports: ['metadata'],
      existingIcons: [],
      faviconSource: '/tmp/project/app/favicon.ico',
      faviconFormat: 'ico',
      needsMigration: false,
      migrationDetails: []
    },
    detection: {
      frameworkId: 'next-app-router',
      displayName: 'Next.js (App Router)',
      confidence: 'high' as const,
      faviconCandidates: [
        {
          path: '/tmp/project/app/favicon.ico',
          relativePath: 'app/favicon.ico',
          source: 'file-convention',
          confidence: 90,
          format: 'ico' as const
        }
      ],
      faviconSource: '/tmp/project/app/favicon.ico',
      faviconIntegrationFile: '/tmp/project/app/layout.tsx',
      environmentStrategy: 'Metadata export',
      warnings: []
    },
    devColor: '#f97316',
    previewColor: '#7c3aed',
    customization: validCustomization,
    faviconSourcePath: '/tmp/project/app/favicon.ico'
  }

  it('validates a complete input and transforms colors', () => {
    const parsed = applyInputSchema.parse(validInput)
    expect(parsed.devColor).toBe('#F97316')
    expect(parsed.previewColor).toBe('#7C3AED')
    expect(parsed.detection.confidence).toBe('high')
  })

  it('rejects an invalid confidence enum', () => {
    const bad = { ...validInput, detection: { ...validInput.detection, confidence: 'low' } }
    expect(() => applyInputSchema.parse(bad)).toThrow()
  })

  it('rejects an invalid favicon candidate format', () => {
    const bad = {
      ...validInput,
      detection: {
        ...validInput.detection,
        faviconCandidates: [{ ...validInput.detection.faviconCandidates[0], format: 'gif' }]
      }
    }
    expect(() => applyInputSchema.parse(bad)).toThrow()
  })
})

describe('storedProjectSchema', () => {
  const valid = {
    canonicalPath: '/tmp/project',
    displayName: 'project',
    framework: 'next-app-router',
    faviconSource: '/tmp/project/app/favicon.ico',
    devColor: '#F97316',
    previewColor: '#7C3AED',
    customization: validCustomization,
    lastApplied: null,
    lastOpened: '2026-07-14T00:00:00.000Z'
  }

  it('validates a stored project', () => {
    expect(storedProjectSchema.parse(valid)).toMatchObject({ framework: 'next-app-router' })
  })

  it('accepts a null faviconSource', () => {
    expect(storedProjectSchema.parse({ ...valid, faviconSource: null }).faviconSource).toBeNull()
  })

  it('rejects a missing required field', () => {
    const { displayName, ...rest } = valid
    expect(() => storedProjectSchema.parse(rest)).toThrow()
  })
})
