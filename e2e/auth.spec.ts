import { test, expect, type Page } from '@playwright/test'

const E2E_PASSWORD = 'SecretPass123'

function uniqueE2eEmail(): string {
  return `e2e-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
}

/** Признаки главного экрана после входа: шапка с выходом, форма с placeholder из App.tsx, навигация календаря. */
async function expectLoggedInCalendar(page: Page) {
  await expect(page).not.toHaveURL(/\/(login|register)(\/)?(\?.*)?$/i, { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /Выйти/i })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByPlaceholder('Название')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Назад' })).toBeVisible()
}

/**
 * Заполняет форму регистрации (email, пароль, подтверждение) и ждёт ответ backend.
 * Реальный endpoint: POST …/api/register (см. frontend api.register).
 */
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
    // Временная отладка при падении E2E
    // eslint-disable-next-line no-console
    console.error('[E2E] POST /api/register failed', { status: resp.status(), body })
    throw new Error(`POST /api/register: status=${resp.status()} body=${body}`)
  }
}

test.describe('Auth flow', () => {
  test('register → app → logout → settings redirects to login', async ({ page }) => {
    const email = uniqueE2eEmail()

    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: /ДОБРО ПОЖАЛОВАТЬ/i })).toBeVisible()

    await page.getByRole('link', { name: /регистрация/i }).click()
    await expect(page.getByRole('heading', { name: /Регистрация/i })).toBeVisible()

    await submitRegistrationForm(page, email, E2E_PASSWORD)

    await expectLoggedInCalendar(page)

    await page.getByRole('button', { name: /Выйти/i }).click()

    await page.goto('/settings')
    await expect(page).toHaveURL(/\/login/)

    await page.goto('/reminders')
    await expect(page).toHaveURL(/\/login/)
  })
})
