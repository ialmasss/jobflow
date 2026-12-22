/// <reference lib="dom" />  // в page.evaluate код выполняется в браузере
// QA: flows F1 и F2 из docs/product/user-flows.md (перенесено из docs/qa/e2e/q4-flows.mjs).
// F1 — гость нажал «В трекер» → вход/регистрация → вернулся на вакансию → действие выполнено.
// F2 — вакансия → «В трекер» → трекер; «Откликнуться на сайте» → вернулся → «Добавить в трекер?».
import { expect, test } from '@playwright/test'
import {
  LANGS,
  PASSWORD,
  apiRegister,
  fillLoginForm,
  layoutProblems,
  myApplications,
  openWithLanguage,
  signIn,
  someVacancies,
  tokenInBrowser,
  tr,
  uniqueEmail,
  visible,
} from './helpers.test.util.ts'

// Внешние сайты источников (Remotive, hh.kz) не открываем по-настоящему
test.beforeEach(async ({ context }) => {
  await context.route(/^https:\/\/(remotive\.com|hh\.kz|api\.hh\.ru)\//, (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({ body: '<h1>external</h1>', contentType: 'text/html' })
      : route.abort(),
  )
})

for (const lang of LANGS) {
  test(`F1 + F2 [${lang}]: гость → «В трекер» → регистрация → вакансия в трекере`, async ({ page, request }) => {
    const [vacancy] = await someVacancies(request, 1)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))

    await openWithLanguage(page, lang, '/vacancies')
    expect(await layoutProblems(page), 'S05').toEqual([])

    // Карточка вакансии; язык запомнен — ?lang больше не нужен
    await page.goto(`/vacancies/${vacancy.id}`)
    await expect(page.locator('h1', { hasText: vacancy.title })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    expect(await layoutProblems(page), 'S06').toEqual([])

    // Гость → на вход, с адресом возврата и действием
    await visible(page.getByRole('button', { name: tr(lang, 'vacancy.toTracker'), exact: true })).click()
    await page.waitForURL(/\/login\?/)
    const next = new URL(page.url()).searchParams.get('next')
    expect(next).toBe(`/vacancies/${vacancy.id}?intent=track`)
    expect(await layoutProblems(page), 'S03').toEqual([])

    // «Создать аккаунт» сохраняет адрес возврата
    await page.getByRole('link', { name: tr(lang, 'auth.createAccount') }).click()
    await page.waitForURL(/\/register\?/)
    expect(new URL(page.url()).searchParams.get('next')).toBe(next)
    expect(await layoutProblems(page), 'S02').toEqual([])

    await page.getByLabel(tr(lang, 'auth.name')).fill(`QA ${lang}`)
    await page.getByLabel(tr(lang, 'auth.email')).fill(uniqueEmail(`f1-${lang}`))
    await page.getByLabel(tr(lang, 'auth.password'), { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: tr(lang, 'auth.register'), exact: true }).click()

    // Вернулись на ту же вакансию, она добавилась сама, intent убран из адреса
    await page.waitForURL((url) => url.pathname === `/vacancies/${vacancy.id}`)
    await expect(visible(page.getByText(tr(lang, 'vacancy.inTracker'), { exact: true }))).toBeVisible()
    await expect(visible(page.getByText(tr(lang, 'tracker.added')))).toBeVisible()
    expect(page.url()).not.toContain('intent')
    const token = (await tokenInBrowser(page))!
    expect((await myApplications(request, token)).map((a) => a.vacancyId)).toEqual([vacancy.id])

    // Обновление страницы не повторяет действие
    await page.reload()
    await expect(page.locator('h1', { hasText: vacancy.title })).toBeVisible()
    await page.waitForTimeout(500)
    expect(await myApplications(request, token)).toHaveLength(1)

    // F2: отклик в трекере, колонка «Отправлено»
    await page.goto('/tracker')
    await expect(visible(page.getByText(vacancy.title))).toBeVisible()
    await expect(visible(page.getByText(tr(lang, 'status.APPLIED')))).toBeVisible()
    expect(await layoutProblems(page), 'S07').toEqual([])

    // Повторно на той же вакансии → «Уже в трекере» (сервер ответил 409)
    await page.goto(`/vacancies/${vacancy.id}`)
    await visible(page.getByRole('button', { name: tr(lang, 'vacancy.toTracker'), exact: true })).click()
    await expect(visible(page.getByText(tr(lang, 'vacancy.alreadyInTracker'), { exact: true }))).toBeVisible()

    expect(errors, 'ошибки JavaScript на странице').toEqual([])
  })
}

test('F1 через вход: email в другом регистре → вернулись и добавили', async ({ page, request }) => {
  const [vacancy] = await someVacancies(request, 1)
  const auth = await apiRegister(request, 'f1-login')
  await openWithLanguage(page, 'ru', `/vacancies/${vacancy.id}`)
  await visible(page.getByRole('button', { name: 'В трекер', exact: true })).click()
  await page.waitForURL(/\/login\?/)
  await fillLoginForm(page, 'ru', auth.email.toUpperCase())
  await page.waitForURL((url) => url.pathname === `/vacancies/${vacancy.id}`)
  await expect(visible(page.getByText('В трекере', { exact: true }))).toBeVisible()
  expect((await myApplications(request, auth.token)).map((a) => a.vacancyId)).toEqual([vacancy.id])
})

test('Гость открывает /tracker → вход → снова /tracker', async ({ page, request }) => {
  const auth = await apiRegister(request, 'require-auth')
  await openWithLanguage(page, 'ru')
  await page.goto('/tracker')
  await page.waitForURL(/\/login\?/)
  expect(new URL(page.url()).searchParams.get('next')).toBe('/tracker')
  await fillLoginForm(page, 'ru', auth.email)
  await page.waitForURL((url) => url.pathname === '/tracker')
})

for (const evil of ['//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)']) {
  test(`Адрес возврата next=${evil} не уводит с сайта`, async ({ page, request, baseURL }) => {
    const auth = await apiRegister(request, 'evil-next')
    await page.goto(`/login?lang=ru&next=${encodeURIComponent(evil)}`)
    await fillLoginForm(page, 'ru', auth.email)
    await page.waitForURL((url) => url.pathname === '/')
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin)
  })
}

test('Неверный токен: сервер ответил 401 → токен удалён, вход с возвратом на /tracker', async ({ page }) => {
  const payload = Buffer.from(JSON.stringify({ sub: 'x@test.com', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')
  await signIn(page, { token: `eyJhbGciOiJIUzI1NiJ9.${payload}.bad-signature`, email: 'x@test.com', username: 'X' }, '/tracker')
  await page.waitForURL(/\/login\?/)
  expect(new URL(page.url()).searchParams.get('next')).toBe('/tracker')
  expect(await tokenInBrowser(page)).toBeNull()
})

test('Три быстрых нажатия «В трекер» → один запрос (BUG-002 на фронтенде)', async ({ page, request }) => {
  const [vacancy] = await someVacancies(request, 1)
  const auth = await apiRegister(request, 'double-click')
  await signIn(page, auth, `/vacancies/${vacancy.id}`)
  let posts = 0
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/applications')) posts++
  })
  const button = visible(page.getByRole('button', { name: 'В трекер', exact: true }))
  await button.evaluate((b: HTMLElement) => {
    b.click()
    b.click()
    b.click()
  })
  await expect(visible(page.getByText('В трекере', { exact: true }))).toBeVisible()
  await page.waitForTimeout(300)
  expect(posts).toBe(1)
})

test('F2: «Откликнуться на сайте» → вернулся во вкладку → «Добавить в трекер?» → Да', async ({ page, context, request }) => {
  const [vacancy] = await someVacancies(request, 1)
  const auth = await apiRegister(request, 'return-toast')
  await signIn(page, auth, `/vacancies/${vacancy.id}`)
  const source = vacancy.source === 'HH' ? 'hh.kz' : 'Remotive'

  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    visible(page.getByText(tr('ru', 'vacancy.applyOn', { source }), { exact: true })).click(),
  ])
  await popup.close()
  await page.bringToFront()
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(visible(page.getByText('Добавить в трекер?'))).toBeVisible()
  await page.getByRole('button', { name: 'Да', exact: true }).click()
  await expect(visible(page.getByText('В трекере', { exact: true }))).toBeVisible()
  expect((await myApplications(request, auth.token)).map((a) => a.vacancyId)).toEqual([vacancy.id])
})
