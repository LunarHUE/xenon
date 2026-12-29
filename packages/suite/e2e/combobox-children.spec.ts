import { expect, test } from 'playwright/test'

for (const [renderer, query] of [
  ['string', '?comboboxChildren'],
  ['stream', '?comboboxChildren&stream'],
])
  test(`combobox.ssr.5: explicit children hydrate from ${renderer} markup without key misses`, async ({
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
    for (const name of ['Content', 'Viewport'])
      await expect(
        page.getByRole('listbox', { name: `${name} colors` }).getByRole('option')
      ).toHaveText(['Red', 'Green', 'Blue'])
    expect(problems).toEqual([])

    const input = page.getByRole('combobox', { name: 'Viewport color' })
    await input.fill('gre')
    await expect(
      page.getByRole('listbox', { name: 'Viewport colors' }).getByRole('option')
    ).toHaveText(['Green'])
    await input.press('ArrowDown')
    await input.press('Enter')
    await expect(input).toHaveValue('Green')
  })
