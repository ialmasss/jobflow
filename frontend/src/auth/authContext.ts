import { createContext, useContext } from 'react'
import type { LoginRequest, RegisterRequest } from '../api/auth'
import type { AuthUser } from './authStorage'

export type AuthApi = {
  user: AuthUser | null // null — гость
  login: (body: LoginRequest) => Promise<void>
  register: (body: RegisterRequest) => Promise<void>
  logout: () => void
  updateUsername: (username: string) => void // после сохранения профиля — новое имя в шапке
}

export const AuthContext = createContext<AuthApi | null>(null)

// const { user, login, logout } = useAuth()
export function useAuth(): AuthApi {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth: оберните приложение в <AuthProvider>')
  return auth
}
