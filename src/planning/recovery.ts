import { readFile, writeFile, mkdir, access, rename, unlink } from 'fs/promises'
import { join, dirname } from 'path'
import { createHash } from 'crypto'
import { app } from 'electron'
import type { AppliedChangeRecord, RevertResult } from '@shared/types'
import { APP_VERSION } from '@shared/constants'

function getRecoveryDir(): string {
  // Use app data directory or fallback to home
  try {
    return join(app.getPath('userData'), 'recovery')
  } catch {
    // Not in Electron context (tests)
    const home = process.env.HOME || process.env.USERPROFILE || '/tmp'
    return join(home, '.envicon', 'recovery')
  }
}

function getRecoveryPath(projectPath: string): string {
  const hash = createHash('sha256').update(projectPath).digest('hex').slice(0, 16)
  return join(getRecoveryDir(), `${hash}.json`)
}

export function hashContent(content: string): string {
  return createHash('sha256').update(content).digest('hex')
}

export async function hashFile(filePath: string): Promise<string> {
  const content = await readFile(filePath)
  return createHash('sha256').update(content).digest('hex')
}

export async function createRecoveryRecord(
  projectPath: string,
  frameworkAdapter: string,
  filesToBackup: Array<{ path: string; content: string }>,
  movedFiles: Array<{ from: string; to: string }>,
  generatedFiles: string[],
  devColor: string,
  previewColor: string,
  customization: any
): Promise<AppliedChangeRecord> {
  const originalFileHashes: Record<string, string> = {}
  const originalFileContents: Record<string, string> = {}

  for (const file of filesToBackup) {
    originalFileHashes[file.path] = hashContent(file.content)
    originalFileContents[file.path] = file.content
  }

  const movedRecords = movedFiles.map((m) => ({
    from: m.from,
    to: m.to,
    originalHash: '' // Will be filled by caller
  }))

  return {
    projectPath,
    frameworkAdapter,
    timestamp: new Date().toISOString(),
    originalFileHashes,
    originalFileContents,
    movedFiles: movedRecords,
    generatedFiles,
    devColor,
    previewColor,
    customization,
    appVersion: APP_VERSION
  }
}

export async function saveRecoveryRecord(record: AppliedChangeRecord): Promise<string> {
  const path = getRecoveryPath(record.projectPath)
  await mkdir(dirname(path), { recursive: true })
  const tempPath = path + '.tmp'
  await writeFile(tempPath, JSON.stringify(record, null, 2), 'utf-8')
  await rename(tempPath, path)
  return path
}

export async function loadRecoveryRecord(projectPath: string): Promise<AppliedChangeRecord | null> {
  const path = getRecoveryPath(projectPath)
  try {
    await access(path)
    const content = await readFile(path, 'utf-8')
    return JSON.parse(content) as AppliedChangeRecord
  } catch {
    return null
  }
}

export async function deleteRecoveryRecord(projectPath: string): Promise<void> {
  const path = getRecoveryPath(projectPath)
  try {
    await unlink(path)
  } catch {
    // Already deleted
  }
}

export async function writeAtomic(filePath: string, content: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const tempPath = filePath + '.envicon-tmp'
  await writeFile(tempPath, content, 'utf-8')
  await rename(tempPath, filePath)
}

export async function writeBinaryAtomic(filePath: string, buffer: Buffer): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  const tempPath = filePath + '.envicon-tmp'
  await writeFile(tempPath, buffer)
  await rename(tempPath, filePath)
}

export async function rollbackFiles(
  record: AppliedChangeRecord
): Promise<{ restoredFiles: string[]; removedFiles: string[]; errors: string[] }> {
  const restoredFiles: string[] = []
  const removedFiles: string[] = []
  const errors: string[] = []

  // Restore original file contents
  for (const [filePath, content] of Object.entries(record.originalFileContents)) {
    try {
      await writeAtomic(filePath, content)
      restoredFiles.push(filePath)
    } catch (e) {
      errors.push(`Failed to restore ${filePath}: ${e}`)
    }
  }

  // Remove generated files
  for (const filePath of record.generatedFiles) {
    try {
      await unlink(filePath)
      removedFiles.push(filePath)
    } catch {
      // File may already be removed
    }
  }

  // Restore moved files (move them back)
  for (const move of record.movedFiles) {
    try {
      const content = await readFile(move.to)
      await writeFile(move.from, content)
      await unlink(move.to)
      restoredFiles.push(move.from)
      removedFiles.push(move.to)
    } catch (e) {
      errors.push(`Failed to restore moved file ${move.from}: ${e}`)
    }
  }

  return { restoredFiles, removedFiles, errors }
}
