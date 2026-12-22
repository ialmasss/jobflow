import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S15 (P1) — см. docs/product/screens.md
export function EventsPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S15" title={t('pages.events')} />
}
