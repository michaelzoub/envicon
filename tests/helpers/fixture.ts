import { cp, mkdir, rm, access } from 'fs/promises'
import { join, resolve } from 'path'
import { createHash } from 'crypto'
import { readFile, readdir, stat } from 'fs/promises'

export const FIXTURES_DIR = resolve(__dirname, '../../fixtures')

export async function copyFixture(name: string, targetDir: string): Promise<string> {
  const source = join(FIXTURES_DIR, name)
  await rm(targetDir, { recursive: true, force: true })
  await mkdir(targetDir, { recursive: true })
  await cp(source, targetDir, { recursive: true })
  return targetDir
}

export function getFixturePath(name: string): string {
  return join(FIXTURES_DIR, name)
}

export async function getTempDir(name: string): Promise<string> {
  const tmp = join(process.env.TMPDIR || '/tmp', `envicon-test-${name}-${Date.now()}`)
  await mkdir(tmp, { recursive: true })
  return tmp
}

export async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function hashFile(path: string): Promise<string> {
  const content = await readFile(path)
  return createHash('sha256').update(content).digest('hex')
}

export async function hashDirectory(dir: string): Promise<Map<string, string>> {
  const hashes = new Map<string, string>()
  const ignore = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.envicon-tmp'])

  async function walk(d: string, base: string) {
    const entries = await readdir(d, { withFileTypes: true })
    for (const entry of entries) {
      if (ignore.has(entry.name)) continue
      const fullPath = join(d, entry.name)
      const relPath = join(base, entry.name)
      if (entry.isDirectory()) {
        await walk(fullPath, relPath)
      } else {
        const hash = await hashFile(fullPath)
        hashes.set(relPath, hash)
      }
    }
  }

  await walk(dir, '')
  return hashes
}

export async function compareDirectories(dir1: string, dir2: string): Promise<{ match: boolean; differences: string[] }> {
  const hashes1 = await hashDirectory(dir1)
  const hashes2 = await hashDirectory(dir2)
  const differences: string[] = []

  for (const [path, hash] of hashes1) {
    const otherHash = hashes2.get(path)
    if (!otherHash) {
      differences.push(`Only in first: ${path}`)
    } else if (hash !== otherHash) {
      differences.push(`Different: ${path}`)
    }
  }

  for (const [path] of hashes2) {
    if (!hashes1.has(path)) {
      differences.push(`Only in second: ${path}`)
    }
  }

  return { match: differences.length === 0, differences }
}
