import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark } from 'lucide-react'
import type { Vacancy } from '../../api/types'
import { formatSalary, formatTimeAgo, formatVacancyMeta } from '../../lib/format'
import { paths } from '../../paths'
import { SourceBadge } from './Badge'
import { SkillChip } from './Chip'
import styles from './VacancyCard.module.css'

type Props = {
  vacancy: Vacancy
  saved?: boolean
  onToggleSave?: (vacancy: Vacancy) => void // нет обработчика — нет закладки
}

// Вся карточка кликабельна: ссылка в названии растянута на карточку (::after),
// закладка лежит поверх и нажимается отдельно.

function SaveButton({ vacancy, saved, onToggleSave, size }: Props & { size: number }) {
  const { t } = useTranslation()
  if (!onToggleSave) return null
  return (
    <button
      type="button"
      className={styles.save}
      aria-pressed={saved}
      aria-label={saved ? t('vacancy.unsave') : t('vacancy.save')}
      title={saved ? t('vacancy.unsave') : t('vacancy.save')}
      onClick={() => onToggleSave(vacancy)}
    >
      <Bookmark size={size} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

function Salary({ vacancy }: { vacancy: Vacancy }) {
  const { t, i18n } = useTranslation()
  const hasSalary = vacancy.salaryFrom !== null || vacancy.salaryTo !== null || vacancy.salaryText !== null
  return (
    <p className={hasSalary ? styles.salary : styles.noSalary}>{formatSalary(vacancy, t, i18n.resolvedLanguage)}</p>
  )
}

// Дизайн: Vacancy Row — строка списка на телефоне (S05 mobile «Плотный список»).
export function VacancyRow({ vacancy, saved = false, onToggleSave }: Props) {
  const { t, i18n } = useTranslation()
  return (
    <article className={styles.row}>
      <div className={styles.top}>
        <h3 className={styles.title}>
          <Link to={paths.vacancy(vacancy.id)} className={styles.link}>
            {vacancy.title}
          </Link>
        </h3>
        <SaveButton vacancy={vacancy} saved={saved} onToggleSave={onToggleSave} size={20} />
      </div>
      <Salary vacancy={vacancy} />
      <p className={styles.metaDark}>{formatVacancyMeta(vacancy, t)}</p>
      <div className={styles.footer}>
        <SourceBadge source={vacancy.source} />
        <span className={styles.time}>{formatTimeAgo(vacancy.publishedAt, t, i18n.resolvedLanguage)}</span>
      </div>
    </article>
  )
}

// Дизайн: Vacancy Card — карточка списка на компьютере (S05 desktop).
export function VacancyCard({ vacancy, saved = false, onToggleSave, maxSkills = 3 }: Props & { maxSkills?: number }) {
  const { t, i18n } = useTranslation()
  const skills = vacancy.skills.slice(0, maxSkills)
  return (
    <article className={styles.card}>
      <div className={styles.cardLeft}>
        <h3 className={`${styles.title} ${styles.titleLg}`}>
          <Link to={paths.vacancy(vacancy.id)} className={styles.link}>
            {vacancy.title}
          </Link>
        </h3>
        <Salary vacancy={vacancy} />
        <p className={styles.meta}>{formatVacancyMeta(vacancy, t, true)}</p>
        {skills.length > 0 && (
          <ul className={styles.skills}>
            {skills.map((skill) => (
              <li key={skill}>
                <SkillChip>{skill}</SkillChip>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={styles.cardRight}>
        <SaveButton vacancy={vacancy} saved={saved} onToggleSave={onToggleSave} size={22} />
        <div className={styles.source}>
          <span className={styles.time}>{formatTimeAgo(vacancy.publishedAt, t, i18n.resolvedLanguage)}</span>
          <SourceBadge source={vacancy.source} />
        </div>
      </div>
    </article>
  )
}

// Дизайн: Vacancy Card Compact — маленькая карточка для карусели «Свежие вакансии» (S01).
export function VacancyCardCompact({ vacancy }: { vacancy: Vacancy }) {
  const { t, i18n } = useTranslation()
  return (
    <article className={styles.compact}>
      <div className={styles.compactHeader}>
        <SourceBadge source={vacancy.source} />
        <span className={styles.time}>{formatTimeAgo(vacancy.publishedAt, t, i18n.resolvedLanguage)}</span>
      </div>
      <h3 className={styles.compactTitle}>
        <Link to={paths.vacancy(vacancy.id)} className={styles.link}>
          {vacancy.title}
        </Link>
      </h3>
      <p className={styles.meta}>{formatVacancyMeta(vacancy, t)}</p>
      <Salary vacancy={vacancy} />
    </article>
  )
}
