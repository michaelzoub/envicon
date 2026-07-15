# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: envicon.spec.ts >> Envicon E2E >> configures dev and staging colors, applies changes, shows success
- Location: tests/e2e/envicon.spec.ts:79:3

# Error details

```
Error: locator.click: Error: strict mode violation: getByRole('tab', { name: 'Staging' }) resolved to 2 elements:
    1) <button role="tab" type="button" aria-selected="false" class="h-7 px-3 rounded-[6px] text-[13px] font-medium whitespace-nowrap transition-[transform,background-color,color,box-shadow] duration-150 ease-out-strong text-fg-secondary hover:text-fg-primary active:scale-[0.97]">Staging</button> aka getByLabel('Environment editor').getByRole('tab', { name: 'Staging' })
    2) <button role="tab" type="button" aria-selected="false" class="h-7 px-3 rounded-[6px] text-[13px] font-medium whitespace-nowrap transition-[transform,background-color,color,box-shadow] duration-150 ease-out-strong text-fg-secondary hover:text-fg-primary active:scale-[0.97]">Staging</button> aka getByLabel('Favicon preview').getByRole('tab', { name: 'Staging' })

Call log:
  - waiting for getByRole('tab', { name: 'Staging' })

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]:
        - img [ref=e8]
        - generic [ref=e11]: Envicon
      - generic [ref=e12]: v1.0.0
    - tablist "Primary navigation" [ref=e13]:
      - tab "Favicons" [selected] [ref=e14] [cursor=pointer]
      - tab "Vercel" [ref=e15] [cursor=pointer]
    - generic [ref=e16]:
      - generic [ref=e17]: envicon-e2e-next-app-router-1784084348392
      - button "New project" [ref=e18] [cursor=pointer]
  - main [ref=e19]:
    - generic [ref=e21]:
      - generic [ref=e23]:
        - generic [ref=e24]:
          - generic [ref=e25]:
            - generic [ref=e26]:
              - heading "envicon-e2e-next-app-router-1784084348392" [level=2] [ref=e27]
              - button "/var/folders/qp/vlcj9h1d1dx81f_qvqwg46q00000gn/T/envicon-e2e-next-app-router-1784084348392" [ref=e28] [cursor=pointer]
            - generic [ref=e29]:
              - generic [ref=e30]: Next.js (App Router)
              - button "Change" [ref=e31] [cursor=pointer]
          - region "Favicon source" [ref=e32]:
            - generic [ref=e33]:
              - generic [ref=e34]:
                - heading "Favicon source" [level=3] [ref=e35]
                - paragraph [ref=e36]: The base icon Envicon recolors for each environment.
              - button "Choose manually" [ref=e38] [cursor=pointer]
            - generic [ref=e39]:
              - img "Selected favicon source" [ref=e40]
              - generic [ref=e41]:
                - generic [ref=e42]: app/favicon.ico
                - generic [ref=e43]: layout-metadata · ICO
          - generic [ref=e44]:
            - generic [ref=e45]:
              - heading "Environment configuration" [level=3] [ref=e46]
              - tablist "Environment editor" [ref=e47]:
                - tab "Development" [selected] [ref=e48] [cursor=pointer]
                - tab "Staging" [ref=e49] [cursor=pointer]
            - generic [ref=e50]:
              - button "Dev favicon Dev" [pressed] [ref=e51] [cursor=pointer]:
                - img "Dev favicon" [ref=e52]
                - generic [ref=e53]: Dev
              - button "Staging favicon Staging" [ref=e54] [cursor=pointer]:
                - img "Staging favicon" [ref=e55]
                - generic [ref=e56]: Staging
            - generic "Development configuration" [ref=e57]:
              - generic [ref=e58]:
                - generic [ref=e59]:
                  - img "Development favicon" [ref=e60]
                  - generic [ref=e61]:
                    - heading "Development" [level=3] [ref=e62]
                    - paragraph [ref=e63]: "#F97316"
                - button "Reset" [disabled] [ref=e64]
              - group [ref=e65]:
                - generic [ref=e66]:
                  - group "Development color presets" [ref=e67]:
                    - button "Orange (#F97316)" [pressed] [ref=e68] [cursor=pointer]:
                      - img [ref=e69]
                    - button "Red (#EF4444)" [ref=e71] [cursor=pointer]
                    - button "Amber (#F59E0B)" [ref=e72] [cursor=pointer]
                    - button "Yellow (#EAB308)" [ref=e73] [cursor=pointer]
                    - button "Green (#22C55E)" [ref=e74] [cursor=pointer]
                    - button "Cyan (#06B6D4)" [ref=e75] [cursor=pointer]
                    - button "Blue (#3B82F6)" [ref=e76] [cursor=pointer]
                    - button "Violet (#8B5CF6)" [ref=e77] [cursor=pointer]
                    - button "Pink (#EC4899)" [ref=e78] [cursor=pointer]
                  - generic [ref=e79]:
                    - generic [ref=e80]: Development color picker
                    - textbox "Development color picker" [active] [ref=e81] [cursor=pointer]: "#f97316"
                    - generic [ref=e82]:
                      - generic [ref=e83]: Development hex value
                      - textbox "Development hex color value" [ref=e84]: "#F97316"
                - generic [ref=e85]:
                  - generic [ref=e86]: Background style
                  - group "Development background style" [ref=e87]:
                    - button "Rounded square" [pressed] [ref=e88] [cursor=pointer]
                    - button "Circle" [ref=e89] [cursor=pointer]
                    - button "Border" [ref=e90] [cursor=pointer]
                - generic [ref=e91]:
                  - generic [ref=e92]:
                    - generic [ref=e93]: Icon scale
                    - generic [ref=e94]: 76%
                  - slider "Icon scale" [ref=e95] [cursor=pointer]: "0.76"
                - generic [ref=e96]:
                  - generic [ref=e97]:
                    - generic [ref=e98]: Environment badge
                    - paragraph [ref=e99]: Adds a small “D” mark to the favicon.
                  - switch "Environment badge" [ref=e100] [cursor=pointer]
        - generic "Favicon preview" [ref=e103]:
          - generic [ref=e104]:
            - generic [ref=e105]:
              - heading "Preview" [level=3] [ref=e106]
              - tablist "Preview environment" [ref=e107]:
                - tab "Dev" [selected] [ref=e108] [cursor=pointer]
                - tab "Staging" [ref=e109] [cursor=pointer]
                - tab "Prod" [ref=e110] [cursor=pointer]
            - generic "Development browser tab preview" [ref=e111]:
              - generic [ref=e113]:
                - img "Development favicon" [ref=e115]
                - generic [ref=e116]: envicon-e2e-next-app-router-1784084348392
                - img [ref=e117]
          - generic [ref=e123]:
            - generic [ref=e124]: Inspection sizes
            - generic [ref=e125]:
              - generic [ref=e126]:
                - img "Development favicon at 32px" [ref=e128]
                - generic [ref=e129]: 32×32
              - generic [ref=e130]:
                - img "Development favicon at 64px" [ref=e132]
                - generic [ref=e133]: 64×64
          - generic [ref=e134]:
            - generic [ref=e135]: What gets generated
            - paragraph [ref=e136]: Envicon writes recolored favicon assets for development and staging into your project and wires them up so the right icon loads per environment. 2 new files, 1 modified.
      - generic [ref=e137]:
        - paragraph [ref=e139]: 2 files to create, 1 to update, 1 to rename will be updated
        - generic [ref=e140]:
          - button "Reset" [ref=e141] [cursor=pointer]
          - button "Apply favicons" [ref=e142] [cursor=pointer]
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test'
  2   | import { launchEnvicon, closeEnvicon, screenshot, copyFixtureToTemp, cleanupTempDir } from './helpers'
  3   | import type { ElectronApplication, Page } from '@playwright/test'
  4   | 
  5   | const isE2E = process.env.ENVICON_E2E === '1'
  6   | 
  7   | test.describe('Envicon E2E', () => {
  8   |   test.skip(!isE2E, 'E2E tests require ENVICON_E2E=1')
  9   | 
  10  |   let app: ElectronApplication
  11  |   let page: Page
  12  |   let tempDirs: string[] = []
  13  | 
  14  |   test.beforeEach(async () => {
  15  |     const launched = await launchEnvicon()
  16  |     app = launched.app
  17  |     page = launched.page
  18  |     tempDirs = []
  19  |   })
  20  | 
  21  |   test.afterEach(async () => {
  22  |     await closeEnvicon(app)
  23  |     for (const dir of tempDirs) {
  24  |       await cleanupTempDir(dir)
  25  |     }
  26  |   })
  27  | 
  28  |   async function openFixture(name: string): Promise<string> {
  29  |     const fixturePath = await copyFixtureToTemp(name)
  30  |     tempDirs.push(fixturePath)
  31  |     await page.evaluate((p) => (window as any).envicon.e2eSelectProject(p), fixturePath)
  32  |     await page.getByRole('button', { name: 'Choose project' }).click()
  33  |     await page.waitForSelector('text=Next.js', { timeout: 15000 })
  34  |     return fixturePath
  35  |   }
  36  | 
  37  |   // 1. Open the project chooser
  38  |   test('project picker shows title and choose project button', async () => {
  39  |     await screenshot(page, 'empty-state')
  40  |     await expect(page.getByRole('heading', { name: 'Environment favicons' })).toBeVisible()
  41  |     await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  42  |   })
  43  | 
  44  |   // 2. Select a recent project
  45  |   test('selects recent project from list', async () => {
  46  |     const fixturePath = await openFixture('next-app-router')
  47  |     await closeEnvicon(app)
  48  |     const relaunched = await launchEnvicon()
  49  |     app = relaunched.app
  50  |     page = relaunched.page
  51  | 
  52  |     await page.waitForSelector('text=Recent projects', { timeout: 10000 })
  53  |     await screenshot(page, 'recent-projects')
  54  | 
  55  |     const recentButton = page.locator('button', { hasText: 'next-app-router' }).first()
  56  |     await expect(recentButton).toBeVisible({ timeout: 5000 })
  57  |     await recentButton.click()
  58  |     await page.waitForSelector('text=Next.js', { timeout: 15000 })
  59  |     await screenshot(page, 'selected-from-recent')
  60  |   })
  61  | 
  62  |   // 3. Change to another project
  63  |   test('change project returns to picker', async () => {
  64  |     await openFixture('next-app-router')
  65  |     await page.getByRole('button', { name: 'Change' }).click()
  66  |     await page.waitForSelector('text=Environment favicons', { timeout: 10000 })
  67  |     await expect(page.getByRole('button', { name: 'Choose project' })).toBeVisible()
  68  |   })
  69  | 
  70  |   // Combined: selects fixture, detects framework
  71  |   test('selects Next.js App Router fixture and detects framework', async () => {
  72  |     await openFixture('next-app-router')
  73  |     await screenshot(page, 'selected-project')
  74  |     const frameworkText = await page.textContent('body')
  75  |     expect(frameworkText).toContain('Next.js')
  76  |   })
  77  | 
  78  |   // 6, 7, 8, 11, 12. Configure colors and apply changes
  79  |   test('configures dev and staging colors, applies changes, shows success', async () => {
  80  |     await openFixture('next-app-router')
  81  |     await page.waitForSelector('input[type="color"]', { timeout: 10000 })
  82  |     await screenshot(page, 'color-config')
  83  | 
  84  |     // Set development color (visible by default)
  85  |     const devColorInput = page.locator('input[type="color"]').first()
  86  |     await devColorInput.fill('#f97316')
  87  | 
  88  |     // Switch to Staging via segmented control
  89  |     const stagingTab = page.getByRole('tab', { name: 'Staging' })
> 90  |     await stagingTab.click()
      |                      ^ Error: locator.click: Error: strict mode violation: getByRole('tab', { name: 'Staging' }) resolved to 2 elements:
  91  | 
  92  |     // Set staging color
  93  |     const stagingColorInput = page.locator('input[type="color"]').first()
  94  |     await stagingColorInput.fill('#7c3aed')
  95  | 
  96  |     // Enable environment badge (switch is visible inline)
  97  |     const labelSwitch = page.locator('[role="switch"]').first()
  98  |     if (await labelSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
  99  |       await labelSwitch.click()
  100 |     }
  101 | 
  102 |     await screenshot(page, 'before-apply')
  103 | 
  104 |     // Click Apply favicons in sticky bar
  105 |     await page.getByRole('button', { name: 'Apply favicons' }).click()
  106 | 
  107 |     // Wait for success
  108 |     await page.waitForSelector('text=Favicons applied', { timeout: 30000 })
  109 |     await screenshot(page, 'success-state')
  110 | 
  111 |     const bodyText = await page.textContent('body') || ''
  112 |     expect(bodyText).toContain('env-favicon-development.png')
  113 |     expect(bodyText).toContain('env-favicon-preview.png')
  114 |   })
  115 | 
  116 |   // 4, 5. Display and select favicon candidates
  117 |   test('displays favicon candidates and allows switching', async () => {
  118 |     await openFixture('next-app-router')
  119 |     await page.waitForSelector('text=Favicon source', { timeout: 10000 })
  120 | 
  121 |     // The fixture has favicon.ico and favicon.png, so multiple candidates should exist
  122 |     const changeSourceBtn = page.getByRole('button', { name: 'Change source' })
  123 |     if (await changeSourceBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
  124 |       await changeSourceBtn.click()
  125 |       await page.waitForTimeout(500)
  126 |       await screenshot(page, 'candidate-popover')
  127 | 
  128 |       // Select a different candidate
  129 |       const candidateButtons = page.locator('[role="option"]')
  130 |       const count = await candidateButtons.count()
  131 |       if (count > 1) {
  132 |         await candidateButtons.nth(1).click()
  133 |         await page.waitForTimeout(500)
  134 |         await screenshot(page, 'candidate-selected')
  135 |       }
  136 |     }
  137 | 
  138 |     const bodyText = await page.textContent('body') || ''
  139 |     expect(bodyText).toContain('Favicon source')
  140 |   })
  141 | 
  142 |   // 8, 9, 10. Enter valid hex, reject invalid hex, preview updates
  143 |   test('valid and invalid hex input handling', async () => {
  144 |     await openFixture('next-app-router')
  145 |     await page.waitForSelector('input[type="color"]', { timeout: 10000 })
  146 | 
  147 |     // Enter a valid hex value
  148 |     const hexInput = page.locator('input[type="text"]').first()
  149 |     await hexInput.fill('#FF0000')
  150 |     await page.waitForTimeout(300)
  151 |     await screenshot(page, 'valid-hex')
  152 | 
  153 |     // The input should accept the value (no error)
  154 |     const bodyText = await page.textContent('body') || ''
  155 |     expect(bodyText).toContain('#FF0000')
  156 | 
  157 |     // Enter an invalid hex value
  158 |     await hexInput.fill('#GGGGGG')
  159 |     await page.waitForTimeout(500)
  160 |     await screenshot(page, 'error-invalid-hex')
  161 | 
  162 |     // Should show error message
  163 |     const errorMsg = page.locator('[role="alert"]')
  164 |     await expect(errorMsg).toBeVisible({ timeout: 2000 })
  165 | 
  166 |     // Blur should normalize back to last valid value
  167 |     await hexInput.press('Tab')
  168 |     await page.waitForTimeout(300)
  169 |   })
  170 | 
  171 |   // 13. Recover cleanly from a write error
  172 |   test('handles unsupported project gracefully', async () => {
  173 |     const path = await import('path')
  174 |     const fs = await import('fs/promises')
  175 |     const unsupportedDir = path.join(process.env.TMPDIR || '/tmp', `envicon-unsupported-${Date.now()}`)
  176 |     await fs.mkdir(unsupportedDir, { recursive: true })
  177 |     await fs.writeFile(path.join(unsupportedDir, 'readme.txt'), 'empty project')
  178 |     tempDirs.push(unsupportedDir)
  179 | 
  180 |     await page.evaluate((p) => (window as any).envicon.e2eSelectProject(p), unsupportedDir)
  181 |     await page.getByRole('button', { name: 'Choose project' }).click()
  182 | 
  183 |     await page.waitForTimeout(3000)
  184 |     await screenshot(page, 'unsupported-framework').catch(() => {})
  185 | 
  186 |     const bodyText = await page.textContent('body') || ''
  187 |     expect(bodyText.length).toBeGreaterThan(0)
  188 |   })
  189 | 
  190 |   test('canceling project selection returns to picker', async () => {
```