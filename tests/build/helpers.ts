import { exec, spawn, ChildProcess } from 'child_process'
import { promisify } from 'util'
import { mkdir, rm } from 'fs/promises'
import { join } from 'path'
import { chromium, type Browser, type Page } from '@playwright/test'
import net from 'net'

import { createProjectSnapshot, analyzeProject } from '../../src/main/project/detector'
import { getAdapter } from '../../src/adapters/registry'
import { DEFAULT_CUSTOMIZATION } from '@shared/constants'
import type { ApplyInput, ApplyResult } from '@shared/types'

const execAsync = promisify(exec)

export { execAsync }

// ---------------------------------------------------------------------------
// Temp directory management
// ---------------------------------------------------------------------------

export async function makeTempDir(prefix: string): Promise<string> {
  const tmp = join(process.env.TMPDIR || '/tmp', `envicon-build-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  await mkdir(tmp, { recursive: true })
  return tmp
}

export async function cleanupDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// Apply Envicon changes to a project directory
// ---------------------------------------------------------------------------

export async function applyEnvicon(
  projectDir: string,
  devColor: string,
  previewColor: string
): Promise<ApplyResult> {
  const snapshot = await createProjectSnapshot(projectDir)
  const detection = await analyzeProject(projectDir)
  const adapter = getAdapter(detection.frameworkId)
  if (!adapter) {
    throw new Error(`No adapter found for framework: ${detection.frameworkId}`)
  }

  const integration = await adapter.inspect(snapshot)

  const faviconSourcePath =
    detection.faviconSource || integration.faviconSource || null
  if (!faviconSourcePath) {
    throw new Error('No favicon source found in project')
  }

  const input: ApplyInput = {
    project: snapshot,
    integration,
    detection,
    devColor,
    previewColor,
    customization: { ...DEFAULT_CUSTOMIZATION },
    faviconSourcePath
  }

  const plan = await adapter.plan(input)
  const result = await adapter.apply(plan, input)

  if (!result.success) {
    throw new Error(`Apply failed: ${result.errors.join(', ')}`)
  }

  return result
}

// ---------------------------------------------------------------------------
// Command execution
// ---------------------------------------------------------------------------

export async function runCommand(
  command: string,
  cwd: string,
  env?: Record<string, string>,
  timeoutMs: number = 120000
): Promise<{ stdout: string; stderr: string }> {
  return execAsync(command, {
    cwd,
    env: { ...process.env, ...env },
    timeout: timeoutMs,
    maxBuffer: 10 * 1024 * 1024
  })
}

export async function installDependencies(cwd: string): Promise<void> {
  // Try pnpm first (lockfile in project), then npm
  try {
    await runCommand('pnpm install --prefer-offline', cwd, undefined, 180000)
  } catch {
    await runCommand('npm install', cwd, undefined, 180000)
  }
}

// ---------------------------------------------------------------------------
// Port management
// ---------------------------------------------------------------------------

export function waitForPort(port: number, timeoutMs: number = 30000): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now()

    function attempt(): void {
      const socket = new net.Socket()
      socket.setTimeout(2000)

      socket.once('connect', () => {
        socket.destroy()
        resolve()
      })

      socket.once('error', () => {
        socket.destroy()
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Port ${port} did not become available within ${timeoutMs}ms`))
        } else {
          setTimeout(attempt, 500)
        }
      })

      socket.once('timeout', () => {
        socket.destroy()
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Port ${port} did not become available within ${timeoutMs}ms`))
        } else {
          setTimeout(attempt, 500)
        }
      })

      socket.connect(port, '127.0.0.1')
    }

    // Give the server a moment to start before first attempt
    setTimeout(attempt, 500)
  })
}

export async function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(true)
    })
    socket.connect(port, '127.0.0.1')
  })
}

// ---------------------------------------------------------------------------
// Server management
// ---------------------------------------------------------------------------

export async function startServer(
  command: string,
  cwd: string,
  port: number,
  env?: Record<string, string>
): Promise<ChildProcess> {
  const parts = command.split(' ')
  const child = spawn(parts[0], parts.slice(1), {
    cwd,
    env: { ...process.env, ...env },
    stdio: 'pipe',
    shell: process.platform === 'win32'
  })

  // Capture output for debugging
  child.stdout?.on('data', (data) => {
    // Server output - available for debugging if needed
  })
  child.stderr?.on('data', (data) => {
    // Server error output - available for debugging if needed
  })

  await waitForPort(port, 30000)
  return child
}

export function stopServer(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) {
      resolve()
      return
    }
    child.once('exit', () => resolve())
    try {
      // Send SIGTERM for graceful shutdown
      child.kill('SIGTERM')
      // Force kill after 5 seconds
      setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // Already dead
        }
      }, 5000)
    } catch {
      resolve()
    }
  })
}

// ---------------------------------------------------------------------------
// Browser management
// ---------------------------------------------------------------------------

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ headless: true })
}

// ---------------------------------------------------------------------------
// Favicon verification helpers
// ---------------------------------------------------------------------------

export interface FaviconCheckResult {
  href: string
  status: number
  duplicateCount: number
  iconLinks: Array<{ rel: string; href: string }>
}

export async function checkFavicon(
  page: Page,
  baseUrl: string
): Promise<FaviconCheckResult> {
  // Get all link elements with rel containing "icon"
  const iconLinks = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('link[rel~="icon"], link[rel~="shortcut"]'))
    return links.map((link) => ({
      rel: link.getAttribute('rel') || '',
      href: link.getAttribute('href') || ''
    }))
  })

  // Determine the active favicon href from the first icon link
  const href = iconLinks.length > 0 ? iconLinks[0].href : ''

  // Check if the favicon asset returns HTTP 200
  let status = 0
  if (href) {
    // Resolve relative URLs
    const fullUrl = href.startsWith('http') ? href : `${baseUrl}${href.startsWith('/') ? '' : '/'}${href}`
    const response = await page.goto(fullUrl, { waitUntil: 'networkidle' }).catch(() => null)
    status = response?.status() ?? 0
  }

  return {
    href,
    status,
    duplicateCount: iconLinks.length,
    iconLinks
  }
}

/**
 * Checks the favicon href for a specific environment suffix.
 * For development: should contain /env-favicon-development.png
 * For preview: should contain /env-favicon-preview.png
 * For production: should NOT contain env-favicon- prefix
 */
export function expectEnvFavicon(
  result: FaviconCheckResult,
  env: 'development' | 'preview' | 'production'
): void {
  if (env === 'development') {
    if (!result.href.includes('/env-favicon-development.png')) {
      throw new Error(
        `Expected favicon href to contain /env-favicon-development.png but got: ${result.href}`
      )
    }
  } else if (env === 'preview') {
    if (!result.href.includes('/env-favicon-preview.png')) {
      throw new Error(
        `Expected favicon href to contain /env-favicon-preview.png but got: ${result.href}`
      )
    }
  } else if (env === 'production') {
    if (result.href.includes('env-favicon-')) {
      throw new Error(
        `Expected favicon href to NOT contain env-favicon- prefix but got: ${result.href}`
      )
    }
  }
}
