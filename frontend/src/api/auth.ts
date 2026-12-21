import { api } from './client'

// POST /api/auth/register и /api/auth/login — docs/api.md, раздел Auth

export type AuthResponse = { token: string; email: string; username: string }

export type RegisterRequest = { email: string; username: string; password: string }
export type LoginRequest = { email: string; password: string }

export const authApi = {
  register: (body: RegisterRequest) => api.post<AuthResponse>('/api/auth/register', body),
  login: (body: LoginRequest) => api.post<AuthResponse>('/api/auth/login', body),
}
