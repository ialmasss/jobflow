import { useId, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '../../lib/format'
import styles from './SalarySlider.module.css'

type Props = {
  value: number
  onChange: (value: number) => void
  max?: number
  step?: number
  currency?: string
}

// Дизайн: Salary Slider — «Зарплата от» и значение сверху, шкала 0 ₸ … 1 500 000+ ₸ снизу.
// Внутри — обычный <input type="range">: работает стрелками с клавиатуры.
export function SalarySlider({ value, onChange, max = 1_500_000, step = 50_000, currency = 'KZT' }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const lang = i18n.resolvedLanguage
  const percent = (value / max) * 100
  const maxLabel = t('filters.salaryMax', { amount: formatMoney(max, currency, lang) })
  const valueLabel = value >= max ? maxLabel : formatMoney(value, currency, lang)

  return (
    <div className={styles.slider}>
      <div className={styles.head}>
        <label htmlFor={id} className={styles.label}>
          {t('filters.salaryFrom')}
        </label>
        <output htmlFor={id} className={styles.value}>
          {valueLabel}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={valueLabel}
        className={styles.range}
        style={{ '--percent': `${percent}%` } as CSSProperties}
      />
      <div className={styles.scale} aria-hidden>
        <span>{formatMoney(0, currency, lang)}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  )
}
