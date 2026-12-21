import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './IconButton.module.css'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  label: string // обязательно: у кнопки без текста подпись читает экранный диктор
  children: ReactNode // сама иконка
}

// Дизайн: Button icon — 44 × 44, иконка 22 px; hover — серый фон.
export function IconButton({ label, children, className, type = 'button', ...rest }: Props) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      className={[styles.iconButton, className].filter(Boolean).join(' ')}
    >
      {children}
    </button>
  )
}
