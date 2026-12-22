import { useId, useState, type KeyboardEvent, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleAlert, X } from 'lucide-react'
import { SKILLS_MAX, SKILL_LENGTH_MAX, addSkill } from './profileForm'
import styles from './ProfileEdit.module.css'

type Props = {
  ref?: Ref<HTMLInputElement>
  label: string
  value: string[]
  onChange: (skills: string[]) => void
  error?: string
}

// Навыки чипсами (дизайн S11 «редактирование»): пишем навык → Enter (или запятая) → чипс с ×.
// Backspace в пустом поле убирает последний чипс.
export function SkillsInput({ ref, label, value, onChange, error }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState('')
  const full = value.length >= SKILLS_MAX

  function commit() {
    if (!text.trim() || full) return
    onChange(addSkill(value, text))
    setText('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault() // Enter не отправляет всю форму
      commit()
    } else if (event.key === 'Backspace' && !text && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className={styles.skillsField}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.skillsBox} data-invalid={error ? true : undefined}>
        {value.length > 0 && (
          <ul className={styles.skillList}>
            {value.map((skill) => (
              <li key={skill} className={styles.skillChip}>
                {skill}
                <button
                  type="button"
                  className={styles.skillRemove}
                  aria-label={t('profile.removeSkill', { skill })}
                  onClick={() => onChange(value.filter((s) => s !== skill))}
                >
                  <X size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          ref={ref}
          id={id}
          className={styles.skillInput}
          value={text}
          maxLength={SKILL_LENGTH_MAX}
          placeholder={full ? '' : t('profile.skillsPlaceholder')}
          disabled={full}
          enterKeyHint="enter"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={commit} // ушли из поля с недописанным навыком — тоже добавляем
        />
      </div>
      {error ? (
        <p id={`${id}-hint`} className={styles.error}>
          <CircleAlert size={16} aria-hidden />
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className={styles.hint}>
          {t('profile.skillsHint', { max: SKILLS_MAX })}
        </p>
      )}
    </div>
  )
}
