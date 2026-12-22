import { api } from './client'

// Профиль — docs/api.md, раздел Me. 🔒 С токеном; id в адресе нет, сервер берёт пользователя из токена.

export type Direction = 'BACKEND' | 'FRONTEND' | 'FULLSTACK' | 'MOBILE' | 'QA' | 'DEVOPS' | 'DATA' | 'DESIGN' | 'OTHER'
export type Level = 'STUDENT' | 'JUNIOR' | 'MIDDLE' | 'SENIOR'
export type Language = 'kk' | 'ru' | 'en'

export const DIRECTIONS: Direction[] = ['BACKEND', 'FRONTEND', 'FULLSTACK', 'MOBILE', 'QA', 'DEVOPS', 'DATA', 'DESIGN', 'OTHER']
export const LEVELS: Level[] = ['STUDENT', 'JUNIOR', 'MIDDLE', 'SENIOR']

export type Profile = {
  email: string // только чтение
  username: string
  direction: Direction | null
  skills: string[]
  level: Level | null
  city: string | null
  githubUrl: string | null
  linkedinUrl: string | null
  language: Language
}

// Тело PUT — полная замена. language можно не отправлять: тогда сервер оставит прежний.
// Форма профиля (S11) его не шлёт; шлёт только смена языка (auth/AuthProvider.tsx).
export type ProfileRequest = Omit<Profile, 'email' | 'language'> & { language?: Language }

export const meApi = {
  get: (signal?: AbortSignal) => api.get<Profile>('/api/me', { signal }),
  update: (body: ProfileRequest) => api.put<Profile>('/api/me', body),
}
