import { readFile, writeFile, mkdir, access } from 'fs/promises'
import { join, dirname } from 'path'
import { app, safeStorage } from 'electron'

function getTokenDir(): string {
  try {
    return join(app.getPath('userData'), 'secrets')
  } catch {
    const home = process.env.HOME || process.env.USERPROFILE || '/tmp'
    return join(home, '.envicon', 'secrets')
  }
}

function getTokenFile(): string {
  return join(getTokenDir(), 'vercel-token.enc')
}

export async function saveVercelToken(token: string): Promise<void> {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Secure storage is not available on this system.')
  }
  const encrypted = safeStorage.encryptString(token)
  const file = getTokenFile()
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, encrypted, 'binary')
}

export async function getVercelToken(): Promise<string | null> {
  try {
    const file = getTokenFile()
    await access(file)
    if (!safeStorage.isEncryptionAvailable()) {
      return null
    }
    const buffer = await readFile(file, 'binary')
    const decoded = safeStorage.decryptString(Buffer.from(buffer, 'binary'))
    return decoded
  } catch {
    return null
  }
}

export async function hasVercelToken(): Promise<boolean> {
  const token = await getVercelToken()
  return token !== null && token.length > 0
}

export async function deleteVercelToken(): Promise<void> {
  const { unlink } = await import('fs/promises')
  try {
    await unlink(getTokenFile())
  } catch {
    // ignore if file doesn't exist
  }
}
