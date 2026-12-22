import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../api/client'
import { DIRECTIONS, LEVELS, meApi, type Direction, type Profile } from '../../api/me'
import { useAuth } from '../../auth/authContext'
import { Button } from '../../components/ui/Button'
import { FilterChip } from '../../components/ui/Chip'
import { FormFrame } from '../../components/ui/FormFrame'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import { useToast } from '../../components/ui/toastContext'
import { useGoBack } from '../../hooks/useGoBack'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { paths } from '../../paths'
import {
  PROFILE_FIELD_ORDER,
  serverErrors,
  toBody,
  validate,
  valuesFrom,
  type ProfileErrors,
  type ProfileField,
  type ProfileValues,
} from './profileForm'
import { useProfileContext } from './profileContext'
import { SkillsInput } from './SkillsInput'
import styles from './ProfileEdit.module.css'

const FORM_ID = 'profile-form'
const NO_DIRECTION = '' // пункт «Не выбрано» в списке направлений

// S11 «Редактировать профиль» (PUT /api/me). Адрес /profile/edit, вложен в профиль.
// Профиль уже загружен страницей S11 — форма берёт его оттуда и не грузит заново.
export function ProfileEditPage() {
  const { profile } = useProfileContext()
  if (!profile) return null // S11 ещё грузит профиль и показывает загрузку
  return <ProfileForm profile={profile} />
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const goBack = useGoBack(paths.profile)
  const { onSaved } = useProfileContext()
  const { updateUsername } = useAuth()
  const isDesktop = useMediaQuery(DESKTOP)

  const [initial] = useState<ProfileValues>(() => valuesFrom(profile))
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [saving, setSaving] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const refs = useRef<Partial<Record<ProfileField, HTMLInputElement | null>>>({})

  useEffect(() => {
    document.title = `${t('profile.editTitle')} · ${t('app.name')}`
  }, [t])

  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  function set<K extends ProfileField>(field: K, value: ProfileValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  function showErrors(found: ProfileErrors) {
    setErrors(found)
    const first = PROFILE_FIELD_ORDER.find((f) => found[f])
    if (first) refs.current[first]?.focus()
  }

  function close() {
    if (dirty && !saving) setLeaveOpen(true)
    else goBack()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const found = validate(values, t)
    if (Object.values(found).some(Boolean)) return showErrors(found)
    setSaving(true)
    try {
      const saved = await meApi.update(toBody(values))
      onSaved(saved)
      updateUsername(saved.username) // новое имя — сразу в шапке
      toast.show({ kind: 'success', text: t('profile.saved') })
      navigate(paths.profile, { replace: true })
    } catch (error) {
      setSaving(false)
      const fields = error instanceof ApiError ? serverErrors(error.fieldErrors, t) : {}
      if (error instanceof ApiError && error.status === 400 && Object.keys(fields).length > 0) showErrors(fields)
      else if (!(error instanceof ApiError && error.status === 401)) {
        // 401 — токен истёк, RequireAuth сам отправит на вход
        const network = error instanceof ApiError && error.isNetwork
        toast.show({ kind: 'error', text: network ? t('common.networkError') : t('tracker.saveFailed') })
      }
    }
  }

  const footer = isDesktop ? (
    <>
      <Button variant="outline" onClick={close} disabled={saving}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" form={FORM_ID} loading={saving}>
        {t('profile.save')}
      </Button>
    </>
  ) : (
    <Button type="submit" form={FORM_ID} loading={saving} fullWidth>
      {t('profile.save')}
    </Button>
  )

  return (
    <>
      <FormFrame title={t('profile.editTitle')} onClose={close} footer={footer}>
        <form id={FORM_ID} className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          <TextField
            ref={(el) => {
              refs.current.username = el
            }}
            label={`${t('profile.name')} *`}
            value={values.username}
            onChange={(e) => set('username', e.target.value)}
            error={errors.username}
            maxLength={100}
            autoComplete="name"
          />

          <Select
            label={t('profile.direction')}
            options={[
              { value: NO_DIRECTION, label: t('profile.directionNone') },
              ...DIRECTIONS.map((d) => ({ value: d, label: t(`profile.directions.${d}`) })),
            ]}
            value={values.direction ?? NO_DIRECTION}
            onChange={(d) => set('direction', d === NO_DIRECTION ? null : (d as Direction))}
          />

          {/* Уровень — чипсы, выбрать можно один; повторное нажатие снимает выбор */}
          <div className={styles.group} role="radiogroup" aria-labelledby="level-label">
            <span id="level-label" className={styles.label}>
              {t('profile.level')}
            </span>
            <div className={styles.levels}>
              {LEVELS.map((level) => (
                <FilterChip
                  key={level}
                  role="radio"
                  aria-pressed={undefined}
                  aria-checked={values.level === level}
                  selected={values.level === level}
                  onClick={() => set('level', values.level === level ? null : level)}
                >
                  {t(`profile.levels.${level}`)}
                </FilterChip>
              ))}
            </div>
          </div>

          <TextField
            ref={(el) => {
              refs.current.city = el
            }}
            label={t('profile.city')}
            placeholder={t('profile.cityPlaceholder')}
            value={values.city}
            onChange={(e) => set('city', e.target.value)}
            error={errors.city}
            maxLength={100}
            autoComplete="address-level2"
          />

          <SkillsInput
            ref={(el) => {
              refs.current.skills = el
            }}
            label={t('profile.skills')}
            value={values.skills}
            onChange={(skills) => set('skills', skills)}
            error={errors.skills}
          />

          <div className={styles.pair}>
            <TextField
              ref={(el) => {
                refs.current.githubUrl = el
              }}
              label={t('profile.github')}
              placeholder={t('profile.githubPlaceholder')}
              type="url"
              inputMode="url"
              value={values.githubUrl}
              onChange={(e) => set('githubUrl', e.target.value)}
              error={errors.githubUrl}
              maxLength={500}
            />
            <TextField
              ref={(el) => {
                refs.current.linkedinUrl = el
              }}
              label={t('profile.linkedin')}
              placeholder={t('profile.linkedinPlaceholder')}
              type="url"
              inputMode="url"
              value={values.linkedinUrl}
              onChange={(e) => set('linkedinUrl', e.target.value)}
              error={errors.linkedinUrl}
              maxLength={500}
            />
          </div>
        </form>
      </FormFrame>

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
        {t('profile.leaveText')}
      </Modal>
    </>
  )
}
