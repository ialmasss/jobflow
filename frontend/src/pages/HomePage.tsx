import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S01 — см. docs/product/screens.md
export function HomePage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S01" title={t('pages.home')} />
}
