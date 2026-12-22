import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  screenId: string // ID экрана из docs/product/screens.md, например "S05"
  title: string // уже переведённый заголовок
}

// Временная заглушка: экран есть в роутинге, но ещё не свёрстан.
export function PagePlaceholder({ screenId, title }: Props) {
  const { t } = useTranslation()

  useEffect(() => {
    document.title = `${title} · ${t('app.name')}`
  }, [title, t])

  return (
    <section className="page placeholder">
      <p className="placeholder__id">{screenId}</p>
      <h1>{title}</h1>
      <p className="placeholder__note">{t('placeholder.inProgress')}</p>
    </section>
  )
}
