import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, type AuthResponse } from '../api/auth'
import { AuthContext } from './authContext'
import { authStorage } from './authStorage'

// Знает, вошёл ли пользователь, и даёт login / register / logout всем экранам.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(authStorage.getUser)

  // Токен удалили (выход, истёк срок, 401 от сервера, выход в другой вкладке) — обновляем экран
  useEffect(() => authStorage.subscribe(() => setUser(authStorage.getUser())), [])

  const save = useCallback(({ token, email, username }: AuthResponse) => {
    authStorage.save({ token, email, username })
  }, [])

  const value = useMemo(
    () => ({
      user,
      login: async (body: Parameters<typeof authApi.login>[0]) => save(await authApi.login(body)),
      register: async (body: Parameters<typeof authApi.register>[0]) => save(await authApi.register(body)),
      logout: () => authStorage.clear(), // выхода на сервере нет — просто забываем токен
    }),
    [user, save],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
