import { Combobox } from '@xenon-ui/solid/combobox'
import { render } from '@solidjs/web'
import { within } from '@testing-library/dom'
import { createMemo, flush, For, Loading } from 'solid-js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

const cities = [
  { value: 'aus', label: 'Austin' },
  { value: 'ber', label: 'Berlin' },
]

for (const part of ['Content', 'Viewport'] as const) {
  test(`${part} replaces a direct Loading fallback with options that can be picked`, async () => {
    const request = vi.fn()
    const change = vi.fn()
    function Cities() {
      const rows = createMemo(async () => {
        request()
        await new Promise((resolve) => setTimeout(resolve, 50))
        return cities
      })
      return (
        <For each={rows()}>
          {(city) => <Combobox.Item value={city.value}>{city.label}</Combobox.Item>}
        </For>
      )
    }
    const container = document.createElement('div')
    document.body.append(container)
    const dispose = render(
      () => (
        <Combobox items={cities} onValueChange={change}>
          <Combobox.Input aria-label="City" />
          <Combobox.Positioner>
            {part === 'Content' ? (
              <Combobox.Content>
                <Loading fallback={<p>Loading cities</p>}>
                  <Cities />
                </Loading>
              </Combobox.Content>
            ) : (
              <Combobox.Content>
                <Combobox.Viewport>
                  <Loading fallback={<p>Loading cities</p>}>
                    <Cities />
                  </Loading>
                </Combobox.Viewport>
              </Combobox.Content>
            )}
          </Combobox.Positioner>
        </Combobox>
      ),
      container
    )
    onTestFinished(() => {
      dispose()
      container.remove()
      flush()
    })
    flush()
    const view = within(container)
    await userEvent.click(view.getByRole('combobox'))
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => view.queryAllByRole('option'), { timeout: 10_000 }).toHaveLength(2)
    expect(view.queryByText('Loading cities')).toBeNull()

    // A refetch loop would replace the options and request them again.
    const option = view.getByRole('option', { name: 'Berlin' })
    await new Promise((resolve) => setTimeout(resolve, 200))
    flush()
    expect(request).toHaveBeenCalledOnce()
    expect(option.isConnected).toBe(true)

    await userEvent.click(option)
    flush()
    expect(change.mock.calls[0]?.[0]).toBe('ber')
    expect(view.getByRole('combobox')).toHaveValue('Berlin')
  })
}
