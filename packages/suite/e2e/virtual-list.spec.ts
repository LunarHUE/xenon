import { expect, test } from 'playwright/test'

test('hydrates the estimated window without replacing server rows', async ({ page, request }) => {
  const url = 'http://127.0.0.1:4174/?virtualList'
  const response = await request.get(url)
  expect((await response.text()).match(/<button\b/g)).toHaveLength(13)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (/hydration/i.test(message.text())) errors.push(message.text())
  })
  await page.goto(url)
  await expect(page.locator('#app')).toHaveAttribute('data-hydrated', 'true')
  await expect(page.locator('#app')).toHaveAttribute('data-preserved', 'true')
  await expect(page.getByRole('button')).toHaveCount(13)
  expect(errors).toEqual([])
})
