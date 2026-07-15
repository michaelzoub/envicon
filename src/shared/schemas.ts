import { z } from 'zod'

export const colorHexSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color. Expected format: #RRGGBB')
  .transform((v) => v.toUpperCase())

export const customizationSchema = z.object({
  backgroundStyle: z.enum(['rounded-square', 'circle', 'border']),
  borderWidth: z.number().min(0).max(20),
  iconScale: z.number().min(0.1).max(1.0),
  showLabel: z.boolean(),
  labelChar: z.string().max(2).optional()
})

export const projectSnapshotSchema = z.object({
  rootPath: z.string().min(1),
  canonicalPath: z.string().min(1),
  displayName: z.string().min(1),
  packageManager: z.string().nullable(),
  hasPackageJson: z.boolean(),
  dependencies: z.record(z.string()),
  devDependencies: z.record(z.string()),
  lockfile: z.string().nullable(),
  directoryStructure: z.array(z.string()),
  configFiles: z.array(z.string()),
  isGitRepo: z.boolean()
})

export const previewParamsSchema = z.object({
  faviconSourcePath: z.string().min(1),
  color: colorHexSchema,
  customization: customizationSchema,
  size: z.number().min(16).max(256),
  labelChar: z.string().max(2).optional()
})

export const readImageSchema = z.object({
  path: z.string().min(1),
  size: z.number().min(16).max(256)
})

export const applyInputSchema = z.object({
  project: projectSnapshotSchema,
  integration: z.object({
    frameworkId: z.string(),
    layoutFile: z.string().nullable(),
    documentFile: z.string().nullable(),
    htmlFile: z.string().nullable(),
    metadataExports: z.array(z.string()),
    existingIcons: z.array(z.string()),
    faviconSource: z.string(),
    faviconFormat: z.string(),
    needsMigration: z.boolean(),
    migrationDetails: z.array(z.string())
  }),
  detection: z.object({
    frameworkId: z.string(),
    displayName: z.string(),
    confidence: z.enum(['high', 'multiple', 'manual']),
    faviconCandidates: z.array(
      z.object({
        path: z.string(),
        relativePath: z.string(),
        source: z.string(),
        confidence: z.number(),
        format: z.enum(['ico', 'png', 'svg', 'jpeg', 'unknown'])
      })
    ),
    faviconSource: z.string().nullable(),
    faviconIntegrationFile: z.string().nullable(),
    environmentStrategy: z.string(),
    warnings: z.array(z.string())
  }),
  devColor: colorHexSchema,
  previewColor: colorHexSchema,
  customization: customizationSchema,
  faviconSourcePath: z.string().min(1)
})

export const storedProjectSchema = z.object({
  canonicalPath: z.string(),
  displayName: z.string(),
  framework: z.string(),
  faviconSource: z.string().nullable(),
  devColor: z.string(),
  previewColor: z.string(),
  customization: customizationSchema,
  lastApplied: z.string().nullable(),
  lastOpened: z.string()
})

export const analyzeProjectSchema = z.object({
  path: z.string().min(1)
})

export const revertSchema = z.object({
  projectPath: z.string().min(1)
})

// ---------------------------------------------------------------------------
// Vercel schemas
// ---------------------------------------------------------------------------

export const vercelTokenSchema = z.string().min(1)

export const vercelTeamIdSchema = z.string().min(1)

export const vercelProjectIdSchema = z.string().min(1)

export const vercelEnvTargetSchema = z.enum(['production', 'preview', 'development'])

export const vercelEnvTypeSchema = z.enum(['encrypted', 'plain'])

export const vercelEnvVarInputSchema = z.object({
  key: z.string().min(1).max(100),
  value: z.string(),
  type: vercelEnvTypeSchema,
  target: z.array(vercelEnvTargetSchema).min(1),
  customEnvironmentIds: z.array(z.string()).optional()
})

export const vercelListProjectsSchema = z.object({
  teamId: vercelTeamIdSchema
})

export const vercelProjectDetailSchema = z.object({
  projectId: vercelProjectIdSchema,
  teamId: vercelTeamIdSchema
})

export const vercelListEnvVarsSchema = z.object({
  projectId: vercelProjectIdSchema,
  teamId: vercelTeamIdSchema
})

export const vercelCreateEnvVarSchema = z.object({
  projectId: vercelProjectIdSchema,
  teamId: vercelTeamIdSchema,
  input: vercelEnvVarInputSchema
})

export const vercelUpdateEnvVarSchema = z.object({
  projectId: vercelProjectIdSchema,
  teamId: vercelTeamIdSchema,
  envId: z.string().min(1),
  input: vercelEnvVarInputSchema
})

export const vercelDeleteEnvVarSchema = z.object({
  projectId: vercelProjectIdSchema,
  teamId: vercelTeamIdSchema,
  envId: z.string().min(1)
})
