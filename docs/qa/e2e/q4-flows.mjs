// QA Q4: flows F1 и F2 в настоящем Chrome, ширина 360 px, три языка.
//
// Как запустить (нужны запущенные бэкенд :8080, фронтенд :5173 и установленный Google Chrome):
//   1. Во временной папке: npm init -y && npm install playwright-core
//   2. Скопировать туда этот файл и запустить:
//        node q4-flows.mjs C:/путь/к/jobflow/frontend/src/i18n/locales
//   Скрипт создаёт тестовые аккаунты qa-e2e-…@test.com в локальной базе.
//   Итог — строки PASS / FAIL в консоли и скриншоты 360 px в папке shots/.
//
// Когда во frontend/ появится Playwright (просьба R4 в docs/requests.md), эти сценарии
// переедут в frontend/**/*.test.ts.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const FRONT = 'http://localhost:5173'
const API = 'http://127.0.0.1:8080'
const OUT = path.resolve('shots') // скриншоты — в текущую папку
fs.mkdirSync(OUT, { recursive: true })
// Путь к переводам: первый аргумент или переменная JOBFLOW_LOCALES
const LOCALES = path.resolve(process.argv[2] ?? process.env.JOBFLOW_LOCALES ?? '../../../frontend/src/i18n/locales')
const T = Object.fromEntries(['ru', 'kk', 'en'].map((l) => [l, JSON.parse(fs.readFileSync(`${LOCALES}/${l}.json`, 'utf8'))]))
const tr = (l, key) => key.split('.').reduce((a, k) => a?.[k], T[l])

const results = []
function check(name, ok, details = '') {
  results.push({ name, ok, details })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${details ? '  — ' + details : ''}`)
}
async function step(name, fn) {
  try {
    await fn()
  } catch (e) {
    check(name, false, 'исключение: ' + String(e.message).split('\n')[0])
  }
}

const vacancies = (await (await fetch(`${API}/api/vacancies?size=20`)).json()).content
const ids = vacancies.map((v) => v.id)
const byId = Object.fromEntries(vacancies.map((v) => [v.id, v]))
console.log('vacancies:', ids.join(','))

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const PASSWORD = 'password123'
const stamp = Date.now()

async function newMobile(opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    ...opts,
  })
  // внешние сайты источников не грузим по-настоящему
  await ctx.route(/^https:\/\/(remotive\.com|hh\.kz)\/.*/, (r) =>
    r.request().resourceType() === 'document' ? r.fulfill({ body: '<h1>external</h1>', contentType: 'text/html' }) : r.abort(),
  )
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  // 409 «Уже в трекере» — ожидаемый ответ, браузер всё равно пишет его в консоль как ошибку загрузки
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('status of 409') && errors.push(m.text()))
  return { ctx, page, errors }
}

// Горизонтальная прокрутка на 360 px и «сырые» ключи переводов на экране
async function layoutCheck(page, label) {
  await page.waitForLoadState('networkidle').catch(() => {})
  const info = await page.evaluate((namespaces) => {
    const doc = document.documentElement
    const wide = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1) && getComputedStyle(el).position !== 'fixed') {
        const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : ''
        wide.push(`${el.tagName.toLowerCase()}.${cls} right=${Math.round(r.right)}`)
      }
    }
    const text = document.body.innerText
    // «Сырой» ключ = начинается с раздела переводов (vacancy.…, auth.…); слова из описаний вакансий не считаем
    const rawKeys = [...new Set(text.match(/\b[a-z]+(?:\.[a-zA-Z_]+){1,3}\b/g) || [])].filter((k) =>
      namespaces.includes(k.split('.')[0]),
    )
    const braces = text.match(/\{\{[^}]*\}\}/g) || []
    return { scrollWidth: doc.scrollWidth, wide: wide.slice(0, 5), rawKeys, braces, lang: doc.lang }
  }, Object.keys(T.ru))
  check(`${label}: нет горизонтальной прокрутки на 360 px`, info.scrollWidth <= 360,
    info.scrollWidth > 360 ? `scrollWidth=${info.scrollWidth}; ${info.wide.join('; ')}` : '')
  check(`${label}: нет сырых ключей и {{…}}`, info.rawKeys.length === 0 && info.braces.length === 0,
    [...info.rawKeys, ...info.braces].join(', '))
  await page.screenshot({ path: path.join(OUT, `${label.replace(/[^\w-]+/g, '_')}.png`), fullPage: false })
  return info
}

async function tokenOf(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('jobflow.auth') || 'null')?.token ?? null)
}
async function myApplications(token) {
  const r = await fetch(`${API}/api/applications?size=100`, { headers: { Authorization: `Bearer ${token}` } })
  return (await r.json()).content
}

// ---------------------------------------------------------------- F1 + F2 на каждом языке
for (const [i, lang] of ['ru', 'kk', 'en'].entries()) {
  const vid = ids[i]
  const L = `[${lang}]`
  const { ctx, page, errors } = await newMobile()
  await step(`${L} F1: гость → «В трекер» → регистрация → вакансия добавлена`, async () => {
    await page.goto(`${FRONT}/vacancies?lang=${lang}`)
    await layoutCheck(page, `${lang}-S05-vacancies`)
    await page.goto(`${FRONT}/vacancies/${vid}`) // язык уже запомнен, без ?lang
    check(`${L} язык сохраняется между страницами`, (await page.evaluate(() => document.documentElement.lang)) === lang)
    await page.locator('h1', { hasText: byId[vid].title }).waitFor()
    await layoutCheck(page, `${lang}-S06-vacancy`)

    await page.getByRole('button', { name: tr(lang, 'vacancy.toTracker'), exact: true }).first().click()
    await page.waitForURL(/\/login\?/)
    const next = new URL(page.url()).searchParams.get('next')
    check(`${L} гость → вход с next=/vacancies/${vid}?intent=track`, next === `/vacancies/${vid}?intent=track`, `next=${next}`)
    await layoutCheck(page, `${lang}-S03-login`)

    await page.getByRole('link', { name: tr(lang, 'auth.createAccount') }).click()
    await page.waitForURL(/\/register\?/)
    check(`${L} «Создать аккаунт» сохраняет next`, new URL(page.url()).searchParams.get('next') === next)
    await layoutCheck(page, `${lang}-S02-register`)

    await page.getByLabel(tr(lang, 'auth.name')).fill('QA ' + lang)
    await page.getByLabel(tr(lang, 'auth.email')).fill(`qa-e2e-${stamp}-${lang}@test.com`)
    await page.getByLabel(tr(lang, 'auth.password'), { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: tr(lang, 'auth.register'), exact: true }).click()

    await page.waitForURL((u) => u.pathname === `/vacancies/${vid}`)
    await page.getByText(tr(lang, 'vacancy.inTracker'), { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 10000 })
    check(`${L} вернулись на вакансию, intent убран из адреса`, !page.url().includes('intent'), page.url())
    check(`${L} тост «${tr(lang, 'tracker.added')}»`, await page.getByText(tr(lang, 'tracker.added')).first().isVisible())
    const apps = await myApplications(await tokenOf(page))
    check(`${L} в трекере ровно один отклик из вакансии ${vid}`, apps.length === 1 && apps[0].vacancyId === vid,
      JSON.stringify(apps.map((a) => a.vacancyId)))

    // обновление страницы не должно повторить действие
    await page.reload()
    await page.locator('h1', { hasText: byId[vid].title }).waitFor()
    await page.waitForTimeout(800)
    check(`${L} обновление страницы не добавляет второй раз`, (await myApplications(await tokenOf(page))).length === 1)

    // F2: в трекер → карточка в «Отправлено»
    await page.goto(`${FRONT}/tracker`)
    await page.getByText(byId[vid].title).filter({ visible: true }).first().waitFor({ timeout: 10000 })
    check(`${L} отклик виден в трекере`, true)
    check(`${L} колонка «${tr(lang, 'status.APPLIED')}»`, await page.getByText(tr(lang, 'status.APPLIED')).filter({ visible: true }).count() > 0)
    await layoutCheck(page, `${lang}-S07-tracker`)
    await page.goto(`${FRONT}/tracker/new`)
    await page.waitForTimeout(500)
    await layoutCheck(page, `${lang}-S08-form`)

    // повторное нажатие на той же вакансии → 409 → «Уже в трекере»
    await page.goto(`${FRONT}/vacancies/${vid}`)
    await page.getByRole('button', { name: tr(lang, 'vacancy.toTracker'), exact: true }).first().click()
    await page.getByText(tr(lang, 'vacancy.alreadyInTracker'), { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 10000 })
    check(`${L} повторно → «${tr(lang, 'vacancy.alreadyInTracker')}»`, true)
  })
  check(`${L} нет ошибок в консоли браузера`, errors.length === 0, errors.slice(0, 3).join(' | '))
  await ctx.close()
}

// ---------------------------------------------------------------- F1 через вход существующим пользователем
const loginEmail = `qa-e2e-${stamp}-login@test.com`
await fetch(`${API}/api/auth/register`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: loginEmail, username: 'QA', password: PASSWORD }),
})
await step('F1: гость → «В трекер» → вход (не регистрация) → добавлено', async () => {
  const { ctx, page } = await newMobile()
  const vid = ids[3]
  await page.goto(`${FRONT}/vacancies/${vid}?lang=ru`)
  await page.getByRole('button', { name: 'В трекер', exact: true }).first().click()
  await page.waitForURL(/\/login\?/)
  await page.getByLabel('Email').fill(loginEmail.toUpperCase()) // после B8 регистр не важен
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await page.waitForURL((u) => u.pathname === `/vacancies/${vid}`)
  await page.getByText('В трекере', { exact: true }).first().waitFor({ timeout: 10000 })
  const apps = await myApplications(await tokenOf(page))
  check('F1 вход: вернулись и добавили', apps.some((a) => a.vacancyId === vid))
  await ctx.close()
})

// ---------------------------------------------------------------- закрытый экран → вход → обратно
await step('Гость открывает /tracker → вход → снова /tracker', async () => {
  const { ctx, page } = await newMobile()
  await page.goto(`${FRONT}/?lang=ru`)
  await page.goto(`${FRONT}/tracker`)
  await page.waitForURL(/\/login\?/)
  check('/tracker → /login?next=/tracker', new URL(page.url()).searchParams.get('next') === '/tracker', page.url())
  await page.getByLabel('Email').fill(loginEmail)
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await page.waitForURL((u) => u.pathname === '/tracker')
  check('после входа снова на /tracker', true)
  await ctx.close()
})

// ---------------------------------------------------------------- подмена адреса возврата
for (const evil of ['//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)']) {
  await step(`next=${evil} не уводит с сайта`, async () => {
    const { ctx, page } = await newMobile()
    await page.goto(`${FRONT}/login?lang=ru&next=${encodeURIComponent(evil)}`)
    await page.getByLabel('Email').fill(loginEmail)
    await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Войти', exact: true }).click()
    await page.waitForTimeout(1500)
    const u = new URL(page.url())
    check(`next=${evil}: остались на ${FRONT}`, u.origin === FRONT, page.url())
    await ctx.close()
  })
}

// ---------------------------------------------------------------- токен неверный / истёк на сервере
await step('Неверный токен → закрытый экран отправляет на вход', async () => {
  const { ctx, page } = await newMobile()
  await page.goto(`${FRONT}/?lang=ru`)
  const fakePayload = Buffer.from(JSON.stringify({ sub: 'x@test.com', exp: Math.floor(Date.now() / 1000) + 3600 }))
    .toString('base64url')
  await page.evaluate((t) => localStorage.setItem('jobflow.auth', JSON.stringify({ token: t, email: 'x@test.com', username: 'X' })),
    `eyJhbGciOiJIUzI1NiJ9.${fakePayload}.bad-signature`)
  await page.goto(`${FRONT}/tracker`)
  await page.waitForURL(/\/login\?/, { timeout: 10000 })
  check('401 от сервера → вход с next=/tracker', new URL(page.url()).searchParams.get('next') === '/tracker', page.url())
  check('неверный токен удалён', (await tokenOf(page)) === null)
  await ctx.close()
})

// ---------------------------------------------------------------- двойной клик (BUG-002 на фронтенде)
await step('Двойной клик «В трекер» → один запрос', async () => {
  const { ctx, page } = await newMobile()
  const vid = ids[4]
  await page.goto(`${FRONT}/login?lang=ru&next=${encodeURIComponent('/vacancies/' + vid)}`)
  await page.getByLabel('Email').fill(loginEmail)
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await page.waitForURL((u) => u.pathname === `/vacancies/${vid}`)
  let posts = 0
  page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/applications') && posts++)
  const btn = page.getByRole('button', { name: 'В трекер', exact: true }).first()
  await btn.waitFor()
  await btn.evaluate((b) => { b.click(); b.click(); b.click() })
  await page.getByText('В трекере', { exact: true }).first().waitFor({ timeout: 10000 })
  await page.waitForTimeout(500)
  check('три быстрых нажатия → один POST', posts === 1, `POST: ${posts}`)
  await ctx.close()
})

// ---------------------------------------------------------------- F2: ушёл откликаться → вернулся → тост
await step('F2: «Откликнуться» → вернулся во вкладку → «Добавить в трекер?» → Да', async () => {
  const { ctx, page } = await newMobile()
  const vid = ids[5]
  await page.goto(`${FRONT}/login?lang=ru&next=${encodeURIComponent('/vacancies/' + vid)}`)
  await page.getByLabel('Email').fill(loginEmail)
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await page.waitForURL((u) => u.pathname === `/vacancies/${vid}`)
  const applyText = tr('ru', 'vacancy.applyOn').replace('{{source}}', 'Remotive')
  const [popup] = await Promise.all([
    ctx.waitForEvent('page'),
    page.getByText(applyText, { exact: true }).first().click(),
  ])
  check('«Откликнуться на Remotive» открывает новую вкладку', popup.url().startsWith('https://remotive.com/'), popup.url())
  await popup.close()
  await page.bringToFront()
  await page.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')) })
  const prompt = page.getByText('Добавить в трекер?')
  await prompt.first().waitFor({ timeout: 5000 })
  check('тост «Добавить в трекер?» появился', true)
  await page.getByRole('button', { name: 'Да', exact: true }).click()
  await page.getByText('В трекере', { exact: true }).first().waitFor({ timeout: 10000 })
  const apps = await myApplications(await tokenOf(page))
  check('после «Да» вакансия в трекере', apps.some((a) => a.vacancyId === vid))
  await ctx.close()
})

// ---------------------------------------------------------------- flow F6: язык браузера при первом визите
for (const [locale, expected] of [['kk-KZ', 'kk'], ['en-US', 'en'], ['de-DE', 'ru']]) {
  await step(`Первый визит с языком браузера ${locale} → ${expected}`, async () => {
    const { ctx, page } = await newMobile({ locale })
    await page.goto(`${FRONT}/vacancies`)
    const lang = await page.evaluate(() => document.documentElement.lang)
    check(`браузер ${locale} → интерфейс ${expected}`, lang === expected, `получили ${lang}`)
    await ctx.close()
  })
}

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\nИТОГО: ${results.length - failed.length} PASS, ${failed.length} FAIL`)
for (const f of failed) console.log('  FAIL', f.name, f.details)
console.log('Скриншоты:', OUT)
