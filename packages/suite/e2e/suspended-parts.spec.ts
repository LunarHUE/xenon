import { expect, test } from 'playwright/test'

test('references follow suspended parts after a streamed render hydrates', async ({ page }) => {
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await page.goto('http://127.0.0.1:4174/?suspendedParts')
  await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')

  const submenu = page.getByRole('menu').filter({ hasText: 'Rename' }).last()
  const subTrigger = page.getByRole('menuitem', { name: 'More actions' })
  await expect(submenu).toHaveAttribute('aria-labelledby', (await subTrigger.getAttribute('id'))!)
  await expect(submenu).toHaveAccessibleName('More actions')

  const input = page.getByRole('spinbutton', { name: 'Quantity' })
  await expect(input).toHaveId('quantity')
  for (const name of ['Increase', 'Decrease'])
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-controls', 'quantity')
  expect(warnings).toEqual([])

  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.getByText('Quantity', { exact: true }).click()
  await expect(input).toBeFocused()
  await page.getByRole('button', { name: 'Increase' }).click()
  await expect(input).toHaveValue('4')
  expect(errors).toEqual([])
})
