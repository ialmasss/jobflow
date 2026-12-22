/// <reference lib="dom" />  // в page.evaluate код выполняется в браузере
// Общие помощники для сценариев Playwright (QA). Сами тесты — в e2e/*.test.ts.
// Файл называется *.test.util.ts, чтобы Playwright не считал его тестом.
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Бэкенд запускается отдельно: mvnw.cmd spring-boot:run (и база: docker-compose up -d)
export const API = process.env.JOBFLOW_API_URL ?? 'http://127.0.0.1:8080'

export type Lang = 'ru' | 'kk' | 'en'
export const LANGS: Lang[] = ['ru', 'kk', 'en']
export const PASSWORD = 'password123'

type Dict = Record<string, unknown>
const DICT = Object.fromEntries(
  LANGS.map((lang) => [lang, JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url), 'utf8')) as Dict]),
) as Record<Lang, Dict>

// Разделы переводов (auth, vacancy, …) — чтобы узнать «сырой» ключ вроде vacancy.toTracker на экране
const NAMESPACES = Object.keys(DICT.ru)

/** Текст из переводов, как его покажет интерфейс: tr('kk', 'vacancy.toTracker') */
export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const value = key.split('.').reduce<unknown>((node, part) => (node as Dict | undefined)?.[part], DICT[lang])
  if (typeof value !== 'string') throw new Error(`Нет перевода ${lang}:${key}`)
  return Object.entries(vars).reduce((text, [name, v]) => text.replaceAll(`{{${name}}}`, String(v)), value)
}

let counter = 0
export function uniqueEmail(tag: string): string {
  return `qa-e2e-${Date.now()}-${counter++}-${tag}@test.com`.toLowerCase()
}

export type Auth = { token: string; email: string; username: string }

export async function apiRegister(request: APIRequestContext, tag: string, username = 'QA'): Promise<Auth> {
  const response = await request.post(`${API}/api/auth/register`, {
    data: { email: uniqueEmail(tag), username, password: PASSWORD },
  })
  expect(response.status(), await response.text()).toBe(201)
  return (await response.json()) as Auth
}

export async function apiGet<T>(request: APIRequestContext, path: string, token?: string): Promise<T> {
  const response = await request.get(`${API}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  expect(response.ok(), `${path}: ${response.status()}`).toBeTruthy()
  return (await response.json()) as T
}

export async function apiPut(request: APIRequestContext, path: string, token: string, data: unknown) {
  const response = await request.put(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, data })
  expect(response.ok(), `${path}: ${response.status()} ${await response.text()}`).toBeTruthy()
}

export type Vacancy = { id: number; title: string; companyName: string | null; source: 'HH' | 'REMOTIVE' }

export async function someVacancies(request: APIRequestContext, count: number): Promise<Vacancy[]> {
  const page = await apiGet<{ content: Vacancy[] }>(request, `/api/vacancies?size=${count}`)
  expect(page.content.length, 'в базе мало вакансий — запустите бэкенд с импортом').toBeGreaterThanOrEqual(count)
  return page.content
}

export type Application = { id: number; vacancyId: number | null; status: string; companyName: string | null }

export async function myApplications(request: APIRequestContext, token: string): Promise<Application[]> {
  return (await apiGet<{ content: Application[] }>(request, '/api/applications?size=100', token)).content
}

/** Открыть сайт на языке lang (через ?lang=, язык запомнится в браузере) */
export async function openWithLanguage(page: Page, lang: Lang, path = '/') {
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}lang=${lang}`)
}

/** «Войти» без формы: кладём токен туда же, где его хранит фронтенд, и открываем путь */
export async function signIn(page: Page, auth: Auth, path: string, lang: Lang = 'ru') {
  await openWithLanguage(page, lang)
  await page.evaluate((saved) => localStorage.setItem('jobflow.auth', JSON.stringify(saved)), auth)
  await page.goto(path)
}

export async function tokenInBrowser(page: Page): Promise<string | null> {
  return page.evaluate(() => (JSON.parse(localStorage.getItem('jobflow.auth') ?? 'null') as { token?: string } | null)?.token ?? null)
}

export async function fillLoginForm(page: Page, lang: Lang, email: string) {
  await page.getByLabel(tr(lang, 'auth.email')).fill(email)
  await page.getByLabel(tr(lang, 'auth.password'), { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: tr(lang, 'auth.login'), exact: true }).click()
}

export function visible(locator: Locator): Locator {
  return locator.filter({ visible: true }).first()
}

export async function htmlLang(page: Page): Promise<string> {
  return page.evaluate(() => document.documentElement.lang)
}

/**
 * Экран на 360 px: нет горизонтальной прокрутки, нет «сырых» ключей переводов и {{…}},
 * нет обрезанных многоточием подписей (text-overflow: ellipsis).
 * Возвращает список проблем — пустой, если всё хорошо.
 */
export async function layoutProblems(page: Page): Promise<string[]> {
  await page.waitForLoadState('networkidle').catch(() => {})
  return page.evaluate((namespaces) => {
    const problems: string[] = []
    const width = window.innerWidth
    if (document.documentElement.scrollWidth > width) {
      problems.push(`горизонтальная прокрутка: ${document.documentElement.scrollWidth} > ${width}`)
    }
    const text = document.body.innerText
    const rawKeys = [...new Set(text.match(/\b[a-z]+(?:\.[a-zA-Z_]+){1,3}\b/g) ?? [])].filter((k) =>
      namespaces.includes(k.split('.')[0]),
    )
    if (rawKeys.length) problems.push(`сырые ключи: ${rawKeys.join(', ')}`)
    const braces = text.match(/\{\{[^}]*\}\}/g) ?? []
    if (braces.length) problems.push(`не подставлено: ${braces.join(', ')}`)
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      if (el.children.length > 0 || !el.offsetParent) continue
      const style = getComputedStyle(el)
      if (style.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`обрезано: «${el.textContent?.trim()}»`)
      }
    }
    return problems
  }, NAMESPACES)
}
