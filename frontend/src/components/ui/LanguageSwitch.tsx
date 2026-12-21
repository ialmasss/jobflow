import { useTranslation } from 'react-i18next'
import { LANGUAGES, LANGUAGE_SHORT } from '../../i18n'
import styles from './LanguageSwitch.module.css'

// Дизайн: Language Switch — три сегмента KZ / RU / EN, выбранный — белый с тенью.
// Сразу меняет язык всего интерфейса.
export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <div className={styles.switch} role="group" aria-label={t('language.label')}>
      {LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          className={styles.option}
          aria-pressed={i18n.resolvedLanguage === lng}
          aria-label={t(`language.${lng}`)}
          onClick={() => void i18n.changeLanguage(lng)}
        >
          {LANGUAGE_SHORT[lng]}
        </button>
      ))}
    </div>
  )
}
