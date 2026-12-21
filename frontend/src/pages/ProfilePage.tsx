import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S11 — см. docs/product/screens.md. 🔒 Нужен вход (RequireAuth в App.tsx).
export function ProfilePage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S11" title={t('pages.profile')} />
}
