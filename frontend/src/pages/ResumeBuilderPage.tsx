import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S09 — см. docs/product/screens.md. 🔒 Нужен вход (RequireAuth в App.tsx).
export function ResumeBuilderPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S09" title={t('pages.resumeBuilder')} />
}
