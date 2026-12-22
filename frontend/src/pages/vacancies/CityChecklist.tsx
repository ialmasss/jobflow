import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CityCount } from '../../api/vacancies'
import { Checkbox } from '../../components/ui/Checkbox'
import { toLocale } from '../../lib/format'
import styles from './VacanciesPage.module.css'

type Props = {
  cities: CityCount[] // из GET /api/vacancies/cities/counts, крупные города первыми
  selected: string[]
  onToggle: (city: string) => void
  titleClassName: string // заголовок группы: на desktop и в нижней панели разный
  groupClassName: string
}

const VISIBLE_CITIES = 5

// Города галочками, можно выбрать несколько. Справа — сколько всего вакансий в городе
// (число от сервера не зависит от других фильтров — так описано в docs/api.md).
// Первые 5 городов, остальные — по «Все города». Выбранный город виден всегда.
export function CityChecklist({ cities, selected, onToggle, titleClassName, groupClassName }: Props) {
  const { t, i18n } = useTranslation()
  const [all, setAll] = useState(false)
  if (cities.length === 0) return null

  const number = new Intl.NumberFormat(toLocale(i18n.resolvedLanguage))
  const shown = all ? cities : cities.slice(0, VISIBLE_CITIES)
  const hiddenSelected = all ? [] : cities.slice(VISIBLE_CITIES).filter((c) => selected.includes(c.city))

  return (
    <fieldset className={groupClassName}>
      <legend className={titleClassName}>{t('filters.city')}</legend>
      {[...shown, ...hiddenSelected].map(({ city, count }) => (
        <Checkbox
          key={city}
          label={city}
          count={number.format(count)}
          checked={selected.includes(city)}
          onChange={() => onToggle(city)}
        />
      ))}
      {cities.length > VISIBLE_CITIES && (
        <button type="button" className={styles.linkButton} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? t('filters.fewerCities') : t('filters.allCities')}
        </button>
      )}
    </fieldset>
  )
}
