import { useId, type ReactNode } from 'react'
import { useDialog } from './useDialog'
import styles from './BottomSheet.module.css'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  headerAction?: ReactNode // справа от заголовка, например текстовая кнопка «Сбросить»
  children: ReactNode
  footer?: ReactNode // закреплён внизу, например «Показать 128 вакансий»
}

// Дизайн: Bottom Sheet — панель, выезжающая снизу (фильтры S05 на телефоне).
// Закрывается по Esc и по нажатию на затемнённый фон.
export function BottomSheet({ open, onClose, title, headerAction, children, footer }: Props) {
  const titleId = useId()
  const dialog = useDialog(open, onClose)

  return (
    <dialog {...dialog} className={styles.sheet} aria-labelledby={titleId}>
      <div className={styles.inner}>
        <div className={styles.grabber} aria-hidden />
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {headerAction}
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </dialog>
  )
}
