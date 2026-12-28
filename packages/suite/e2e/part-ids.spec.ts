import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

/** Checks that every reference resolves, and that author IDs connect the parts they name. */
async function expectAssociations(page: Page) {
  const dangling = await page
    .locator('#app')
    .evaluate((root) =>
      ['aria-controls', 'aria-labelledby'].flatMap((name) =>
        [...root.querySelectorAll(`[${name}]`)]
          .map((node) => node.getAttribute(name)!)
          .filter((id) => !document.getElementById(id))
      )
    )
  expect(dangling).toEqual([])
  await expect(page.locator('#account-tab')).toHaveAttribute('aria-controls', 'account-panel')
  await expect(page.locator('#shipping-trigger')).toHaveAttribute('aria-controls', 'shipping-panel')
  await expect(page.locator('#details-trigger')).toHaveAttribute('aria-controls', 'details-content')
  await expect(page.getByRole('tabpanel', { name: 'Account' })).toHaveId('account-panel')
  await expect(page.getByRole('region', { name: 'Shipping' })).toHaveId('shipping-panel')
}

for (const stream of [false, true]) {
  const url = `http://127.0.0.1:4174/?partIds${stream ? '&mode=stream' : ''}`
  const renderer = stream ? 'stream' : 'string'

  test(`id-generation.3 ${renderer} HTML refers to parts by author id before JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await expectAssociations(page)
    } finally {
      await context.close()
    }
  })

  test(`id-generation.10 references resolve after ${renderer} hydration and interaction`, async ({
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
    await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
    await expect(page.locator('#app')).toHaveAttribute('data-ids-preserved', 'true')
    await expectAssociations(page)

    await page.locator('#account-tab').focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Billing' })).toBeFocused()
    await expect(page.getByRole('tabpanel', { name: 'Billing' })).toHaveText('Billing settings')
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('#account-tab')).toBeFocused()

    await page.locator('#shipping-trigger').focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: 'Returns' })).toHaveText('Free returns')
    await page.locator('#shipping-trigger').click()

    await page.locator('#details-trigger').click()
    await expect(page.locator('#details-content')).toHaveCount(0)
    await page.locator('#details-trigger').click()
    await expect(page.locator('#details-content')).toBeVisible()
    await expectAssociations(page)
    expect(messages).toEqual([])
  })
}
