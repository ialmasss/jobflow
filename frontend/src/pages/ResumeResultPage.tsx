import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S10 — см. docs/product/screens.md. 🔒 Нужен вход (RequireAuth в App.tsx).
export function ResumeResultPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S10" title={t('pages.resumeResult')} />
}
