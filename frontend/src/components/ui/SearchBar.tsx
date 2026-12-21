import type { InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import styles from './SearchBar.module.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

// Дизайн: Search Bar — 48 px, иконка лупы слева.
// Подпись для экранных дикторов — «Поиск вакансий», подсказка — из переводов.
export function SearchBar({ className, placeholder, ...rest }: Props) {
  const { t } = useTranslation()
  return (
    <div className={[styles.bar, className].filter(Boolean).join(' ')}>
      <Search size={20} className={styles.icon} aria-hidden />
      <input
        {...rest}
        type="search"
        className={styles.input}
        placeholder={placeholder ?? t('search.placeholder')}
        aria-label={rest['aria-label'] ?? t('search.label')}
      />
    </div>
  )
}
