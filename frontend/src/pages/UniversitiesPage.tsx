import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S17 (P1) — см. docs/product/screens.md
export function UniversitiesPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S17" title={t('pages.universities')} />
}
