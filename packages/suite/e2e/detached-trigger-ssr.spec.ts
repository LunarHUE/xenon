import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const families = ['Dialog', 'AlertDialog', 'Drawer', 'Popover', 'HoverCard', 'Menu', 'Tooltip']

/** Require the attributes an inline trigger has while its overlay is open. */
async function expectOpen(page: Page, family: string) {
  const trigger = page.locator('#trigger')
  await expect(trigger).toHaveAttribute('data-state', 'open')
  if (family === 'Tooltip') {
    await expect(trigger).toHaveAttribute('aria-describedby', 'content')
  } else {
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(trigger).toHaveAttribute('aria-controls', 'content')
  }
}

/** Collect page errors and console problems. */
function diagnostics(page: Page, placement: string) {
  const messages: string[] = []
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('console', (message) => {
    // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
    if (message.text().includes('classified as a bounce tracker')) return
    // A trigger rendered before its root logs this in development (#226).
    if (placement === 'before' && message.text().includes('[EFFECT_RELAY_TEAR]')) return
    if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
  })
  return messages
}

/** Require a closed trigger to keep its author description and reference no missing content. */
async function expectClosed(page: Page, family: string) {
  const trigger = page.locator('#trigger')
  await expect(trigger).toHaveAttribute('data-state', 'closed')
  await expect(trigger).toHaveAttribute('aria-describedby', 'help')
  await expect(trigger).toHaveAccessibleDescription('Help')
  // Dialog triggers always reference their content.
  if (family.includes('Dialog') || family === 'Drawer')
    await expect(trigger).toHaveAttribute('aria-controls', 'content')
  else await expect(trigger).not.toHaveAttribute('aria-controls')
  expect(await page.locator('#app').innerHTML()).not.toContain('xenon-field-')
}

for (const family of families) {
  for (const placement of ['before', 'after']) {
    const url = `http://127.0.0.1:4174/?detachedTrigger=${family}&placement=${placement}`

    test(`${family} server markup marks a trigger ${placement} its root as open`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ javaScriptEnabled: false })
      try {
        const page = await context.newPage()
        for (const mode of ['', '&mode=stream']) {
          await page.goto(url + mode)
          await expectOpen(page, family)
          expect(await page.locator('#app').innerHTML()).not.toContain('xenon-field-')
        }
      } finally {
        await context.close()
      }
    })

    test(`${family} with a trigger ${placement} its root stays open through hydration`, async ({
      page,
    }) => {
      const messages = diagnostics(page, placement)
      await page.goto(url)
      const root = page.locator('#app')
      await expect(root).toHaveAttribute('data-hydrated', 'true')
      await expect(root).toHaveAttribute('data-preserved', 'true')
      await expectOpen(page, family)
      await expect(page.locator('#content')).toBeVisible()

      await page.keyboard.press('Escape')
      await expect(page.locator('#content')).toHaveCount(0)
      const trigger = page.locator('#trigger')
      await expect(trigger).toHaveAttribute('data-state', 'closed')
      if (family === 'Tooltip') await expect(trigger).not.toHaveAttribute('aria-describedby')
      else await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(messages).toEqual([])
    })

    test(`${family} server markup keeps the author description of a closed trigger ${placement} its root`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ javaScriptEnabled: false })
      try {
        const page = await context.newPage()
        for (const mode of ['', '&mode=stream']) {
          await page.goto(`${url}&closed${mode}`)
          await expectClosed(page, family)
        }
      } finally {
        await context.close()
      }
    })

    test(`${family} closed trigger ${placement} its root keeps its author description through hydration`, async ({
      page,
    }) => {
      const messages = diagnostics(page, placement)
      await page.goto(`${url}&closed&mode=stream`)
      const root = page.locator('#app')
      await expect(root).toHaveAttribute('data-hydrated', 'true')
      await expect(root).toHaveAttribute('data-preserved', 'true')
      await expectClosed(page, family)

      const trigger = page.locator('#trigger')
      await trigger.focus()
      // Tooltip and HoverCard open on focus.
      if (family !== 'Tooltip' && family !== 'HoverCard') await page.keyboard.press('Enter')
      await expect(page.locator('#content')).toBeVisible()
      await expect(trigger).toHaveAttribute(
        'aria-describedby',
        family === 'Tooltip' ? 'help content' : 'help'
      )
      if (family !== 'Tooltip') await expect(trigger).toHaveAttribute('aria-controls', 'content')
      await page.keyboard.press('Escape')
      await expect(page.locator('#content')).toHaveCount(0)
      await expectClosed(page, family)
      await expect(trigger).toBeFocused()
      expect(messages).toEqual([])
    })
  }
}
