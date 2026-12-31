/**
 * Extracts the changelog section for a `@xenon-ui/solid` release tag so the
 * Release workflow can publish matching GitHub release notes automatically.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const solidTagPrefix = '@xenon-ui/solid@'

/** Parses a `@xenon-ui/solid@<version>` tag and returns `<version>`, or undefined. */
export function parseSolidTag(tag: string): string | undefined {
  if (!tag.startsWith(solidTagPrefix)) return undefined
  const version = tag.slice(solidTagPrefix.length).trim()
  return version.length > 0 ? version : undefined
}

/** Extracts the markdown body under `## <version>` from a Changesets changelog. */
export function extractReleaseNotes(changelog: string, version: string): string | undefined {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const heading = new RegExp(`^## ${escaped}(?:\\s+—.*)?\\r?\\n`, 'm')
  const match = heading.exec(changelog)
  if (!match) return undefined

  const start = match.index + match[0].length
  const rest = changelog.slice(start)
  const next = /^## /m.exec(rest)
  const body = (next ? rest.slice(0, next.index) : rest).trim()
  return body.length > 0 ? body : undefined
}

if (import.meta.main) {
  const input = process.argv[2]
  if (!input) {
    console.error('Usage: bun scripts/release-notes.ts <version-or-tag> [changelog-path]')
    process.exit(1)
  }
  const version = parseSolidTag(input) ?? input
  const changelogPath = resolve(
    import.meta.dirname,
    '..',
    process.argv[3] ?? 'packages/solid/CHANGELOG.md'
  )
  const changelog = readFileSync(changelogPath, 'utf8')
  const notes = extractReleaseNotes(changelog, version)
  if (!notes) {
    console.error(`No changelog section found for version ${version} in ${changelogPath}`)
    process.exit(1)
  }
  process.stdout.write(`${notes}\n`)
}
