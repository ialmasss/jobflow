import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'
import { useDialog } from './useDialog'
import styles from './Modal.module.css'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode // текст или форма
  footer?: ReactNode // кнопки внизу на сером фоне
  size?: 'md' | 'lg' // md — 560 px (вопросы), lg — 720 px (форма отклика S08 на компьютере)
  headerAction?: ReactNode // кнопка слева от крестика, например «Удалить»
}

// Дизайн: Modal — белое окно 560 px, заголовок и крестик, серый низ с кнопками справа.
export function Modal({ open, onClose, title, children, footer, size = 'md', headerAction }: Props) {
  const { t } = useTranslation()
  const titleId = useId()
  const dialog = useDialog(open, onClose)

  return (
    <dialog {...dialog} className={`${styles.modal} ${size === 'lg' ? styles.lg : ''}`} aria-labelledby={titleId}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {headerAction}
          <IconButton label={t('common.close')} onClick={onClose}>
            <X size={22} aria-hidden />
          </IconButton>
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </dialog>
  )
}
