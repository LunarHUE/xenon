/**
 * Starts the local SSR/hydration fixture server on 127.0.0.1:4174.
 * Loads the SSR module graph before binding, then logs "SSR fixture ready". Vite serves module
 * requests first; requests left to the fallback renderer receive fixture HTML.
 * Keep this process alive for browser tests and terminate it afterward. No signal
 * handlers or explicit HTTP/Vite shutdown are installed by this script.
 */
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import { createServer as createViteServer } from 'vite'

/** Suite package directory used for Vite module resolution and fixture paths. */
const root = fileURLToPath(new URL('..', import.meta.url))
/**
 * Config-file-independent Vite middleware server with the Solid SSR transform.
 * Custom app mode leaves HTML generation to this script; HMR and refresh are disabled.
 */
const vite = await createViteServer({
  configFile: false,
  // Discover the Solid runtime and compiler imports together. Rebundling midway through
  // the first hydration would give the page two independent copies of Solid.
  optimizeDeps: {
    include: [
      'solid-js',
      'solid-js/internal',
      'solid-js/attribution',
      '@solidjs/web',
      '@solidjs/web/performance-tracks',
    ],
  },
  root,
  appType: 'custom',
  plugins: [solid({ ssr: true, refresh: false })],
  server: { middlewareMode: true, hmr: false },
})
/**
 * HTTP server that delegates assets to Vite before rendering the selected fixture.
 * Render/load/HTML-transform failures become status 500 responses with a Vite-fixed
 * stack trace. This error response is for the local test server, not a production handler.
 */
const server = createServer((request, response) => {
  vite.middlewares(request, response, async () => {
    try {
      const {
        render,
        renderStream,
        renderDialogs,
        renderDialogControls,
        renderNonmodalViewport,
        renderDetachedTrigger,
        renderPositioning,
        renderPopups,
        renderFloating,
        renderToast,
        renderToastChildren,
        renderToastGeneratedIds,
        renderCalendar,
        renderUtilityCoverage,
        renderGroupSsr,
        renderVirtualList,
        renderFieldLabelToggle,
        renderRoutedDialog,
        renderComboboxChildren,
        renderSuspendedParts,
        renderSsrRegistration,
        renderShortcutHints,
        renderRadioGroupSsr,
        renderSelectSsr,
        renderPartChildren,
        renderTabsPanel,
        renderCommand,
        renderListboxSsr,
        renderPagination,
        renderPartIds,
        renderStreamingLoading,
      } = await vite.ssrLoadModule('/fixtures/entry-server.tsx')
      /** Presence-based flags; priority is utilityCoverage, calendar, toast, floating, popups, positioning, dialogs, routedDialog, toastGeneratedIds, toastChildren, tabsPanel, command, pagination, shortcutHints, stream, then the default fixture. */
      const query = new URL(request.url ?? '/', 'http://localhost').searchParams
      /**
       * Buffer the full rendered string before sending a response, including renderStream.
       * Stream selects Solid's streaming renderer, not incremental HTTP transport.
       * Menu affects only popups; async affects only the server's stream branch. Command also reads stream.
       */
      const body = (
        query.has('comboboxChildren')
          ? await renderComboboxChildren(query.has('stream'))
          : query.has('suspendedParts')
            ? await renderSuspendedParts()
            : query.has('fieldLabelToggle')
              ? renderFieldLabelToggle()
              : query.has('groupSsr')
                ? renderGroupSsr()
                : query.has('utilityCoverage')
                  ? renderUtilityCoverage(
                      query.get('avatarPolicy') === 'origin' ? 'origin' : 'no-referrer'
                    )
                  : query.has('calendar')
                    ? renderCalendar()
                    : query.has('toast')
                      ? renderToast()
                      : query.has('floating')
                        ? renderFloating()
                        : query.has('popups')
                          ? renderPopups(query.has('menu'))
                          : query.has('positioning')
                            ? renderPositioning()
                            : query.has('dialogs')
                              ? renderDialogs()
                              : query.has('routedDialog')
                                ? renderRoutedDialog()
                                : query.has('toastGeneratedIds')
                                  ? await renderToastGeneratedIds(query.has('stream'))
                                  : query.has('toastChildren')
                                    ? await renderToastChildren(query.has('stream'))
                                    : query.has('tabsPanel')
                                      ? await renderTabsPanel(query.has('stream'))
                                      : query.has('command')
                                        ? await renderCommand(query.has('stream'))
                                        : query.has('listboxSsr')
                                          ? await renderListboxSsr(query.has('stream'))
                                          : query.has('pagination')
                                            ? await renderPagination(query.has('stream'))
                                            : query.has('shortcutHints')
                                              ? await renderShortcutHints(query.has('stream'))
                                              : query.has('stream')
                                                ? await renderStream(query.has('async'))
                                                : query.has('virtualList')
                                                  ? renderVirtualList()
                                                  : query.has('ssrRegistration')
                                                    ? renderSsrRegistration()
                                                    : query.has('radioGroupSsr')
                                                      ? await renderRadioGroupSsr()
                                                      : query.has('selectSsr')
                                                        ? await renderSelectSsr(
                                                            query.get('selectSsr'),
                                                            query.get('mode') === 'stream'
                                                          )
                                                        : query.has('partChildren')
                                                          ? await renderPartChildren(
                                                              query.get('mode') === 'stream'
                                                            )
                                                          : query.has('dialogControls')
                                                            ? await renderDialogControls(
                                                                query.get('dialogControls')!,
                                                                query.has('viewport'),
                                                                query.get('mode') === 'stream'
                                                              )
                                                            : query.has('detachedTrigger')
                                                              ? await renderDetachedTrigger(
                                                                  query.get('detachedTrigger'),
                                                                  query.get('placement') ===
                                                                    'before',
                                                                  query.get('mode') === 'stream',
                                                                  query.has('closed')
                                                                )
                                                              : query.has('streamingLoading')
                                                                ? await renderStreamingLoading(
                                                                    query.get('streamingLoading'),
                                                                    query.get('boundary') ?? 'late',
                                                                    query.has('chunked')
                                                                  )
                                                                : query.has('partIds')
                                                                  ? await renderPartIds(
                                                                      query.get('mode') === 'stream'
                                                                    )
                                                                  : query.has('nonmodalViewport')
                                                                    ? await renderNonmodalViewport(
                                                                        query.get(
                                                                          'nonmodalViewport'
                                                                        )!,
                                                                        query.get('mode') ===
                                                                          'stream'
                                                                      )
                                                                    : render()
      ) as string
      /**
       * Hydrate #app using the client entry's matching fixture priority. For RoundOne,
       * pair async with stream so server and client receive the same async-content flag.
       * Vite transforms the complete document before the single response.end call.
       */
      const template = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hydration fixture</title></head><body><div id="app">${body}</div><script type="module" src="/fixtures/entry-client.tsx"></script></body></html>`
      response.setHeader('Content-Type', 'text/html')
      response.end(await vite.transformIndexHtml(request.url ?? '/', template))
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error))
      vite.ssrFixStacktrace(failure)
      response.statusCode = 500
      response.end(failure.stack)
    }
  })
})
// Compile and evaluate fixture dependencies during server startup, before test timeouts begin.
await vite.ssrLoadModule('/fixtures/entry-server.tsx')
server.listen(4174, '127.0.0.1', () => console.log('SSR fixture ready'))
