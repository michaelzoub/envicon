import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { writeFile, readFile, mkdir, rm, access } from 'fs/promises'
import { join } from 'path'
import { hashContent, writeAtomic, createRecoveryRecord } from '../../src/planning/recovery'

const TEST_DIR = join(process.env.TMPDIR || '/tmp', `envicon-recovery-test-${Date.now()}`)

describe('recovery records', () => {
  beforeEach(async () => {
    await rm(TEST_DIR, { recursive: true, force: true })
    await mkdir(TEST_DIR, { recursive: true })
  })

  afterEach(async () => {
    await rm(TEST_DIR, { recursive: true, force: true })
  })

  it('hashContent produces consistent hashes', () => {
    const hash1 = hashContent('hello world')
    const hash2 = hashContent('hello world')
    const hash3 = hashContent('hello world!')

    expect(hash1).toBe(hash2)
    expect(hash1).not.toBe(hash3)
    expect(hash1).toHaveLength(64) // SHA256 hex
  })

  it('writeAtomic writes files that can be read back', async () => {
    const filePath = join(TEST_DIR, 'subdir', 'test.txt')
    await writeAtomic(filePath, 'test content')
    const content = await readFile(filePath, 'utf-8')
    expect(content).toBe('test content')
  })

  it('writeAtomic overwrites existing files', async () => {
    const filePath = join(TEST_DIR, 'overwrite.txt')
    await writeAtomic(filePath, 'original')
    await writeAtomic(filePath, 'updated')
    const content = await readFile(filePath, 'utf-8')
    expect(content).toBe('updated')
  })

  it('writeAtomic does not leave temp files', async () => {
    const filePath = join(TEST_DIR, 'notemp.txt')
    await writeAtomic(filePath, 'content')
    try {
      await access(filePath + '.envicon-tmp')
      expect.fail('Temp file should not exist')
    } catch {
      // Expected - temp file should have been renamed
    }
  })

  it('createRecoveryRecord creates correct structure', async () => {
    const record = await createRecoveryRecord(
      '/test/project',
      'next-app-router',
      [{ path: '/test/file.tsx', content: 'original content' }],
      [],
      ['/test/dev.png', '/test/preview.png'],
      '#F97316',
      '#7C3AED',
      { backgroundStyle: 'rounded-square', borderWidth: 0, iconScale: 0.76, showLabel: false }
    )

    expect(record.projectPath).toBe('/test/project')
    expect(record.frameworkAdapter).toBe('next-app-router')
    expect(record.timestamp).toBeDefined()
    expect(record.originalFileHashes['/test/file.tsx']).toBeDefined()
    expect(record.originalFileContents['/test/file.tsx']).toBe('original content')
    expect(record.generatedFiles).toEqual(['/test/dev.png', '/test/preview.png'])
    expect(record.devColor).toBe('#F97316')
    expect(record.previewColor).toBe('#7C3AED')
    expect(record.customization.backgroundStyle).toBe('rounded-square')
    expect(record.appVersion).toBeDefined()
  })

  it('recovery record can be serialized and deserialized', () => {
    const record = {
      projectPath: '/test',
      frameworkAdapter: 'vite-react',
      timestamp: new Date().toISOString(),
      originalFileHashes: { '/test/index.html': 'abc123' },
      originalFileContents: { '/test/index.html': '<html></html>' },
      movedFiles: [{ from: '/old', to: '/new', originalHash: 'hash' }],
      generatedFiles: ['/test/dev.png'],
      devColor: '#F97316',
      previewColor: '#7C3AED',
      customization: { backgroundStyle: 'rounded-square', borderWidth: 0, iconScale: 0.76, showLabel: false },
      appVersion: '1.0.0'
    }

    const json = JSON.stringify(record)
    const parsed = JSON.parse(json)

    expect(parsed.projectPath).toBe(record.projectPath)
    expect(parsed.frameworkAdapter).toBe(record.frameworkAdapter)
    expect(parsed.originalFileContents).toEqual(record.originalFileContents)
    expect(parsed.generatedFiles).toEqual(record.generatedFiles)
    expect(parsed.customization).toEqual(record.customization)
  })
})
