import { useTranslation } from 'react-i18next'
import { PagePlaceholder } from '../components/PagePlaceholder'

// S12 Избранное (P1) — пока заглушка: для избранного ещё нет API. Ссылка есть в меню профиля S11.
export function FavoritesPage() {
  const { t } = useTranslation()
  return <PagePlaceholder screenId="S12" title={t('pages.favorites')} />
}
