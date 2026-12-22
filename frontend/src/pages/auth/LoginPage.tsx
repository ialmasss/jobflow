import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/authContext'
import { NEXT_PARAM, safeNext, withNext } from '../../auth/returnTo'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { useToast } from '../../components/ui/toastContext'
import { paths } from '../../paths'
import { AuthLayout } from './AuthLayout'
import { checkEmail, type AuthErrorKey } from './validation'
import styles from './authForm.module.css'

type Errors = { email?: AuthErrorKey; password?: AuthErrorKey }

// S03 Вход. Поведение — по заметкам в дизайне («S03 Заметки для фронтенда»).
export function LoginPage() {
  const { t } = useTranslation()
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const next = safeNext(params.get(NEXT_PARAM))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [wrongCredentials, setWrongCredentials] = useState(false) // 401: обе рамки красные
  const [submitting, setSubmitting] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Уже вошёл (например, вернулся «назад» на эту страницу) — сразу дальше
  if (user && !submitting) return <Navigate to={next ?? paths.home} replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return // повторное нажатие не срабатывает

    const found: Errors = {}
    const emailError = checkEmail(email)
    if (emailError) found.email = emailError
    if (!password) found.password = 'passwordRequired'
    setErrors(found)
    setWrongCredentials(false)
    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    setSubmitting(true)
    try {
      // Пробелы по краям убираем (их часто добавляет автозаполнение телефона)
      await login({ email: email.trim(), password })
      navigate(next ?? paths.home, { replace: true }) // flow F1: туда, откуда пришёл
    } catch (error) {
      setSubmitting(false)
      if (error instanceof ApiError && error.status === 401) {
        setWrongCredentials(true)
        passwordRef.current?.focus()
      } else if (error instanceof ApiError && error.status === 400) {
        // Ошибки полей с сервера: текст не показываем, только наш перевод по имени поля
        setErrors({
          email: error.hasField('email') ? 'emailInvalid' : undefined,
          password: error.hasField('password') ? 'passwordRequired' : undefined,
        })
      } else {
        toast.show({
          kind: 'error',
          text: error instanceof ApiError && error.isNetwork ? t('common.networkError') : t('common.serverError'),
        })
      }
    }
  }

  // Ошибка поля исчезает, когда пользователь начинает печатать
  function onEmailChange(value: string) {
    setEmail(value)
    setErrors((e) => ({ ...e, email: undefined }))
    setWrongCredentials(false)
  }

  function onPasswordChange(value: string) {
    setPassword(value)
    setErrors((e) => ({ ...e, password: undefined }))
    setWrongCredentials(false)
  }

  return (
    <AuthLayout title={t('auth.loginTitle')}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.fields}>
          <TextField
            ref={emailRef}
            label={t('auth.email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            error={errors.email && t(`auth.errors.${errors.email}`)}
            invalid={wrongCredentials}
            disabled={submitting}
          />
          <TextField
            ref={passwordRef}
            label={t('auth.password')}
            type="password"
            autoComplete="current-password"
            placeholder={t('auth.passwordPlaceholder')}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            error={
              wrongCredentials ? t('auth.invalidCredentials') : errors.password && t(`auth.errors.${errors.password}`)
            }
            disabled={submitting}
          />
          {/* «Забыли пароль?» — P2, в MVP скрыто (заметки к S03) */}
        </div>
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? t('auth.loggingIn') : t('auth.login')}
        </Button>
        <div className={styles.divider}>{t('auth.or')}</div>
        <Button variant="outline" fullWidth to={withNext(paths.register, next)}>
          {t('auth.createAccount')}
        </Button>
      </form>
    </AuthLayout>
  )
}

// Чтобы ссылка «Уже есть аккаунт? Войти» на S02 сохраняла адрес возврата
export function LoginLink({ next, children }: { next: string | null; children: string }) {
  return <Link to={withNext(paths.login, next)}>{children}</Link>
}
