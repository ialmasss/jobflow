import { useCallback, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Globe } from 'lucide-react'
import { LANGUAGES, LANGUAGE_SHORT, isLanguage, type Language } from '../../i18n'
import { OptionsMenu } from '../ui/OptionsMenu'
import styles from './LanguageMenu.module.css'

type Props = {
  size?: 'md' | 'lg' // md — шапка desktop (40 px, иконка 18); lg — верхняя строка S02/S03 на телефоне (44 px, иконка 20)
}

// Дизайн: «🌐 RU» в шапке и на экранах входа. По нажатию — меню из трёх языков
// (само меню в дизайне не нарисовано, взят стиль Select Menu — согласовано в F2).
export function LanguageMenu({ size = 'md' }: Props) {
  const { t, i18n } = useTranslation()
  const buttonId = useId()
  const [open, setOpen] = useState(false)
  const current: Language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ru'

  const close = useCallback(() => {
    setOpen(false)
    document.getElementById(buttonId)?.focus()
  }, [buttonId])

  return (
    <div className={styles.language}>
      <button
        id={buttonId}
        type="button"
        className={`${styles.button} ${size === 'lg' ? styles.lg : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('language.change')}: ${t(`language.${current}`)}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Globe size={size === 'lg' ? 20 : 18} aria-hidden />
        {LANGUAGE_SHORT[current]}
      </button>
      {open && (
        <OptionsMenu
          align="end"
          labelledBy={buttonId}
          value={current}
          options={LANGUAGES.map((lng) => ({ value: lng, label: t(`language.${lng}`), lang: lng }))}
          onClose={close}
          onSelect={(lng) => {
            void i18n.changeLanguage(lng)
            close()
          }}
        />
      )}
    </div>
  )
}
