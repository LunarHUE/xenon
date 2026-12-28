import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const roots = ['calendar', 'dialog', 'pagination', 'popover', 'tags']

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

const requests = (page: Page, name: string) =>
  page.evaluate((mark) => performance.getEntriesByName(mark).length, `request:${name}`)

/** Every boundary shows its content, and none of them requests it again. */
async function expectSettled(page: Page, names: string[]) {
  for (const name of names) {
    await expect(page.getByText(`${name} loaded`, { exact: true })).toBeVisible()
    await expect(page.getByText(`${name} pending`, { exact: true })).toHaveCount(0)
  }
  const counts = () => Promise.all(names.map((name) => requests(page, name)))
  const before = await counts()
  await page.waitForTimeout(300)
  expect(await counts()).toEqual(before)
}

test('a production build settles Loading passed as children to callback-accepting parts', async ({
  page,
}) => {
  const messages = diagnostics(page)
  await page.goto('/?asyncChildren')
  await expectSettled(page, [...roots, 'content', 'viewport'])
  for (const name of [...roots, 'content', 'viewport']) expect(await requests(page, name)).toBe(1)
  expect(messages).toEqual([])
})

test('streamed Loading children hydrate without mismatches or a refetch loop', async ({
  browser,
  page,
}) => {
  const url = 'http://127.0.0.1:4174/?stream&async'
  const server = await browser.newContext({ javaScriptEnabled: false })
  const messages = diagnostics(page)
  try {
    const initial = await server.newPage()
    await initial.goto(url)
    for (const name of roots)
      await expect(initial.getByText(`${name} loaded`, { exact: true })).toBeVisible()
    await page.goto(url)
    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
    await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
    await expectSettled(page, roots)
    expect(messages).toEqual([])
  } finally {
    await server.close()
  }
})
