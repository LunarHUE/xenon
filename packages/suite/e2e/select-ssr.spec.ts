import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const url = (variant: string, stream = false) =>
  `http://127.0.0.1:4174/?selectSsr=${variant}${stream ? '&mode=stream' : ''}`

function diagnostics(page: Page) {
  const messages: string[] = []
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('console', (message) => {
    // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
    if (message.text().includes('classified as a bounce tracker')) return
    if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
  })
  return messages
}

/** Load a variant and require hydration to keep the server's trigger element and text. */
async function hydrated(page: Page, variant: string, stream = false) {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/fixtures\/entry-client\.tsx(?:\?|$)/, async (route) => {
    await gate
    await route.continue()
  })
  try {
    await page.goto(url(variant, stream), { waitUntil: 'commit' })
    const trigger = page.getByRole('combobox', { name: 'Pick' })
    await expect(trigger).toBeVisible()
    const serverTrigger = await trigger.elementHandle()
    const serverText = await trigger.innerText()
    release()
    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
    await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
    expect(await trigger.evaluate((node, before) => node === before, serverTrigger)).toBe(true)
    await expect(trigger).toHaveText(serverText)
    return trigger
  } finally {
    release()
  }
}

/** Controls outside the Select must keep responding too. */
async function expectReactive(page: Page) {
  await page.getByRole('button', { name: 'Count 0' }).click()
  await expect(page.getByRole('button', { name: 'Count 1' })).toBeVisible()
}

for (const [variant, stream] of [
  ['closed', false],
  ['text', false],
  ['no-default', false],
  ['portal', false],
  ['field', false],
  ['closed', true],
  ['async', true],
] as const) {
  test(`select.ssr.1 a server-rendered ${variant} Select opens and selects after ${stream ? 'stream' : 'string'} hydration`, async ({
    page,
  }) => {
    const messages = diagnostics(page)
    const trigger = await hydrated(page, variant, stream)
    if (variant !== 'text')
      await expect(trigger).toHaveText(variant === 'no-default' ? 'Nothing' : 'Beta')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    expect(await trigger.getAttribute('aria-controls')).toBe(await listbox.getAttribute('id'))
    await page.getByRole('option', { name: 'Gamma' }).click()
    await expect(listbox).toHaveCount(0)
    await expect(page.locator('select')).toHaveValue('c')
    if (variant !== 'text') await expect(trigger).toHaveText('Gamma')

    await expectReactive(page)
    expect(messages).toEqual([])
  })
}

for (const stream of [false, true]) {
  test(`select.ssr.1 a server-rendered defaultOpen Select stays open after ${stream ? 'stream' : 'string'} hydration`, async ({
    page,
  }) => {
    const messages = diagnostics(page)
    const trigger = await hydrated(page, 'open', stream)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('listbox')).toBeVisible()
    await expect(page.getByRole('option', { name: 'Beta' })).toHaveAttribute(
      'aria-selected',
      'true'
    )

    await trigger.focus()
    await page.keyboard.press('Home')
    await expect(trigger).toBeFocused()
    expect(await trigger.getAttribute('aria-activedescendant')).toBe(
      await page.getByRole('option', { name: 'Alpha' }).getAttribute('id')
    )
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(trigger).toHaveText('Alpha')

    await expectReactive(page)
    expect(messages).toEqual([])
  })
}

test('select.ssr.1 a server-rendered trigger with no popup keeps its open state in sync', async ({
  page,
}) => {
  const messages = diagnostics(page)
  const trigger = await hydrated(page, 'trigger-only')
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expectReactive(page)
  expect(messages).toEqual([])
})
