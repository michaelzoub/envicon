import { describe, it, expect } from 'vitest'
import {
  hasEnviconMarker,
  extractEnviconBlock,
  replaceEnviconBlock,
  hasHtmlEnviconMarker,
  extractHtmlEnviconBlock,
  replaceHtmlEnviconBlock,
  createEnvResolutionCode
} from '../../src/adapters/shared'
import { ENVICON_MARKERS } from '../../src/shared/constants'

describe('envicon marker detection', () => {
  const sampleContent = `import { Metadata } from 'next'

// ${ENVICON_MARKERS.start}
const _enviconEnv = process.env.APP_ENV || 'development';
const _enviconIcon = { url: '/env-favicon-development.png' };
// ${ENVICON_MARKERS.end}

export const metadata: Metadata = {
  icons: [{ url: _enviconIcon.url }]
}`

  it('hasEnviconMarker detects markers in content', () => {
    expect(hasEnviconMarker(sampleContent)).toBe(true)
    expect(hasEnviconMarker('no markers here')).toBe(false)
  })

  it('extractEnviconBlock extracts the block correctly', () => {
    const parts = extractEnviconBlock(sampleContent)
    expect(parts).not.toBeNull()
    expect(parts!.before).toContain("import { Metadata } from 'next'")
    expect(parts!.block).toContain(ENVICON_MARKERS.start)
    expect(parts!.block).toContain(ENVICON_MARKERS.end)
    expect(parts!.block).toContain('_enviconIcon')
    expect(parts!.after).toContain('export const metadata')
  })

  it('replaceEnviconBlock replaces the block', () => {
    const newBlock = `// ${ENVICON_MARKERS.start}
const _enviconEnv = 'preview';
// ${ENVICON_MARKERS.end}`
    const replaced = replaceEnviconBlock(sampleContent, newBlock)
    expect(replaced).toContain("'preview'")
    expect(replaced).not.toContain("'development'")
    expect(replaced).toContain('export const metadata')
  })

  it('replacing twice does not duplicate', () => {
    const newBlock = `// ${ENVICON_MARKERS.start}
const x = 1;
// ${ENVICON_MARKERS.end}`
    const once = replaceEnviconBlock(sampleContent, newBlock)
    const twice = replaceEnviconBlock(once, newBlock)
    // Count occurrences of the marker
    const startCount = (twice.match(new RegExp(ENVICON_MARKERS.start, 'g')) || []).length
    const endCount = (twice.match(new RegExp(ENVICON_MARKERS.end, 'g')) || []).length
    expect(startCount).toBe(1)
    expect(endCount).toBe(1)
  })

  it('replaceEnviconBlock returns content unchanged if no markers', () => {
    const content = 'no markers here'
    const result = replaceEnviconBlock(content, 'new block')
    expect(result).toBe(content)
  })
})

describe('HTML envicon marker detection', () => {
  const sampleHtml = `<!DOCTYPE html>
<html>
<head>
  <title>Test</title>
  <link rel="icon" href="/favicon.ico">
<!-- ${ENVICON_MARKERS.start} -->
<script>var e="development";</script>
<!-- ${ENVICON_MARKERS.end} -->
</head>
<body></body>
</html>`

  it('hasHtmlEnviconMarker detects markers', () => {
    expect(hasHtmlEnviconMarker(sampleHtml)).toBe(true)
    expect(hasHtmlEnviconMarker('<html></html>')).toBe(false)
  })

  it('extractHtmlEnviconBlock extracts the block', () => {
    const parts = extractHtmlEnviconBlock(sampleHtml)
    expect(parts).not.toBeNull()
    expect(parts!.before).toContain('<link rel="icon"')
    expect(parts!.block).toContain(ENVICON_MARKERS.start)
    expect(parts!.block).toContain('<script>')
    expect(parts!.after).toContain('</head>')
  })

  it('replaceHtmlEnviconBlock replaces the block', () => {
    const newBlock = `<!-- ${ENVICON_MARKERS.start} -->
<script>var e="preview";</script>
<!-- ${ENVICON_MARKERS.end} -->`
    const replaced = replaceHtmlEnviconBlock(sampleHtml, newBlock)
    expect(replaced).toContain('"preview"')
    expect(replaced).not.toContain('"development"')
    expect(replaced).toContain('</head>')
  })

  it('replacing HTML twice does not duplicate', () => {
    const newBlock = `<!-- ${ENVICON_MARKERS.start} -->
<script>var x=1;</script>
<!-- ${ENVICON_MARKERS.end} -->`
    const once = replaceHtmlEnviconBlock(sampleHtml, newBlock)
    const twice = replaceHtmlEnviconBlock(once, newBlock)
    const startCount = (twice.match(new RegExp(ENVICON_MARKERS.start, 'g')) || []).length
    const endCount = (twice.match(new RegExp(ENVICON_MARKERS.end, 'g')) || []).length
    expect(startCount).toBe(1)
    expect(endCount).toBe(1)
  })
})

describe('createEnvResolutionCode', () => {
  it('generates next-metadata format with markers', () => {
    const code = createEnvResolutionCode('next-metadata')
    expect(code).toContain(ENVICON_MARKERS.start)
    expect(code).toContain(ENVICON_MARKERS.end)
    expect(code).toContain('process.env.APP_ENV')
    expect(code).toContain('VERCEL_TARGET_ENV')
    expect(code).toContain('VERCEL_ENV')
    expect(code).toContain('env-favicon-development.png')
    expect(code).toContain('env-favicon-preview.png')
  })

  it('generates html-inline format with comment markers', () => {
    const code = createEnvResolutionCode('html-inline')
    expect(code).toContain(`<!-- ${ENVICON_MARKERS.start} -->`)
    expect(code).toContain(`<!-- ${ENVICON_MARKERS.end} -->`)
    expect(code).toContain('<script>')
  })

  it('generates astro format with import.meta.env', () => {
    const code = createEnvResolutionCode('astro')
    expect(code).toContain(ENVICON_MARKERS.start)
    expect(code).toContain('import.meta.env')
  })
})
