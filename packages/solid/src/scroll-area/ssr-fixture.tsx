import { Loading, renderToStream, renderToString } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createMemo } from 'solid-js'
import { ScrollArea } from './scroll-area'
/** Serialize the named native viewport and custom controls before layout is available. */
export function renderFixture(): string {
  return renderToString(() => (
    <ScrollArea type="always">
      <ScrollArea.Viewport id="messages" aria-label="Messages" style={{ height: '200px' }}>
        <ScrollArea.Content>
          <p>Readable without JavaScript.</p>
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar>
        <ScrollArea.Thumb />
      </ScrollArea.Scrollbar>
    </ScrollArea>
  ))
}

function Late() {
  const text = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
    return 'Loaded'
  })
  return <p>{text()}</p>
}
function CustomHost(props: { children?: JSX.Element }) {
  return <section {...props} />
}

/** Part orders whose Scrollbar serializes before or beside its Viewport. */
const arrangements: Record<string, () => JSX.Element> = {
  'scrollbar first': () => (
    <ScrollArea>
      <ScrollArea.Scrollbar />
      <ScrollArea.Viewport id="messages" />
    </ScrollArea>
  ),
  'scrollbar first, generated ID': () => (
    <ScrollArea>
      <ScrollArea.Scrollbar />
      <ScrollArea.Viewport />
    </ScrollArea>
  ),
  'wrapped scrollbars first': () => (
    <ScrollArea>
      <div>
        <ScrollArea.Scrollbar />
        <ScrollArea.Scrollbar orientation="horizontal" />
      </div>
      <ScrollArea.Viewport id="messages" />
    </ScrollArea>
  ),
  'custom scrollbar host first': () => (
    <ScrollArea>
      <ScrollArea.Scrollbar as={CustomHost} />
      <ScrollArea.Viewport id="messages" />
    </ScrollArea>
  ),
  'nested areas': () => (
    <ScrollArea>
      <ScrollArea.Scrollbar />
      <ScrollArea.Viewport id="outer">
        <ScrollArea>
          <ScrollArea.Scrollbar />
          <ScrollArea.Viewport id="inner" />
        </ScrollArea>
      </ScrollArea.Viewport>
    </ScrollArea>
  ),
  'viewport first in a suspended boundary': () => (
    <ScrollArea>
      <Loading fallback={<p>Loading</p>}>
        <ScrollArea.Viewport id="messages">
          <Late />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar />
      </Loading>
    </ScrollArea>
  ),
  'scrollbar first in a suspended boundary, generated ID': () => (
    <ScrollArea>
      <Loading fallback={<p>Loading</p>}>
        <ScrollArea.Scrollbar />
        <ScrollArea.Viewport>
          <Late />
        </ScrollArea.Viewport>
      </Loading>
    </ScrollArea>
  ),
}
export const arrangementNames = Object.keys(arrangements)
/** Serialize one arrangement as a string and as a buffered stream. */
export async function renderArrangement(name: string): Promise<string[]> {
  return [renderToString(arrangements[name]!), await renderToStream(arrangements[name]!)]
}
