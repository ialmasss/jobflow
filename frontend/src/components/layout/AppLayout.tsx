import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/authContext'
import { paths } from '../../paths'
import { BottomNav } from './BottomNav'
import { DesktopHeader } from './DesktopHeader'

// На телефоне нижняя навигация есть только на экранах-вкладках (так в дизайне):
// на формах, входе и карточке вакансии её нет.
const TAB_PATHS: string[] = [paths.home, paths.vacancies, paths.events, paths.tracker, paths.profile]

// Экраны входа: на компьютере — короткая шапка без разделов
const AUTH_PATHS: string[] = [paths.login, paths.register]

// Каркас всех страниц: шапка (desktop) + содержимое + нижняя навигация (mobile).
// Отступы и фон задаёт сама страница (класс .page или свой), потому что у S05 и S03 фон во всю ширину.
// Пометка в state перехода: «после перехода выйти из аккаунта» (кнопка «Выйти» в профиле S11)
export const LOGOUT_STATE = 'logout'

export function AppLayout() {
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const { logout } = useAuth()

  // Выход делаем, когда новая страница (главная) уже открыта — не раньше
  useEffect(() => {
    const state = location.state as Record<string, unknown> | null
    if (!state?.[LOGOUT_STATE]) return
    logout()
    navigate(location.pathname + location.search, { replace: true, state: null })
  }, [location, logout, navigate])

  return (
    <>
      <DesktopHeader minimal={AUTH_PATHS.includes(pathname)} />
      <main>
        <Outlet />
      </main>
      {TAB_PATHS.includes(pathname) && <BottomNav />}
    </>
  )
}
