// Типы данных API — точно по docs/api.md. Если бэкенд меняет договор, меняем и здесь.

export type VacancySource = 'HH' | 'REMOTIVE'

export type Experience = 'NO_EXPERIENCE' | 'BETWEEN_1_AND_3' | 'BETWEEN_3_AND_6' | 'MORE_THAN_6'

export type ApplicationStatus = 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'REJECTED'

// Объект «вакансия». description приходит только в GET /api/vacancies/{id}.
export type Vacancy = {
  id: number
  source: VacancySource
  title: string
  companyName: string | null
  companyLogo: string | null
  city: string | null
  remote: boolean
  locationNote: string | null
  salaryFrom: number | null
  salaryTo: number | null
  salaryCurrency: string | null
  salaryText: string | null
  experience: Experience | null
  employmentType: string | null
  skills: string[]
  description?: string | null
  url: string
  publishedAt: string | null
}

// Ответ со страницами (GET /api/vacancies, GET /api/applications)
export type Page<T> = {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

// Объект «отклик» (docs/api.md, раздел Applications).
// companyName = null бывает только у отклика из вакансии без компании → показываем «Компания не указана».
export type Application = {
  id: number
  companyName: string | null
  jobTitle: string
  jobUrl: string | null
  status: ApplicationStatus
  appliedDate: string // YYYY-MM-DD
  interviewDate: string | null // YYYY-MM-DDTHH:mm:ss, без часового пояса
  notes: string | null
  vacancyId: number | null
}

// Тело POST / PUT. PUT — полная замена: отправляем все поля формы.
export type ApplicationRequest = {
  companyName: string | null
  jobTitle: string
  jobUrl: string | null
  status: ApplicationStatus
  appliedDate: string
  interviewDate: string | null
  notes: string | null
}

// GET /api/applications/stats
export type ApplicationStats = {
  total: number
  byStatus: Record<ApplicationStatus, number>
  interviewRate: number // 0…1
  offerRate: number // 0…1
}
