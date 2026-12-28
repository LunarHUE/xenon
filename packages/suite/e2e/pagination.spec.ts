import { expect, test } from 'playwright/test'

for (const mode of ['string', 'stream']) {
  test(`Pagination children construct once through ${mode} rendering and hydration`, async ({
    browser,
    page,
  }) => {
    const url = `http://127.0.0.1:4174/?pagination${mode === 'stream' ? '&stream' : ''}`
    const server = await browser.newContext({ javaScriptEnabled: false })
    try {
      const markup = await server.newPage()
      await markup.goto(url)
      await expect(markup.getByTestId('server-constructions')).toHaveText('element 1, callback 1')
    } finally {
      await server.close()
    }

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
    await page.getByRole('button', { name: 'Report client constructions' }).click()
    await expect(page.getByRole('status')).toHaveText('element 1, callback 1')

    // The adopted server controls still navigate from the keyboard.
    for (const name of ['Element children', 'Callback children']) {
      const nav = page.getByRole('navigation', { name })
      const first = nav.getByRole('button', { name: 'Page 1' })
      const second = nav.getByRole('button', { name: 'Page 2' })
      await expect(first).toHaveAttribute('aria-current', 'page')
      await second.focus()
      await page.keyboard.press('Enter')
      await expect(second).toBeFocused()
      await expect(second).toHaveAttribute('aria-current', 'page')
      await expect(first).not.toHaveAttribute('aria-current', 'page')
      await expect(nav.getByRole('button', { name: 'Next page' })).toBeDisabled()
    }
    expect(messages).toEqual([])
  })
}
