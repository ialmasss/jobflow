import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useOutlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark, ChevronRight, ExternalLink, FileText, LogOut, MapPin, Plus, Settings } from 'lucide-react'
import { isAbortError } from '../../api/client'
import { meApi, type Profile } from '../../api/me'
import { LOGOUT_STATE } from '../../components/layout/AppLayout'
import { Tag } from '../../components/ui/Badge'
import { GithubIcon, LinkedinIcon } from '../../components/ui/BrandIcons'
import { Button } from '../../components/ui/Button'
import { SkillChip } from '../../components/ui/Chip'
import { SkeletonBar } from '../../components/ui/Skeleton'
import { StateMessage } from '../../components/ui/StateMessage'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { isHttpUrl, shortUrl } from '../../lib/format'
import { paths } from '../../paths'
import type { ProfileOutletContext } from './profileContext'
import styles from './ProfilePage.module.css'

type LoadState = { status: 'loading' } | { status: 'ready'; profile: Profile } | { status: 'error' }

// S11 Профиль (GET /api/me). 🔒 Нужен вход.
// Редактирование (/profile/edit) — вложенный маршрут: телефон — весь экран, компьютер — окно поверх профиля.
export function ProfilePage() {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP)
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    meApi
      .get(controller.signal)
      .then((profile) => setState({ status: 'ready', profile }))
      .catch((error: unknown) => {
        // 401 обработает RequireAuth (client.ts удалит токен)
        if (!isAbortError(error)) setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [attempt])

  const profile = state.status === 'ready' ? state.profile : null
  const context = useMemo<ProfileOutletContext>(
    () => ({ profile, onSaved: (next) => setState({ status: 'ready', profile: next }) }),
    [profile],
  )
  const outlet = useOutlet(context)

  useEffect(() => {
    if (!outlet) document.title = `${t('pages.profile')} · ${t('app.name')}`
  }, [t, outlet])

  // Форма на телефоне — весь экран (ей нужен загруженный профиль; пока его нет — покажем загрузку ниже)
  if (outlet && !isDesktop && profile) return outlet

  let body: ReactNode
  if (state.status === 'error') {
    body = (
      <StateMessage
        kind="error"
        title={t('profile.errorTitle')}
        onAction={() => {
          setState({ status: 'loading' })
          setAttempt((n) => n + 1)
        }}
      />
    )
  } else if (state.status === 'loading') {
    body = <ProfileSkeleton />
  } else {
    body = <ProfileView profile={state.profile} isDesktop={isDesktop} />
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        {!isDesktop && (
          <header className={styles.mobileHead}>
            <h1 className={styles.title}>{t('pages.profile')}</h1>
            {profile && (
              <Link to={paths.profileEdit} className={styles.editLink}>
                {t('profile.edit')}
              </Link>
            )}
          </header>
        )}
        {body}
      </div>
      {/* Окно редактирования на компьютере — поверх профиля */}
      {isDesktop && profile && outlet}
    </div>
  )
}

function ProfileView({ profile, isDesktop }: { profile: Profile; isDesktop: boolean }) {
  const { t } = useTranslation()
  const empty = !profile.direction && !profile.level && profile.skills.length === 0

  const identity = (
    <section className={styles.card} aria-label={profile.username}>
      <div className={styles.identity}>
        <span className={styles.avatar} aria-hidden>
          {profile.username.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <div className={styles.who}>
          <p className={styles.name}>{profile.username}</p>
          <p className={styles.email}>{profile.email}</p>
        </div>
      </div>
      {(profile.direction || profile.level || profile.city) && (
        <ul className={styles.tags}>
          {profile.direction && (
            <li>
              <Tag>{t(`profile.directions.${profile.direction}`)}</Tag>
            </li>
          )}
          {profile.level && (
            <li>
              <Tag>{t(`profile.levels.${profile.level}`)}</Tag>
            </li>
          )}
          {profile.city && (
            <li className={styles.city}>
              <MapPin size={16} aria-hidden />
              {profile.city}
            </li>
          )}
        </ul>
      )}
      {/* Новый пользователь: подсказка заполнить профиль (дизайн «новый пользователь») */}
      {empty && (
        <div className={styles.fill}>
          <h2 className={styles.fillTitle}>{t('profile.fillTitle')}</h2>
          <p className={styles.fillText}>{t('profile.fillText')}</p>
          <Button to={paths.profileEdit} fullWidth>
            {t('profile.fillButton')}
          </Button>
        </div>
      )}
    </section>
  )

  const skills = (
    <section className={styles.card} aria-labelledby="skills-title">
      <h2 id="skills-title" className={styles.cardTitle}>
        {t('profile.skills')}
      </h2>
      {profile.skills.length > 0 ? (
        <ul className={styles.skills}>
          {profile.skills.map((skill) => (
            <li key={skill}>
              <SkillChip>{skill}</SkillChip>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>{t('profile.noSkills')}</p>
      )}
    </section>
  )

  const links = (
    <section className={styles.card} aria-labelledby="links-title">
      <h2 id="links-title" className={styles.cardTitle}>
        {t('profile.links')}
      </h2>
      <ul className={styles.rows}>
        <LinkRow icon={<GithubIcon />} name={t('profile.github')} url={profile.githubUrl} />
        <LinkRow icon={<LinkedinIcon />} name={t('profile.linkedin')} url={profile.linkedinUrl} />
      </ul>
    </section>
  )

  if (!isDesktop) {
    return (
      <div className={styles.stack}>
        {identity}
        {skills}
        {links}
        <ProfileMenu />
      </div>
    )
  }

  return (
    <div className={styles.columns}>
      <div className={styles.stack}>
        {identity}
        <ProfileMenu />
      </div>
      <div className={styles.stack}>
        <header className={styles.desktopHead}>
          <h1 className={styles.title}>{t('pages.profile')}</h1>
          <Button to={paths.profileEdit} variant="outline">
            {t('profile.editProfile')}
          </Button>
        </header>
        {skills}
        {links}
        {/* «Мои резюме»: API резюме ещё нет (задачи A1–A2) — показываем пустое состояние и путь к S09 */}
        <section className={styles.card} aria-labelledby="resumes-title">
          <div className={styles.cardHead}>
            <h2 id="resumes-title" className={styles.cardTitle}>
              {t('profile.resumes')}
            </h2>
            <Button to={paths.resume} variant="text" icon={<Plus size={18} aria-hidden />}>
              {t('profile.createWithAi')}
            </Button>
          </div>
          <p className={styles.muted}>{t('profile.resumesEmpty')}</p>
        </section>
      </div>
    </div>
  )
}

// Ссылка GitHub / LinkedIn: показываем ссылкой только http(s), иначе «Не указана»
function LinkRow({ icon, name, url }: { icon: ReactNode; name: string; url: string | null }) {
  const { t } = useTranslation()
  const valid = isHttpUrl(url)
  return (
    <li className={styles.linkRow}>
      <span className={styles.rowIcon}>{icon}</span>
      <div className={styles.rowText}>
        <p className={styles.rowName}>{name}</p>
        {valid ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className={styles.rowLink}>
            {shortUrl(url)}
          </a>
        ) : (
          <p className={styles.rowMuted}>{t('profile.notSet')}</p>
        )}
      </div>
      {valid && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.rowOpen}
          aria-label={t('profile.openLink', { name })}
          title={t('profile.openLink', { name })}
        >
          <ExternalLink size={20} aria-hidden />
        </a>
      )}
    </li>
  )
}

// Меню: Избранное, Мои резюме, Настройки, Выйти.
// Числа «4», «1» из дизайна не показываем: для избранного и резюме ещё нет API.
function ProfileMenu() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const items = [
    { to: paths.favorites, icon: <Bookmark size={22} aria-hidden />, label: t('profile.favorites') },
    { to: paths.resume, icon: <FileText size={22} aria-hidden />, label: t('profile.resumes') },
    { to: paths.settings, icon: <Settings size={22} aria-hidden />, label: t('profile.settings') },
  ]
  return (
    <nav className={styles.card} aria-label={t('profile.menu')}>
      <ul className={styles.rows}>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className={styles.menuItem}>
              {item.icon}
              <span className={styles.menuText}>{item.label}</span>
              <ChevronRight size={20} aria-hidden className={styles.chevron} />
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={`${styles.menuItem} ${styles.logout}`}
            // Выход: переходим на главную с пометкой logout, токен удалит AppLayout уже там.
            // Если удалить токен сразу, защита страницы (RequireAuth) успеет отправить на экран входа.
            onClick={() => navigate(paths.home, { replace: true, state: { [LOGOUT_STATE]: true } })}
          >
            <LogOut size={22} aria-hidden />
            <span className={styles.menuText}>{t('profile.logout')}</span>
          </button>
        </li>
      </ul>
    </nav>
  )
}

function ProfileSkeleton() {
  return (
    <div className={styles.stack} aria-busy="true">
      <div className={styles.card} aria-hidden>
        <div className={styles.identity}>
          <SkeletonBar width={64} height={64} />
          <div className={styles.who}>
            <SkeletonBar width={140} height={20} />
            <SkeletonBar width={200} height={14} />
          </div>
        </div>
      </div>
      <div className={styles.card} aria-hidden>
        <SkeletonBar width={100} height={18} />
        <SkeletonBar width="70%" height={28} />
      </div>
    </div>
  )
}
