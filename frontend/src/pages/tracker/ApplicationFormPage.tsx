import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ExternalLink, Trash2, X } from 'lucide-react'
import { APPLICATION_STATUSES, applicationsApi } from '../../api/applications'
import { ApiError, isAbortError } from '../../api/client'
import type { Application } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { IconButton } from '../../components/ui/IconButton'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { SkeletonBar } from '../../components/ui/Skeleton'
import { StateMessage } from '../../components/ui/StateMessage'
import { TextArea, TextField } from '../../components/ui/TextField'
import { useToast } from '../../components/ui/toastContext'
import { useGoBack } from '../../hooks/useGoBack'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { isHttpUrl } from '../../lib/format'
import { paths } from '../../paths'
import {
  FIELD_ORDER,
  NOTES_MAX,
  emptyValues,
  normalizeUrl,
  serverFieldErrors,
  toBody,
  validate,
  valuesFrom,
  type Field,
  type FormErrors,
  type FormValues,
} from './applicationForm'
import { DeleteApplicationModal } from './DeleteApplicationModal'
import { useTrackerContext } from './trackerContext'
import styles from './ApplicationForm.module.css'

const FORM_ID = 'application-form'

type LoadState = { status: 'loading' } | { status: 'ready'; app: Application } | { status: 'notFound' } | { status: 'error' }

// S08 — создание (/tracker/new) и редактирование (/tracker/:id/edit) отклика. 🔒 Нужен вход.
// Вложенный маршрут трекера S07: телефон — весь экран, компьютер — окно 720 px поверх канбана.
export function ApplicationFormPage() {
  const { id } = useParams()
  return <ApplicationForm key={id ?? 'new'} id={id ?? null} />
}

function ApplicationForm({ id }: { id: string | null }) {
  const { t } = useTranslation()
  const goBack = useGoBack(paths.tracker)
  const validId = id === null || /^\d+$/.test(id)
  const [state, setState] = useState<LoadState>(validId ? { status: 'loading' } : { status: 'notFound' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (id === null || !validId) return
    const controller = new AbortController()
    applicationsApi
      .get(id, controller.signal)
      .then((app) => setState({ status: 'ready', app }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        const gone = error instanceof ApiError && (error.status === 404 || error.status === 400)
        setState({ status: gone ? 'notFound' : 'error' })
      })
    return () => controller.abort()
  }, [id, validId, attempt])

  const title = id === null ? t('applicationForm.titleNew') : t('applicationForm.titleEdit')
  useEffect(() => {
    document.title = `${title} · ${t('app.name')}`
  }, [title, t])

  // Новый отклик — форма сразу; редактирование — после загрузки
  if (id === null) return <FormScreen app={null} title={title} />
  if (state.status === 'ready') return <FormScreen app={state.app} title={title} />

  let body: ReactNode
  if (state.status === 'notFound') {
    body = (
      <StateMessage
        kind="empty"
        title={t('applicationForm.notFoundTitle')}
        text={t('applicationForm.notFoundText')}
        actionLabel={t('applicationForm.toTracker')}
        onAction={goBack}
      />
    )
  } else if (state.status === 'error') {
    body = (
      <StateMessage
        kind="error"
        title={t('applicationForm.loadError')}
        onAction={() => {
          setState({ status: 'loading' })
          setAttempt((n) => n + 1)
        }}
      />
    )
  } else {
    body = (
      <div className={styles.skeleton} aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.skeletonField} aria-hidden>
            <SkeletonBar width={120} height={14} />
            <SkeletonBar width="100%" height={48} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <Frame title={title} onClose={goBack}>
      {body}
    </Frame>
  )
}

type FrameProps = {
  title: string
  onClose: () => void
  onDelete?: () => void // есть — показываем корзину (только редактирование)
  footer?: ReactNode
  children: ReactNode
}

// Оболочка формы: на телефоне — экран с ✕ / заголовком / корзиной и кнопкой внизу,
// на компьютере — модальное окно (Esc и клик по фону = ✕).
function Frame({ title, onClose, onDelete, footer, children }: FrameProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP)
  const deleteButton = onDelete && (
    <IconButton label={t('common.delete')} onClick={onDelete} className={styles.trash}>
      <Trash2 size={22} aria-hidden />
    </IconButton>
  )

  if (isDesktop) {
    return (
      <Modal open onClose={onClose} title={title} size="lg" headerAction={deleteButton} footer={footer}>
        <div className={styles.modalBody}>{children}</div>
      </Modal>
    )
  }
  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <IconButton label={t('common.close')} onClick={onClose}>
          <X size={24} aria-hidden />
        </IconButton>
        <h1 className={styles.title}>{title}</h1>
        {deleteButton ?? <span className={styles.spacer} />}
      </header>
      <div className={styles.content}>{children}</div>
      {footer && <footer className={styles.bottom}>{footer}</footer>}
    </div>
  )
}

function FormScreen({ app, title }: { app: Application | null; title: string }) {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const goBack = useGoBack(paths.tracker)
  const tracker = useTrackerContext()
  const isDesktop = useMediaQuery(DESKTOP)
  const isEdit = app !== null
  const fromVacancy = app?.vacancyId != null // у отклика из вакансии компания необязательна

  const [initial] = useState<FormValues>(() => (app ? valuesFrom(app) : emptyValues()))
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [deleteApp, setDeleteApp] = useState<Application | null>(null)
  const refs = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({})

  const dirty = (Object.keys(values) as Field[]).some((key) => values[key] !== initial[key])

  function set<K extends Field>(field: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }))
    // Ошибку под полем убираем, как только человек начал исправлять
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  function focusFirst(found: FormErrors) {
    const first = FIELD_ORDER.find((f) => found[f])
    if (first) refs.current[first]?.focus()
  }

  // ✕ / «Отмена» / Esc: есть несохранённые изменения — сначала спросить
  function close() {
    if (dirty && !saving) setLeaveOpen(true)
    else goBack()
  }

  // После сохранения или удаления — в трекер, на вкладку со статусом отклика.
  // replace: кнопка «назад» не вернёт в уже закрытую форму.
  function toTracker(tab: string) {
    navigate(`${paths.tracker}?tab=${tab}`, { replace: true })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const found = validate(values, fromVacancy, t)
    if (Object.values(found).some(Boolean)) {
      setErrors(found)
      focusFirst(found)
      return
    }
    setSaving(true)
    try {
      const body = toBody(values)
      const saved = app ? await applicationsApi.update(app.id, body) : await applicationsApi.create(body)
      tracker.onSaved(saved)
      toast.show({ kind: 'success', text: isEdit ? t('applicationForm.saved') : t('applicationForm.created') })
      toTracker(saved.status)
    } catch (error) {
      setSaving(false)
      if (!(error instanceof ApiError)) {
        toast.show({ kind: 'error', text: t('tracker.saveFailed') })
        return
      }
      const fields = serverFieldErrors(error.fieldErrors, values, t)
      if (error.status === 400 && Object.keys(fields).length > 0) {
        setErrors(fields)
        focusFirst(fields)
      } else if (error.status === 404 && app) {
        // Отклик удалили в другой вкладке
        tracker.onDeleted(app)
        toast.show({ kind: 'error', text: t('applicationForm.notFoundTitle') })
        toTracker(app.status)
      } else if (error.status !== 401) {
        // 401 — токен истёк: client.ts удалил его, RequireAuth сам отправит на вход
        toast.show({ kind: 'error', text: error.isNetwork ? t('common.networkError') : t('tracker.saveFailed') })
      }
    }
  }

  async function confirmDelete(target: Application) {
    try {
      await applicationsApi.remove(target.id)
    } catch (error) {
      // 404 — уже удалён: для человека результат тот же
      if (!(error instanceof ApiError && error.status === 404)) {
        toast.show({ kind: 'error', text: t('tracker.deleteFailed') })
        return
      }
    }
    setDeleteApp(null)
    tracker.onDeleted(target)
    toast.show({ kind: 'success', text: t('tracker.deleted') })
    toTracker(target.status)
  }

  const required = (label: string) => `${label} *`
  const link = normalizeUrl(values.jobUrl)
  const saveLabel = isEdit ? t('applicationForm.saveChanges') : t('applicationForm.save')

  const footer = isDesktop ? (
    <>
      <Button variant="outline" onClick={close} disabled={saving}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" form={FORM_ID} loading={saving}>
        {saveLabel}
      </Button>
    </>
  ) : (
    <Button type="submit" form={FORM_ID} loading={saving} fullWidth>
      {saveLabel}
    </Button>
  )

  return (
    <>
      <Frame title={title} onClose={close} onDelete={app ? () => setDeleteApp(app) : undefined} footer={footer}>
        <form id={FORM_ID} className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          <p className={styles.requiredNote}>{t('applicationForm.required')}</p>

          <div className={styles.pair}>
            <TextField
              ref={(el) => {
                refs.current.companyName = el
              }}
              label={fromVacancy ? t('applicationForm.company') : required(t('applicationForm.company'))}
              placeholder={fromVacancy ? t('vacancy.noCompany') : t('applicationForm.companyPlaceholder')}
              value={values.companyName}
              onChange={(e) => set('companyName', e.target.value)}
              error={errors.companyName}
              maxLength={255}
              autoComplete="organization"
              autoFocus={!isEdit}
            />
            <TextField
              ref={(el) => {
                refs.current.jobTitle = el
              }}
              label={required(t('applicationForm.jobTitle'))}
              placeholder={t('applicationForm.jobTitlePlaceholder')}
              value={values.jobTitle}
              onChange={(e) => set('jobTitle', e.target.value)}
              error={errors.jobTitle}
              maxLength={500}
              autoComplete="organization-title"
            />
          </div>

          <TextField
            ref={(el) => {
              refs.current.jobUrl = el
            }}
            label={t('applicationForm.jobUrl')}
            placeholder={t('applicationForm.jobUrlPlaceholder')}
            type="url"
            inputMode="url"
            value={values.jobUrl}
            onChange={(e) => set('jobUrl', e.target.value)}
            error={errors.jobUrl}
            maxLength={1000}
            // ↗ только для http(s)-ссылок (BUG-007)
            end={
              isHttpUrl(link) && (
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.openLink}
                  aria-label={t('applicationForm.openLink')}
                  title={t('applicationForm.openLink')}
                >
                  <ExternalLink size={20} aria-hidden />
                </a>
              )
            }
          />

          <div className={styles.triple}>
            <div className={styles.status}>
              <Select
                label={t('applicationForm.status')}
                options={APPLICATION_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
                value={values.status}
                onChange={(s) => set('status', s)}
              />
            </div>
            <TextField
              ref={(el) => {
                refs.current.appliedDate = el
              }}
              label={required(t('applicationForm.appliedDate'))}
              type="date"
              value={values.appliedDate}
              onChange={(e) => set('appliedDate', e.target.value)}
              error={errors.appliedDate}
              max="2100-12-31"
            />
            <TextField
              ref={(el) => {
                refs.current.interviewDate = el
              }}
              label={t('applicationForm.interviewDate')}
              type="datetime-local"
              value={values.interviewDate}
              onChange={(e) => set('interviewDate', e.target.value)}
              error={errors.interviewDate}
              max="2100-12-31T23:59"
            />
          </div>

          <TextArea
            ref={(el) => {
              refs.current.notes = el
            }}
            label={t('applicationForm.notes')}
            placeholder={t('applicationForm.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
            error={errors.notes}
            maxLength={NOTES_MAX}
            counter={t('applicationForm.counter', { count: values.notes.length, max: NOTES_MAX })}
          />
        </form>
      </Frame>

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={t('applicationForm.leaveTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>
              {t('applicationForm.stay')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setLeaveOpen(false)
                goBack()
              }}
            >
              {t('applicationForm.leave')}
            </Button>
          </>
        }
      >
        {t('applicationForm.leaveText')}
      </Modal>

      <DeleteApplicationModal app={deleteApp} onClose={() => setDeleteApp(null)} onConfirm={confirmDelete} />
    </>
  )
}
