import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { mkdir, cp, rm } from 'fs/promises'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const SCREENSHOTS_DIR = path.resolve(__dirname, '../../artifacts/screenshots')
const FIXTURES_DIR = path.resolve(__dirname, '../../fixtures')

export async function ensureScreenshotsDir(): Promise<void> {
  await mkdir(SCREENSHOTS_DIR, { recursive: true })
}

export async function launchEnvicon(): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [path.join(__dirname, '../../out/main/index.js')],
    env: { ...process.env, ENVICON_E2E: '1' }
  })
  // The panel is auto-shown when ENVICON_E2E=1. Wait for it.
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  // Give the panel a moment to become visible
  await page.waitForTimeout(500)
  return { app, page }
}

export async function screenshot(page: Page, name: string): Promise<void> {
  await ensureScreenshotsDir()
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, `${name}.png`)
  })
}

export async function closeEnvicon(app: ElectronApplication): Promise<void> {
  await app.close().catch(() => {})
}

export function getFixturePath(name: string): string {
  return path.join(FIXTURES_DIR, name)
}

export async function copyFixtureToTemp(name: string): Promise<string> {
  const tempDir = path.join(process.env.TMPDIR || '/tmp', `envicon-e2e-${name}-${Date.now()}`)
  await mkdir(tempDir, { recursive: true })
  await cp(getFixturePath(name), tempDir, { recursive: true })
  return tempDir
}

export async function cleanupTempDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}

export { SCREENSHOTS_DIR }
