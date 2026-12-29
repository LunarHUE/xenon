import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

for (const [renderer, query] of [
  ['string', '?tabsPanel'],
  ['stream', '?tabsPanel&stream'],
])
  test(`tabs.focus.4: Tab enters hydrated panel content from ${renderer} markup`, async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text())
    })
    const response = await page.goto(`http://127.0.0.1:4174/${query}`)
    expect((await response!.text()).match(/role="tabpanel"[^>]*tabindex="0"/g)).toHaveLength(7)
    const root = page.locator('#app')
    await expect(root).toHaveAttribute('data-hydrated', 'true')
    await expect(root).toHaveAttribute('data-preserved', 'true')
    await expect(root).toHaveAttribute('data-ids-preserved', 'true')

    const tab = (name: string) => page.getByRole('tab', { name, exact: true })
    const panel = (name: string) => page.getByRole('tabpanel', { name, exact: true })
    const button = page.getByRole('button', { name: 'Button action', exact: true })
    await expect(panel('Button first')).not.toHaveAttribute('tabindex')
    await expect(panel('Link first')).not.toHaveAttribute('tabindex')
    await tab('Button first').focus()
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()

    await tab('Button second').click()
    await tab('Button first').click()
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()

    await tab('Text first').focus()
    await page.keyboard.press('Tab')
    await expect(panel('Text first')).toBeFocused()
    expect(problems).toEqual([])
  })

/** Checks that the account tabs select one tab and show only its panel. */
async function expectAccount(page: Page, selected: 'Profile' | 'Team') {
  for (const name of ['Profile', 'Team'] as const) {
    const active = name === selected
    const tab = page.getByRole('tab', { name, exact: true })
    await expect(tab).toHaveAttribute('aria-selected', String(active))
    await expect(tab).toHaveAttribute('tabindex', active ? '0' : '-1')
    await expect(page.getByText(`${name} panel`)).toBeVisible({ visible: active })
  }
  await expect(page.getByText('Billing panel')).toBeHidden()
}

for (const query of ['?tabsPanel', '?tabsPanel&stream']) {
  const url = `http://127.0.0.1:4174/${query}`

  test(`tabs.ssr.1: a selection without a tab serves the first tab before JavaScript from ${query}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await expectAccount(page, 'Profile')
    } finally {
      await context.close()
    }
  })

  test(`tabs.roles.7: a selection without a tab shows one panel after hydration from ${query}`, async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text())
    })
    await page.goto(url)
    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
    await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
    await expectAccount(page, 'Profile')

    await page.getByRole('tab', { name: 'Team', exact: true }).click()
    await expectAccount(page, 'Team')
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('tab', { name: 'Profile', exact: true })).toBeFocused()
    await expectAccount(page, 'Profile')
    expect(problems).toEqual([])
  })

  test(`tabs.roles.7: a value changed while hydrating leaves one tab selected from ${query}`, async ({
    page,
  }) => {
    await page.goto(url)
    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
    for (const from of ['settled', 'effect', 'child']) {
      const root = page.getByRole('region', { name: `Restored from ${from}`, exact: true })
      const tab = (name: string) => root.getByRole('tab', { name, exact: true })
      const expectOnly = async (name: string) => {
        await expect(root.getByRole('tab', { selected: true })).toHaveText([name])
        await expect(root.locator('[role="tab"][data-selected]')).toHaveText([name])
        await expect(root.locator('[role="tab"][tabindex="0"]')).toHaveText([name])
        await expect(root.getByRole('tabpanel')).toHaveText([`${name} panel`])
      }
      await expectOnly('Sent')
      await expect(tab('Archive')).toBeEnabled()
      await expect(tab('Archive')).not.toHaveAttribute('data-disabled')

      await tab('Archive').click()
      await expectOnly('Archive')
      await page.keyboard.press('ArrowRight')
      await expect(tab('Draft')).toBeFocused()
      await expectOnly('Draft')
    }
  })
}
