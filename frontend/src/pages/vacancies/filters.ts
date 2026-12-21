import type { TFunction } from 'i18next'
import type { VacancyQuery } from '../../api/vacancies'
import type { Experience, VacancySource } from '../../api/types'
import { formatMoney } from '../../lib/format'

// Фильтры S05 живут в адресе страницы: /vacancies?q=java&city=Алматы&experience=NO_EXPERIENCE&remote=1
// Так работают «назад», обновление страницы и ссылку можно отправить другу.

export type SortKey = 'new' | 'salary'

export type VacancyFilters = {
  q: string
  city: string | null
  experience: Experience | null // пока один (API принимает одно значение — см. docs/requests.md R2)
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
  city: null,
  experience: null,
  remote: false,
  salaryFrom: null,
  source: null,
  sort: 'new',
}

// Из адреса. Неизвестные значения (кто-то поправил ссылку руками) просто игнорируем,
// чтобы не получить от сервера 400.
export function readFilters(params: URLSearchParams): VacancyFilters {
  const experience = params.get('experience')
  const source = params.get('source')
  const salary = Number(params.get('salary'))
  return {
    q: params.get('q')?.trim() ?? '',
    city: params.get('city') || null,
    experience: EXPERIENCES.includes(experience as Experience) ? (experience as Experience) : null,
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
  if (filters.city) params.set('city', filters.city)
  if (filters.experience) params.set('experience', filters.experience)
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
    city: filters.city ?? undefined,
    experience: filters.experience ?? undefined,
    remote: filters.remote || undefined,
    salaryFrom: filters.salaryFrom ?? undefined,
    source: filters.source ?? undefined,
    sort: filters.sort === 'salary' ? 'salaryFrom,desc' : 'publishedAt,desc',
  }
}

export type ActiveFilter = { key: keyof VacancyFilters; label: string }

// Включённые фильтры (без поиска и сортировки) — для чипсов с крестиком и счётчика «Фильтры · N»
export function activeFilters(filters: VacancyFilters, t: TFunction, lang: string | undefined): ActiveFilter[] {
  const list: ActiveFilter[] = []
  if (filters.city) list.push({ key: 'city', label: filters.city })
  if (filters.experience) list.push({ key: 'experience', label: t(`vacancy.experience.${filters.experience}`) })
  if (filters.remote) list.push({ key: 'remote', label: t('vacancy.remote') })
  if (filters.salaryFrom) list.push({ key: 'salaryFrom', label: salaryLabel(filters.salaryFrom, t, lang) })
  if (filters.source) list.push({ key: 'source', label: SOURCE_NAMES[filters.source] })
  return list
}

export function salaryLabel(amount: number, t: TFunction, lang: string | undefined): string {
  return t('vacancy.salaryFrom', { amount: formatMoney(amount, 'KZT', lang) })
}

export function withoutFilter(filters: VacancyFilters, key: keyof VacancyFilters): VacancyFilters {
  return { ...filters, [key]: EMPTY_FILTERS[key] }
}

// Сбросить фильтры, но оставить поиск и сортировку
export function clearFilters(filters: VacancyFilters): VacancyFilters {
  return { ...EMPTY_FILTERS, q: filters.q, sort: filters.sort }
}
