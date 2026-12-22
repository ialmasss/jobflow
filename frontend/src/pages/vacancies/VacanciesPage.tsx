import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SlidersHorizontal, X } from 'lucide-react'
import { isAbortError } from '../../api/client'
import { vacanciesApi, type CityCount } from '../../api/vacancies'
import { Button } from '../../components/ui/Button'
import { DropdownChip, FilterChip } from '../../components/ui/Chip'
import { SearchBar } from '../../components/ui/SearchBar'
import { ShowMore } from '../../components/ui/ShowMore'
import { SkeletonCard, SkeletonRow } from '../../components/ui/Skeleton'
import { StateMessage } from '../../components/ui/StateMessage'
import { useToast } from '../../components/ui/toastContext'
import { VacancyCard, VacancyRow } from '../../components/ui/VacancyCard'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { toLocale } from '../../lib/format'
import {
  EMPTY_FILTERS,
  activeFilters,
  readFilters,
  salaryLabel,
  toQuery,
  listLabel,
  withoutFilter,
  writeFilters,
  type VacancyFilters,
} from './filters'
import { FiltersPanel } from './FiltersPanel'
import { FiltersSheet } from './FiltersSheet'
import { SortMenu, SortToggle } from './SortMenu'
import { PAGE_SIZE, useVacancySearch } from './useVacancySearch'
import styles from './VacanciesPage.module.css'

// S05 Вакансии. Mobile — вариант B «Плотный список», desktop — вариант A (фильтры слева).
// Состояния: загрузка (скелетоны), пусто, ошибка, «Показать ещё».
// Закладки (избранное) появятся вместе с S12 — для них ещё нет API.
export function VacanciesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const toast = useToast()
  const isDesktop = useMediaQuery(DESKTOP)
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const { state, loadMore, retry } = useVacancySearch(toQuery(filters))
  const cities = useCities()
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    document.title = `${t('pages.vacancies')} · ${t('app.name')}`
  }, [t])

  // Каждый новый набор фильтров — новая запись в истории («назад» вернёт предыдущие фильтры).
  // Поиск при наборе текста — без новой записи (replace), иначе «назад» шёл бы по буквам.
  const apply = useCallback(
    (next: VacancyFilters, replace = false) => setParams(writeFilters(next), { replace }),
    [setParams],
  )

  const active = activeFilters(filters, t, lang)
  const formatted = (n: number) => new Intl.NumberFormat(toLocale(lang)).format(n)

  async function onShowMore() {
    const ok = await loadMore()
    if (!ok) {
      toast.show({
        kind: 'error',
        text: t('vacancies.loadMoreFailed'),
        actions: [{ label: t('common.retry'), onClick: () => void onShowMore() }],
      })
    }
  }

  // ---- Список и его состояния (общие для mobile и desktop) ----
  let list
  if (state.status === 'loading') {
    list = (
      <div className={styles.list} aria-busy="true">
        {Array.from({ length: isDesktop ? 4 : 5 }, (_, i) => (isDesktop ? <SkeletonCard key={i} /> : <SkeletonRow key={i} />))}
      </div>
    )
  } else if (state.status === 'error') {
    list = <StateMessage kind="error" title={t('vacancies.errorTitle')} onAction={retry} />
  } else if (state.items.length === 0) {
    const anything = active.length > 0 || filters.q !== ''
    list = (
      <StateMessage
        kind="empty"
        text={filters.q ? t('vacancies.emptyWithQuery', { q: filters.q }) : undefined}
        onAction={anything ? () => apply({ ...EMPTY_FILTERS, sort: filters.sort }) : undefined}
      />
    )
  } else {
    const remaining = state.total - state.items.length
    const hasMore = state.page + 1 < state.totalPages
    list = (
      <>
        <ul className={styles.list} aria-label={t('vacancies.list')}>
          {state.items.map((vacancy) => (
            <li key={vacancy.id}>{isDesktop ? <VacancyCard vacancy={vacancy} /> : <VacancyRow vacancy={vacancy} />}</li>
          ))}
        </ul>
        <div className={styles.more}>
          <ShowMore
            variant={isDesktop ? 'outline' : 'text'}
            state={state.loadingMore ? 'loading' : hasMore ? 'button' : 'end'}
            label={t('vacancies.showMoreCount', { count: Math.min(PAGE_SIZE, remaining) })}
            onClick={() => void onShowMore()}
          />
        </div>
      </>
    )
  }

  // Число найденных: «1 240 найдено» (mobile) / «214 вакансий» (desktop); во время загрузки — «Ищем вакансии…»
  const countText =
    state.status === 'loading'
      ? t('vacancies.searching')
      : state.status === 'ready'
        ? isDesktop
          ? t('vacancies.count', { count: state.total, formatted: formatted(state.total) })
          : t('vacancies.found', { formatted: formatted(state.total) })
        : ''

  const search = (
    <SearchForm
      key={filters.q} // поиск сбросили снаружи («Сбросить фильтры») — поле очищается
      initial={filters.q}
      placeholder={isDesktop ? t('search.placeholder') : t('search.placeholderShort')}
      withButton={isDesktop}
      onSearch={(q, replace) => apply({ ...filters, q }, replace)}
    />
  )

  if (isDesktop) {
    return (
      <div className={styles.desktop}>
        <div className={styles.searchBand}>
          <div className={styles.container}>
            <h1>{t('pages.vacancies')}</h1>
            {search}
          </div>
        </div>
        <div className={`${styles.container} ${styles.columns}`}>
          <FiltersPanel filters={filters} cities={cities} onChange={(next) => apply(next)} />
          <section className={styles.results} aria-labelledby="results-count">
            <div className={styles.resultsHead}>
              <p id="results-count" className={styles.count} aria-live="polite">
                {countText}
              </p>
              <SortMenu value={filters.sort} onChange={(sort) => apply({ ...filters, sort })} />
            </div>
            {active.length > 0 && (
              <ul className={styles.activeChips}>
                {active.map((filter) => (
                  <li key={`${filter.key}:${filter.value ?? ""}`}>
                    <button
                      type="button"
                      className={styles.activeChip}
                      aria-label={t('filters.removeFilter', { name: filter.label })}
                      onClick={() => apply(withoutFilter(filters, filter))}
                    >
                      {filter.label}
                      <X size={14} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {list}
          </section>
        </div>
      </div>
    )
  }

  // ---- Mobile ----
  return (
    <div className={styles.mobile}>
      <div className={styles.top}>
        <div className={styles.titleRow}>
          <h1>{t('pages.vacancies')}</h1>
          <p className={styles.count} aria-live="polite">
            {countText}
          </p>
        </div>
        <div className={styles.pad}>{search}</div>
        <div className={styles.chips}>
          <button type="button" className={styles.filtersChip} aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal size={16} aria-hidden />
            {active.length > 0 ? t('filters.withCount', { count: active.length }) : t('filters.title')}
          </button>
          {cities.length > 0 && (
            <DropdownChip active={filters.city.length > 0} onClick={() => setSheetOpen(true)}>
              {listLabel(filters.city, t('filters.city'))}
            </DropdownChip>
          )}
          <DropdownChip active={filters.experience.length > 0} onClick={() => setSheetOpen(true)}>
            {listLabel(
              filters.experience.map((e) => t(`vacancy.experience.${e}`)),
              t('filters.experience'),
            )}
          </DropdownChip>
          <DropdownChip active={!!filters.salaryFrom} onClick={() => setSheetOpen(true)}>
            {filters.salaryFrom ? salaryLabel(filters.salaryFrom, t, lang) : t('filters.salary')}
          </DropdownChip>
          <FilterChip selected={filters.remote} onClick={() => apply({ ...filters, remote: !filters.remote })}>
            {t('vacancy.remote')}
          </FilterChip>
        </div>
      </div>
      <div className={styles.sortRow}>
        <SortToggle value={filters.sort} onChange={(sort) => apply({ ...filters, sort })} />
      </div>
      {list}
      <FiltersSheet
        open={sheetOpen}
        filters={filters}
        cities={cities}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setSheetOpen(false)
          apply(next)
        }}
      />
    </div>
  )
}

// Поиск: применяется через 0,4 с после ввода, а по Enter / «Найти» — сразу
function SearchForm({
  initial,
  placeholder,
  withButton,
  onSearch,
}: {
  initial: string
  placeholder: string
  withButton: boolean
  onSearch: (q: string, replace: boolean) => void
}) {
  const { t } = useTranslation()
  const [text, setText] = useState(initial)

  useEffect(() => {
    if (text.trim() === initial) return
    const timer = window.setTimeout(() => onSearch(text.trim(), true), 400)
    return () => window.clearTimeout(timer)
  }, [text, initial, onSearch])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (text.trim() !== initial) onSearch(text.trim(), false)
  }

  return (
    <form role="search" className={styles.searchRow} onSubmit={onSubmit}>
      <SearchBar
        className={styles.searchBar}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        enterKeyHint="search"
      />
      {withButton && (
        <Button type="submit" className={styles.findButton}>
          {t('search.submit')}
        </Button>
      )}
    </form>
  )
}

// Города с числом вакансий (GET /api/vacancies/cities/counts). Ошибка не страшна — фильтр города просто не покажем.
function useCities(): CityCount[] {
  const [cities, setCities] = useState<CityCount[]>([])
  useEffect(() => {
    const controller = new AbortController()
    vacanciesApi
      .cityCounts(controller.signal)
      .then(setCities)
      .catch((error) => {
        if (!isAbortError(error)) setCities([])
      })
    return () => controller.abort()
  }, [])
  return cities
}
