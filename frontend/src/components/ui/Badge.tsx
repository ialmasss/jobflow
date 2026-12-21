import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock3 } from 'lucide-react'
import type { ApplicationStatus, VacancySource } from '../../api/types'
import styles from './Badge.module.css'

type TagKind = 'neutral' | 'remote' | 'new' | 'deadline'

// Дизайн: Tag neutral / remote / new / deadline — маленькие метки 24 px.
export function Tag({ kind = 'neutral', children }: { kind?: TagKind; children: ReactNode }) {
  return (
    <span className={`${styles.tag} ${styles[kind]}`}>
      {kind === 'deadline' && <Clock3 size={14} aria-hidden />}
      {children}
    </span>
  )
}

// Готовые метки с переводом — чтобы не писать t(...) на каждом экране.
export function RemoteTag() {
  const { t } = useTranslation()
  return <Tag kind="remote">{t('vacancy.remote')}</Tag>
}

export function NewTag() {
  const { t } = useTranslation()
  return <Tag kind="new">{t('tag.new')}</Tag>
}

export function DeadlineTag({ daysLeft }: { daysLeft: number }) {
  const { t } = useTranslation()
  return <Tag kind="deadline">{t('tag.deadline', { count: daysLeft })}</Tag>
}

// Дизайн: Status Badge — статус отклика с цветной точкой. Значения — как в API (docs/api.md).
export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`${styles.status} ${styles[status]}`}>
      <span className={styles.dot} aria-hidden />
      {t(`status.${status}`)}
    </span>
  )
}

// Названия сайтов-источников — это бренды, их не переводим.
const SOURCE_NAMES: Record<VacancySource, string> = {
  HH: 'hh.kz',
  REMOTIVE: 'Remotive',
}

// Дизайн: Source Badge — откуда вакансия. Обязателен на карточке (условие Remotive).
export function SourceBadge({ source }: { source: VacancySource }) {
  return <span className={styles.source}>{SOURCE_NAMES[source]}</span>
}
