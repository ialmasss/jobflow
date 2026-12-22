// QA: язык интерфейса — flow F6 в docs/product/user-flows.md.
// «Первый визит: язык из браузера; если не KZ/RU/EN — русский. Выбор запоминаем
//  (в браузере, а для вошедшего — в профиле).»
import { expect, test } from '@playwright/test'
import { apiGet, apiPut, apiRegister, fillLoginForm, htmlLang, openWithLanguage, signIn, tr } from './helpers.test.util.ts'

type Me = { language: string; username: string }

// ---------------------------------------------------------------- BUG-009: язык браузера
for (const [locale, expected] of [
  ['kk-KZ', 'kk'],
  ['kk', 'kk'],
  ['en-US', 'en'],
  ['ru-RU', 'ru'],
  ['de-DE', 'ru'], // не KZ/RU/EN → русский
] as const) {
  test.describe(`Первый визит, язык браузера ${locale}`, () => {
    test.use({ locale })
    test(`BUG-009: интерфейс на ${expected}`, async ({ page }) => {
      await page.goto('/vacancies')
      await expect(page.locator('html')).toHaveAttribute('lang', expected)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(tr(expected, 'pages.vacancies'))
    })
  })
}

test.describe('Порядок выбора языка', () => {
  test.use({ locale: 'kk-KZ' })

  test('?lang= в адресе важнее языка браузера', async ({ page }) => {
    await page.goto('/vacancies?lang=en')
    expect(await htmlLang(page)).toBe('en')
  })

  test('выбор, сохранённый в браузере, важнее языка браузера', async ({ page }) => {
    await page.goto('/vacancies?lang=en')
    await page.goto('/vacancies') // без ?lang
    expect(await htmlLang(page)).toBe('en')
  })
})

// ---------------------------------------------------------------- язык из профиля (F7)
test('После входа интерфейс переключается на язык из профиля', async ({ page, request }) => {
  const auth = await apiRegister(request, 'lang-pull')
  await apiPut(request, '/api/me', auth.token, { username: auth.username, language: 'kk' })

  await openWithLanguage(page, 'ru', '/login') // этот браузер — на русском
  await fillLoginForm(page, 'ru', auth.email)
  await page.waitForURL((url) => url.pathname === '/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk')

  // и остаётся казахским при переходах
  await page.goto('/vacancies')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(tr('kk', 'pages.vacancies'))
})

test('Открыли сайт уже вошедшим — язык из профиля', async ({ page, request }) => {
  const auth = await apiRegister(request, 'lang-open')
  await apiPut(request, '/api/me', auth.token, { username: auth.username, language: 'en' })
  await signIn(page, auth, '/vacancies', 'ru') // signIn открывает сайт с ?lang=ru, потом /vacancies без него
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('Регистрация на казахском → в профиле сохраняется kk', async ({ page, request }) => {
  await openWithLanguage(page, 'kk', '/register')
  const email = `qa-e2e-${Date.now()}-reg-kk@test.com`
  await page.getByLabel(tr('kk', 'auth.name')).fill('QA kk')
  await page.getByLabel(tr('kk', 'auth.email')).fill(email)
  await page.getByLabel(tr('kk', 'auth.password'), { exact: true }).fill('password123')
  await page.getByRole('button', { name: tr('kk', 'auth.register'), exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/')

  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('jobflow.auth')!).token as string)
  await expect.poll(async () => (await apiGet<Me>(request, '/api/me', token)).language).toBe('kk')
})

test.describe('Компьютер: смена языка вошедшим сохраняется в профиль @desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('шапка → English → language=en в профиле, имя и навыки не стёрлись', async ({ page, request }) => {
    const auth = await apiRegister(request, 'lang-push', 'Aru')
    await apiPut(request, '/api/me', auth.token, { username: 'Aru', skills: ['Java', 'Spring'], city: 'Алматы' })
    await signIn(page, auth, '/vacancies', 'ru')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')

    await page.getByRole('button', { name: new RegExp(`^${tr('ru', 'language.change')}`) }).click()
    await page.getByRole('option', { name: tr('ru', 'language.en') }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await expect.poll(async () => (await apiGet<Me>(request, '/api/me', auth.token)).language).toBe('en')
    // PUT /api/me — полная замена: остальные поля профиля должны остаться
    const me = await apiGet<Me & { skills: string[]; city: string }>(request, '/api/me', auth.token)
    expect(me).toMatchObject({ username: 'Aru', skills: ['Java', 'Spring'], city: 'Алматы' })
  })
})
