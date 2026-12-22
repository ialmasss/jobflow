import type { TFunction } from 'i18next'
import type { VacancyQuery } from '../../api/vacancies'
import type { Experience, VacancySource } from '../../api/types'
import { formatMoney } from '../../lib/format'

// Фильтры S05 живут в адресе страницы: /vacancies?q=java&city=Алматы&city=Астана&experience=NO_EXPERIENCE&remote=1
// Так работают «назад», обновление страницы и ссылку можно отправить другу.

export type SortKey = 'new' | 'salary'

export type VacancyFilters = {
  q: string
  city: string[] // несколько городов — подходит любой из них (B9)
  experience: Experience[] // несколько уровней опыта — подходит любой
  remote: boolean
  salaryFrom: number | null
  source: VacancySource | null // null — оба источника
  sort: SortKey
}

export const EXPERIENCES: Experience[] = ['NO_EXPERIENCE', 'BETWEEN_1_AND_3', 'BETWEEN_3_AND_6', 'MORE_THAN_6']
export const SOURCES: VacancySource[] = ['HH', 'REMOTIVE']
export const SOURCE_NAMES: Record<VacancySource, string> = { HH: 'hh.kz', REMOTIVE: 'Remotive' }

export const EMPTY_FILTERS: VacancyFilters = {
  q: '',
  city: [],
  experience: [],
  remote: false,
  salaryFrom: null,
  source: null,
  sort: 'new',
}

// Из адреса. Неизвестные значения (кто-то поправил ссылку руками) просто игнорируем,
// чтобы не получить от сервера 400.
export function readFilters(params: URLSearchParams): VacancyFilters {
  const source = params.get('source')
  const salary = Number(params.get('salary'))
  return {
    q: params.get('q')?.trim() ?? '',
    city: unique(params.getAll('city').filter(Boolean)),
    experience: unique(params.getAll('experience').filter((e): e is Experience => EXPERIENCES.includes(e as Experience))),
    remote: params.get('remote') === '1',
    salaryFrom: Number.isInteger(salary) && salary > 0 ? salary : null,
    source: SOURCES.includes(source as VacancySource) ? (source as VacancySource) : null,
    sort: params.get('sort') === 'salary' ? 'salary' : 'new',
  }
}

// В адрес. Значения по умолчанию не пишем — ссылка короче.
export function writeFilters(filters: VacancyFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  for (const city of filters.city) params.append('city', city)
  for (const experience of filters.experience) params.append('experience', experience)
  if (filters.remote) params.set('remote', '1')
  if (filters.salaryFrom) params.set('salary', String(filters.salaryFrom))
  if (filters.source) params.set('source', filters.source)
  if (filters.sort === 'salary') params.set('sort', 'salary')
  return params
}

// В запрос к API (docs/api.md → GET /api/vacancies). remote=false не шлём: это «только офис».
export function toQuery(filters: VacancyFilters): VacancyQuery {
  return {
    q: filters.q || undefined,
    city: filters.city,
    experience: filters.experience,
    remote: filters.remote || undefined,
    salaryFrom: filters.salaryFrom ?? undefined,
    source: filters.source ?? undefined,
    sort: filters.sort === 'salary' ? 'salaryFrom,desc' : 'publishedAt,desc',
  }
}

// value — для городов и опыта: у каждого выбранного значения свой чипс с крестиком
export type ActiveFilter = { key: keyof VacancyFilters; value?: string; label: string }

// Включённые фильтры (без поиска и сортировки) — для чипсов с крестиком и счётчика «Фильтры · N»
export function activeFilters(filters: VacancyFilters, t: TFunction, lang: string | undefined): ActiveFilter[] {
  const list: ActiveFilter[] = []
  for (const city of filters.city) list.push({ key: 'city', value: city, label: city })
  for (const exp of filters.experience) list.push({ key: 'experience', value: exp, label: t(`vacancy.experience.${exp}`) })
  if (filters.remote) list.push({ key: 'remote', label: t('vacancy.remote') })
  if (filters.salaryFrom) list.push({ key: 'salaryFrom', label: salaryLabel(filters.salaryFrom, t, lang) })
  if (filters.source) list.push({ key: 'source', label: SOURCE_NAMES[filters.source] })
  return list
}

export function salaryLabel(amount: number, t: TFunction, lang: string | undefined): string {
  return t('vacancy.salaryFrom', { amount: formatMoney(amount, 'KZT', lang) })
}

export function withoutFilter(filters: VacancyFilters, filter: ActiveFilter): VacancyFilters {
  if (filter.key === 'city') return { ...filters, city: filters.city.filter((c) => c !== filter.value) }
  if (filter.key === 'experience') return { ...filters, experience: filters.experience.filter((e) => e !== filter.value) }
  return { ...filters, [filter.key]: EMPTY_FILTERS[filter.key] }
}

// Поставить / снять галочку в списке (город, опыт)
export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

// Подпись чипса на телефоне: «Алматы», «Алматы +2»
export function listLabel(labels: string[], fallback: string): string {
  if (labels.length === 0) return fallback
  return labels.length === 1 ? labels[0] : `${labels[0]} +${labels.length - 1}`
}

function unique<T>(list: T[]): T[] {
  return [...new Set(list)]
}

// Сбросить фильтры, но оставить поиск и сортировку
export function clearFilters(filters: VacancyFilters): VacancyFilters {
  return { ...EMPTY_FILTERS, q: filters.q, sort: filters.sort }
}
