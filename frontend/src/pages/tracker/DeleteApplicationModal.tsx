import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Application } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'

type Props = {
  app: Application | null // null — окно закрыто
  onClose: () => void
  onConfirm: (app: Application) => Promise<void> // ошибку покажет вызывающий (тост)
}

// «Удалить отклик?» — общее окно для трекера (S07, меню «⋮») и формы (S08, корзина)
export function DeleteApplicationModal({ app, onClose, onConfirm }: Props) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    if (!app) return
    setDeleting(true)
    try {
      await onConfirm(app)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal
      open={app !== null}
      onClose={() => !deleting && onClose()}
      title={t('tracker.deleteTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={deleting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={() => void confirm()} loading={deleting}>
            {t('common.delete')}
          </Button>
        </>
      }
    >
      {app?.companyName ? t('tracker.deleteText', { company: app.companyName }) : t('tracker.deleteTextNoCompany')}
    </Modal>
  )
}
