import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Checkbox } from '../../components/ui/Checkbox'
import { Switch } from '../../components/ui/Switch'
import { toLocale } from '../../lib/format'
import { EXPERIENCES, SOURCES, SOURCE_NAMES, activeFilters, clearFilters, type VacancyFilters } from './filters'
import styles from './VacanciesPage.module.css'

type Props = {
  filters: VacancyFilters
  cities: string[]
  onChange: (filters: VacancyFilters) => void
}

const VISIBLE_CITIES = 5

// Desktop: панель фильтров слева (S05 desktop → Filters Panel). Изменения применяются сразу.
// Город и опыт — пока по одному значению: галочка как в дизайне, но новый выбор заменяет старый
// (API принимает одно значение; просьба бэкенду — docs/requests.md R2).
export function FiltersPanel({ filters, cities, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const [allCities, setAllCities] = useState(false)
  const hasActive = activeFilters(filters, t, i18n.resolvedLanguage).length > 0
  const set = (patch: Partial<VacancyFilters>) => onChange({ ...filters, ...patch })

  // Выбранный город всегда виден, даже если он не в первых пяти
  const shownCities = allCities ? [...cities] : cities.slice(0, VISIBLE_CITIES)
  if (filters.city && !shownCities.includes(filters.city)) shownCities.push(filters.city)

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

      {cities.length > 0 && (
        <fieldset className={styles.group}>
          <legend className={styles.groupTitle}>{t('filters.city')}</legend>
          {shownCities.map((city) => (
            <Checkbox
              key={city}
              label={city}
              checked={filters.city === city}
              onChange={() => set({ city: filters.city === city ? null : city })}
            />
          ))}
          {cities.length > VISIBLE_CITIES && (
            <button type="button" className={styles.linkButton} onClick={() => setAllCities((v) => !v)} aria-expanded={allCities}>
              {allCities ? t('filters.fewerCities') : t('filters.allCities')}
            </button>
          )}
        </fieldset>
      )}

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
            checked={filters.experience === value}
            onChange={() => set({ experience: filters.experience === value ? null : value })}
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
