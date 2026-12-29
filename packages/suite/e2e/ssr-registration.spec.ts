import { expect, test } from 'playwright/test'

const url = 'http://127.0.0.1:4174/?ssrRegistration'

test('parts registered during server rendering hydrate and stay connected', async ({ page }) => {
  const errors: string[] = []
  const messages: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
    if (message.text().includes('classified as a bounce tracker')) return
    if (message.type() === 'warning' || message.type() === 'error') messages.push(message.text())
  })
  await page.goto(url)
  const root = page.locator('#app')
  await expect(root).toHaveAttribute('data-hydrated', 'true')
  await expect(root).toHaveAttribute('data-preserved', 'true')
  expect(messages).toEqual([])

  const combobox = page.locator('#combobox-input')
  await expect(combobox).toHaveValue('Pear')
  await combobox.fill('')
  await combobox.press('ArrowDown')
  await expect(combobox).toHaveAttribute('aria-controls', 'combobox-options')
  await expect(page.locator('#combobox-options')).toBeVisible()
  await page.keyboard.press('Escape')

  const menu = page.locator('#menubar-trigger')
  await menu.click()
  await expect(menu).toHaveAttribute('aria-controls', 'menubar-menu')
  await expect(page.getByRole('menuitem', { name: 'New file' })).toBeVisible()
  await page.keyboard.press('Escape')

  const command = page.locator('#command-input')
  await command.press('End')
  const last = page
    .getByRole('listbox', { name: 'Commands' })
    .getByRole('option', { name: 'row-99' })
  await expect(last).toBeVisible()
  await expect(command).toHaveAttribute('aria-activedescendant', (await last.getAttribute('id'))!)

  const rows = page.getByRole('listbox', { name: 'Rows' })
  await rows.getByRole('option', { name: 'row-0', exact: true }).focus()
  await page.keyboard.press('End')
  await expect(rows.getByRole('option', { name: 'row-99' })).toBeFocused()

  await page.locator('#dialog-trigger').click()
  await expect(page.getByRole('dialog', { name: 'Detached' })).toBeVisible()
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await expect(page.getByRole('dialog', { name: 'Detached' })).toHaveCount(0)
  expect(errors).toEqual([])
})
