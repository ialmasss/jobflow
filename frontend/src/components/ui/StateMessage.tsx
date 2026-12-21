import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { SearchX, WifiOff } from 'lucide-react'
import { Button } from './Button'
import styles from './StateMessage.module.css'

type Props = {
  kind: 'empty' | 'error'
  title?: string // по умолчанию — «Ничего не нашли» / «Не удалось загрузить»
  text?: string
  icon?: ReactNode
  actionLabel?: string // по умолчанию — «Сбросить фильтры» / «Повторить»
  onAction?: () => void // нет обработчика — нет кнопки
}

// Дизайн: State Message empty / error — пустой список или ошибка загрузки.
// Для пустого кнопка с обводкой, для ошибки — главная синяя.
export function StateMessage({ kind, title, text, icon, actionLabel, onAction }: Props) {
  const { t } = useTranslation()
  const isError = kind === 'error'
  return (
    <div className={styles.state} role={isError ? 'alert' : 'status'}>
      <span className={`${styles.circle} ${isError ? styles.errorCircle : ''}`} aria-hidden>
        {icon ?? (isError ? <WifiOff size={28} /> : <SearchX size={28} />)}
      </span>
      <h3 className={styles.title}>{title ?? (isError ? t('state.errorTitle') : t('state.emptyTitle'))}</h3>
      <p className={styles.text}>{text ?? (isError ? t('state.errorText') : t('state.emptyText'))}</p>
      {onAction && (
        <Button variant={isError ? 'primary' : 'outline'} onClick={onAction} className={styles.button}>
          {actionLabel ?? (isError ? t('common.retry') : t('state.resetFilters'))}
        </Button>
      )}
    </div>
  )
}
