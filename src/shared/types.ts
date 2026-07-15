// Core type definitions for Envicon

export type NormalizedEnv = 'development' | 'preview' | 'production'

export type RawEnvValue =
  | 'development'
  | 'dev'
  | 'local'
  | 'preview'
  | 'staging'
  | 'test'
  | 'production'
  | 'prod'
  | string

export type BackgroundStyle = 'rounded-square' | 'circle' | 'border'

export type ConfidenceLevel = 'high' | 'multiple' | 'manual'

export type GitState = 'clean' | 'modified' | 'unavailable'

export interface ColorConfig {
  hex: string
  r: number
  g: number
  b: number
}

export interface CustomizationOptions {
  backgroundStyle: BackgroundStyle
  borderWidth: number
  iconScale: number
  showLabel: boolean
  labelChar?: string
}

export interface ProjectSnapshot {
  rootPath: string
  canonicalPath: string
  displayName: string
  packageManager: string | null
  hasPackageJson: boolean
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  lockfile: string | null
  directoryStructure: string[]
  configFiles: string[]
  isGitRepo: boolean
}

export interface FaviconCandidate {
  path: string
  relativePath: string
  source: string
  confidence: number
  format: 'ico' | 'png' | 'svg' | 'jpeg' | 'unknown'
}

export interface DetectionResult {
  frameworkId: string
  displayName: string
  confidence: ConfidenceLevel
  faviconCandidates: FaviconCandidate[]
  faviconSource: string | null
  faviconIntegrationFile: string | null
  environmentStrategy: string
  warnings: string[]
}

export interface ProjectIntegration {
  frameworkId: string
  layoutFile: string | null
  documentFile: string | null
  htmlFile: string | null
  metadataExports: string[]
  existingIcons: string[]
  faviconSource: string
  faviconFormat: string
  needsMigration: boolean
  migrationDetails: string[]
}

export interface FileChange {
  type: 'create' | 'modify' | 'move' | 'delete'
  path: string
  relativePath: string
  description: string
  content?: string
  originalContent?: string
  newContent?: string
  fromPath?: string
  toPath?: string
}

export interface ChangePlan {
  filesToCreate: FileChange[]
  filesToModify: FileChange[]
  filesToMove: FileChange[]
  warnings: string[]
  reversible: boolean
  diff: string
  integrationCode: string
}

export interface ApplyInput {
  project: ProjectSnapshot
  integration: ProjectIntegration
  detection: DetectionResult
  devColor: string
  previewColor: string
  customization: CustomizationOptions
  faviconSourcePath: string
}

export interface ApplyResult {
  success: boolean
  createdFiles: string[]
  modifiedFiles: string[]
  movedFiles: Array<{ from: string; to: string }>
  errors: string[]
  recoveryRecordPath: string
}

export interface VerificationResult {
  valid: boolean
  issues: string[]
  devFaviconCorrect: boolean
  previewFaviconCorrect: boolean
  productionFaviconCorrect: boolean
}

export interface AppliedChangeRecord {
  projectPath: string
  frameworkAdapter: string
  timestamp: string
  originalFileHashes: Record<string, string>
  originalFileContents: Record<string, string>
  movedFiles: Array<{ from: string; to: string; originalHash: string }>
  generatedFiles: string[]
  devColor: string
  previewColor: string
  customization: CustomizationOptions
  appVersion: string
}

export interface RevertResult {
  success: boolean
  revertedFiles: string[]
  removedFiles: string[]
  restoredFiles: string[]
  errors: string[]
}

export interface StoredProject {
  canonicalPath: string
  displayName: string
  framework: string
  faviconSource: string | null
  devColor: string
  previewColor: string
  customization: CustomizationOptions
  lastApplied: string | null
  lastOpened: string
}

export interface FrameworkAdapter {
  id: string
  displayName: string
  detect(project: ProjectSnapshot): DetectionResult
  inspect(project: ProjectSnapshot): Promise<ProjectIntegration>
  plan(input: ApplyInput): Promise<ChangePlan>
  apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult>
  verify(project: ProjectSnapshot): Promise<VerificationResult>
  revert(record: AppliedChangeRecord): Promise<RevertResult>
}

export interface GitStatus {
  state: GitState
  modifiedFiles: number
  isRepo: boolean
}

export interface EnviconAPI {
  selectProject: () => Promise<string | null>
  selectImage: () => Promise<string | null>
  analyzeProject: (path: string) => Promise<DetectionResult>
  inspectProject: (path: string) => Promise<ProjectIntegration>
  generatePreview: (params: PreviewParams) => Promise<string>
  readImage: (path: string, size: number) => Promise<string>
  planChanges: (input: ApplyInput) => Promise<ChangePlan>
  applyChanges: (input: ApplyInput) => Promise<ApplyResult>
  verifyProject: (path: string) => Promise<VerificationResult>
  revertChanges: (projectPath: string) => Promise<RevertResult>
  getRecentProjects: () => Promise<StoredProject[]>
  getProjectSettings: (canonicalPath: string) => Promise<StoredProject | null>
  saveProjectSettings: (settings: StoredProject) => Promise<void>
  getGitStatus: (path: string) => Promise<GitStatus>
  openInFinder: (path: string) => Promise<void>
  openFile: (path: string) => Promise<void>
  getAppVersion: () => Promise<string>
  // Vercel
  vercelHasToken: () => Promise<boolean>
  vercelSaveToken: (token: string) => Promise<void>
  vercelDeleteToken: () => Promise<void>
  vercelListTeams: () => Promise<VercelTeam[]>
  vercelListProjects: (teamId: string) => Promise<VercelProject[]>
  vercelGetProjectDetail: (projectId: string, teamId: string) => Promise<VercelProjectDetail>
  vercelListEnvVars: (projectId: string, teamId: string) => Promise<VercelEnvVar[]>
  vercelCreateEnvVar: (projectId: string, teamId: string, input: VercelEnvVarInput) => Promise<VercelEnvVar>
  vercelUpdateEnvVar: (projectId: string, teamId: string, envId: string, input: VercelEnvVarInput) => Promise<VercelEnvVar>
  vercelDeleteEnvVar: (projectId: string, teamId: string, envId: string) => Promise<void>
  // Menu-bar / panel control
  closePanel: () => void
  quitApp: () => void
  getLaunchAtLogin: () => Promise<boolean>
  setLaunchAtLogin: (enabled: boolean) => Promise<boolean>
}

export interface PreviewParams {
  faviconSourcePath: string
  color: string
  customization: CustomizationOptions
  size: number
  labelChar?: string
}

export interface IPCResponse<T> {
  success: boolean
  data?: T
  error?: string
}

// ---------------------------------------------------------------------------
// Vercel environment variable management
// ---------------------------------------------------------------------------

export interface VercelTeam {
  id: string
  name: string
  slug: string
}

export interface VercelProject {
  id: string
  name: string
  framework: string | null
}

export interface VercelCustomEnvironment {
  id: string
  name: string
  description?: string
}

export type VercelEnvTarget = 'production' | 'preview' | 'development'

export type VercelEnvType = 'encrypted' | 'plain' | 'sensitive' | 'system'

export interface VercelEnvVar {
  id: string
  key: string
  value: string
  type: VercelEnvType
  target: VercelEnvTarget[]
  customEnvironmentIds?: string[]
}

export interface VercelEnvVarInput {
  key: string
  value: string
  type: 'encrypted' | 'plain'
  target: VercelEnvTarget[]
  customEnvironmentIds?: string[]
}

export interface VercelProjectDetail {
  project: VercelProject
  customEnvironments: VercelCustomEnvironment[]
}
