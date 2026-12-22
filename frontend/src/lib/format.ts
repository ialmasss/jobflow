import type { TFunction } from 'i18next'
import type { Vacancy } from '../api/types'

// Язык интерфейса → «локаль» для форматирования чисел и дат.
// Для казахского берём ru-RU: Chrome не знает казахских правил и показывал бы «₸ 400,000».
// В Казахстане числа и суммы пишут так же, как в русском: «400 000 ₸».
const LOCALES: Record<string, string> = { kk: 'ru-RU', ru: 'ru-RU', en: 'en-US' }

export function toLocale(lang: string | undefined): string {
  return LOCALES[lang ?? 'ru'] ?? 'ru-RU'
}

// hh.kz присылает устаревший код рубля RUR — стандартный код RUB
function currencyCode(currency: string | null): string {
  const code = (currency ?? 'KZT').toUpperCase()
  return code === 'RUR' ? 'RUB' : code
}

function moneyFormat(currency: string | null, lang: string | undefined): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(toLocale(lang), {
      style: 'currency',
      currency: currencyCode(currency),
      currencyDisplay: 'narrowSymbol', // ₸, ₽, $
      maximumFractionDigits: 0,
    })
  } catch {
    // неизвестный код валюты — просто число
    return new Intl.NumberFormat(toLocale(lang), { maximumFractionDigits: 0 })
  }
}

// 400000, "KZT", "ru" → «400 000 ₸»
export function formatMoney(amount: number, currency: string | null, lang: string | undefined): string {
  return moneyFormat(currency, lang).format(amount)
}

// Зарплата по правилу из docs/api.md: числа → «400 000 – 600 000 ₸» / «от …» / «до …»;
// иначе salaryText от источника; иначе «Зарплата не указана».
export function formatSalary(vacancy: Vacancy, t: TFunction, lang: string | undefined): string {
  const { salaryFrom, salaryTo, salaryCurrency, salaryText } = vacancy
  const format = moneyFormat(salaryCurrency, lang)
  if (salaryFrom !== null && salaryTo !== null) {
    if (salaryFrom === salaryTo) return format.format(salaryFrom)
    // formatRange сам ставит валюту один раз («400 000–600 000 ₸»); пробелы вокруг тире — как в дизайне
    return format.formatRange(salaryFrom, salaryTo).replace(/\s*–\s*/, ' – ')
  }
  if (salaryFrom !== null) return t('vacancy.salaryFrom', { amount: format.format(salaryFrom) })
  if (salaryTo !== null) return t('vacancy.salaryTo', { amount: format.format(salaryTo) })
  return salaryText ?? t('vacancy.salaryNone')
}

// «Kaspi.kz · Алматы». Без города и с удалёнкой — «Удалённо».
// withExperience — для desktop-карточки: «… · опыт 1–3 года».
export function formatVacancyMeta(vacancy: Vacancy, t: TFunction, withExperience = false): string {
  const parts: string[] = []
  if (vacancy.companyName) parts.push(vacancy.companyName)
  if (vacancy.city) parts.push(vacancy.city)
  else if (vacancy.remote) parts.push(t('vacancy.remote'))
  if (withExperience && vacancy.experience) {
    parts.push(t(`vacancy.experienceMeta.${vacancy.experience}`))
  }
  return parts.join(' · ')
}

// «2 ч назад» / «2 сағ бұрын» / «2 h ago» — тексты из переводов (timeAgo.*), а не из браузера:
// встроенный Intl.RelativeTimeFormat в Chrome не умеет по-казахски.
// Старше месяца — дата: «10 нояб.», «Nov 10», на казахском — «10.11.2026».
export function formatTimeAgo(iso: string | null, t: TFunction, lang: string | undefined, now = Date.now()): string {
  if (!iso) return ''
  const date = new Date(iso)
  const minutes = Math.round((now - date.getTime()) / 60_000)
  if (minutes < 60) return t('timeAgo.minutes', { count: Math.max(minutes, 1) })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('timeAgo.hours', { count: hours })
  const days = Math.round(hours / 24)
  if (days < 30) return t('timeAgo.days', { count: days })
  const options: Intl.DateTimeFormatOptions =
    lang === 'kk' ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { day: 'numeric', month: 'short' }
  return new Intl.DateTimeFormat(toLocale(lang), options).format(date)
}

// Ссылкой показываем только http(s)-адреса (BUG-007): «javascript:…» и прочее — просто текстом.
export function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

// «kolesa.kz/career/backend» — адрес без https:// и без «/» в конце, для показа в поле
export function shortUrl(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

// Названия месяцев берём из переводов (dates.months*), а не из браузера:
// Chrome не знает казахских, а в русском «18 дек.» с точкой — в дизайне без точки.
function monthName(month: number, t: TFunction, long: boolean): string {
  const list = t(long ? 'dates.monthsLong' : 'dates.monthsShort', { returnObjects: true }) as unknown
  return Array.isArray(list) ? String(list[month] ?? '') : ''
}

// Дата из API без часового пояса: «2026-12-18» или «2026-12-18T15:00:00» → числа как есть, без сдвига по поясу
function parseLocal(value: string): Date {
  const [datePart, timePart = '00:00'] = value.split('T')
  const [y, m, d] = datePart.split('-').map(Number)
  const [hh, mm] = timePart.split(':').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0)
}

// «18 дек» / «18 жел» / «Dec 18»; не текущий год — с годом. long: «18 декабря».
export function formatDayMonth(value: string | Date, t: TFunction, long = false, now = new Date()): string {
  const date = typeof value === 'string' ? parseLocal(value) : value
  const params = { day: date.getDate(), month: monthName(date.getMonth(), t, long), year: date.getFullYear() }
  return date.getFullYear() === now.getFullYear() ? t('dates.dayMonth', params) : t('dates.dayMonthYear', params)
}

// «23 дек, 15:00» — для собеседования
export function formatDayMonthTime(value: string, t: TFunction): string {
  const date = parseLocal(value)
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return t('dates.withTime', { date: formatDayMonth(date, t), time })
}

// Сегодняшняя дата по часам пользователя в формате API: «2026-12-21»
export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
