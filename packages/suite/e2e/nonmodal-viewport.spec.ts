import { expect, test } from 'playwright/test'

for (const family of ['dialog', 'drawer']) {
  for (const mode of ['string', 'stream']) {
    const url = `http://127.0.0.1:4174/?nonmodalViewport=${family}&mode=${mode}`

    test(`page controls under an open non-modal ${family} Viewport work before JavaScript (${mode})`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ javaScriptEnabled: false })
      try {
        const page = await context.newPage()
        await page.goto(url)
        await expect(page.getByRole('dialog', { name: 'Notice' })).toBeVisible()
        const checkbox = page.getByRole('checkbox', { name: 'Agree' })
        await checkbox.click({ timeout: 5000 })
        await expect(checkbox).toBeChecked()
      } finally {
        await context.close()
      }
    })

    test(`a press outside a hydrated non-modal ${family} Viewport dismisses it and reaches the page (${mode})`, async ({
      page,
    }) => {
      const messages: string[] = []
      page.on('pageerror', (error) => messages.push(error.message))
      page.on('console', (message) => {
        // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
        if (message.text().includes('classified as a bounce tracker')) return
        if (message.type() === 'warning' || message.type() === 'error')
          messages.push(message.text())
      })
      await page.goto(url)
      await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
      await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
      const checkbox = page.getByRole('checkbox', { name: 'Agree' })
      await checkbox.click({ timeout: 5000 })
      await expect(checkbox).toBeChecked()
      await expect(page.locator('dialog')).toHaveCount(0)
      expect(messages).toEqual([])
    })
  }
}
