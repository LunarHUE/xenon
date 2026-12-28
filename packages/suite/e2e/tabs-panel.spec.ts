import { expect, test } from 'playwright/test'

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
    expect((await response!.text()).match(/role="tabpanel"[^>]*tabindex="0"/g)).toHaveLength(3)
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
