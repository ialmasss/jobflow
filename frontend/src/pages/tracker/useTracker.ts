import { useCallback, useEffect, useRef, useState } from 'react'
import { APPLICATION_STATUSES, applicationsApi, toRequest } from '../../api/applications'
import { ApiError } from '../../api/client'
import type { Application, ApplicationStats, ApplicationStatus } from '../../api/types'

// Данные трекера S07: цифры сверху (GET /api/applications/stats) и 4 колонки
// (GET /api/applications?status=…&sort=appliedDate,desc, по 10).
// На телефоне видна одна колонка-вкладка — грузим только её; на компьютере — все четыре.

export const PAGE_SIZE = 10

export type Column = {
  items: Application[]
  total: number // сколько всего откликов в колонке на сервере
  status: 'idle' | 'ready' | 'error' // idle — ещё не загружено (на экране скелетоны)
  loadingMore: boolean
}

type Columns = Record<ApplicationStatus, Column>

const EMPTY_COLUMN: Column = { items: [], total: 0, status: 'idle', loadingMore: false }

function emptyColumns(): Columns {
  return { APPLIED: EMPTY_COLUMN, INTERVIEW: EMPTY_COLUMN, OFFER: EMPTY_COLUMN, REJECTED: EMPTY_COLUMN }
}

// Список отсортирован по дате отклика, новые сверху — так же, как отдаёт сервер
function insertSorted(items: Application[], app: Application): Application[] {
  const index = items.findIndex((a) => a.appliedDate < app.appliedDate)
  return index === -1 ? [...items, app] : [...items.slice(0, index), app, ...items.slice(index)]
}

// Пересчёт цифр сверху сразу, не дожидаясь сервера (формулы — из docs/api.md)
function withCounts(byStatus: Record<ApplicationStatus, number>): ApplicationStats {
  const total = APPLICATION_STATUSES.reduce((sum, s) => sum + byStatus[s], 0)
  return {
    total,
    byStatus,
    interviewRate: total ? (byStatus.INTERVIEW + byStatus.OFFER) / total : 0,
    offerRate: total ? byStatus.OFFER / total : 0,
  }
}

export function useTracker(visible: ApplicationStatus[]) {
  const [stats, setStats] = useState<ApplicationStats | null>(null)
  const [statsFailed, setStatsFailed] = useState(false)
  const [columns, setColumns] = useState<Columns>(emptyColumns)
  // «Поколение» данных: после «Повторить» ответы старых запросов игнорируем
  const generation = useRef(0)
  // Какие колонки уже грузятся (ключ «поколение:статус») — чтобы не отправить второй такой же запрос
  const inFlight = useRef(new Set<string>())
  const columnsRef = useRef(columns)
  useEffect(() => {
    columnsRef.current = columns
  }, [columns])

  const patch = useCallback((status: ApplicationStatus, change: (column: Column) => Column) => {
    setColumns((prev) => ({ ...prev, [status]: change(prev[status]) }))
  }, [])

  const loadStats = useCallback(async () => {
    const gen = generation.current
    try {
      const next = await applicationsApi.stats()
      if (gen !== generation.current) return
      setStats(next)
      setStatsFailed(false)
    } catch {
      if (gen === generation.current) setStatsFailed(true)
    }
  }, [])

  // size — сколько карточек загрузить с начала списка. «Показать ещё» грузит список заново
  // с увеличенным size, а не следующую страницу: после перемещения карточек страницы
  // на сервере сдвигаются, и отдельная «страница 2» пропустила бы отклик.
  const fetchColumn = useCallback(
    async (status: ApplicationStatus, size: number) => {
      const gen = generation.current
      try {
        const page = await applicationsApi.list({ status, page: 0, size })
        if (gen !== generation.current) return true
        patch(status, () => ({ items: page.content, total: page.page.totalElements, status: 'ready', loadingMore: false }))
        return true
      } catch {
        if (gen !== generation.current) return true
        // Не удалось «Показать ещё» — список остаётся, ошибку покажет тост
        patch(status, (c) => (c.status === 'ready' ? { ...c, loadingMore: false } : { ...c, status: 'error' }))
        return false
      }
    },
    [patch],
  )

  // Первая загрузка цифр
  useEffect(() => {
    const gen = generation.current
    applicationsApi
      .stats()
      .then((next) => gen === generation.current && setStats(next))
      .catch(() => gen === generation.current && setStatsFailed(true))
  }, [])

  // Колонка стала видна (первый показ, смена вкладки, «Повторить») — загружаем, если ещё не загружена
  const visibleKey = visible.join(',')
  useEffect(() => {
    const gen = generation.current
    for (const status of visibleKey.split(',') as ApplicationStatus[]) {
      const key = `${gen}:${status}`
      if (columns[status].status !== 'idle' || inFlight.current.has(key)) continue
      inFlight.current.add(key)
      applicationsApi
        .list({ status, page: 0, size: PAGE_SIZE })
        .then((page) => {
          if (gen !== generation.current) return
          patch(status, () => ({ items: page.content, total: page.page.totalElements, status: 'ready', loadingMore: false }))
        })
        .catch(() => gen === generation.current && patch(status, (c) => ({ ...c, status: 'error' })))
        .finally(() => inFlight.current.delete(key))
    }
  }, [visibleKey, columns, patch])

  // «Повторить» после ошибки: всё заново, со скелетонами
  const reload = useCallback(() => {
    generation.current += 1
    setStatsFailed(false)
    setColumns(emptyColumns())
    void loadStats()
  }, [loadStats])

  // Тихое обновление после сохранения формы: без скелетонов, сколько было загружено — столько и грузим
  const refresh = useCallback(() => {
    generation.current += 1
    void loadStats()
    for (const status of APPLICATION_STATUSES) {
      const column = columnsRef.current[status]
      if (column.status === 'ready') void fetchColumn(status, Math.max(PAGE_SIZE, column.items.length))
      else patch(status, () => EMPTY_COLUMN) // не загруженные и с ошибкой — загрузятся заново, когда будут видны
    }
  }, [loadStats, fetchColumn, patch])

  const loadMore = useCallback(
    async (status: ApplicationStatus) => {
      const column = columnsRef.current[status]
      if (column.loadingMore || column.items.length >= column.total) return true
      patch(status, (c) => ({ ...c, loadingMore: true }))
      return fetchColumn(status, column.items.length + PAGE_SIZE)
    },
    [fetchColumn, patch],
  )

  // Сменить статус (перетаскивание или «Переместить в…»). Сразу двигаем карточку на экране,
  // потом PUT (полная замена — toRequest переносит все поля). Ошибка — возвращаем как было.
  const move = useCallback(
    async (app: Application, to: ApplicationStatus) => {
      const from = app.status
      if (from === to) return true
      const moved: Application = { ...app, status: to }
      setColumns((prev) => ({
        ...prev,
        [from]: {
          ...prev[from],
          items: prev[from].items.filter((a) => a.id !== app.id),
          total: Math.max(0, prev[from].total - 1),
        },
        [to]:
          prev[to].status === 'ready'
            ? { ...prev[to], items: insertSorted(prev[to].items, moved), total: prev[to].total + 1 }
            : prev[to],
      }))
      setStats((prev) =>
        prev ? withCounts({ ...prev.byStatus, [from]: prev.byStatus[from] - 1, [to]: prev.byStatus[to] + 1 }) : prev,
      )
      try {
        const saved = await applicationsApi.update(app.id, toRequest(app, to))
        patch(to, (c) => ({ ...c, items: c.items.map((a) => (a.id === saved.id ? saved : a)) }))
        return true
      } catch {
        refresh() // вернуть настоящее состояние с сервера
        return false
      }
    },
    [patch, refresh],
  )

  // Убрать карточку с экрана (после удаления здесь или в форме S08)
  const removeLocal = useCallback(
    (app: Application) => {
      patch(app.status, (c) => ({
        ...c,
        items: c.items.filter((a) => a.id !== app.id),
        total: Math.max(0, c.total - 1),
      }))
      setStats((prev) =>
        prev ? withCounts({ ...prev.byStatus, [app.status]: Math.max(0, prev.byStatus[app.status] - 1) }) : prev,
      )
    },
    [patch],
  )

  // Удалить. 404 = уже удалён (например, в другой вкладке) — для человека это тоже успех.
  const remove = useCallback(
    async (app: Application) => {
      try {
        await applicationsApi.remove(app.id)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error
      }
      removeLocal(app)
    },
    [removeLocal],
  )

  return { stats, statsFailed, columns, reload, refresh, loadMore, move, remove, removeLocal }
}
