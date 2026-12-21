import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, ChevronRight, ExternalLink, Info, Plus, Share2 } from 'lucide-react'
import { ApiError, isAbortError } from '../../api/client'
import type { Vacancy } from '../../api/types'
import { vacanciesApi } from '../../api/vacancies'
import { useAuth } from '../../auth/authContext'
import { INTENT_PARAM } from '../../auth/returnTo'
import { RemoteTag, SourceBadge, Tag } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { SkillChip } from '../../components/ui/Chip'
import { CompanyAvatar } from '../../components/ui/CompanyAvatar'
import { IconButton } from '../../components/ui/IconButton'
import { StateMessage } from '../../components/ui/StateMessage'
import { useToast } from '../../components/ui/toastContext'
import { useGoBack } from '../../hooks/useGoBack'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { formatDayMonth, formatSalary, isHttpUrl } from '../../lib/format'
import { paths } from '../../paths'
import { SOURCE_NAMES } from '../vacancies/filters'
import { SimilarVacancies } from './SimilarVacancies'
import { VacancySkeleton } from './VacancySkeleton'
import { TRACK_INTENT, useTrackVacancy, type TrackState } from './useTrackVacancy'
import styles from './VacancyPage.module.css'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; vacancy: Vacancy }
  | { status: 'notFound' }
  | { status: 'error' }

// S06 Карточка вакансии. Адрес: /vacancies/:id
// Mobile — вариант C «Действия под заголовком», desktop — вариант B «Шапка во всю ширину».
// key={id}: при переходе на «Похожую вакансию» страница создаётся заново (сброс кнопки «В трекер»).
export function VacancyPage() {
  const { id = '' } = useParams()
  return <VacancyScreen key={id} id={id} />
}

function VacancyScreen({ id }: { id: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const validId = /^\d+$/.test(id)
  const [state, setState] = useState<LoadState>(validId ? { status: 'loading' } : { status: 'notFound' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!validId) return
    const controller = new AbortController()
    vacanciesApi
      .get(id, controller.signal)
      .then((vacancy) => setState({ status: 'ready', vacancy }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        // 404 — вакансия удалена как устаревшая (docs/api.md), 400 — id не число
        const gone = error instanceof ApiError && (error.status === 404 || error.status === 400)
        setState({ status: gone ? 'notFound' : 'error' })
      })
    return () => controller.abort()
  }, [id, validId, attempt])

  const vacancy = state.status === 'ready' ? state.vacancy : null
  useEffect(() => {
    document.title = `${vacancy?.title ?? t('pages.vacancyDetails')} · ${t('app.name')}`
  }, [vacancy, t])

  if (state.status === 'ready') return <VacancyDetails vacancy={state.vacancy} />

  return (
    <div className={styles.page}>
      <MobileTopBar />
      {state.status === 'loading' && <VacancySkeleton />}
      {state.status === 'notFound' && (
        <div className={styles.message}>
          <StateMessage
            kind="empty"
            title={t('vacancy.notFoundTitle')}
            text={t('vacancy.notFoundText')}
            actionLabel={t('vacancy.toList')}
            onAction={() => navigate(paths.vacancies)}
          />
        </div>
      )}
      {state.status === 'error' && (
        <div className={styles.message}>
          <StateMessage
            kind="error"
            title={t('vacancy.errorTitle')}
            onAction={() => {
              setState({ status: 'loading' })
              setAttempt((n) => n + 1)
            }}
          />
        </div>
      )}
    </div>
  )
}

// Верхняя полоса на телефоне: «←» и «Поделиться»
function MobileTopBar({ onShare }: { onShare?: () => void }) {
  const { t } = useTranslation()
  const goBack = useGoBack(paths.vacancies)
  return (
    <div className={styles.topBar}>
      <IconButton label={t('common.back')} onClick={goBack}>
        <ArrowLeft size={24} aria-hidden />
      </IconButton>
      {onShare && (
        <IconButton label={t('common.share')} onClick={onShare}>
          <Share2 size={22} aria-hidden />
        </IconButton>
      )}
    </div>
  )
}

function VacancyDetails({ vacancy }: { vacancy: Vacancy }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const toast = useToast()
  const { user } = useAuth()
  const isDesktop = useMediaQuery(DESKTOP)
  const [params, setParams] = useSearchParams()
  const track = useTrackVacancy(vacancy.id)
  const source = SOURCE_NAMES[vacancy.source]
  const company = vacancy.companyName || t('vacancy.noCompany')

  // Flow F1: гость нажал «В трекер» → вошёл → вернулся сюда с ?intent=track → добавляем сами.
  // Параметр сразу убираем из адреса, чтобы обновление страницы не повторяло действие.
  const intentDone = useRef(false)
  const { add } = track
  useEffect(() => {
    if (intentDone.current || params.get(INTENT_PARAM) !== TRACK_INTENT || !user) return
    intentDone.current = true
    const next = new URLSearchParams(params)
    next.delete(INTENT_PARAM)
    setParams(next, { replace: true })
    void add()
  }, [params, setParams, user, add])

  // Flow F2: человек ушёл откликаться на сайт источника и вернулся во вкладку →
  // тост «Добавить в трекер?» Да / Нет. Спрашиваем один раз и только если ещё не добавлено.
  const wentToApply = useRef(false)
  const trackState = useRef<TrackState>(track.state)
  useEffect(() => {
    trackState.current = track.state
  }, [track.state])
  const askToTrack = useCallback(() => {
    if (!wentToApply.current || document.visibilityState !== 'visible') return
    wentToApply.current = false
    if (trackState.current !== 'idle') return
    toast.show({
      kind: 'action',
      text: t('tracker.addPrompt'),
      actions: [
        { label: t('common.yes'), onClick: () => void add() },
        { label: t('common.no'), muted: true },
      ],
    })
  }, [toast, t, add])
  useEffect(() => {
    document.addEventListener('visibilitychange', askToTrack)
    window.addEventListener('focus', askToTrack)
    return () => {
      document.removeEventListener('visibilitychange', askToTrack)
      window.removeEventListener('focus', askToTrack)
    }
  }, [askToTrack])

  async function share() {
    const url = window.location.origin + paths.vacancy(vacancy.id)
    try {
      if (navigator.share) await navigator.share({ title: vacancy.title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.show({ kind: 'success', text: t('vacancy.linkCopied') })
      }
    } catch (error) {
      // Человек закрыл окно «Поделиться» — это не ошибка
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.show({ kind: 'error', text: t('common.serverError') })
      }
    }
  }

  const hasSalary = vacancy.salaryFrom !== null || vacancy.salaryTo !== null || vacancy.salaryText !== null
  const place = vacancy.city ?? (vacancy.remote ? t('vacancy.remote') : null)
  const meta = [company, place, vacancy.locationNote].filter(Boolean).join(' · ')
  const experience = vacancy.experience ? capitalize(t(`vacancy.experienceMeta.${vacancy.experience}`)) : null
  // Источники присылают по 3–5 пустых строк подряд — склеиваем их в обычные отступы между абзацами
  const paragraphs = (vacancy.description ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const publishedAt = vacancy.publishedAt ? formatDayMonth(new Date(vacancy.publishedAt), t, true) : null

  const actions = (
    <div className={styles.actions}>
      {isHttpUrl(vacancy.url) && (
        <Button
          href={vacancy.url}
          fullWidth
          iconEnd={<ExternalLink size={18} aria-hidden />}
          onClick={() => (wentToApply.current = true)}
        >
          {t('vacancy.applyOn', { source })}
        </Button>
      )}
      <TrackButton state={track.state} onAdd={() => void add()} variant={isDesktop ? 'outline' : 'soft'} />
      {/* «В избранное» — S12 (P1): для избранного ещё нет API, кнопку покажем вместе с ним */}
    </div>
  )

  return (
    <div className={styles.page}>
      <MobileTopBar onShare={() => void share()} />

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <nav className={styles.breadcrumb} aria-label={t('vacancy.breadcrumb')}>
            <Link to={paths.vacancies}>{t('nav.vacancies')}</Link>
            <ChevronRight size={16} aria-hidden />
            <span aria-current="page">{vacancy.title}</span>
          </nav>

          <div className={styles.summary}>
            <span className={styles.logo}>
              <CompanyAvatar name={vacancy.companyName || vacancy.title} logo={vacancy.companyLogo} size="lg" />
            </span>
            <div className={styles.headline}>
              <h1 className={styles.title}>{vacancy.title}</h1>
              <p className={styles.meta}>{meta}</p>
              <p className={hasSalary ? styles.salary : styles.noSalary}>{formatSalary(vacancy, t, lang)}</p>
              <ul className={styles.tags}>
                {experience && (
                  <li>
                    <Tag>{experience}</Tag>
                  </li>
                )}
                {vacancy.employmentType && (
                  <li>
                    <Tag>{vacancy.employmentType}</Tag>
                  </li>
                )}
                {vacancy.remote && (
                  <li>
                    <RemoteTag />
                  </li>
                )}
                <li className={styles.desktopOnly}>
                  <SourceBadge source={vacancy.source} />
                </li>
              </ul>
            </div>
            {actions}
          </div>
        </div>
      </section>

      <div className={styles.content}>
        <div className={styles.main}>
          <p className={styles.note}>
            <Info size={18} aria-hidden />
            <span>
              {publishedAt
                ? t('vacancy.sourceNote', { source, date: publishedAt })
                : t('vacancy.sourceNoteNoDate', { source })}
            </span>
          </p>

          {vacancy.skills.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('vacancy.skills')}</h2>
              <ul className={styles.skills}>
                {vacancy.skills.map((skill) => (
                  <li key={skill}>
                    <SkillChip>{skill}</SkillChip>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('vacancy.description')}</h2>
            {paragraphs.length > 0 ? (
              // Текст без HTML: абзацы — через пустую строку, внутри абзаца переносы сохраняем (docs/api.md)
              <div className={styles.description}>
                {paragraphs.map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
              </div>
            ) : (
              <p className={styles.muted}>{t('vacancy.noDescription', { source })}</p>
            )}
          </section>
        </div>

        {isDesktop && <SimilarVacancies vacancy={vacancy} />}
      </div>
    </div>
  )
}

function TrackButton({ state, onAdd, variant }: { state: TrackState; onAdd: () => void; variant: 'soft' | 'outline' }) {
  const { t } = useTranslation()
  if (state === 'added' || state === 'exists') {
    // Уже в трекере — кнопка ведёт в трекер
    return (
      <Button to={paths.tracker} variant={variant} fullWidth icon={<Check size={20} aria-hidden />}>
        {state === 'added' ? t('vacancy.inTracker') : t('vacancy.alreadyInTracker')}
      </Button>
    )
  }
  return (
    <Button
      variant={variant}
      fullWidth
      loading={state === 'adding'}
      icon={<Plus size={20} aria-hidden />}
      onClick={onAdd}
    >
      {t('vacancy.toTracker')}
    </Button>
  )
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
