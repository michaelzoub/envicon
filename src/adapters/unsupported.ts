import type {
  FrameworkAdapter,
  ProjectSnapshot,
  DetectionResult,
  ProjectIntegration,
  ApplyInput,
  ChangePlan,
  ApplyResult,
  VerificationResult,
  AppliedChangeRecord,
  RevertResult
} from '@shared/types'
import { generateAssets } from './shared'
import { writeBinaryAtomic } from '../planning/recovery'
import { saveRecoveryRecord, createRecoveryRecord } from '../planning/recovery'

export const unsupportedAdapter: FrameworkAdapter = {
  id: 'unsupported',
  displayName: 'Unsupported or unknown',

  detect(project: ProjectSnapshot): DetectionResult {
    return {
      frameworkId: 'unsupported',
      displayName: 'Unsupported or unknown',
      confidence: 'manual',
      faviconCandidates: [],
      faviconSource: null,
      faviconIntegrationFile: null,
      environmentStrategy: 'Manual integration required',
      warnings: ['This project does not match any supported framework. You can still generate favicon assets, but integration code must be added manually.']
    }
  },

  async inspect(project: ProjectSnapshot): Promise<ProjectIntegration> {
    return {
      frameworkId: 'unsupported',
      layoutFile: null,
      documentFile: null,
      htmlFile: null,
      metadataExports: [],
      existingIcons: [],
      faviconSource: '',
      faviconFormat: 'unknown',
      needsMigration: false,
      migrationDetails: []
    }
  },

  async plan(input: ApplyInput): Promise<ChangePlan> {
    const { devPath, previewPath } = await generateAssets(input)
    return {
      filesToCreate: [
        {
          type: 'create',
          path: devPath,
          relativePath: 'public/' + devPath.split('/').pop(),
          description: 'Development environment favicon (128x128 PNG)'
        },
        {
          type: 'create',
          path: previewPath,
          relativePath: 'public/' + previewPath.split('/').pop(),
          description: 'Preview/Staging environment favicon (128x128 PNG)'
        }
      ],
      filesToModify: [],
      filesToMove: [],
      warnings: [
        'No supported framework detected. Assets will be generated but you must manually integrate them.',
        'Manual integration: add environment-aware favicon link tags to your HTML or framework config.'
      ],
      reversible: true,
      diff: 'No source code changes will be made.\n\nManual integration instructions:\n1. Add the generated PNG files to your public/static directory\n2. Add a favicon link that selects based on environment:\n   <script>\n   var env = /* your environment detection */;\n   var icon = env === "production" ? "/favicon.ico" : env === "preview" ? "/env-favicon-preview.png" : "/env-favicon-development.png";\n   document.querySelector("link[rel=icon]").href = icon;\n   </script>',
      integrationCode: 'Manual integration required - see instructions above.'
    }
  },

  async apply(plan: ChangePlan, input: ApplyInput): Promise<ApplyResult> {
    try {
      const { devPath, previewPath, devBuffer, previewBuffer } = await generateAssets(input)

      await writeBinaryAtomic(devPath, devBuffer)
      await writeBinaryAtomic(previewPath, previewBuffer)

      const record = await createRecoveryRecord(
        input.project.rootPath,
        'unsupported',
        [],
        [],
        [devPath, previewPath],
        input.devColor,
        input.previewColor,
        input.customization
      )
      const recordPath = await saveRecoveryRecord(record)

      return {
        success: true,
        createdFiles: [devPath, previewPath],
        modifiedFiles: [],
        movedFiles: [],
        errors: [],
        recoveryRecordPath: recordPath
      }
    } catch (e: any) {
      return {
        success: false,
        createdFiles: [],
        modifiedFiles: [],
        movedFiles: [],
        errors: [e.message || String(e)],
        recoveryRecordPath: ''
      }
    }
  },

  async verify(project: ProjectSnapshot): Promise<VerificationResult> {
    return {
      valid: true,
      issues: [],
      devFaviconCorrect: false,
      previewFaviconCorrect: false,
      productionFaviconCorrect: true
    }
  },

  async revert(record: AppliedChangeRecord): Promise<RevertResult> {
    const { rollbackFiles } = await import('../planning/recovery')
    const { restoredFiles, removedFiles, errors } = await rollbackFiles(record)
    return {
      success: errors.length === 0,
      revertedFiles: [...restoredFiles, ...removedFiles],
      removedFiles,
      restoredFiles,
      errors
    }
  }
}
