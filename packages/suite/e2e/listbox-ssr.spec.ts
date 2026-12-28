import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const url = 'http://127.0.0.1:4174/?listboxSsr'

/** Asserts the tab stop, highlight, disabled and empty state of the compound listboxes. */
async function expectListboxes(page: Page) {
  for (const [name, active] of [
    ['Plan', 'Free'],
    ['Selected plan', 'Team'],
  ] as const) {
    const root = page.getByRole('listbox', { name, exact: true })
    await expect(root).not.toHaveAttribute('data-empty')
    await expect(root).toHaveAttribute('tabindex', '-1')
    await expect(root.locator('[tabindex="0"]')).toHaveText([active])
    await expect(root.locator('[data-highlighted]')).toHaveText([active])
    await expect(root.locator('[data-disabled]')).toHaveText(['Pro'])
    await expect(root.getByRole('option', { disabled: true })).toHaveText(['Pro'])
  }
  const empty = page.getByRole('listbox', { name: 'No plans' })
  await expect(empty).toHaveAttribute('data-empty')
  await expect(empty).toHaveAttribute('tabindex', '0')
}

for (const [renderer, query] of [
  ['string', ''],
  ['stream', '&stream'],
] as const) {
  test(`listbox.roles.21 listbox.roles.29 listbox.focus.10: ${renderer} markup describes compound options without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(url + query)
      await expectListboxes(page)
      await page.getByRole('button', { name: 'Before' }).focus()
      await page.keyboard.press('Tab')
      await expect(
        page.getByRole('listbox', { name: 'Plan', exact: true }).getByRole('option', {
          name: 'Free',
        })
      ).toBeFocused()
    } finally {
      await context.close()
    }
  })

  test(`listbox.ssr.1: compound options hydrate from ${renderer} markup without errors`, async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || /hydration/i.test(message.text()))
        problems.push(message.text())
    })
    await page.goto(url + query)
    const app = page.locator('#app')
    await expect(app).toHaveAttribute('data-hydrated', 'true')
    await expect(app).toHaveAttribute('data-ids-preserved', 'true')
    await expectListboxes(page)
    expect(problems).toEqual([])

    const root = page.getByRole('listbox', { name: 'Plan', exact: true })
    await page.getByRole('button', { name: 'Before' }).focus()
    await page.keyboard.press('Tab')
    await expect(root.getByRole('option', { name: 'Free' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(root.getByRole('option', { name: 'Team' })).toBeFocused()
    await expect(root.locator('[tabindex="0"]')).toHaveText(['Team'])
  })
}

test('listbox.focus.10: a suspended first option takes the tab stop from the streamed shell', async ({
  page,
}) => {
  const response = await page.goto(`${url}&stream`)
  // Placeholders for deferred attributes must not reach the browser.
  expect(await response!.text()).not.toContain('xenon-field-')
  await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
  const root = page.getByRole('listbox', { name: 'Streamed plan' })
  await expect(root.getByRole('option')).toHaveText(['Trial', 'Free', 'Pro', 'Team'])
  await expect(root.locator('[tabindex="0"]')).toHaveText(['Trial'])
  await expect(root.locator('[data-highlighted]')).toHaveText(['Trial'])
})
