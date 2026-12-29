import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

/** Visible options, the highlighted one, and the parts whose state depends on them. */
async function expectAllItems(page: Page) {
  const input = page.getByRole('combobox', { name: 'Search' })
  const options = page.getByRole('option')
  await expect(options).toHaveText(['Apple', 'Pear', 'Carrot'])
  await expect(page.getByRole('option', { disabled: true })).toHaveCount(0)
  await expect(page.getByRole('option', { selected: true })).toHaveText(['Apple'])
  await expect(page.getByRole('group', { name: 'Fruit' })).toBeVisible()
  await expect(page.getByText('No results')).toBeHidden()
  await expect(page.locator('#app [data-empty]')).toHaveCount(0)
  expect(await input.getAttribute('aria-activedescendant')).toBe(
    await options.first().getAttribute('id')
  )
}

for (const mode of ['string', 'stream']) {
  const url = `http://127.0.0.1:4174/?command${mode === 'stream' ? '&stream' : ''}`

  test(`Command shows declarative items without JavaScript from a ${mode} render`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await expectAllItems(page)
    } finally {
      await context.close()
    }
  })

  test(`Command hydrates declarative items in place from a ${mode} render`, async ({ page }) => {
    const messages: string[] = []
    page.on('pageerror', (error) => messages.push(error.message))
    page.on('console', (message) => {
      // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
      if (message.text().includes('classified as a bounce tracker')) return
      if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
    })
    await page.goto(url)
    const root = page.locator('#app')
    await expect(root).toHaveAttribute('data-hydrated', 'true')
    await expect(root).toHaveAttribute('data-preserved', 'true')
    await expect(root).toHaveAttribute('data-ids-preserved', 'true')
    await expectAllItems(page)

    const input = page.getByRole('combobox', { name: 'Search' })
    await input.focus()
    await input.press('ArrowDown')
    await expect(page.getByRole('option', { selected: true })).toHaveText(['Pear'])
    await input.fill('carrot')
    await expect(page.getByRole('option')).toHaveText(['Carrot'])
    await expect(page.getByRole('group', { name: 'Fruit' })).toBeHidden()
    await input.fill('zzz')
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(page.getByText('No results', { exact: true }).first()).toBeVisible()
    await expect(input).toBeFocused()
    expect(messages).toEqual([])
  })
}
