import { useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/authContext'
import { RequireAuth } from '../../auth/RequireAuth'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { paths } from '../../paths'
import { GuestProfilePage } from './GuestProfilePage'
import { ProfilePage } from './ProfilePage'

// Кого что ждёт на вкладке «Профиль»:
// - вошедший — свой профиль S11 (и /profile/edit);
// - гость на телефоне, адрес /profile — экран D7 «Вы не вошли» + язык: в нижнем меню
//   это единственное место, где гость может сменить язык;
// - гость на компьютере или на /profile/edit — на вход, как раньше (в шапке компьютера
//   есть и «Войти», и выбор языка; макета гостя для компьютера нет).
export function ProfileRoute() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const isDesktop = useMediaQuery(DESKTOP)

  const isProfileRoot = pathname.replace(/\/$/, '') === paths.profile
  if (!user && !isDesktop && isProfileRoot) return <GuestProfilePage />

  return (
    <RequireAuth>
      <ProfilePage />
    </RequireAuth>
  )
}
