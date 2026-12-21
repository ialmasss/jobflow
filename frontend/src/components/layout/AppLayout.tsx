import { Outlet, useLocation } from 'react-router-dom'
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
export function AppLayout() {
  const { pathname } = useLocation()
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
