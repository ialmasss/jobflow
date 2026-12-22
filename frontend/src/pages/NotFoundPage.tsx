import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { paths } from '../paths'
import { Button } from '../components/ui/Button'

// S23 — 404. Показывается для любого неизвестного адреса.
// Пока без иллюстрации: в дизайне S23 ещё не нарисован.
export function NotFoundPage() {
  const { t } = useTranslation()

  useEffect(() => {
    document.title = `${t('notFound.title')} · ${t('app.name')}`
  }, [t])

  return (
    <section className="page not-found">
      <p className="not-found__code">404</p>
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.text')}</p>
      <Button to={paths.home} className="not-found__button">
        {t('notFound.toHome')}
      </Button>
    </section>
  )
}
