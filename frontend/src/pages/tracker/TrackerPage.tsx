import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react'
import { useOutlet, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ListTodo, Plus } from 'lucide-react'
import { APPLICATION_STATUSES } from '../../api/applications'
import type { Application, ApplicationStats, ApplicationStatus } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { ShowMore } from '../../components/ui/ShowMore'
import { SkeletonBar } from '../../components/ui/Skeleton'
import { StateMessage } from '../../components/ui/StateMessage'
import { useToast } from '../../components/ui/toastContext'
import { DESKTOP, useMediaQuery } from '../../hooks/useMediaQuery'
import { paths } from '../../paths'
import { ApplicationActions } from './ApplicationActions'
import { ApplicationCard } from './ApplicationCard'
import { DeleteApplicationModal } from './DeleteApplicationModal'
import { type TrackerOutletContext } from './trackerContext'
import { PAGE_SIZE, useTracker, type Column } from './useTracker'
import styles from './TrackerPage.module.css'

const TAB_PARAM = 'tab'

function isStatus(value: string | null): value is ApplicationStatus {
  return APPLICATION_STATUSES.includes(value as ApplicationStatus)
}

// S07 Трекер откликов. 🔒 Нужен вход (RequireAuth в App.tsx).
// Телефон: цифры, 4 вкладки (свайп влево-вправо), список с подгрузкой при прокрутке, плавающая «Добавить отклик».
// Компьютер: канбан из 4 колонок, статус меняется перетаскиванием карточки.
// Форма S08 (/tracker/new, /tracker/:id/edit) — вложенный маршрут: на компьютере окно поверх канбана,
// на телефоне — весь экран. Трекер при этом не пропадает и не грузится заново.
export function TrackerPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const isDesktop = useMediaQuery(DESKTOP)
  const [params, setParams] = useSearchParams()
  const tabParam = params.get(TAB_PARAM)
  const tab: ApplicationStatus = isStatus(tabParam) ? tabParam : 'APPLIED'
  const visible = useMemo(() => (isDesktop ? APPLICATION_STATUSES : [tab]), [isDesktop, tab])
  const tracker = useTracker(visible)
  const { stats, statsFailed, columns, reload, refresh, loadMore, move, remove, removeLocal } = tracker

  const [menuApp, setMenuApp] = useState<Application | null>(null)
  const [deleteApp, setDeleteApp] = useState<Application | null>(null)

  const selectTab = useCallback(
    (status: ApplicationStatus) => {
      const next = new URLSearchParams(params)
      next.set(TAB_PARAM, status)
      setParams(next, { replace: true })
    },
    [params, setParams],
  )

  // Форма S08 сообщает трекеру о сохранении / удалении (вложенный маршрут, контекст Outlet)
  const outletContext = useMemo<TrackerOutletContext>(
    () => ({
      tab,
      onSaved: () => refresh(),
      onDeleted: (app) => removeLocal(app),
    }),
    [tab, refresh, removeLocal],
  )
  const outlet = useOutlet(outletContext)

  useEffect(() => {
    if (!outlet) document.title = `${t('pages.tracker')} · ${t('app.name')}`
  }, [t, outlet])

  async function moveTo(app: Application, status: ApplicationStatus) {
    setMenuApp(null)
    const ok = await move(app, status)
    if (!ok) toast.show({ kind: 'error', text: t('tracker.moveFailed') })
    else if (!isDesktop) toast.show({ kind: 'success', text: t('tracker.moved', { status: t(`status.${status}`) }) })
  }

  async function confirmDelete(app: Application) {
    try {
      await remove(app)
      setDeleteApp(null)
      toast.show({ kind: 'success', text: t('tracker.deleted') })
    } catch {
      toast.show({ kind: 'error', text: t('tracker.deleteFailed') })
    }
  }

  async function onLoadMore(status: ApplicationStatus) {
    const ok = await loadMore(status)
    if (!ok) toast.show({ kind: 'error', text: t('tracker.loadMoreFailed') })
  }

  // На телефоне открытая форма занимает весь экран
  if (outlet && !isDesktop) return outlet

  const visibleColumns = visible.map((s) => columns[s])
  const failed = statsFailed || visibleColumns.some((c) => c.status === 'error')
  const empty = stats?.total === 0 && !failed

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.heading}>
            <h1 className={styles.title}>{t('pages.tracker')}</h1>
            {isDesktop && !empty && <p className={styles.subtitle}>{t('tracker.subtitle')}</p>}
          </div>
          {isDesktop && (
            <Button to={paths.applicationNew} icon={<Plus size={20} aria-hidden />} className={styles.addDesktop}>
              {t('tracker.add')}
            </Button>
          )}
          <Stats stats={stats} failed={statsFailed} long={isDesktop} />
        </div>
      </header>

      {failed ? (
        <div className={styles.panel}>
          <StateMessage kind="error" title={t('tracker.errorTitle')} onAction={reload} />
        </div>
      ) : empty ? (
        <div className={styles.panel}>
          <StateMessage
            kind="empty"
            icon={<ListTodo size={28} />}
            title={t('tracker.emptyTitle')}
            text={t('tracker.emptyText')}
          />
          <div className={styles.emptyAction}>
            <Button to={paths.applicationNew} variant={isDesktop ? 'outline' : 'primary'} icon={<Plus size={20} aria-hidden />}>
              {t('tracker.add')}
            </Button>
          </div>
        </div>
      ) : isDesktop ? (
        <Board
          columns={columns}
          stats={stats}
          onMenu={setMenuApp}
          onMove={(app, status) => void moveTo(app, status)}
          onLoadMore={(status) => void onLoadMore(status)}
        />
      ) : (
        <MobileTabs
          tab={tab}
          stats={stats}
          column={columns[tab]}
          onSelect={selectTab}
          onMenu={setMenuApp}
          onLoadMore={() => void onLoadMore(tab)}
        />
      )}

      {/* Плавающая кнопка на телефоне; в пустом состоянии её заменяет кнопка в центре */}
      {!isDesktop && !empty && !failed && (
        <Button to={paths.applicationNew} icon={<Plus size={22} aria-hidden />} className={styles.fab}>
          {t('tracker.add')}
        </Button>
      )}

      <ApplicationActions
        app={menuApp}
        onClose={() => setMenuApp(null)}
        onMove={(app, status) => void moveTo(app, status)}
        onDelete={(app) => {
          setMenuApp(null)
          setDeleteApp(app)
        }}
      />
      <DeleteApplicationModal app={deleteApp} onClose={() => setDeleteApp(null)} onConfirm={confirmDelete} />

      {/* Форма S08 на компьютере — модальное окно поверх канбана */}
      {outlet}
    </div>
  )
}

// Цифры сверху: всего, % собеседований, % офферов. Пока грузятся — пустые полоски, ошибка — «—».
function Stats({ stats, failed, long }: { stats: ApplicationStats | null; failed: boolean; long: boolean }) {
  const { t } = useTranslation()
  // «33%» без пробела, как в дизайне (Intl по-русски ставит «33 %»). Округляем до целого.
  const percent = (rate: number) => `${Math.round(rate * 100)}%`
  const items = [
    { key: 'total', value: stats ? String(stats.total) : null, label: long ? t('tracker.totalLong') : t('tracker.total') },
    {
      key: 'interviews',
      value: stats ? percent(stats.interviewRate) : null,
      label: long ? t('tracker.interviewsLong') : t('tracker.interviews'),
      tone: long ? styles.accentValue : undefined, // в дизайне синим — только на компьютере
    },
    {
      key: 'offers',
      value: stats ? percent(stats.offerRate) : null,
      label: long ? t('tracker.offersLong') : t('tracker.offers'),
      tone: styles.successValue,
    },
  ]
  return (
    <dl className={styles.stats}>
      {items.map((item) => (
        <div key={item.key} className={styles.stat}>
          <dt className={styles.statLabel}>{item.label}</dt>
          {/* Ноль — без цвета (пустой трекер в дизайне) */}
          <dd className={`${styles.statValue} ${item.value && !item.value.startsWith('0') ? (item.tone ?? '') : ''}`}>
            {item.value ?? (failed ? '—' : <SkeletonBar width={40} height={22} />)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// ---------- Телефон: вкладки ----------

type TabsProps = {
  tab: ApplicationStatus
  stats: ApplicationStats | null
  column: Column
  onSelect: (status: ApplicationStatus) => void
  onMenu: (app: Application) => void
  onLoadMore: () => void
}

function MobileTabs({ tab, stats, column, onSelect, onMenu, onLoadMore }: TabsProps) {
  const { t } = useTranslation()
  const tabRefs = useRef<Partial<Record<ApplicationStatus, HTMLButtonElement | null>>>({})
  const touch = useRef<{ x: number; y: number } | null>(null)
  const index = APPLICATION_STATUSES.indexOf(tab)

  // Активная вкладка всегда видна в ряду (ряд листается вбок)
  useEffect(() => {
    tabRefs.current[tab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [tab])

  function go(delta: number) {
    const next = APPLICATION_STATUSES[index + delta]
    if (next) onSelect(next)
  }

  // Свайп по списку влево-вправо — соседняя вкладка
  function onTouchEnd(event: TouchEvent) {
    const start = touch.current
    touch.current = null
    if (!start) return
    const dx = event.changedTouches[0].clientX - start.x
    const dy = event.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label={t('tracker.statuses')}>
        {APPLICATION_STATUSES.map((status) => {
          const active = status === tab
          return (
            <button
              key={status}
              ref={(el) => {
                tabRefs.current[status] = el
              }}
              id={`tab-${status}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="tracker-panel"
              tabIndex={active ? 0 : -1}
              className={styles.tab}
              onClick={() => onSelect(status)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') go(1)
                if (e.key === 'ArrowLeft') go(-1)
              }}
            >
              {t(`status.${status}`)}
              <span className={styles.tabCount}>{stats ? stats.byStatus[status] : '–'}</span>
            </button>
          )
        })}
      </div>
      <div
        id="tracker-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className={styles.tabPanel}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={onTouchEnd}
      >
        <ColumnList column={column} onMenu={onMenu} onLoadMore={onLoadMore} infinite />
      </div>
    </>
  )
}

// Список карточек колонки со скелетонами, пустым состоянием и подгрузкой
function ColumnList({
  column,
  onMenu,
  onLoadMore,
  infinite = false,
  draggable = false,
  onDragStart,
  onDragEnd,
}: {
  column: Column
  onMenu: (app: Application) => void
  onLoadMore: () => void
  infinite?: boolean // телефон: подгрузка при прокрутке; компьютер — кнопка «Показать ещё»
  draggable?: boolean
  onDragStart?: (app: Application) => void
  onDragEnd?: () => void
}) {
  const { t } = useTranslation()
  const sentinel = useRef<HTMLDivElement>(null)
  const hasMore = column.items.length < column.total

  // Подгрузка при прокрутке: «невидимая полоска» в конце списка показалась на экране → грузим ещё
  useEffect(() => {
    const node = sentinel.current
    if (!infinite || !node || !hasMore || column.loadingMore) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) onLoadMore()
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [infinite, hasMore, column.loadingMore, onLoadMore])

  if (column.status === 'idle') {
    return (
      <div className={styles.list} aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={styles.skeleton} aria-hidden>
            <SkeletonBar width="80%" height={16} />
            <SkeletonBar width="50%" height={14} />
            <SkeletonBar width="60%" height={12} />
            <div className={styles.skeletonInline}>
              <SkeletonBar width={48} height={20} />
              <SkeletonBar width={64} height={12} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (column.items.length === 0) return <p className={styles.columnEmpty}>{t('tracker.columnEmpty')}</p>

  return (
    <>
      <ul className={styles.list}>
        {column.items.map((app) => (
          <li key={app.id}>
            <ApplicationCard
              app={app}
              onMenu={onMenu}
              draggable={draggable}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          </li>
        ))}
      </ul>
      {hasMore &&
        (infinite ? (
          <div ref={sentinel} className={styles.sentinel}>
            {column.loadingMore && <ShowMore state="loading" onClick={onLoadMore} />}
          </div>
        ) : (
          <ShowMore
            variant="text"
            state={column.loadingMore ? 'loading' : 'button'}
            label={t('vacancies.showMoreCount', { count: Math.min(PAGE_SIZE, column.total - column.items.length) })}
            onClick={onLoadMore}
          />
        ))}
    </>
  )
}

// ---------- Компьютер: канбан ----------

type BoardProps = {
  columns: Record<ApplicationStatus, Column>
  stats: ApplicationStats | null
  onMenu: (app: Application) => void
  onMove: (app: Application, status: ApplicationStatus) => void
  onLoadMore: (status: ApplicationStatus) => void
}

function Board({ columns, stats, onMenu, onMove, onLoadMore }: BoardProps) {
  const { t } = useTranslation()
  // Что тащим и над какой колонкой (для подсветки места, куда упадёт карточка)
  const [dragged, setDragged] = useState<Application | null>(null)
  const [over, setOver] = useState<ApplicationStatus | null>(null)

  function endDrag() {
    setDragged(null)
    setOver(null)
  }

  return (
    <div className={styles.board}>
      {APPLICATION_STATUSES.map((status) => {
        const column = columns[status]
        const canDrop = dragged !== null && dragged.status !== status
        const count = stats ? stats.byStatus[status] : column.total
        return (
          <section
            key={status}
            className={styles.column}
            aria-labelledby={`column-${status}`}
            data-drop={canDrop && over === status ? true : undefined}
            onDragOver={(e) => {
              if (!canDrop) return
              e.preventDefault() // разрешаем «бросить» сюда
              e.dataTransfer.dropEffect = 'move'
              if (over !== status) setOver(status)
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragged && canDrop) onMove(dragged, status)
              endDrag()
            }}
          >
            <h2 id={`column-${status}`} className={styles.columnTitle}>
              <span className={`${styles.statusDot} ${styles[status]}`} aria-hidden />
              {t(`status.${status}`)}
              <span className={styles.columnCount}>{count}</span>
            </h2>
            <ColumnList
              column={column}
              onMenu={onMenu}
              onLoadMore={() => onLoadMore(status)}
              draggable
              onDragStart={setDragged}
              onDragEnd={endDrag}
            />
            {canDrop && over === status && <div className={styles.dropZone} aria-hidden />}
          </section>
        )
      })}
    </div>
  )
}
