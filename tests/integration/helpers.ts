import { join } from 'path'
import { createProjectSnapshot, analyzeProject } from '../../src/main/project/detector'
import { getAdapter } from '../../src/adapters/registry'
import { loadRecoveryRecord, rollbackFiles } from '../../src/planning/recovery'
import { DEFAULT_CUSTOMIZATION } from '../../src/shared/constants'
import { copyFixture, getTempDir, fileExists, hashDirectory, compareDirectories } from '../helpers/fixture'
import type { ApplyInput, ApplyResult, StoredProject } from '../../src/shared/types'

export interface AdapterTestContext {
  tempDir: string
  originalHashes: Map<string, string>
  applyResult: ApplyResult
}

export async function setupAdapterTest(fixtureName: string): Promise<{
  tempDir: string
  originalHashes: Map<string, string>
  input: ApplyInput
}> {
  const tempDir = await getTempDir(fixtureName)
  await copyFixture(fixtureName, tempDir)

  const originalHashes = await hashDirectory(tempDir)

  const snapshot = await createProjectSnapshot(tempDir)
  const detection = await analyzeProject(tempDir)
  const adapter = getAdapter(detection.frameworkId)
  if (!adapter) throw new Error(`No adapter for ${detection.frameworkId}`)

  const integration = await adapter.inspect(snapshot)

  // Find favicon source - detection already returns absolute paths in tempDir
  let faviconSourcePath: string | null = null
  if (detection.faviconSource) {
    faviconSourcePath = detection.faviconSource
  }
  if (!faviconSourcePath && detection.faviconCandidates.length > 0) {
    faviconSourcePath = detection.faviconCandidates[0].path
  }
  if (!faviconSourcePath) {
    // Fallback: check common paths
    for (const p of ['public/favicon.png', 'app/favicon.png', 'app/favicon.ico', 'public/favicon.ico']) {
      const test = join(tempDir, p)
      if (await fileExists(test)) {
        faviconSourcePath = test
        break
      }
    }
  }
  if (!faviconSourcePath) throw new Error('No favicon source found')

  const input: ApplyInput = {
    project: snapshot,
    integration,
    detection,
    devColor: '#F97316',
    previewColor: '#7C3AED',
    customization: { ...DEFAULT_CUSTOMIZATION },
    faviconSourcePath
  }

  return { tempDir, originalHashes, input }
}

export async function applyToProject(input: ApplyInput): Promise<ApplyResult> {
  const adapter = getAdapter(input.detection.frameworkId)!
  const plan = await adapter.plan(input)
  return adapter.apply(plan, input)
}

export async function revertProject(tempDir: string): Promise<{ restoredFiles: string[]; removedFiles: string[]; errors: string[] }> {
  const record = await loadRecoveryRecord(tempDir)
  if (!record) throw new Error('No recovery record found')
  return rollbackFiles(record)
}

export { compareDirectories, fileExists, hashDirectory }
