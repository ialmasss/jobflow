import { useTranslation } from 'react-i18next'
import { LoaderCircle } from 'lucide-react'
import styles from './ShowMore.module.css'

type Props = {
  state: 'button' | 'loading' | 'end'
  onClick: () => void
  label?: string // по умолчанию «Показать ещё»; на S05 — «Показать ещё 20»
  endText?: string // по умолчанию «Это все вакансии»
  variant?: 'outline' | 'text' // outline — desktop и дизайн-система; text — S05 mobile
}

// Дизайн: Show More — кнопка «Показать ещё» / «Загружаем…» / «Это все вакансии».
export function ShowMore({ state, onClick, label, endText, variant = 'outline' }: Props) {
  const { t } = useTranslation()
  if (state === 'button') {
    return (
      <button type="button" className={`${styles.showMore} ${styles[variant]}`} onClick={onClick}>
        {label ?? t('common.showMore')}
      </button>
    )
  }
  return (
    <p className={styles.showMore} role="status">
      {state === 'loading' ? (
        <>
          <LoaderCircle size={18} className="spin" aria-hidden />
          {t('common.loading')}
        </>
      ) : (
        (endText ?? t('vacancy.allLoaded'))
      )}
    </p>
  )
}
