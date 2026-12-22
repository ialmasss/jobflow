import { useEffect, useState } from 'react'
import type { CityCount } from '../../api/vacancies'
import { useTranslation } from 'react-i18next'
import { Checkbox } from '../../components/ui/Checkbox'
import { Switch } from '../../components/ui/Switch'
import { toLocale } from '../../lib/format'
import { CityChecklist } from './CityChecklist'
import { EXPERIENCES, SOURCES, SOURCE_NAMES, activeFilters, clearFilters, toggle, type VacancyFilters } from './filters'
import styles from './VacanciesPage.module.css'

type Props = {
  filters: VacancyFilters
  cities: CityCount[]
  onChange: (filters: VacancyFilters) => void
}

// Desktop: панель фильтров слева (S05 desktop → Filters Panel). Изменения применяются сразу.
// Городов и уровней опыта можно отметить несколько — подходит любой из них (B9).
export function FiltersPanel({ filters, cities, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const hasActive = activeFilters(filters, t, i18n.resolvedLanguage).length > 0
  const set = (patch: Partial<VacancyFilters>) => onChange({ ...filters, ...patch })


  return (
    <aside className={styles.panel} aria-labelledby="filters-title">
      <div className={styles.panelHead}>
        <h2 id="filters-title" className={styles.panelTitle}>
          {t('filters.title')}
        </h2>
        <button type="button" className={styles.linkButton} onClick={() => onChange(clearFilters(filters))} disabled={!hasActive}>
          {t('filters.reset')}
        </button>
      </div>

      <CityChecklist
        cities={cities}
        selected={filters.city}
        onToggle={(city) => set({ city: toggle(filters.city, city) })}
        groupClassName={styles.group}
        titleClassName={styles.groupTitle}
      />

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{t('filters.format')}</legend>
        <Switch label={t('filters.remoteOnly')} checked={filters.remote} onChange={(e) => set({ remote: e.target.checked })} />
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{t('filters.experience')}</legend>
        {EXPERIENCES.map((value) => (
          <Checkbox
            key={value}
            label={t(`vacancy.experience.${value}`)}
            checked={filters.experience.includes(value)}
            onChange={() => set({ experience: toggle(filters.experience, value) })}
          />
        ))}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{t('filters.salaryFrom')}</legend>
        <SalaryInput value={filters.salaryFrom} lang={i18n.resolvedLanguage} label={t('filters.salaryInput')} onCommit={(salaryFrom) => set({ salaryFrom })} />
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{t('filters.source')}</legend>
        {SOURCES.map((source) => {
          // Оба отмечены = без фильтра. Последнюю галочку снять нельзя: «ни одного источника» не бывает
          const checked = filters.source === null || filters.source === source
          const other = SOURCES.find((s) => s !== source)!
          return (
            <Checkbox
              key={source}
              label={SOURCE_NAMES[source]}
              checked={checked}
              disabled={filters.source === source}
              onChange={() => set({ source: checked ? other : null })}
            />
          )
        })}
      </fieldset>
    </aside>
  )
}

// Поле «Зарплата от ₸»: показывает число с пробелами (300 000), применяет по Enter, при уходе из поля
// или через секунду после ввода
function SalaryInput({
  value,
  lang,
  label,
  onCommit,
}: {
  value: number | null
  lang: string | undefined
  label: string
  onCommit: (value: number | null) => void
}) {
  const format = (n: number | null) => (n ? new Intl.NumberFormat(toLocale(lang)).format(n) : '')
  const [text, setText] = useState(format(value))
  const [prevValue, setPrevValue] = useState(value)

  // Фильтр сбросили снаружи (крестик на чипсе, «Сбросить») — обновляем поле
  if (value !== prevValue) {
    setPrevValue(value)
    setText(format(value))
  }

  const parsed = Number(text.replace(/\D/g, '')) || null

  useEffect(() => {
    if (parsed === value) return
    const timer = window.setTimeout(() => onCommit(parsed), 1000)
    return () => window.clearTimeout(timer)
  }, [parsed, value, onCommit])

  return (
    <label className={styles.salaryInput}>
      <span className="visually-hidden">{label}</span>
      <input
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(format(Number(e.target.value.replace(/\D/g, '').slice(0, 9)) || null))}
        onBlur={() => parsed !== value && onCommit(parsed)}
        onKeyDown={(e) => e.key === 'Enter' && parsed !== value && onCommit(parsed)}
      />
      <span aria-hidden>₸</span>
    </label>
  )
}
