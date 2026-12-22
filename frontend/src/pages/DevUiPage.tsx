import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ExternalLink, Share2 } from 'lucide-react'
import type { ApplicationStatus, Experience } from '../api/types'
import { BottomNav } from '../components/layout/BottomNav'
import { DeadlineTag, NewTag, RemoteTag, SourceBadge, StatusBadge, Tag } from '../components/ui/Badge'
import { BottomSheet } from '../components/ui/BottomSheet'
import { Button } from '../components/ui/Button'
import { Checkbox } from '../components/ui/Checkbox'
import { DropdownChip, FilterChip, SkillChip } from '../components/ui/Chip'
import { IconButton } from '../components/ui/IconButton'
import { LanguageSwitch } from '../components/ui/LanguageSwitch'
import { Logo } from '../components/ui/Logo'
import { Modal } from '../components/ui/Modal'
import { SalarySlider } from '../components/ui/SalarySlider'
import { SearchBar } from '../components/ui/SearchBar'
import { Select } from '../components/ui/Select'
import { ShowMore } from '../components/ui/ShowMore'
import { SkeletonCard, SkeletonRow } from '../components/ui/Skeleton'
import { StateMessage } from '../components/ui/StateMessage'
import { Switch } from '../components/ui/Switch'
import { TextField } from '../components/ui/TextField'
import { Toast } from '../components/ui/Toast'
import { useToast } from '../components/ui/toastContext'
import { VacancyCard, VacancyCardCompact, VacancyRow } from '../components/ui/VacancyCard'
import { mockVacancies } from './devUi/mockVacancies'
import styles from './DevUiPage.module.css'

const STATUSES: ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED']
const EXPERIENCES: Experience[] = ['NO_EXPERIENCE', 'BETWEEN_1_AND_3', 'BETWEEN_3_AND_6', 'MORE_THAN_6']
const CITIES = ['Алматы', 'Астана', 'Шымкент'] // в приложении придут из GET /api/vacancies/cities

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  )
}

// Подпись состояния под образцом («Обычная», «Неактивная»…)
function Sample({ caption, children, wide }: { caption?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? styles.sampleWide : styles.sample}>
      {children}
      {caption && <span className={styles.caption}>{caption}</span>}
    </div>
  )
}

// /dev/ui — все общие компоненты на одной странице, чтобы сверить с «00 Design system».
export default function DevUiPage() {
  const { t } = useTranslation()
  const toast = useToast()

  const [status, setStatus] = useState<ApplicationStatus>('APPLIED')
  const [city, setCity] = useState<string | null>(null)
  const [experience, setExperience] = useState<Experience[]>(['NO_EXPERIENCE', 'BETWEEN_1_AND_3'])
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [salary, setSalary] = useState(300_000)
  const [chips, setChips] = useState({ remote: false, almaty: true })
  const [saved, setSaved] = useState<number[]>([1])
  const [modalOpen, setModalOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  const toggleSaved = (id: number) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const toggleExperience = (value: Experience) =>
    setExperience((list) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]))

  const statusOptions = STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))
  const cityOptions = CITIES.map((c) => ({ value: c, label: c }))

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.intro}>
        <h1>{t('devUi.title')}</h1>
        <p>{t('devUi.intro')}</p>
        <LanguageSwitch />
      </header>

      <Section title={t('devUi.buttons')}>
        <div className={styles.grid}>
          <Sample caption={t('devUi.default')}>
            <Button fullWidth>{t('auth.login')}</Button>
          </Sample>
          <Sample caption={t('devUi.disabled')}>
            <Button fullWidth disabled>
              {t('auth.login')}
            </Button>
          </Sample>
          <Sample caption={t('devUi.loadingState')}>
            <Button fullWidth loading>
              {t('auth.loggingIn')}
            </Button>
          </Sample>
          <Sample caption="danger">
            <Button fullWidth variant="danger">
              {t('common.delete')}
            </Button>
          </Sample>
          <Sample caption={t('devUi.default')}>
            <Button fullWidth variant="outline">
              {t('auth.createAccount')}
            </Button>
          </Sample>
          <Sample caption={t('devUi.disabled')}>
            <Button fullWidth variant="outline" disabled>
              {t('auth.createAccount')}
            </Button>
          </Sample>
          <Sample caption="href ↗">
            <Button fullWidth href="https://hh.kz" iconEnd={<ExternalLink size={18} aria-hidden />}>
              hh.kz
            </Button>
          </Sample>
        </div>
        <div className={styles.row}>
          <Sample caption={t('devUi.default')}>
            <Button variant="text">{t('common.showMore')}</Button>
          </Sample>
          <Sample caption={t('devUi.disabled')}>
            <Button variant="text" disabled>
              {t('common.showMore')}
            </Button>
          </Sample>
          <Sample caption={t('devUi.default')}>
            <IconButton label={t('common.share')}>
              <Share2 size={22} aria-hidden />
            </IconButton>
          </Sample>
          <Sample caption={t('devUi.disabled')}>
            <IconButton label={t('common.share')} disabled>
              <Share2 size={22} aria-hidden />
            </IconButton>
          </Sample>
          <Sample caption="sm (40 px)">
            <Button size="sm">{t('nav.login')}</Button>
          </Sample>
        </div>
      </Section>

      <Section title={t('devUi.fields')}>
        <div className={styles.grid}>
          <Sample caption={`${t('devUi.default')} / ${t('devUi.focus')}`}>
            <TextField label={t('auth.email')} type="email" placeholder={t('auth.emailPlaceholder')} />
          </Sample>
          <Sample caption={t('devUi.error')}>
            <TextField label={t('auth.email')} defaultValue="aidana@mail.kz" error={t('auth.invalidCredentials')} />
          </Sample>
          <Sample caption={t('devUi.disabled')}>
            <TextField label={t('auth.email')} defaultValue="aidana@mail.kz" disabled />
          </Sample>
          <Sample caption="password">
            <TextField label={t('auth.password')} type="password" defaultValue="qwerty123" />
          </Sample>
        </div>
        <Sample wide>
          <SearchBar />
        </Sample>
      </Section>

      <Section title={t('devUi.inputs')}>
        <div className={styles.grid}>
          <Sample>
            <Select label={t('tracker.status')} options={statusOptions} value={status} onChange={setStatus} />
          </Sample>
          <Sample>
            <Select label={t('filters.city')} options={cityOptions} value={city} onChange={setCity} placeholder="—" />
          </Sample>
          <Sample>
            <div>
              <Checkbox label="Алматы" count={512} defaultChecked={false} />
              <Checkbox label="Алматы" count={512} defaultChecked />
              <Checkbox label="Алматы" count={512} disabled />
            </div>
          </Sample>
          <Sample>
            <Switch label={t('filters.remoteOnly')} checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} />
          </Sample>
          <Sample>
            <SalarySlider value={salary} onChange={setSalary} />
          </Sample>
          <Sample>
            <LanguageSwitch />
          </Sample>
        </div>
      </Section>

      <Section title={t('devUi.chips')}>
        <div className={styles.row}>
          <FilterChip selected={chips.remote} onClick={() => setChips((c) => ({ ...c, remote: !c.remote }))}>
            {t('vacancy.remote')}
          </FilterChip>
          <FilterChip selected={chips.almaty} onClick={() => setChips((c) => ({ ...c, almaty: !c.almaty }))}>
            Алматы
          </FilterChip>
          <DropdownChip>{t('filters.experience')}</DropdownChip>
          <DropdownChip active>Алматы</DropdownChip>
          <SkillChip>Java</SkillChip>
          <SkillChip>Spring</SkillChip>
        </div>
      </Section>

      <Section title={t('devUi.badges')}>
        <div className={styles.row}>
          <Tag>{t('vacancy.experience.BETWEEN_1_AND_3')}</Tag>
          <RemoteTag />
          <NewTag />
          <DeadlineTag daysLeft={1} />
          <DeadlineTag daysLeft={3} />
          <DeadlineTag daysLeft={5} />
        </div>
        <div className={styles.row}>
          {STATUSES.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
          <SourceBadge source="HH" />
          <SourceBadge source="REMOTIVE" />
        </div>
      </Section>

      <Section title={t('devUi.cards')}>
        <div className={styles.cards}>
          <div className={styles.mobileFrame}>
            {mockVacancies.map((v) => (
              <VacancyRow key={v.id} vacancy={v} saved={saved.includes(v.id)} onToggleSave={() => toggleSaved(v.id)} />
            ))}
          </div>
          <div className={styles.desktopColumn}>
            {mockVacancies.map((v) => (
              <VacancyCard key={v.id} vacancy={v} saved={saved.includes(v.id)} onToggleSave={() => toggleSaved(v.id)} />
            ))}
            <div className={styles.carousel}>
              {mockVacancies.map((v) => (
                <div key={v.id} className={styles.carouselItem}>
                  <VacancyCardCompact vacancy={v} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title={t('devUi.loading')}>
        <div className={styles.cards}>
          <div className={styles.mobileFrame}>
            <SkeletonRow />
            <SkeletonRow />
          </div>
          <div className={styles.desktopColumn}>
            <SkeletonCard />
            <div className={styles.showMore}>
              <ShowMore state="button" onClick={() => undefined} />
              <ShowMore state="loading" onClick={() => undefined} />
              <ShowMore state="end" onClick={() => undefined} />
            </div>
          </div>
        </div>
      </Section>

      <Section title={t('devUi.states')}>
        <div className={styles.row}>
          <StateMessage kind="empty" onAction={() => undefined} />
          <StateMessage kind="error" onAction={() => undefined} />
        </div>
      </Section>

      <Section title={t('devUi.overlays')}>
        <div className={styles.toasts}>
          <Toast
            kind="action"
            text={t('tracker.addPrompt')}
            actions={[{ label: t('common.no'), muted: true }, { label: t('common.yes') }]}
          />
          <Toast kind="success" text={t('tracker.added')} actions={[{ label: t('common.open') }]} />
          <Toast kind="error" text={t('tracker.saveFailed')} actions={[{ label: t('common.retry') }]} />
        </div>
        <div className={styles.row}>
          <Button
            variant="outline"
            onClick={() =>
              toast.show({
                kind: 'action',
                text: t('tracker.addPrompt'),
                actions: [
                  { label: t('common.no'), muted: true },
                  { label: t('common.yes'), onClick: () => toast.show({ kind: 'success', text: t('tracker.added') }) },
                ],
              })
            }
          >
            {t('devUi.showToast')}
          </Button>
          <Button variant="outline" onClick={() => setModalOpen(true)}>
            {t('devUi.openModal')}
          </Button>
          <Button variant="outline" onClick={() => setSheetOpen(true)}>
            {t('devUi.openSheet')}
          </Button>
        </div>
      </Section>

      <Section title={t('devUi.navigation')}>
        <div className={styles.row}>
          <Logo />
          <Logo size="sm" />
        </div>
        <BottomNav demo />
        <p className={styles.caption}>{t('devUi.bottomNavNote')}</p>
      </Section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('tracker.deleteTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => setModalOpen(false)}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p>{t('tracker.deleteText', { company: 'Kaspi.kz' })}</p>
      </Modal>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('filters.title')}
        headerAction={
          <Button
            variant="text"
            onClick={() => {
              setCity(null)
              setExperience([])
              setRemoteOnly(false)
              setSalary(0)
            }}
          >
            {t('filters.reset')}
          </Button>
        }
        footer={
          <Button fullWidth onClick={() => setSheetOpen(false)}>
            {t('filters.show', { count: 128 })}
          </Button>
        }
      >
        <Select label={t('filters.city')} options={cityOptions} value={city} onChange={setCity} placeholder="—" />
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>{t('filters.experience')}</legend>
          {EXPERIENCES.map((value) => (
            <Checkbox
              key={value}
              label={t(`vacancy.experience.${value}`)}
              checked={experience.includes(value)}
              onChange={() => toggleExperience(value)}
            />
          ))}
        </fieldset>
        <Switch label={t('filters.remoteOnly')} checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} />
        <SalarySlider value={salary} onChange={setSalary} />
      </BottomSheet>
    </div>
  )
}
