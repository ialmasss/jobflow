import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Briefcase, Calendar, House, Kanban, User } from 'lucide-react'
import { paths } from '../../paths'
import styles from './BottomNav.module.css'

type Props = {
  demo?: boolean // для /dev/ui: не прилипает к низу экрана и видна на любой ширине
}

// Дизайн: Bottom Nav — 5 вкладок на телефоне: Главная · Вакансии · События · Трекер · Профиль.
// Подпись «Вакансии» — короткая (KZ «Жұмыс»: «Бос орындар» не влезает на 360 px, BUG-010).
// Активная вкладка — синяя (react-router сам ставит aria-current="page").
export function BottomNav({ demo = false }: Props) {
  const { t } = useTranslation()

  // Пока панель на экране, тосты и контент поднимаются над ней (см. CSS с body.has-bottom-nav)
  useEffect(() => {
    if (demo) return
    document.body.classList.add('has-bottom-nav')
    return () => document.body.classList.remove('has-bottom-nav')
  }, [demo])

  const tabs = [
    { to: paths.home, label: t('nav.home'), Icon: House },
    { to: paths.vacancies, label: t('nav.vacanciesShort'), Icon: Briefcase },
    { to: paths.events, label: t('nav.events'), Icon: Calendar },
    { to: paths.tracker, label: t('nav.tracker'), Icon: Kanban },
    { to: paths.profile, label: t('nav.profile'), Icon: User },
  ]

  return (
    <nav className={`${styles.nav} ${demo ? styles.demo : ''}`} aria-label={t('nav.main')}>
      {tabs.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} end={to === paths.home} className={styles.tab}>
          <Icon size={22} aria-hidden />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
