import { expect, test } from 'playwright/test'

test('references follow suspended parts after a streamed render hydrates', async ({ page }) => {
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    const text = message.text()
    // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
    if (text.includes('classified as a bounce tracker')) return
    // Mounting any ScrollArea.Scrollbar logs this in development (#213).
    if (text.startsWith('[EFFECT_WRITES_OWN_SOURCE]') && text.includes('<ScrollArea.Scrollbar>'))
      return
    if (message.type() === 'error') errors.push(text)
    if (message.type() === 'warning') warnings.push(text)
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
  const scrollbar = (name: string) => page.locator(`[role="scrollbar"][aria-label="${name}"]`)
  await expect(scrollbar('Scroll messages')).toHaveAttribute('aria-controls', 'messages')
  await expect(scrollbar('Scroll notes')).toHaveAttribute('aria-controls', 'notes')
  expect(warnings).toEqual([])

  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.getByText('Quantity', { exact: true }).click()
  await expect(input).toBeFocused()
  await page.getByRole('button', { name: 'Increase' }).click()
  await expect(input).toHaveValue('4')
  await scrollbar('Scroll messages').focus()
  await page.keyboard.press('End')
  await expect(scrollbar('Scroll messages')).toHaveAttribute('aria-valuenow', '100')
  expect(errors).toEqual([])
})

test('a scrollbar before its viewport has the right reference without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:4174/?suspendedParts')
    await expect(page.locator('#notes')).toHaveCount(1)
    await expect(page.locator('[aria-label="Scroll notes"]')).toHaveAttribute(
      'aria-controls',
      'notes'
    )
  } finally {
    await context.close()
  }
})
