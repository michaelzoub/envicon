import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { rm } from 'fs/promises'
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

describe('Vite React build verification', () => {
  it('builds and serves correct favicon for development', async () => {
    const dir = await makeTempDir('vite-build-dev')
    await copyFixture('vite-react', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx vite build --mode development', dir, { APP_ENV: 'development' })

    const server = await startServer('npx vite preview --port 4173 --strictPort', dir, 4173)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4173', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4173')
      expectEnvFavicon(result, 'development')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)

  it('builds and serves correct favicon for preview', async () => {
    const dir = await makeTempDir('vite-build-preview')
    await copyFixture('vite-react', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx vite build', dir, { APP_ENV: 'preview', VERCEL_ENV: 'preview' })

    const server = await startServer('npx vite preview --port 4174 --strictPort', dir, 4174)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4174', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4174')
      expectEnvFavicon(result, 'preview')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)

  it('builds and serves original favicon for production', async () => {
    const dir = await makeTempDir('vite-build-prod')
    await copyFixture('vite-react', dir)
    await applyEnvicon(dir, '#F97316', '#7C3AED')
    await installDependencies(dir)

    await runCommand('npx vite build', dir, { APP_ENV: 'production', VERCEL_ENV: 'production' })

    const server = await startServer('npx vite preview --port 4175 --strictPort', dir, 4175)
    try {
      const page = await browser.newPage()
      await page.goto('http://localhost:4175', { waitUntil: 'networkidle' })
      const result = await checkFavicon(page, 'http://localhost:4175')
      expectEnvFavicon(result, 'production')
      await page.close()
    } finally {
      await stopServer(server)
    }
    await cleanupDir(dir)
  }, 120000)
})
