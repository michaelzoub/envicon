import { exec } from 'child_process'
import { promisify } from 'util'
import { access } from 'fs/promises'
import { join } from 'path'
import type { GitStatus } from '@shared/types'

const execAsync = promisify(exec)

export async function getGitStatus(projectPath: string): Promise<GitStatus> {
  // Check if it's a git repo
  try {
    await access(join(projectPath, '.git'))
  } catch {
    return { state: 'unavailable', modifiedFiles: 0, isRepo: false }
  }

  try {
    // Get porcelain status
    const { stdout } = await execAsync('git status --porcelain', { cwd: projectPath })
    const lines = stdout.trim().split('\n').filter((l) => l.trim() !== '')
    const modifiedFiles = lines.length

    return {
      state: modifiedFiles > 0 ? 'modified' : 'clean',
      modifiedFiles,
      isRepo: true
    }
  } catch {
    return { state: 'unavailable', modifiedFiles: 0, isRepo: true }
  }
}

export async function getDiff(projectPath: string, files: string[]): Promise<string> {
  try {
    const fileArgs = files.map((f) => `"${f}"`).join(' ')
    const { stdout } = await execAsync(`git diff -- ${fileArgs}`, { cwd: projectPath })
    return stdout
  } catch {
    return ''
  }
}
