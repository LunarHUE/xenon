import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const families = ['dialog', 'alert', 'drawer']
const variants = [
  { label: 'inline, string', flags: '' },
  { label: 'inline, stream', flags: '&mode=stream' },
  { label: 'Viewport, string', flags: '&viewport' },
  { label: 'Viewport, stream', flags: '&viewport&mode=stream' },
]
const urlOf = (family: string, flags: string) =>
  `http://127.0.0.1:4174/?dialogControls=${family}${flags}`

/** Checks that the trigger's aria-controls is the ID of the open native dialog. */
async function expectControls(page: Page) {
  await expect(page.locator('#trigger')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#trigger')).toHaveAttribute('aria-controls', 'custom')
  await expect(page.locator('dialog#custom')).toBeVisible()
}

for (const { label, flags } of variants) {
  test(`id-generation.4 dialog triggers reference custom IDs before JavaScript (${label})`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      for (const family of families) {
        await page.goto(urlOf(family, flags))
        await expectControls(page)
      }
    } finally {
      await context.close()
    }
  })

  for (const family of families) {
    test(`${family} trigger keeps a custom ID through hydration and reopening (${label})`, async ({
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
      await page.goto(urlOf(family, flags))
      await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
      await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
      await expectControls(page)

      const trigger = page.locator('#trigger')
      await page.getByRole('button', { name: 'Done editing' }).press('Enter')
      await expect(page.locator('dialog')).toHaveCount(0)
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(trigger).toBeFocused()
      await trigger.press('Enter')
      await expectControls(page)
      expect(messages).toEqual([])
    })
  }
}
