import { test, expect, type Page } from '@playwright/test'

const E2E_PASSWORD = 'SecretPass123'

function uniqueE2eEmail(): string {
  return `e2e-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
}

async function expectLoggedInCalendar(page: Page) {
  await expect(page).not.toHaveURL(/\/(login|register)(\/)?(\?.*)?$/i, { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /Выйти/i })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByPlaceholder('Название')).toBeVisible({ timeout: 20_000 })
}

async function submitRegistrationForm(page: Page, email: string, password: string) {
  await page.getByPlaceholder('email@example.com').fill(email)
  const pwdInputs = page.locator('input[type="password"]')
  await pwdInputs.nth(0).fill(password)
  await pwdInputs.nth(1).fill(password)

  const responsePromise = page.waitForResponse(
    (r) => r.url().includes('/api/register') && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /Готово/i }).click()
  const resp = await responsePromise
  const body = await resp.text()
  if (resp.status() !== 200) {
    // eslint-disable-next-line no-console
    console.error('[E2E] POST /api/register failed', { status: resp.status(), body })
    throw new Error(`POST /api/register: status=${resp.status()} body=${body}`)
  }
}

test.describe('Reminders', () => {
  test('create reminder and see it on calendar', async ({ page }) => {
    const email = uniqueE2eEmail()
    const medName = `E2E-Med-${Date.now()}`

    await page.goto('/register')
    await submitRegistrationForm(page, email, E2E_PASSWORD)

    await expectLoggedInCalendar(page)

    await page.getByPlaceholder('Название').fill(medName)
    await page.getByRole('button', { name: /^Добавить$/i }).click()

    await expect(page.getByText(medName).first()).toBeVisible({ timeout: 15_000 })
  })
})
