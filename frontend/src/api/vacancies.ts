import { api } from './client'
import type { Experience, Page, Vacancy, VacancySource } from './types'

// GET /api/vacancies, /api/vacancies/{id}, /api/vacancies/cities/counts — docs/api.md, раздел Vacancies

export type CityCount = { city: string; count: number }

export type VacancySort = 'publishedAt,desc' | 'salaryFrom,desc'

export type VacancyQuery = {
  q?: string
  city?: string[] // несколько — «любой из», повтором параметра
  remote?: boolean
  experience?: Experience[]
  source?: VacancySource
  salaryFrom?: number
  sort?: VacancySort
  page?: number
  size?: number
}

export const vacanciesApi = {
  search: (query: VacancyQuery, signal?: AbortSignal) => api.get<Page<Vacancy>>('/api/vacancies', { query, signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get<Vacancy>(`/api/vacancies/${id}`, { signal }),
  // Города с числом вакансий, сначала самые большие: [{ city: 'Алматы', count: 512 }]
  cityCounts: (signal?: AbortSignal) => api.get<CityCount[]>('/api/vacancies/cities/counts', { signal }),
}
