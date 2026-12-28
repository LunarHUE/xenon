import { createRequire } from 'node:module'
import solid from '@solidjs/vite-plugin'
import { build, type Rolldown } from 'vite'

/**
 * Bundles a fixture with hydration keys for one side. Vitest itself compiles
 * components for client rendering, which cannot claim server markup.
 */
async function bundle(entry: string, ssr: boolean): Promise<string> {
  const result = await build({
    configFile: false,
    root: process.cwd(),
    logLevel: 'silent',
    plugins: [solid({ ssr: true, refresh: false })],
    ssr: { noExternal: true },
    build: ssr
      ? {
          write: false,
          minify: false,
          ssr: entry,
          rolldownOptions: { output: { format: 'cjs', codeSplitting: false } },
        }
      : { write: false, minify: false, lib: { entry, formats: ['iife'], name: 'fixture' } },
  })
  const [{ output }] = [result].flat() as [Rolldown.RolldownOutput]
  return output[0].code
}

/** Loads a fixture's server exports and a factory that evaluates a fresh client copy. */
export async function loadHydrationFixture<T>(
  entry: string
): Promise<{ server: T; createClient: () => T }> {
  const [serverCode, clientCode] = await Promise.all([bundle(entry, true), bundle(entry, false)])
  const exports = {}
  new Function('exports', 'require', serverCode)(exports, createRequire(import.meta.url))
  return {
    server: exports as T,
    createClient: () => new Function(`${clientCode};return fixture`)() as T,
  }
}

/** Appends server HTML the way a parser would, running its inline scripts. */
export function appendServerHtml(root: HTMLElement, html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  const scripts = [...template.content.querySelectorAll('script')].map((script) => {
    script.remove()
    return script.textContent
  })
  root.append(template.content)
  for (const script of scripts) (0, eval)(script)
}
