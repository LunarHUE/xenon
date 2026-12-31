import { describe, expect, test } from 'bun:test'
import { extractReleaseNotes, parseSolidTag } from './release-notes.ts'

const sampleChangelog = `# Changelog

## 0.3.3

### Patch Changes

- Fix SSR hydration.

## 0.3.1

### Patch Changes

- Fix Dialog SSR.

## 0.2.9 — 2026-11-10

Built and tested against Solid 2.0.0-rc.21.
`

describe('parseSolidTag', () => {
  test('extracts the version from a solid release tag', () => {
    expect(parseSolidTag('@xenon-ui/solid@0.3.3')).toBe('0.3.3')
    expect(parseSolidTag('@xenon-ui/solid@0.4.0-rc.1')).toBe('0.4.0-rc.1')
  })

  test('ignores other package tags and empty versions', () => {
    expect(parseSolidTag('@xenon-ui/core@0.3.3')).toBeUndefined()
    expect(parseSolidTag('@xenon-ui/dom@0.3.3')).toBeUndefined()
    expect(parseSolidTag('@xenon-ui/solid@')).toBeUndefined()
    expect(parseSolidTag('v0.3.3')).toBeUndefined()
  })
})

describe('extractReleaseNotes', () => {
  test('extracts a standard version section', () => {
    expect(extractReleaseNotes(sampleChangelog, '0.3.3')).toBe(
      '### Patch Changes\n\n- Fix SSR hydration.'
    )
    expect(extractReleaseNotes(sampleChangelog, '0.3.1')).toBe(
      '### Patch Changes\n\n- Fix Dialog SSR.'
    )
  })

  test('extracts a dated final section at end of file', () => {
    expect(extractReleaseNotes(sampleChangelog, '0.2.9')).toBe(
      'Built and tested against Solid 2.0.0-rc.21.'
    )
  })

  test('does not match version prefixes', () => {
    expect(extractReleaseNotes(sampleChangelog, '0.3')).toBeUndefined()
    expect(extractReleaseNotes(sampleChangelog, '0.3.2')).toBeUndefined()
  })
})
