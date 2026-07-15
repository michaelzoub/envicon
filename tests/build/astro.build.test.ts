import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { chromium, type Browser } from '@playwright/test'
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

let browser: Browser

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close().catch(() => {})
})

describe('Astro build verification', () => {
  it('builds and serves correct favicon for development', async () => {
    const dir = await makeTempDir('astro-build-dev')
    await copyFixture('astro', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx astro build', dir, { APP_ENV: 'development' })

    const server = await startServer('npx astro preview --port 4321 --host', dir, 4321)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4321', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4321')
      expectEnvFavicon(result, 'development')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)

  it('builds and serves correct favicon for preview', async () => {
    const dir = await makeTempDir('astro-build-preview')
    await copyFixture('astro', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx astro build', dir, { APP_ENV: 'preview', VERCEL_ENV: 'preview' })

    const server = await startServer('npx astro preview --port 4322 --host', dir, 4322)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4322', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4322')
      expectEnvFavicon(result, 'preview')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)

  it('builds and serves original favicon for production', async () => {
    const dir = await makeTempDir('astro-build-prod')
    await copyFixture('astro', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx astro build', dir, { APP_ENV: 'production', VERCEL_ENV: 'production' })

    const server = await startServer('npx astro preview --port 4323 --host', dir, 4323)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4323', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4323')
      expectEnvFavicon(result, 'production')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)
})
