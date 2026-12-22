import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import styles from './Chip.module.css'

type FilterChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  selected?: boolean
  children: ReactNode
}

// Дизайн: Chip filter / filter-on — фильтр, который включают и выключают нажатием.
export function FilterChip({ selected = false, children, className, ...rest }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected} // можно заменить, например role="radio" + aria-checked (уровень в профиле)
      {...rest}
      className={[styles.chip, selected && styles.on, className].filter(Boolean).join(' ')}
    >
      {children}
    </button>
  )
}

type DropdownChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  active?: boolean // выбран хотя бы один вариант — чипс синий
  children: ReactNode
}

// Дизайн: Dropdown Chip default / active — чипс со стрелкой, открывает выбор (на S05 mobile).
export function DropdownChip({ active = false, children, className, ...rest }: DropdownChipProps) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      {...rest}
      className={[styles.chip, styles.dropdown, active && styles.on, className].filter(Boolean).join(' ')}
    >
      {children}
      <ChevronDown size={16} className={styles.chevron} aria-hidden />
    </button>
  )
}

// Дизайн: Chip skill — навык на карточке, не нажимается.
export function SkillChip({ children }: { children: ReactNode }) {
  return <span className={styles.skill}>{children}</span>
}
