import type { InputHTMLAttributes, ReactNode } from 'react'
import { Check } from 'lucide-react'
import styles from './Checkbox.module.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode
  count?: number | string // число справа серым (например, сколько вакансий в городе)
}

// Дизайн: Checkbox off / on / disabled. Внутри — настоящий <input type="checkbox">,
// поэтому работают клавиатура, экранные дикторы и формы.
export function Checkbox({ label, count, className, ...rest }: Props) {
  return (
    <label className={[styles.row, className].filter(Boolean).join(' ')} data-disabled={rest.disabled || undefined}>
      <input {...rest} type="checkbox" className={styles.input} />
      <span className={styles.box} aria-hidden>
        <Check size={14} strokeWidth={3} className={styles.check} />
      </span>
      <span className={styles.label}>{label}</span>
      {count !== undefined && <span className={styles.count}>{count}</span>}
    </label>
  )
}
