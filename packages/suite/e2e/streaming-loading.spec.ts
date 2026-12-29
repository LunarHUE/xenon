import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

const url = 'http://127.0.0.1:4174/?streamingLoading='
/** The alert dialog scene omits its description on purpose, which warns in development. */
const expectedWarning = 'AlertDialog.Content requires a description.'

const marker = /xenon-(?:field|resizable)-[a-f0-9]{8}-/

/** ID references in the live page that repeat an ID or name an element that is not there. */
const brokenReferences = (page: Page) =>
  page.locator('#app').evaluate((root) =>
    [...root.querySelectorAll('[for], [aria-labelledby], [aria-describedby]')].flatMap((node) =>
      ['for', 'aria-labelledby', 'aria-describedby'].flatMap((name) => {
        const ids = node.getAttribute(name)?.split(' ') ?? []
        return ids
          .filter((id, index) => !document.getElementById(id) || ids.indexOf(id) !== index)
          .map((id) => `${name}=${id}`)
      })
    )
  )

/** What a user can do with each part once it has hydrated. */
const behavior: Record<string, (page: Page) => Promise<void>> = {
  async 'resizable-panel'(page) {
    await page.getByRole('button', { name: 'Inside' }).click()
    await expect(page.getByRole('button', { name: 'Clicked' })).toBeFocused()
  },
  async 'resizable-panel-content'(page) {
    await page.getByRole('button', { name: 'Inside' }).click()
    await expect(page.getByRole('button', { name: 'Clicked' })).toBeFocused()
  },
  async 'resizable-handle'(page) {
    const handle = page.getByRole('separator', { name: 'Resize' })
    await expect(handle).toHaveAttribute('aria-valuenow', '50')
    await page.keyboard.press('Tab')
    await expect(handle).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(handle).not.toHaveAttribute('aria-valuenow', '50')
  },
  async 'field-label'(page) {
    await page.getByText('Email').click()
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused()
  },
  async 'field-control'(page) {
    await expect(page.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription(
      'Work address'
    )
  },
  async 'number-field-label'(page) {
    await page.getByText('Amount').click()
    await expect(page.getByRole('spinbutton', { name: 'Amount' })).toBeFocused()
  },
  async 'checkbox-group-item'(page) {
    const item = page.getByRole('checkbox', { name: 'Apple' })
    await expect(item).not.toHaveAttribute('aria-describedby')
    await item.click()
    await expect(item).toBeChecked()
  },
  async 'select-trigger'(page) {
    const trigger = page.getByRole('combobox', { name: 'Fruit' })
    await expect(trigger).not.toHaveAttribute('aria-activedescendant')
    await trigger.click()
    await expect(page.getByRole('option', { name: 'Apple' })).toBeVisible()
  },
  async 'combobox-input'(page) {
    const input = page.getByRole('combobox', { name: 'Fruit' })
    await expect(input).not.toHaveAttribute('aria-activedescendant')
    await input.press('ArrowDown')
    await expect(page.getByRole('option', { name: 'Apple' })).toBeVisible()
  },
  async 'command-item'(page) {
    const item = page.getByRole('option', { name: 'Pear' })
    await expect(item).toBeVisible()
    await page.getByRole('combobox', { name: 'Search' }).press('ArrowDown')
    await expect(item).toHaveAttribute('aria-selected', 'true')
  },
  async 'popover-trigger'(page) {
    const trigger = page.getByRole('button', { name: 'Profile' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await trigger.click()
    await expect(page.getByRole('dialog', { name: 'Profile' })).toBeVisible()
  },
  async 'popover-content'(page) {
    const content = page.getByRole('dialog', { name: 'Profile' })
    await expect(content).toBeVisible()
    await expect(content).not.toHaveAttribute('aria-describedby')
  },
  async 'menu-trigger'(page) {
    await page.getByRole('button', { name: 'Actions' }).click()
    await expect(page.getByRole('menu', { name: 'Actions' })).toBeVisible()
  },
  async 'menu-content'(page) {
    await expect(page.getByRole('menu', { name: 'Actions' })).toBeVisible()
  },
  async 'menu-sub-trigger'(page) {
    await page.getByRole('menuitem', { name: 'Export' }).click()
    await expect(page.getByRole('menuitem', { name: 'PDF' })).toBeVisible()
  },
  async 'navigation-menu-trigger'(page) {
    await page.getByRole('button', { name: 'Products' }).click()
    await expect(page.getByText('Overview')).toBeVisible()
  },
  async 'navigation-menu-item'(page) {
    await page.getByRole('button', { name: 'Products' }).click()
    await expect(page.getByText('Overview')).toBeVisible()
  },
  async 'tooltip-trigger'(page) {
    await expect(page.getByRole('button', { name: 'Save' })).toHaveAccessibleDescription(
      'Author help'
    )
  },
  async 'hover-card-trigger'(page) {
    await expect(page.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '#profile')
  },
  async 'alert-dialog-content'(page) {
    await page.getByRole('button', { name: 'Delete' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Delete permanently?' })
    await expect(dialog).toBeVisible()
    await expect(dialog).not.toHaveAttribute('aria-describedby')
  },
}

test('no boundary placement leaks a server marker into the HTML', async ({ request }) => {
  // Awaited streams inline late fragments; chunked ones send them after the shell.
  const modes = ['late', 'late&chunked', 'idle', 'none']
  const leaks: string[] = []
  for (const scene of Object.keys(behavior))
    for (const mode of modes) {
      const response = await request.get(`${url}${scene}&boundary=${mode}`)
      expect(response.ok(), `${scene} ${mode}`).toBe(true)
      if (marker.test(await response.text())) leaks.push(`${scene} ${mode}`)
    }
  expect(leaks).toEqual([])
})

for (const [scene, exercise] of Object.entries(behavior)) {
  test(`${scene} works after arriving in a late fragment`, async ({ page }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (!['error', 'warning'].includes(message.type())) return
      if (!message.text().startsWith(expectedWarning)) problems.push(message.text())
    })
    await page.goto(`${url}${scene}&chunked`)
    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
    await expect(page.getByText('Loading part')).toHaveCount(0)
    expect(await page.locator('#app').innerHTML()).not.toMatch(marker)
    await exercise(page)
    expect(await brokenReferences(page)).toEqual([])
    expect(problems).toEqual([])
  })
}
