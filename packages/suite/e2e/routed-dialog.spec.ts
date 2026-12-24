import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const url = 'http://127.0.0.1:4174/?routedDialog'

/** Read the native host's authored attributes and the text its associations resolve to. */
function readHost(page: Page) {
  return page.locator('dialog').evaluate((host) => {
    const text = (name: string) =>
      document.getElementById(host.getAttribute(name) ?? '')?.textContent
    return {
      open: host.hasAttribute('open'),
      id: host.id,
      class: host.className,
      route: host.getAttribute('data-route'),
      labelledBy: host.getAttribute('aria-labelledby'),
      label: text('aria-labelledby'),
      describedBy: host.getAttribute('aria-describedby'),
      description: text('aria-describedby'),
    }
  })
}

/** Expected host state for a wizard step, before and after hydration. */
const hostAt = (step: number) => ({
  open: true,
  id: `workflow-${step}`,
  class: 'viewport',
  route: 'workflow',
  labelledBy: `title-${step}`,
  label: `Workflow step ${step}`,
  describedBy: 'workflow-help',
  description: 'Name the draft.',
})

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`an open inline Viewport hydrates its server dialog at ${viewport.width}px`, async ({
    page,
  }) => {
    const messages: string[] = []
    page.on('pageerror', (error) => messages.push(error.message))
    page.on('console', (message) => {
      // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
      if (message.text().includes('classified as a bounce tracker')) return
      if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
    })
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(/\/fixtures\/entry-client\.tsx(?:\?|$)/, async (route) => {
      await gate
      await route.continue()
    })
    await page.setViewportSize(viewport)
    try {
      await page.goto(url, { waitUntil: 'commit' })
      const root = page.locator('#app')
      const host = page.locator('dialog')
      const input = page.locator('input[name="draft"]')

      // Server HTML, before any client code runs.
      await expect(input).toBeVisible()
      await expect(root).not.toHaveAttribute('data-hydrated', 'true')
      expect(await readHost(page)).toEqual(hostAt(1))
      await input.fill('Typed early')
      const serverHost = await host.elementHandle()
      const serverInput = await input.elementHandle()

      release()
      await expect(root).toHaveAttribute('data-hydrated', 'true')
      await expect(root).toHaveAttribute('data-preserved', 'true')
      const same = async () => ({
        host: await host.evaluate((node, before) => node === before, serverHost),
        input: await input.evaluate((node, before) => node === before, serverInput),
      })
      expect(await same()).toEqual({ host: true, input: true })
      await expect(input).toHaveValue('Typed early')
      await expect.poll(() => host.evaluate((node) => node.matches(':modal'))).toBe(true)
      expect(await readHost(page)).toEqual(hostAt(1))
      await expect(host).toHaveAccessibleName('Workflow step 1')
      await expect(host).toHaveAccessibleDescription('Name the draft.')

      // Client updates reach the adopted host and keep the wizard's input.
      const next = page.getByRole('button', { name: 'Next step' })
      await next.click()
      await expect.poll(() => readHost(page)).toEqual(hostAt(2))
      await expect(page.locator('.surface')).toHaveAttribute('data-step', '2')
      expect(await same()).toEqual({ host: true, input: true })
      await expect(input).toHaveValue('Typed early')

      // Leaving the route removes the dialog and frees the page behind it.
      await page.getByRole('button', { name: 'Leave workflow' }).click()
      await expect(host).toHaveCount(0)
      const enter = page.getByRole('button', { name: 'Go to workflow' })
      await enter.click()
      await expect(host).toHaveCount(1)
      await expect(host).toHaveAccessibleName('Workflow step 2')
      await expect(input).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(host).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('')
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
      expect(messages).toEqual([])
    } finally {
      release()
    }
  })
}
