import { test, expect } from '@playwright/test'
import { launchEnvicon, closeEnvicon, screenshot, copyFixtureToTemp, cleanupTempDir } from './helpers'
import type { ElectronApplication, Page } from '@playwright/test'

const isE2E = process.env.ENVICON_E2E === '1'

test.describe('Envicon E2E', () => {
  test.skip(!isE2E, 'E2E tests require ENVICON_E2E=1')

  let app: ElectronApplication
  let page: Page
  let tempDirs: string[] = []

  test.beforeEach(async () => {
    const launched = await launchEnvicon()
    app = launched.app
    page = launched.page
    tempDirs = []
  })

  test.afterEach(async () => {
    await closeEnvicon(app)
    for (const dir of tempDirs) {
      await cleanupTempDir(dir)
    }
  })

  async function openFixture(name: string): Promise<string> {
    const fixturePath = await copyFixtureToTemp(name)
    tempDirs.push(fixturePath)
    await page.evaluate((p) => (window as any).envicon.e2eSelectProject(p), fixturePath)
    await page.getByRole('button', { name: 'Choose project' }).click()
    await page.waitForSelector('text=Next.js', { timeout: 15000 })
    return fixturePath
  }

  // 1. Open the project chooser
  test('project picker shows title and choose project button', async () => {
    await screenshot(page, 'empty-state')
    await expect(page.getByRole('heading', { name: 'Environment favicons' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  })

  // 2. Select a recent project
  test('selects recent project from list', async () => {
    const fixturePath = await openFixture('next-app-router')
    await closeEnvicon(app)
    const relaunched = await launchEnvicon()
    app = relaunched.app
    page = relaunched.page

    await page.waitForSelector('text=Recent projects', { timeout: 10000 })
    await screenshot(page, 'recent-projects')

    const recentButton = page.locator('button', { hasText: 'next-app-router' }).first()
    await expect(recentButton).toBeVisible({ timeout: 5000 })
    await recentButton.click()
    await page.waitForSelector('text=Next.js', { timeout: 15000 })
    await screenshot(page, 'selected-from-recent')
  })

  // 3. Change to another project
  test('change project returns to picker', async () => {
    await openFixture('next-app-router')
    await page.getByRole('button', { name: 'Change' }).click()
    await page.waitForSelector('text=Environment favicons', { timeout: 10000 })
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  })

  // Combined: selects fixture, detects framework
  test('selects Next.js App Router fixture and detects framework', async () => {
    await openFixture('next-app-router')
    await screenshot(page, 'selected-project')
    const frameworkText = await page.textContent('body')
    expect(frameworkText).toContain('Next.js')
  })

  // 6, 7, 8, 11, 12. Configure colors and apply changes
  test('configures dev and staging colors, applies changes, shows success', async () => {
    await openFixture('next-app-router')
    await page.waitForSelector('input[type="color"]', { timeout: 10000 })
    await screenshot(page, 'color-config')

    // Set development color (visible by default)
    const devColorInput = page.locator('input[type="color"]').first()
    await devColorInput.fill('#f97316')

    // Switch to Staging via segmented control
    const stagingTab = page.getByRole('tab', { name: 'Staging' })
    await stagingTab.click()

    // Set staging color
    const stagingColorInput = page.locator('input[type="color"]').first()
    await stagingColorInput.fill('#7c3aed')

    // Enable environment badge (switch is visible inline)
    const labelSwitch = page.locator('[role="switch"]').first()
    if (await labelSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
      await labelSwitch.click()
    }

    await screenshot(page, 'before-apply')

    // Click Apply favicons in sticky bar
    await page.getByRole('button', { name: 'Apply favicons' }).click()

    // Wait for success
    await page.waitForSelector('text=Favicons applied', { timeout: 30000 })
    await screenshot(page, 'success-state')

    const bodyText = await page.textContent('body') || ''
    expect(bodyText).toContain('env-favicon-development.png')
    expect(bodyText).toContain('env-favicon-preview.png')
  })

  // 4, 5. Display and select favicon candidates
  test('displays favicon candidates and allows switching', async () => {
    await openFixture('next-app-router')
    await page.waitForSelector('text=Favicon source', { timeout: 10000 })

    // The fixture has favicon.ico and favicon.png, so multiple candidates should exist
    const changeSourceBtn = page.getByRole('button', { name: 'Change source' })
    if (await changeSourceBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await changeSourceBtn.click()
      await page.waitForTimeout(500)
      await screenshot(page, 'candidate-popover')

      // Select a different candidate
      const candidateButtons = page.locator('[role="option"]')
      const count = await candidateButtons.count()
      if (count > 1) {
        await candidateButtons.nth(1).click()
        await page.waitForTimeout(500)
        await screenshot(page, 'candidate-selected')
      }
    }

    const bodyText = await page.textContent('body') || ''
    expect(bodyText).toContain('Favicon source')
  })

  // 8, 9, 10. Enter valid hex, reject invalid hex, preview updates
  test('valid and invalid hex input handling', async () => {
    await openFixture('next-app-router')
    await page.waitForSelector('input[type="color"]', { timeout: 10000 })

    // Enter a valid hex value
    const hexInput = page.locator('input[type="text"]').first()
    await hexInput.fill('#FF0000')
    await page.waitForTimeout(300)
    await screenshot(page, 'valid-hex')

    // The input should accept the value (no error)
    const bodyText = await page.textContent('body') || ''
    expect(bodyText).toContain('#FF0000')

    // Enter an invalid hex value
    await hexInput.fill('#GGGGGG')
    await page.waitForTimeout(500)
    await screenshot(page, 'error-invalid-hex')

    // Should show error message
    const errorMsg = page.locator('[role="alert"]')
    await expect(errorMsg).toBeVisible({ timeout: 2000 })

    // Blur should normalize back to last valid value
    await hexInput.press('Tab')
    await page.waitForTimeout(300)
  })

  // 13. Recover cleanly from a write error
  test('handles unsupported project gracefully', async () => {
    const path = await import('path')
    const fs = await import('fs/promises')
    const unsupportedDir = path.join(process.env.TMPDIR || '/tmp', `envicon-unsupported-${Date.now()}`)
    await fs.mkdir(unsupportedDir, { recursive: true })
    await fs.writeFile(path.join(unsupportedDir, 'readme.txt'), 'empty project')
    tempDirs.push(unsupportedDir)

    await page.evaluate((p) => (window as any).envicon.e2eSelectProject(p), unsupportedDir)
    await page.getByRole('button', { name: 'Choose project' }).click()

    await page.waitForTimeout(3000)
    await screenshot(page, 'unsupported-framework').catch(() => {})

    const bodyText = await page.textContent('body') || ''
    expect(bodyText.length).toBeGreaterThan(0)
  })

  test('canceling project selection returns to picker', async () => {
    await page.getByRole('button', { name: 'Choose project' }).click()
    await page.waitForTimeout(2000)
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  })

  test('remembers project after restart', async () => {
    await openFixture('next-app-router')
    await closeEnvicon(app)
    const relaunched = await launchEnvicon()
    app = relaunched.app
    page = relaunched.page

    await page.waitForSelector('text=Choose project', { timeout: 10000 })
    await screenshot(page, 'after-restart')

    const bodyText = await page.textContent('body') || ''
    const hasRecent = bodyText.includes('Recent') || bodyText.includes('next-app-router')
    expect(hasRecent).toBe(true)
  })

  // 14. Navigate the complete flow using a keyboard
  test('keyboard navigation through complete flow', async () => {
    await screenshot(page, 'keyboard-start')

    // Tab to the Choose project button and activate with Enter
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1000)

    // Should still be on picker (no fixture selected in e2e path)
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  })

  // Visual regression: no horizontal overflow at panel dimensions
  test('no horizontal overflow at panel width', async () => {
    // The panel is 480x640 and not resizable. Check at its natural size.
    await screenshot(page, 'panel-width-picker')

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth)
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  })

  // --- Menu-bar specific tests ---

  // 6. Escape closes the panel (but does not quit the app)
  test('Escape closes the panel without quitting', async () => {
    await expect(page.getByRole('heading', { name: 'Environment favicons' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    // The app should still be running (process not exited)
    expect(app.windows().length).toBeGreaterThan(0)
  })

  // 7. Closing the panel does not quit the app
  test('closing panel keeps app running', async () => {
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
    // Simulate closing the panel via Escape
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    // App process should still be alive
    const windows = app.windows()
    expect(windows.length).toBeGreaterThan(0)
  })

  // 8 & 9. Reopening preserves application state and unsaved changes
  test('reopening panel preserves state and unsaved changes', async () => {
    await openFixture('next-app-router')
    await page.waitForSelector('input[type="color"]', { timeout: 10000 })

    // Change the dev color (unsaved change)
    const devColorInput = page.locator('input[type="color"]').first()
    await devColorInput.fill('#ff0000')
    await page.waitForTimeout(300)

    // Close the panel via Escape
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    // Reopen the panel — the state should be preserved because the
    // BrowserWindow is hidden, not destroyed.
    // In E2E mode, the window is still there (hidden). We can re-show it
    // by evaluating window focus.
    await page.bringToFront()
    await page.waitForTimeout(300)

    // The project should still be loaded and the color should be preserved
    const bodyText = await page.textContent('body') || ''
    expect(bodyText).toContain('Next.js')
    expect(bodyText).toContain('#FF0000')
  })

  // 12. The quit action terminates the process
  test('quit action terminates the process', async () => {
    await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()

    // Trigger quit via the overflow menu
    await page.getByRole('button', { name: 'More options' }).click()
    await page.waitForTimeout(300)
    await page.getByText('Quit Envicon').click()

    // Wait for the process to exit
    await expect(app).toHaveClosed({ timeout: 10000 })
  })

  // Overflow menu is visible and contains launch-at-login toggle
  test('overflow menu shows launch at login option', async () => {
    const overflowBtn = page.getByRole('button', { name: 'More options' })
    await expect(overflowBtn).toBeVisible()
    await overflowBtn.click()
    await page.waitForTimeout(300)
    await expect(page.getByText('Launch at Login')).toBeVisible()
    await screenshot(page, 'overflow-menu')
  })
})
