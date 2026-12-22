import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { LanguageMenu } from '../../components/layout/LanguageMenu'
import { useGoBack } from '../../hooks/useGoBack'
import { IconButton } from '../../components/ui/IconButton'
import { Logo } from '../../components/ui/Logo'
import { paths } from '../../paths'
import styles from './AuthLayout.module.css'

type Props = {
  title: string
  children: ReactNode
}

// Общая обёртка S02 и S03 (дизайн: вариант B «Карточка»).
// Телефон: сверху «←» и язык, логотип со слоганом, форма в белой карточке, внизу «Продолжить без входа».
// Компьютер: короткая шапка (её рисует AppLayout), карточка 440 px по центру.
export function AuthLayout({ title, children }: Props) {
  const { t } = useTranslation()
  // «Назад»: на предыдущую страницу; по прямой ссылке — на главную.
  // Действие (intent) при этом не выполняется: оно было только в адресе ?next= у входа.
  const goBack = useGoBack(paths.home)

  useEffect(() => {
    document.title = `${title} · ${t('app.name')}`
  }, [title, t])

  return (
    <div className={styles.screen}>
      <div className={styles.topBar}>
        <IconButton label={t('common.back')} onClick={goBack}>
          <ArrowLeft size={24} aria-hidden />
        </IconButton>
        <LanguageMenu size="lg" />
      </div>

      <div className={styles.hero}>
        <Logo />
        <p className={styles.tagline}>{t('app.tagline')}</p>
      </div>

      <div className={styles.center}>
        <section className={styles.card} aria-labelledby="auth-title">
          <h1 id="auth-title" className={styles.title}>
            {title}
          </h1>
          {children}
        </section>
        {/* «Продолжить без входа» — назад, откуда пришёл, без действия */}
        <button type="button" className={styles.guest} onClick={goBack}>
          {t('auth.guest')}
        </button>
      </div>
    </div>
  )
}
