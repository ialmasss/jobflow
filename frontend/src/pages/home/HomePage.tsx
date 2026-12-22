import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Briefcase, GraduationCap, Landmark, Sparkles, Trophy } from 'lucide-react'
import { isAbortError } from '../../api/client'
import type { Vacancy } from '../../api/types'
import { vacanciesApi, type CityCount } from '../../api/vacancies'
import { LanguageMenu } from '../../components/layout/LanguageMenu'
import { Button } from '../../components/ui/Button'
import { Logo } from '../../components/ui/Logo'
import { SearchBar } from '../../components/ui/SearchBar'
import { Select } from '../../components/ui/Select'
import { SkeletonCard } from '../../components/ui/Skeleton'
import { VacancyCard, VacancyCardCompact } from '../../components/ui/VacancyCard'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { paths } from '../../paths'
import styles from './HomePage.module.css'

const FRESH_COUNT = 8 // сколько свежих вакансий берём (B5: GET /api/vacancies?sort=publishedAt,desc&size=N)
const ALL_CITIES = '' // «Весь Казахстан» в выборе города

type Fresh = { status: 'loading' } | { status: 'ready'; items: Vacancy[] } | { status: 'error' }

// S01 Главная. Mobile — вариант B «Плитки», desktop — вариант A.
// Есть данные из API: поиск, свежие вакансии, города.
// Стажировок, хакатонов, грантов, дедлайнов и событий в API ещё нет (это P1, S13–S17) —
// плитки ведут в разделы без чисел, блоки «Дедлайны скоро» и «Ближайшие события» не показываем
// (просьба R3 в docs/requests.md).
export function HomePage() {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP)
  const fresh = useFreshVacancies()

  useEffect(() => {
    document.title = `${t('app.name')} — ${t('app.tagline')}`
  }, [t])

  return isDesktop ? <DesktopHome fresh={fresh} /> : <MobileHome fresh={fresh} />
}

function useFreshVacancies() {
  const [state, setState] = useState<Fresh>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    vacanciesApi
      .search({ sort: 'publishedAt,desc', size: FRESH_COUNT }, controller.signal)
      .then((page) => setState({ status: 'ready', items: page.content }))
      .catch((error: unknown) => {
        if (!isAbortError(error)) setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [attempt])
  const retry = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }
  return { state, retry }
}

type FreshProps = { fresh: ReturnType<typeof useFreshVacancies> }

// Разделы: Вакансии, Стажировки, Хакатоны, Гранты. На P0 — без чисел (решение по R3, отложена до P1)
function useCategories() {
  const { t } = useTranslation()
  return [
    { to: paths.vacancies, icon: <Briefcase size={20} aria-hidden />, label: t('home.vacancies') },
    { to: paths.internships, icon: <GraduationCap size={20} aria-hidden />, label: t('home.internships') },
    { to: paths.internships, icon: <Trophy size={20} aria-hidden />, label: t('home.hackathons') },
    { to: paths.universities, icon: <Landmark size={20} aria-hidden />, label: t('home.grants') },
  ] as { to: string; icon: ReactNode; label: string }[]
}

// Поиск ведёт на S05 с заполненными фильтрами: /vacancies?q=java&city=Алматы
function useSearch() {
  const navigate = useNavigate()
  return (q: string, city: string = ALL_CITIES) => {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (city) params.set('city', city)
    const query = params.toString()
    navigate(query ? `${paths.vacancies}?${query}` : paths.vacancies)
  }
}

// ---------- Телефон ----------

function MobileHome({ fresh }: FreshProps) {
  const { t } = useTranslation()
  const search = useSearch()
  const [q, setQ] = useState('')
  const categories = useCategories()

  return (
    <div className={styles.mobile}>
      <header className={styles.topBar}>
        <Link to={paths.home} aria-label={t('app.toHome')}>
          <Logo size="sm" />
        </Link>
        <LanguageMenu size="lg" />
      </header>

      <h1 className={styles.mobileTitle}>{t('home.heroText')}</h1>

      <form
        role="search"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          search(q)
        }}
      >
        <SearchBar value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
      </form>

      <nav aria-label={t('home.categories')}>
        <ul className={styles.tiles}>
          {categories.map((c) => (
            <li key={c.label}>
              <Link to={c.to} className={styles.tile}>
                <span className={styles.tileIcon}>{c.icon}</span>
                <span className={styles.tileTitle}>{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className={styles.aiBanner} aria-labelledby="ai-title">
        <div>
          <h2 id="ai-title" className={styles.aiTitle}>
            {t('home.aiTitle')}
          </h2>
          <p className={styles.aiText}>{t('home.aiText')}</p>
        </div>
        <Link to={paths.resume} className={styles.aiButton}>
          {t('home.aiCreate')}
        </Link>
      </section>

      <section aria-labelledby="fresh-title">
        <div className={styles.sectionHead}>
          <h2 id="fresh-title" className={styles.sectionTitle}>
            {t('home.fresh')}
          </h2>
          <Link to={paths.vacancies} className={styles.allLink}>
            {t('home.all')}
          </Link>
        </div>
        <FreshList fresh={fresh} compact />
      </section>
    </div>
  )
}

// ---------- Компьютер ----------

function DesktopHome({ fresh }: FreshProps) {
  const { t } = useTranslation()
  const search = useSearch()
  const [q, setQ] = useState('')
  const [city, setCity] = useState(ALL_CITIES)
  const cities = useCityCounts()
  const categories = useCategories()

  return (
    <div className={styles.desktop}>
      <section className={styles.hero}>
        <div className={styles.container}>
          <h1 className={styles.heroTitle}>{t('home.heroTitle')}</h1>
          <p className={styles.heroText}>{t('home.heroText')}</p>
          <form
            role="search"
            className={styles.searchRow}
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              search(q, city)
            }}
          >
            <SearchBar className={styles.searchBar} value={q} onChange={(e) => setQ(e.target.value)} />
            {/* Городов нет (hh.kz не подключён) — выбор города не показываем */}
            {cities.length > 0 && (
              <div className={styles.citySelect}>
                <Select
                  label={t('home.cityLabel')}
                  hideLabel
                  options={[
                    { value: ALL_CITIES, label: t('home.allKazakhstan') },
                    ...cities.map((c) => ({ value: c.city, label: c.city })),
                  ]}
                  value={city}
                  onChange={setCity}
                />
              </div>
            )}
            <Button type="submit" className={styles.findButton}>
              {t('search.submit')}
            </Button>
          </form>
          <nav aria-label={t('home.categories')}>
            <ul className={styles.chips}>
              {categories.map((c) => (
                <li key={c.label}>
                  <Link to={c.to} className={styles.chip}>
                    {c.icon}
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <div className={`${styles.container} ${styles.columns}`}>
        <section aria-labelledby="fresh-title-d">
          <div className={styles.sectionHead}>
            <h2 id="fresh-title-d" className={styles.sectionTitle}>
              {t('home.fresh')}
            </h2>
            <Link to={paths.vacancies} className={styles.allLink}>
              {t('home.allVacancies')}
              <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <FreshList fresh={fresh} />
        </section>
        <aside className={styles.side}>
          <section className={styles.aiCard} aria-labelledby="ai-title-d">
            <Sparkles size={28} className={styles.aiIcon} aria-hidden />
            <h2 id="ai-title-d" className={styles.aiCardTitle}>
              {t('home.aiTitleLong')}
            </h2>
            <p className={styles.aiCardText}>{t('home.aiTextLong')}</p>
            <Button to={paths.resume} size="sm" className={styles.aiCardButton}>
              {t('home.aiCreateLong')}
            </Button>
          </section>
        </aside>
      </div>
    </div>
  )
}

// Свежие вакансии: на телефоне — карусель маленьких карточек, на компьютере — 4 карточки списком
function FreshList({ fresh, compact = false }: FreshProps & { compact?: boolean }) {
  const { t } = useTranslation()
  const { state, retry } = fresh

  if (state.status === 'error') {
    return (
      <div className={styles.freshError} role="alert">
        <p>{t('home.freshError')}</p>
        <Button variant="text" onClick={retry}>
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  if (compact) {
    return (
      <ul className={styles.carousel} aria-busy={state.status === 'loading' || undefined}>
        {state.status === 'loading'
          ? [0, 1].map((i) => (
              <li key={i} className={styles.carouselSkeleton} aria-hidden>
                <SkeletonCard />
              </li>
            ))
          : state.items.map((v) => (
              <li key={v.id}>
                <VacancyCardCompact vacancy={v} />
              </li>
            ))}
      </ul>
    )
  }

  return (
    <ul className={styles.list} aria-busy={state.status === 'loading' || undefined}>
      {state.status === 'loading'
        ? [0, 1, 2].map((i) => (
            <li key={i}>
              <SkeletonCard />
            </li>
          ))
        : state.items.slice(0, 4).map((v) => (
            <li key={v.id}>
              <VacancyCard vacancy={v} />
            </li>
          ))}
    </ul>
  )
}

function useCityCounts(): CityCount[] {
  const [cities, setCities] = useState<CityCount[]>([])
  useEffect(() => {
    const controller = new AbortController()
    vacanciesApi
      .cityCounts(controller.signal)
      .then(setCities)
      .catch(() => setCities([]))
    return () => controller.abort()
  }, [])
  return cities
}
