import { useState } from 'react'
import { isHttpUrl } from '../../lib/format'
import styles from './CompanyAvatar.module.css'

// Квадрат с буквами компании: «Kaspi.kz» → K, «Halyk Bank» → HB (S06 desktop, карточки трекера S07).
// Если у вакансии есть логотип — показываем его; не загрузился — снова буквы.

const COLORS = ['red', 'yellow', 'blue', 'green', 'purple', 'orange', 'indigo'] as const

function initials(name: string): string {
  const words = name
    .split(/[\s\-–—_.,/()«»"]+/)
    .filter((w) => /\p{L}|\p{N}/u.test(w))
  if (words.length === 0) return '?'
  // «Kaspi.kz» — одно слово с точкой: берём одну букву
  const letters = words.length === 1 || name.includes('.') ? words[0].charAt(0) : words[0].charAt(0) + words[1].charAt(0)
  return letters.toUpperCase()
}

// Цвет зависит от названия: у одной компании он всегда один и тот же
function colorOf(name: string): (typeof COLORS)[number] {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return COLORS[hash % COLORS.length]
}

type Props = {
  name: string // компания (или должность, если компании нет)
  logo?: string | null
  size?: 'md' | 'lg' // md — 40 px (трекер), lg — 72 px (шапка вакансии)
}

export function CompanyAvatar({ name, logo, size = 'md' }: Props) {
  const [logoFailed, setLogoFailed] = useState(false)
  const className = `${styles.avatar} ${styles[size]}`
  if (isHttpUrl(logo) && !logoFailed) {
    return (
      <span className={`${className} ${styles.withLogo}`} aria-hidden>
        <img src={logo} alt="" loading="lazy" onError={() => setLogoFailed(true)} />
      </span>
    )
  }
  return (
    <span className={`${className} ${styles[colorOf(name)]}`} aria-hidden>
      {initials(name)}
    </span>
  )
}
