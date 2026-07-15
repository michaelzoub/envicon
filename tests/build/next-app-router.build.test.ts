import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { join } from 'path'
import { rm } from 'fs/promises'
import { chromium, type Browser, type Page } from '@playwright/test'
import {
  makeTempDir,
  cleanupDir,
  applyEnvicon,
  installDependencies,
  runCommand,
  startServer,
  stopServer,
  launchBrowser,
  checkFavicon,
  expectEnvFavicon
} from './helpers'
import { copyFixture } from '../helpers/fixture'

const FIXTURE = 'next-app-router'
let tempDir: string
let browser: Browser

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close().catch(() => {})
  if (tempDir) await cleanupDir(tempDir).catch(() => {})
})

describe('Next.js App Router build verification', () => {
  it('builds and serves correct favicon for development', async () => {
    tempDir = await makeTempDir('next-app-build-dev')
    await copyFixture(FIXTURE, tempDir)
    await applyEnvicon(tempDir, '#F97316', '#7C3AED')
    await installDependencies(tempDir)

    // Build with development env
    await runCommand('npx next build', tempDir, { APP_ENV: 'development' })

    // Start server
    const server = await startServer('npx next start', tempDir, 3000)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:3000', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:3000')
      expectEnvFavicon(result, 'development')
      expect(result.duplicateCount).toBeLessThanOrEqual(2) // Allow original + env
      await page.close()
    } finally {
      await stopServer(server)
    }
  }, 120000)

  it('builds and serves correct favicon for preview', async () => {
    const dir = await makeTempDir('next-app-build-preview')
    await copyFixture(FIXTURE, dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx next build', dir, { APP_ENV: 'preview', VERCEL_ENV: 'preview' })

    const server = await startServer('npx next start', dir, 3001)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:3001')
      expectEnvFavicon(result, 'preview')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)

  it('builds and serves original favicon for production', async () => {
    const dir = await makeTempDir('next-app-build-prod')
    await copyFixture(FIXTURE, dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx next build', dir, { APP_ENV: 'production', VERCEL_ENV: 'production' })

    const server = await startServer('npx next start', dir, 3002)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:3002', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:3002')
      expectEnvFavicon(result, 'production')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)
})
