import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ExternalLink, Trash2 } from 'lucide-react'
import { APPLICATION_STATUSES } from '../../api/applications'
import type { Application, ApplicationStatus } from '../../api/types'
import { BottomSheet } from '../../components/ui/BottomSheet'
import { Modal } from '../../components/ui/Modal'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { isHttpUrl } from '../../lib/format'
import { paths } from '../../paths'
import styles from './TrackerPage.module.css'

type Props = {
  app: Application | null // null — панель закрыта
  onClose: () => void
  onMove: (app: Application, status: ApplicationStatus) => void
  onDelete: (app: Application) => void
}

// «⋮» на карточке: «Переместить в…» (4 статуса), «Открыть вакансию», «Удалить».
// Телефон — нижняя панель (так в дизайне). Компьютер — то же содержимое в окне по центру
// (отдельного дизайна меню для desktop нет; там статус обычно меняют перетаскиванием).
export function ApplicationActions({ app, onClose, onMove, onDelete }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isDesktop = useMediaQuery(DESKTOP)

  // «Открыть вакансию»: вакансия Jobflow → S06; иначе ссылка из отклика (только http/https)
  const vacancyLink = app?.vacancyId != null ? paths.vacancy(app.vacancyId) : null
  const externalLink = !vacancyLink && isHttpUrl(app?.jobUrl) ? app?.jobUrl : null

  const content = app && (
    <div className={styles.actions}>
      <p className={styles.actionsLabel} id="move-to-label">
        {t('tracker.moveTo')}
      </p>
      <ul className={styles.actionList} aria-labelledby="move-to-label">
        {APPLICATION_STATUSES.map((status) => {
          const current = status === app.status
          return (
            <li key={status}>
              <button
                type="button"
                className={styles.action}
                disabled={current}
                aria-current={current || undefined}
                onClick={() => onMove(app, status)}
              >
                <span className={`${styles.statusDot} ${styles[status]}`} aria-hidden />
                <span className={styles.actionText}>{t(`status.${status}`)}</span>
                {current ? (
                  <span className={styles.actionHint}>
                    <Check size={18} aria-hidden /> {t('tracker.current')}
                  </span>
                ) : (
                  <ArrowRight size={18} aria-hidden className={styles.actionIcon} />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <ul className={`${styles.actionList} ${styles.actionGroup}`}>
        {vacancyLink && (
          <li>
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                onClose()
                navigate(vacancyLink)
              }}
            >
              <span className={styles.actionText}>{t('tracker.openVacancy')}</span>
              <ArrowRight size={18} aria-hidden className={styles.actionIcon} />
            </button>
          </li>
        )}
        {externalLink && (
          <li>
            <a className={styles.action} href={externalLink} target="_blank" rel="noopener noreferrer" onClick={onClose}>
              <span className={styles.actionText}>{t('tracker.openVacancy')}</span>
              <ExternalLink size={18} aria-hidden className={styles.actionIcon} />
            </a>
          </li>
        )}
        <li>
          <button type="button" className={`${styles.action} ${styles.danger}`} onClick={() => onDelete(app)}>
            <Trash2 size={18} aria-hidden />
            <span className={styles.actionText}>{t('common.delete')}</span>
          </button>
        </li>
      </ul>
    </div>
  )

  const title = app?.jobTitle ?? ''
  return isDesktop ? (
    <Modal open={app !== null} onClose={onClose} title={title}>
      {content}
    </Modal>
  ) : (
    <BottomSheet open={app !== null} onClose={onClose} title={title}>
      {content}
    </BottomSheet>
  )
}
