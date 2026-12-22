import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/authContext'
import { withNext } from '../../auth/returnTo'
import { paths } from '../../paths'
import { Button } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { LanguageMenu } from './LanguageMenu'
import styles from './DesktopHeader.module.css'

type Props = {
  minimal?: boolean // S02/S03: без разделов и без «Войти» (так в дизайне)
}

// Дизайн: Desktop Header — логотип, разделы, справа язык и «Войти» (или аватар после входа).
// Виден только на компьютере (от 1024 px); на телефоне вместо него BottomNav.
export function DesktopHeader({ minimal = false }: Props) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const location = useLocation()

  const links = [
    { to: paths.vacancies, label: t('nav.vacancies') },
    { to: paths.freelance, label: t('nav.freelance') },
    { to: paths.internships, label: t('nav.internships') },
    { to: paths.events, label: t('nav.events') },
    { to: paths.universities, label: t('nav.universities') },
    { to: paths.resume, label: t('nav.resume') },
  ]

  return (
    <header className={`${styles.header} ${minimal ? styles.minimal : ''}`}>
      <div className={styles.inner}>
        <Link to={paths.home} className={styles.logo} aria-label={t('app.toHome')}>
          <Logo size="sm" />
        </Link>
        {!minimal && (
          <nav className={styles.nav} aria-label={t('nav.main')}>
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={styles.navLink}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className={styles.right}>
          <LanguageMenu />
          {/* Кнопка темы из дизайна появится вместе с тёмной темой (P1) */}
          {!minimal &&
            (user ? (
              // Как выглядит шапка после входа, в дизайне не нарисовано: кружок с буквой имени → профиль
              <Link to={paths.profile} className={styles.avatar} aria-label={t('nav.myProfile', { name: user.username })}>
                {user.username.trim().charAt(0).toUpperCase() || '?'}
              </Link>
            ) : (
              // После входа вернёмся на ту же страницу
              <Button to={withNext(paths.login, location.pathname + location.search)} size="sm">
                {t('nav.login')}
              </Button>
            ))}
        </div>
      </div>
    </header>
  )
}
