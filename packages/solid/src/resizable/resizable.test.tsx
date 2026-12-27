import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { expect, test, vi } from 'vitest'
import { Resizable } from './resizable'
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
test('adjacent keyboard changes retain DOM identity, commit once, and honor live labels', async () => {
  const change = vi.fn(),
    commit = vi.fn()
  const [id, setId] = createSignal('primary')
  const view = render(() => (
    <Resizable defaultSizes={[30, 40, 30]} onSizesChange={change} onSizesCommit={commit}>
      <Resizable.Panel index={0} id={id()} aria-label="Files" minSize={10}>
        Files
      </Resizable.Panel>
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} minSize={20}>
        Editor
      </Resizable.Panel>
      <Resizable.Handle index={1} aria-label="Editor" />
      <Resizable.Panel index={2}>Preview</Resizable.Panel>
    </Resizable>
  ))
  await settle()
  expect(change).not.toHaveBeenCalled()
  const handle = view.getByRole('separator', { name: 'Files' })
  fireEvent.keyDown(handle, { key: 'End' })
  await settle()
  expect(change).toHaveBeenLastCalledWith([50, 20, 30])
  expect(handle).toHaveAttribute('aria-valuenow', '50')
  expect(commit).not.toHaveBeenCalled()
  fireEvent.keyUp(handle, { key: 'End' })
  fireEvent.blur(handle)
  expect(commit).toHaveBeenCalledExactlyOnceWith([50, 20, 30])
  setId('renamed')
  await settle()
  expect(handle).toHaveAttribute('aria-controls', 'renamed')
  expect(view.getByRole('separator', { name: 'Files' })).toBe(handle)
})
test('controlled owner wins and author cancellation vetoes keys', async () => {
  const change = vi.fn()
  const [cancel, setCancel] = createSignal(false)
  const view = render(() => (
    <Resizable sizes={[50, 50]} onSizesChange={change}>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle
        index={0}
        onKeyDown={(event) => {
          if (cancel()) event.preventDefault()
        }}
      />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  await settle()
  const handle = view.getByRole('separator')
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  await settle()
  expect(change).toHaveBeenCalledExactlyOnceWith([51, 49])
  expect(handle).toHaveAttribute('aria-valuenow', '50')
  setCancel(true)
  await settle()
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  expect(change).toHaveBeenCalledTimes(1)
})
test('Enter restores prior size and collapsed content is inert', async () => {
  const view = render(() => (
    <Resizable defaultSizes={[35, 65]}>
      <Resizable.Panel index={0} aria-label="Files" minSize={20} collapsible>
        Files
      </Resizable.Panel>
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  await settle()
  const handle = view.getByRole('separator')
  fireEvent.keyDown(handle, { key: 'Enter' })
  await settle()
  expect(handle).toHaveAttribute('aria-valuenow', '0')
  expect(view.getByText('Files')).toHaveAttribute('inert')
  fireEvent.keyDown(handle, { key: 'Enter' })
  await settle()
  expect(handle).toHaveAttribute('aria-valuenow', '35')
  expect(view.getByText('Files')).not.toHaveAttribute('inert')
})
test('dynamic panel registration updates constraints and cleans up', async () => {
  const [show, setShow] = createSignal(true)
  const view = render(() => (
    <Resizable>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
      {show() && <Resizable.Panel index={2} minSize={20} />}
    </Resizable>
  ))
  await settle()
  expect(view.getByRole('separator')).toHaveAttribute('aria-valuenow', String(100 / 3))
  setShow(false)
  await settle()
  expect(view.getByRole('separator')).toHaveAttribute('aria-valuenow', '50')
})

test('removing the last panel preserves the remaining ratio and respects live bounds', async () => {
  const [preview, setPreview] = createSignal(true)
  const change = vi.fn()
  const commit = vi.fn()
  const defaults = Object.freeze([50, 25, 25])
  const view = render(() => (
    <Resizable defaultSizes={defaults} onSizesChange={change} onSizesCommit={commit}>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} minSize={10} />
      {preview() && <Resizable.Panel index={2} />}
    </Resizable>
  ))
  await settle()
  const handle = view.getByRole('separator')
  handle.focus()
  setPreview(false)
  await settle()
  expect(Number(handle.getAttribute('aria-valuenow'))).toBeCloseTo(200 / 3)
  expect(handle).toHaveAttribute('aria-valuemax', '90')
  expect(handle).toHaveFocus()

  setPreview(true)
  await settle()
  expect(handle).toHaveAttribute('aria-valuenow', '50')
  expect(handle).toHaveAttribute('aria-valuemax', '65')
  setPreview(false)
  await settle()
  expect(change).not.toHaveBeenCalled()
  expect(commit).not.toHaveBeenCalled()
  fireEvent.keyDown(handle, { key: 'End' })
  fireEvent.keyUp(handle, { key: 'End' })
  await settle()
  expect(handle).toHaveAttribute('aria-valuenow', '90')
  expect(change).toHaveBeenCalledExactlyOnceWith([90, 10])
  expect(commit).toHaveBeenCalledExactlyOnceWith([90, 10])
})

test('an explicit count still reserves trailing slots when only two panels mount', async () => {
  const view = render(() => (
    <Resizable panelCount={3} defaultSizes={[50, 25, 25]}>
      <Resizable.Panel index={0} aria-label="Files" />
      <Resizable.Handle index={0} />
      <Resizable.Panel index={1} />
    </Resizable>
  ))
  await settle()
  expect(view.getByRole('separator')).toHaveAttribute('aria-valuemax', '75')
})

test.each([
  [0, 0, 100],
  [50, 25, 10],
  [60, 50, -10],
])(
  'invalid or empty remaining weights fall back to an equal split (%s, %s, %s)',
  async (a, b, c) => {
    const view = render(() => (
      <Resizable defaultSizes={[a, b, c]}>
        <Resizable.Panel index={0} aria-label="Files" />
        <Resizable.Handle index={0} />
        <Resizable.Panel index={1} />
      </Resizable>
    ))
    await settle()
    expect(view.getByRole('separator')).toHaveAttribute('aria-valuenow', '50')
  }
)
