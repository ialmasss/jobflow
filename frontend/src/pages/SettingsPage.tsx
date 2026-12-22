import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S22 Настройки (P1) — пока заглушка. Ссылка есть в меню профиля S11.
export function SettingsPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S22" title={t('pages.settings')} />
}
