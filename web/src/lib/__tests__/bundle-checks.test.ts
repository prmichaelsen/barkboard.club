// bundle-checks.test.ts — static source analysis guards (FR11, FR13, FR14)
// These tests grep the src/ tree for patterns that should never appear in production code.
// They catch accidental inlining of large data URIs, NFC API usage, and persistent connections.

import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'

const SRC_DIR = resolve(__dirname, '../..')  // points to web/src/

/** Recursively collect all .ts and .tsx source files, skipping __tests__ and node_modules. */
function collectSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__') continue
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(full))
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      results.push(full)
    }
  }
  return results
}

const sourceFiles = collectSourceFiles(SRC_DIR)

describe('bundle checks — static source guards', () => {
  it('FR11: no base64-encoded binary image literals in source (large image inlining banned)', () => {
    // Only flag binary image formats (png, jpeg, webp, gif) — these are the large blob culprits.
    // SVG data URIs (e.g. favicon <svg> snippets) are tiny + text-based; allowed.
    const binaryImageDataUri = /data:image\/(png|jpe?g|webp|gif|bmp)/
    const violations: string[] = []
    for (const file of sourceFiles) {
      const content = readFileSync(file, 'utf-8')
      if (binaryImageDataUri.test(content)) {
        violations.push(relative(SRC_DIR, file))
      }
    }
    expect(violations, `binary data:image/ found in: ${violations.join(', ')}`).toHaveLength(0)
  })

  it('FR13: no navigator.nfc usage in source (NFC API not in scope)', () => {
    const violations: string[] = []
    for (const file of sourceFiles) {
      const content = readFileSync(file, 'utf-8')
      if (content.includes('navigator.nfc')) {
        violations.push(relative(SRC_DIR, file))
      }
    }
    expect(violations, `navigator.nfc found in: ${violations.join(', ')}`).toHaveLength(0)
  })

  it('FR12: no AI / image-moderation calls in API handler files', () => {
    // FR12 acceptance criterion: AI moderation is deferred to a future P1 pass.
    // API handlers must not import moderate.ts or call moderateImage/ANTHROPIC_API_KEY.
    const apiFiles = sourceFiles.filter(f => f.includes('/lib/api/'))
    const violations: string[] = []
    for (const file of apiFiles) {
      const content = readFileSync(file, 'utf-8')
      if (/from ['"].*moderate['"]/.test(content)) violations.push(`${relative(SRC_DIR, file)}: imports moderate`)
      if (/moderateImage\s*\(/.test(content)) violations.push(`${relative(SRC_DIR, file)}: calls moderateImage`)
      if (/ANTHROPIC_API_KEY/.test(content)) violations.push(`${relative(SRC_DIR, file)}: references ANTHROPIC_API_KEY`)
    }
    expect(violations, `FR12 violations: ${violations.join(', ')}`).toHaveLength(0)
  })

  it('FR14: no WebSocket or EventSource in source (polling only; no persistent connections)', () => {
    // Matches bare WebSocket/EventSource token. Skips lines that are
    // only inside single-line comments (// ...) or test files.
    const violations: string[] = []
    const forbidden = /\bWebSocket\b|\bEventSource\b/

    for (const file of sourceFiles) {
      const lines = readFileSync(file, 'utf-8').split('\n')
      for (const line of lines) {
        const trimmed = line.trimStart()
        // Skip single-line comments
        if (trimmed.startsWith('//')) continue
        if (forbidden.test(line)) {
          violations.push(relative(SRC_DIR, file))
          break
        }
      }
    }
    expect(violations, `WebSocket/EventSource found in: ${violations.join(', ')}`).toHaveLength(0)
  })
})
