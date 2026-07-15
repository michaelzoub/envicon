import { readFile, writeFile, mkdir, access } from 'fs/promises'
import { join, dirname } from 'path'
import { app } from 'electron'
import type { StoredProject } from '@shared/types'
import { storedProjectSchema } from '@shared/schemas'

function getDataDir(): string {
  try {
    return join(app.getPath('userData'), 'projects')
  } catch {
    const home = process.env.HOME || process.env.USERPROFILE || '/tmp'
    return join(home, '.envicon', 'projects')
  }
}

function getProjectsFile(): string {
  return join(getDataDir(), 'recent.json')
}

function getProjectFile(canonicalPath: string): string {
  const crypto = require('crypto')
  const hash = crypto.createHash('sha256').update(canonicalPath).digest('hex').slice(0, 16)
  return join(getDataDir(), `${hash}.json`)
}

export async function getRecentProjects(): Promise<StoredProject[]> {
  try {
    const content = await readFile(getProjectsFile(), 'utf-8')
    const data = JSON.parse(content)
    if (!Array.isArray(data)) return []
    return data
      .map((item: any) => {
        const result = storedProjectSchema.safeParse(item)
        return result.success ? result.data : null
      })
      .filter((p: any): p is StoredProject => p !== null)
  } catch {
    return []
  }
}

export async function saveProjectSettings(settings: StoredProject): Promise<void> {
  // Save individual project file
  const projectFile = getProjectFile(settings.canonicalPath)
  await mkdir(dirname(projectFile), { recursive: true })
  await writeFile(projectFile, JSON.stringify(settings, null, 2), 'utf-8')

  // Update recent projects list
  const recent = await getRecentProjects()
  const filtered = recent.filter((p) => p.canonicalPath !== settings.canonicalPath)
  filtered.unshift(settings)

  // Keep last 20 projects
  const trimmed = filtered.slice(0, 20)
  await mkdir(dirname(getProjectsFile()), { recursive: true })
  await writeFile(getProjectsFile(), JSON.stringify(trimmed, null, 2), 'utf-8')
}

export async function getProjectSettings(canonicalPath: string): Promise<StoredProject | null> {
  try {
    const projectFile = getProjectFile(canonicalPath)
    await access(projectFile)
    const content = await readFile(projectFile, 'utf-8')
    const data = JSON.parse(content)
    const result = storedProjectSchema.safeParse(data)
    return result.success ? result.data : null
  } catch {
    return null
  }
}
