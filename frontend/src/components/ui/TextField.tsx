import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import styles from './TextField.module.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  ref?: Ref<HTMLInputElement> // чтобы форма могла поставить фокус в поле с ошибкой
  label: string
  error?: string // текст ошибки под полем; если есть — красная рамка
  hint?: string // серая подсказка под полем (например «Минимум 8 символов»); ошибка её заменяет
  invalid?: boolean // красная рамка без текста (например, оба поля при 401 на входе)
  end?: ReactNode // иконка или кнопка справа внутри поля (например «открыть ссылку ↗»)
}

// Дизайн: Field — default / focus / error / disabled. Подпись над полем, поле 48 px.
// Для type="password" справа кнопка-«глаз»: показать / скрыть пароль.
export function TextField({ label, error, hint, invalid, end, type = 'text', className, ...rest }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPassword = type === 'password'
  const hasError = Boolean(error) || invalid

  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.box} data-invalid={hasError || undefined} data-disabled={rest.disabled || undefined}>
        <input
          {...rest}
          id={id}
          type={isPassword && passwordVisible ? 'text' : type}
          className={styles.input}
          aria-invalid={hasError || undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className={styles.eye}
            onClick={() => setPasswordVisible((v) => !v)}
            aria-label={passwordVisible ? t('auth.hidePassword') : t('auth.showPassword')}
            aria-pressed={passwordVisible}
            disabled={rest.disabled}
          >
            {passwordVisible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        )}
        {end && <span className={styles.end}>{end}</span>}
      </div>
      {error ? (
        <p id={errorId} className={styles.error}>
          <CircleAlert size={16} aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  ref?: Ref<HTMLTextAreaElement>
  label: string
  error?: string
  counter?: string // «85 / 2000» справа под полем
}

// Многострочное поле (заметки в S08). Те же подпись, рамка и ошибка, что у TextField.
export function TextArea({ label, error, counter, className, ...rest }: TextAreaProps) {
  const id = useId()
  const errorId = `${id}-error`
  const counterId = `${id}-counter`
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={`${styles.box} ${styles.areaBox}`} data-invalid={error ? true : undefined}>
        <textarea
          {...rest}
          id={id}
          className={`${styles.input} ${styles.area}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error && errorId, counter && counterId].filter(Boolean).join(' ') || undefined}
        />
      </div>
      <div className={styles.under}>
        {error && (
          <p id={errorId} className={styles.error}>
            <CircleAlert size={16} aria-hidden />
            {error}
          </p>
        )}
        {counter && (
          <p id={counterId} className={styles.counter}>
            {counter}
          </p>
        )}
      </div>
    </div>
  )
}
