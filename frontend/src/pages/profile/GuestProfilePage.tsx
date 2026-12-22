import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { User } from 'lucide-react'
import { withNext } from '../../auth/returnTo'
import { Button } from '../../components/ui/Button'
import { LanguageSwitch } from '../../components/ui/LanguageSwitch'
import { paths } from '../../paths'
import styles from './ProfilePage.module.css'

// S11 Профиль для гостя на телефоне (макет D7 «S11 Профиль — mobile · гость»):
// карточка «Вы не вошли» с кнопками входа/регистрации и выбор языка KZ / RU / EN.
// Для гостя язык хранится только на устройстве (localStorage, см. i18n/index.ts).
// «Тёмная тема» из макета не показываем: темы пока нет (S22 Настройки — P1).
export function GuestProfilePage() {
  const { t } = useTranslation()

  useEffect(() => {
    document.title = `${t('pages.profile')} · ${t('app.name')}`
  }, [t])

  // После входа или регистрации вернём человека сюда — уже на его профиль
  const back = paths.profile

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.mobileHead}>
          <h1 className={styles.title}>{t('pages.profile')}</h1>
        </header>

        <div className={styles.guest}>
          <section className={`${styles.card} ${styles.guestCard}`} aria-labelledby="guest-title">
            <span className={styles.guestIcon} aria-hidden>
              <User size={28} />
            </span>
            <h2 id="guest-title" className={styles.guestTitle}>
              {t('profile.guest.title')}
            </h2>
            <p className={styles.guestText}>{t('profile.guest.text')}</p>
            <div className={styles.guestActions}>
              <Button to={withNext(paths.login, back)} fullWidth>
                {t('profile.guest.login')}
              </Button>
              <Button to={withNext(paths.register, back)} variant="outline" fullWidth>
                {t('profile.guest.register')}
              </Button>
            </div>
          </section>

          <section className={`${styles.card} ${styles.guestSettings}`} aria-labelledby="guest-language">
            <h2 id="guest-language" className={styles.cardTitle}>
              {t('profile.guest.languageTitle')}
            </h2>
            <LanguageSwitch />
            <p className={styles.guestHint}>{t('profile.guest.languageHint')}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
