import { expect, test } from 'playwright/test'

for (const [renderer, query] of [
  ['string', '?partChildren'],
  ['stream', '?partChildren&mode=stream'],
])
  test(`Calendar, Editable and Toast parts hydrate JSX children from ${renderer} markup without key misses`, async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || /hydration/i.test(message.text()))
        problems.push(message.text())
    })
    await page.goto(`http://127.0.0.1:4174/${query}`)
    const root = page.locator('#app')
    await expect(root).toHaveAttribute('data-hydrated', 'true')
    await expect(root).toHaveAttribute('data-preserved', 'true')
    await expect(root).toHaveAttribute('data-ids-preserved', 'true')
    expect(problems).toEqual([])

    const calendar = page.locator('#custom-calendar')
    await expect(calendar.getByRole('heading')).toHaveText('Pick a day')
    await expect(calendar.getByRole('columnheader').first()).toHaveText('D0')
    await calendar.locator('button[data-date="2024-02-20"]').press('Enter')
    await expect(page.locator('#custom-selected')).toHaveText('2024-02-20')

    await page.locator('#custom-preview').press('Enter')
    await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused()

    await page.locator('#custom-toast').getByRole('button', { name: 'Undo' }).press('Enter')
    await expect(page.locator('#custom-undone')).toHaveText('Undone')
    await expect(page.locator('#custom-toast')).toHaveCount(0)
  })
