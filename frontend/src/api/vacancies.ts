import { api } from './client'
import type { Experience, Page, Vacancy, VacancySource } from './types'

// GET /api/vacancies, /api/vacancies/{id}, /api/vacancies/cities — docs/api.md, раздел Vacancies

export type VacancySort = 'publishedAt,desc' | 'salaryFrom,desc'

export type VacancyQuery = {
  q?: string
  city?: string
  remote?: boolean
  experience?: Experience
  source?: VacancySource
  salaryFrom?: number
  sort?: VacancySort
  page?: number
  size?: number
}

export const vacanciesApi = {
  search: (query: VacancyQuery, signal?: AbortSignal) => api.get<Page<Vacancy>>('/api/vacancies', { query, signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get<Vacancy>(`/api/vacancies/${id}`, { signal }),
  cities: (signal?: AbortSignal) => api.get<string[]>('/api/vacancies/cities', { signal }),
}
