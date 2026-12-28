import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const url = 'http://127.0.0.1:4174/?radioGroupSsr'
const groups = [
  { id: 'input-selected', stop: 'b', submitted: 'b' },
  { id: 'input-empty', stop: 'a', submitted: null },
  { id: 'button-selected', stop: 'b', submitted: 'b' },
  { id: 'button-empty', stop: 'a', submitted: null },
  { id: 'div-selected', stop: 'b', submitted: 'b' },
]

/** Tab through each group and try its disabled item, which must hold with or without JavaScript. */
async function checkGroups(page: Page) {
  for (const { id, stop, submitted } of groups) {
    const off = page.getByRole('radio', { name: `${id} c` })
    await expect(off).toBeDisabled()
    await off.click({ force: true })
    expect(
      await page
        .locator(`#${id}`)
        .evaluate((form) => new FormData(form as HTMLFormElement).get('r'))
    ).toBe(submitted)

    await page.getByRole('button', { name: `${id} before` }).focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('radio', { name: `${id} ${stop}` })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: `${id} after` })).toBeFocused()
  }
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('composite.ssr.2 Tab reaches the server-rendered radio and disabled items stay inert', async ({
    page,
  }) => {
    await page.goto(url)
    await checkGroups(page)
  })
})

test('composite.ssr.2 radio groups keep one tab stop and inert disabled items after hydration', async ({
  page,
}) => {
  const messages: string[] = []
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('console', (message) => {
    // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
    if (message.text().includes('classified as a bounce tracker')) return
    if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
  })
  await page.goto(url)
  await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
  await checkGroups(page)
  // The streamed shell gave a the tab stop before b, the checked item, had registered.
  await expect(page.getByRole('radio', { name: 'streamed b' })).toHaveAttribute('tabindex', '0')
  await expect(page.getByRole('radio', { name: 'streamed a' })).toHaveAttribute('tabindex', '-1')
  expect(messages).toEqual([])
})
