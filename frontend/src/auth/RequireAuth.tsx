import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './authContext'
import { withNext } from './returnTo'
import { paths } from '../paths'

// Обёртка для закрытых экранов 🔒: гостя отправляет на вход,
// а после входа он вернётся на этот же адрес.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    // replace: кнопка «назад» на экране входа не вернёт на закрытый экран (иначе снова попали бы на вход)
    return <Navigate to={withNext(paths.login, location.pathname + location.search)} replace />
  }
  return children
}
