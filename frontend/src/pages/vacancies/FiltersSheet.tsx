import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomSheet } from '../../components/ui/BottomSheet'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { SalarySlider } from '../../components/ui/SalarySlider'
import { Select } from '../../components/ui/Select'
import { Switch } from '../../components/ui/Switch'
import { EXPERIENCES, clearFilters, toQuery, type VacancyFilters } from './filters'
import { useVacancyCount } from './useVacancySearch'
import styles from './VacanciesPage.module.css'

type Props = {
  open: boolean
  filters: VacancyFilters
  cities: string[]
  onClose: () => void
  onApply: (filters: VacancyFilters) => void
}

// Mobile: фильтры в нижней панели (дизайн Bottom Sheet). Пока панель открыта, правим черновик;
// «Показать N вакансий» применяет его, закрытие без кнопки — отменяет.
export function FiltersSheet({ open, filters, cities, onClose, onApply }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(filters)
  const [wasOpen, setWasOpen] = useState(open)

  // При каждом открытии начинаем с текущих фильтров
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDraft(filters)
  }

  const count = useVacancyCount(toQuery(draft), open)
  const set = (patch: Partial<VacancyFilters>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('filters.title')}
      headerAction={
        <Button variant="text" onClick={() => setDraft(clearFilters(draft))}>
          {t('filters.reset')}
        </Button>
      }
      footer={
        <Button fullWidth onClick={() => onApply(draft)}>
          {count === null ? t('filters.apply') : t('filters.show', { count })}
        </Button>
      }
    >
      {cities.length > 0 && (
        <Select
          label={t('filters.city')}
          placeholder={t('filters.anyCity')}
          options={[{ value: '', label: t('filters.anyCity') }, ...cities.map((c) => ({ value: c, label: c }))]}
          value={draft.city ?? ''}
          onChange={(city) => set({ city: city || null })}
        />
      )}
      <fieldset className={styles.sheetGroup}>
        <legend className={styles.sheetGroupTitle}>{t('filters.experience')}</legend>
        {EXPERIENCES.map((value) => (
          <Checkbox
            key={value}
            label={t(`vacancy.experience.${value}`)}
            checked={draft.experience === value}
            onChange={() => set({ experience: draft.experience === value ? null : value })}
          />
        ))}
      </fieldset>
      <Switch label={t('filters.remoteOnly')} checked={draft.remote} onChange={(e) => set({ remote: e.target.checked })} />
      <SalarySlider value={draft.salaryFrom ?? 0} onChange={(v) => set({ salaryFrom: v || null })} />
    </BottomSheet>
  )
}
