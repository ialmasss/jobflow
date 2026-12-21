import type { InputHTMLAttributes, ReactNode } from 'react'
import styles from './Switch.module.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode // подпись слева, переключатель справа (как «Только удалённо» в фильтрах)
}

// Дизайн: Switch off / on — 44 × 26. Это чекбокс с role="switch".
export function Switch({ label, className, ...rest }: Props) {
  return (
    <label className={[styles.row, className].filter(Boolean).join(' ')}>
      <span className={styles.label}>{label}</span>
      <input {...rest} type="checkbox" role="switch" className={styles.input} />
      <span className={styles.track} aria-hidden>
        <span className={styles.knob} />
      </span>
    </label>
  )
}
