import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S13 (P1) — см. docs/product/screens.md
export function InternshipsPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S13" title={t('pages.internships')} />
}
