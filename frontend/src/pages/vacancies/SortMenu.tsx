import { useCallback, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownUp, ChevronDown } from 'lucide-react'
import { OptionsMenu } from '../../components/ui/OptionsMenu'
import type { SortKey } from './filters'
import styles from './VacanciesPage.module.css'

type Props = { value: SortKey; onChange: (sort: SortKey) => void }

// Desktop: кнопка «Сначала новые ⌄» с меню из двух вариантов (дизайн S05 desktop → Sort)
export function SortMenu({ value, onChange }: Props) {
  const { t } = useTranslation()
  const buttonId = useId()
  const [open, setOpen] = useState(false)
  const options = [
    { value: 'new' as const, label: t('vacancies.sortNew') },
    { value: 'salary' as const, label: t('vacancies.sortSalary') },
  ]

  const close = useCallback(() => {
    setOpen(false)
    document.getElementById(buttonId)?.focus()
  }, [buttonId])

  return (
    <div className={styles.sortAnchor}>
      <button
        id={buttonId}
        type="button"
        className={styles.sortButton}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('vacancies.sortLabel')}: ${options.find((o) => o.value === value)?.label}`}
        onClick={() => setOpen((o) => !o)}
      >
        {options.find((o) => o.value === value)?.label}
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <OptionsMenu
          align="end"
          labelledBy={buttonId}
          value={value}
          options={options}
          onClose={close}
          onSelect={(sort) => {
            onChange(sort)
            close()
          }}
        />
      )}
    </div>
  )
}

// Mobile: текстовая кнопка «⇅ Сначала новые» — нажатие переключает на «по зарплате» и обратно
export function SortToggle({ value, onChange }: Props) {
  const { t } = useTranslation()
  const label = value === 'new' ? t('vacancies.sortNew') : t('vacancies.sortSalary')
  return (
    <button
      type="button"
      className={styles.sortToggle}
      aria-label={`${t('vacancies.sortLabel')}: ${label}`}
      onClick={() => onChange(value === 'new' ? 'salary' : 'new')}
    >
      <ArrowDownUp size={16} aria-hidden />
      {label}
    </button>
  )
}
