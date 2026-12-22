import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2, X } from 'lucide-react'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { IconButton } from './IconButton'
import { Modal } from './Modal'
import styles from './FormFrame.module.css'

type Props = {
  title: string
  onClose: () => void // ✕, Esc, клик по фону
  onDelete?: () => void // есть — справа корзина (например, редактирование отклика)
  footer?: ReactNode // кнопки «Сохранить» / «Отмена»
  children: ReactNode
}

// Оболочка формы (S08 отклик, S11 профиль):
// телефон — весь экран: ✕, заголовок, корзина; кнопка «Сохранить» прилипает к низу;
// компьютер — модальное окно 720 px.
export function FormFrame({ title, onClose, onDelete, footer, children }: Props) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP)
  const deleteButton = onDelete && (
    <IconButton label={t('common.delete')} onClick={onDelete} className={styles.trash}>
      <Trash2 size={22} aria-hidden />
    </IconButton>
  )

  if (isDesktop) {
    return (
      <Modal open onClose={onClose} title={title} size="lg" headerAction={deleteButton} footer={footer}>
        <div className={styles.modalBody}>{children}</div>
      </Modal>
    )
  }
  return (
    <div className={styles.screen}>
      <header className={styles.topBar}>
        <IconButton label={t('common.close')} onClick={onClose}>
          <X size={24} aria-hidden />
        </IconButton>
        <h1 className={styles.title}>{title}</h1>
        {deleteButton ?? <span className={styles.spacer} />}
      </header>
      <div className={styles.content}>{children}</div>
      {footer && <footer className={styles.bottom}>{footer}</footer>}
    </div>
  )
}
