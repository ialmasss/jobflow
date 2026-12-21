import type { DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, EllipsisVertical } from 'lucide-react'
import type { Application } from '../../api/types'
import { StatusBadge } from '../../components/ui/Badge'
import { CompanyAvatar } from '../../components/ui/CompanyAvatar'
import { formatDayMonth, formatDayMonthTime } from '../../lib/format'
import { paths } from '../../paths'
import styles from './TrackerPage.module.css'

type Props = {
  app: Application
  onMenu: (app: Application) => void // «⋮» → нижняя панель действий
  draggable?: boolean // на компьютере карточку можно перетащить в другую колонку
  onDragStart?: (app: Application) => void
  onDragEnd?: () => void
}

// Карточка отклика. Нажатие на карточку → S08 редактирование, «⋮» → действия.
export function ApplicationCard({ app, onMenu, draggable = false, onDragStart, onDragEnd }: Props) {
  const { t } = useTranslation()
  // Пустая компания бывает у отклика из вакансии без компании (docs/api.md)
  const company = app.companyName || t('vacancy.noCompany')

  function handleDragStart(event: DragEvent) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(app.id))
    onDragStart?.(app)
  }

  return (
    <article
      className={styles.card}
      draggable={draggable || undefined}
      onDragStart={draggable ? handleDragStart : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
    >
      <div className={styles.cardTop}>
        <CompanyAvatar name={app.companyName || app.jobTitle} />
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>
            {/* Ссылка растянута на всю карточку; draggable=false — чтобы тащилась карточка, а не ссылка */}
            <Link to={paths.applicationEdit(app.id)} className={styles.cardLink} draggable={false}>
              {app.jobTitle}
            </Link>
          </h3>
          <p className={app.companyName ? styles.cardCompany : `${styles.cardCompany} ${styles.noCompany}`}>
            {company}
          </p>
        </div>
        <button
          type="button"
          className={styles.menuButton}
          aria-label={t('tracker.actions', { title: app.jobTitle })}
          aria-haspopup="dialog"
          onClick={() => onMenu(app)}
        >
          <EllipsisVertical size={20} aria-hidden />
        </button>
      </div>
      <div className={styles.cardFooter}>
        <StatusBadge status={app.status} />
        <span className={styles.cardDate}>{t('tracker.appliedOn', { date: formatDayMonth(app.appliedDate, t) })}</span>
      </div>
      {app.interviewDate && (
        <p className={styles.interview}>
          <CalendarDays size={16} aria-hidden />
          {t('tracker.interviewOn', { date: formatDayMonthTime(app.interviewDate, t) })}
        </p>
      )}
    </article>
  )
}
