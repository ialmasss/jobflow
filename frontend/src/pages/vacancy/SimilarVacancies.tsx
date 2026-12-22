import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Vacancy } from '../../api/types'
import { vacanciesApi } from '../../api/vacancies'
import { formatSalary } from '../../lib/format'
import { paths } from '../../paths'
import styles from './VacancyPage.module.css'

// «Похожие вакансии» справа на S06 desktop.
// Отдельного эндпоинта нет — ищем через GET /api/vacancies по первому навыку вакансии (q=навык).
// Нет навыков, ничего не нашли или ошибка — блок просто не показываем: он второстепенный.
export function SimilarVacancies({ vacancy }: { vacancy: Vacancy }) {
  const { t, i18n } = useTranslation()
  const [items, setItems] = useState<Vacancy[]>([])
  const query = vacancy.skills[0] ?? null

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    vacanciesApi
      .search({ q: query, size: 4 }, controller.signal)
      .then((page) => setItems(page.content.filter((v) => v.id !== vacancy.id).slice(0, 3)))
      .catch(() => setItems([]))
    return () => controller.abort()
  }, [query, vacancy.id])

  if (!query || items.length === 0) return null

  return (
    <aside className={styles.similar} aria-labelledby="similar-title">
      <h2 id="similar-title" className={styles.similarTitle}>
        {t('vacancy.similar')}
      </h2>
      <ul className={styles.similarList}>
        {items.map((item) => (
          <li key={item.id} className={styles.similarCard}>
            <Link to={paths.vacancy(item.id)} className={styles.similarLink}>
              {item.title}
            </Link>
            <p className={styles.similarMeta}>
              {[item.companyName || t('vacancy.noCompany'), item.city ?? (item.remote ? t('vacancy.remote') : null)]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className={styles.similarSalary}>{formatSalary(item, t, i18n.resolvedLanguage)}</p>
          </li>
        ))}
      </ul>
    </aside>
  )
}
