import { expect, test } from 'playwright/test'

const platforms = [
  {
    platform: 'MacIntel',
    aria: 'Meta',
    label: 'Command',
    token: '⌘',
    fires: 'Meta',
    silent: 'Control',
  },
  {
    platform: 'Linux x86_64',
    aria: 'Control',
    label: 'Control',
    token: 'Ctrl',
    fires: 'Control',
    silent: 'Meta',
  },
]

for (const renderer of ['string', 'stream'])
  for (const { platform, aria, label, token, fires, silent } of platforms)
    test(`shortcuts.roles.4 shortcuts.ssr.2 shortcuts.ssr.3: ${renderer} hints match the keys that fire on ${platform}`, async ({
      page,
    }) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        // Firefox reports its own tracking protection for 127.0.0.1 as a page warning.
        if (message.text().includes('bounce tracker')) return
        if (message.type() === 'error' || message.type() === 'warning')
          problems.push(message.text())
      })
      await page.addInitScript((value) => {
        Object.defineProperty(Navigator.prototype, 'platform', { get: () => value })
        Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined })
        // Runs after the shortcut listener, so chords it ignores open no browser UI.
        window.addEventListener('keydown', (event) => event.preventDefault())
      }, platform)
      const url = `http://127.0.0.1:4174/?shortcutHints${renderer === 'stream' ? '&stream' : ''}`
      const response = await page.goto(url)
      const html = await response!.text()
      expect(html).toContain('aria-keyshortcuts="Control+S"')
      expect(html).toContain('data-active="false"')
      expect(html).not.toContain('<li')
      const root = page.locator('#app')
      await expect(root).toHaveAttribute('data-hydrated', 'true')

      const save = page.getByRole('button', { name: 'Save' })
      await expect(save).toHaveAttribute('aria-keyshortcuts', `${aria}+S`)
      await expect(save).toHaveAttribute('title', `${label} S`)
      await expect(save.locator('kbd')).toHaveText(`${token}+S`)
      await expect(save).toHaveAttribute('data-active', 'true')
      const help = page.getByRole('list', { name: 'Keyboard shortcuts' })
      await expect(help.getByRole('listitem')).toHaveText([`${label} S`])
      const jump = page.getByRole('option', { name: 'Jump' })
      await expect(jump).toHaveAttribute('aria-keyshortcuts', `${aria}+J`)
      await expect(jump.locator('kbd kbd')).toHaveText([token, 'J'])

      await page.getByRole('combobox').focus()
      await expect(help.getByRole('listitem')).toHaveText([`${label} S`, `${label} J`])
      for (const key of ['s', 'j']) await page.keyboard.press(`${silent}+${key}`)
      for (const key of ['s', 'j']) await page.keyboard.press(`${fires}+${key}`)
      await expect(page.locator('output')).toHaveText('save;jump;')
      expect(problems).toEqual([])
    })
