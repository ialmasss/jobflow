import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/authContext'
import { NEXT_PARAM, safeNext } from '../../auth/returnTo'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { useToast } from '../../components/ui/toastContext'
import { paths } from '../../paths'
import { AuthLayout } from './AuthLayout'
import { LoginLink } from './LoginPage'
import { checkEmail, checkName, checkNewPassword, type AuthErrorKey } from './validation'
import styles from './authForm.module.css'

type Field = 'name' | 'email' | 'password'
type Errors = Partial<Record<Field, AuthErrorKey>>

// S02 Регистрация. Ошибки: email занят (409), слабый пароль; остальные проверки — как на сервере.
export function RegisterPage() {
  const { t } = useTranslation()
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const next = safeNext(params.get(NEXT_PARAM))

  const [values, setValues] = useState<Record<Field, string>>({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const refs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }

  if (user && !submitting) return <Navigate to={next ?? paths.home} replace />

  // Фокус на первое поле с ошибкой — удобно с клавиатуры и экранным диктором
  function showErrors(found: Errors) {
    setErrors(found)
    const first = (['name', 'email', 'password'] as const).find((f) => found[f])
    if (first) refs[first].current?.focus()
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return

    const found: Errors = {}
    const nameError = checkName(values.name)
    const emailError = checkEmail(values.email)
    const passwordError = checkNewPassword(values.password)
    if (nameError) found.name = nameError
    if (emailError) found.email = emailError
    if (passwordError) found.password = passwordError
    showErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      await register({ username: values.name.trim(), email: values.email.trim(), password: values.password })
      // После регистрации по flow F1 будет онбординг S04 (P1); пока — сразу туда, откуда пришёл
      navigate(next ?? paths.home, { replace: true })
    } catch (error) {
      setSubmitting(false)
      if (error instanceof ApiError && error.status === 409) {
        showErrors({ email: 'emailTaken' })
      } else if (error instanceof ApiError && error.status === 400 && Object.keys(error.fieldErrors).length > 0) {
        showErrors({
          name: error.hasField('username') ? 'nameInvalid' : undefined,
          email: error.hasField('email') ? 'emailInvalid' : undefined,
          password: error.hasField('password') ? 'passwordInvalid' : undefined,
        })
      } else {
        toast.show({
          kind: 'error',
          text: error instanceof ApiError && error.isNetwork ? t('common.networkError') : t('common.serverError'),
        })
      }
    }
  }

  function onChange(field: Field, value: string) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  const errorText = (field: Field) => errors[field] && t(`auth.errors.${errors[field]}`)

  return (
    <AuthLayout title={t('auth.registerTitle')}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.fields}>
          <TextField
            ref={refs.name}
            label={t('auth.name')}
            autoComplete="name"
            maxLength={100}
            value={values.name}
            onChange={(e) => onChange('name', e.target.value)}
            error={errorText('name')}
            disabled={submitting}
          />
          <TextField
            ref={refs.email}
            label={t('auth.email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('auth.emailPlaceholder')}
            value={values.email}
            onChange={(e) => onChange('email', e.target.value)}
            error={errorText('email')}
            disabled={submitting}
          />
          <TextField
            ref={refs.password}
            label={t('auth.password')}
            type="password"
            autoComplete="new-password"
            placeholder={t('auth.newPasswordPlaceholder')}
            hint={t('auth.passwordHint')}
            value={values.password}
            onChange={(e) => onChange('password', e.target.value)}
            error={errorText('password')}
            disabled={submitting}
          />
        </div>
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? t('auth.registering') : t('auth.register')}
        </Button>
        <p className={styles.switch}>
          {t('auth.haveAccount')} <LoginLink next={next}>{t('auth.login')}</LoginLink>
        </p>
      </form>
    </AuthLayout>
  )
}
