import { api } from './client'
import type { Application, ApplicationRequest, ApplicationStats, ApplicationStatus, Page } from './types'

// Трекер откликов — docs/api.md, раздел Applications. 🔒 Все запросы с токеном (его подставляет client.ts).

export const APPLICATION_STATUSES: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED']

export type ApplicationQuery = {
  status?: ApplicationStatus
  page?: number
  size?: number
}

export const applicationsApi = {
  list: ({ status, page = 0, size = 10 }: ApplicationQuery, signal?: AbortSignal) =>
    api.get<Page<Application>>('/api/applications', {
      query: { status, page, size, sort: 'appliedDate,desc' },
      signal,
    }),
  stats: (signal?: AbortSignal) => api.get<ApplicationStats>('/api/applications/stats', { signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get<Application>(`/api/applications/${id}`, { signal }),
  create: (body: ApplicationRequest) => api.post<Application>('/api/applications', body),
  // S06 «В трекер»: сервер сам берёт компанию, должность, ссылку и сегодняшнюю дату из вакансии
  createFromVacancy: (vacancyId: number) => api.post<Application>('/api/applications', { vacancyId }),
  update: (id: number, body: ApplicationRequest) => api.put<Application>(`/api/applications/${id}`, body),
  remove: (id: number) => api.delete<void>(`/api/applications/${id}`),
}

// Тело PUT из уже загруженного отклика — для смены статуса (перетаскивание, «Переместить в…»).
// PUT — полная замена, поэтому переносим все поля, иначе ссылка и заметки сотрутся.
export function toRequest(app: Application, status: ApplicationStatus = app.status): ApplicationRequest {
  return {
    companyName: app.companyName,
    jobTitle: app.jobTitle,
    jobUrl: app.jobUrl,
    status,
    appliedDate: app.appliedDate,
    interviewDate: app.interviewDate,
    notes: app.notes,
  }
}
