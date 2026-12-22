import { useCallback, useEffect, useRef, useState } from 'react'
import { isAbortError } from '../../api/client'
import { vacanciesApi, type VacancyQuery } from '../../api/vacancies'
import type { Vacancy } from '../../api/types'

export const PAGE_SIZE = 20

type Loaded =
  | { status: 'error' }
  | {
      status: 'ready'
      items: Vacancy[]
      total: number
      page: number // последняя загруженная страница (с 0)
      totalPages: number
      loadingMore: boolean
    }

type State = { status: 'loading' } | Loaded

// Загрузка списка S05: первая страница при каждой смене фильтров + «Показать ещё».
// Старый запрос отменяется, если фильтры поменялись раньше, чем пришёл ответ.
export function useVacancySearch(query: VacancyQuery) {
  const [attempt, setAttempt] = useState(0) // «Повторить» → новая попытка
  const key = JSON.stringify(query)
  const requestKey = `${key}#${attempt}`
  // Ответ помним вместе с ключом запроса: если ключ уже другой — значит, идёт новая загрузка
  const [loaded, setLoaded] = useState<{ key: string; data: Loaded } | null>(null)
  const moreController = useRef<AbortController | null>(null)
  const state: State = loaded?.key === requestKey ? loaded.data : { status: 'loading' }

  useEffect(() => {
    const controller = new AbortController()
    moreController.current?.abort()
    vacanciesApi
      .search({ ...(JSON.parse(key) as VacancyQuery), page: 0, size: PAGE_SIZE }, controller.signal)
      .then((data) =>
        setLoaded({
          key: requestKey,
          data: {
            status: 'ready',
            items: data.content,
            total: data.page.totalElements,
            page: data.page.number,
            totalPages: data.page.totalPages,
            loadingMore: false,
          },
        }),
      )
      .catch((error) => {
        if (!isAbortError(error)) setLoaded({ key: requestKey, data: { status: 'error' } })
      })
    return () => controller.abort()
  }, [key, requestKey])

  // Поменять загруженные данные, только если они ещё для текущих фильтров
  const update = useCallback(
    (change: (data: Loaded) => Loaded) =>
      setLoaded((current) => (current?.key === requestKey ? { key: requestKey, data: change(current.data) } : current)),
    [requestKey],
  )

  // Возвращает false, если догрузить не удалось (экран покажет тост)
  const loadMore = useCallback(async (): Promise<boolean> => {
    const state = loaded?.key === requestKey ? loaded.data : null
    if (state?.status !== 'ready' || state.loadingMore || state.page + 1 >= state.totalPages) return true
    const controller = new AbortController()
    moreController.current = controller
    update((data) => (data.status === 'ready' ? { ...data, loadingMore: true } : data))
    try {
      const data = await vacanciesApi.search(
        { ...(JSON.parse(key) as VacancyQuery), page: state.page + 1, size: PAGE_SIZE },
        controller.signal,
      )
      update((current) => {
        if (current.status !== 'ready') return current
        // Без повторов, если за это время список на сервере сдвинулся
        const seen = new Set(current.items.map((v) => v.id))
        return {
          ...current,
          items: [...current.items, ...data.content.filter((v) => !seen.has(v.id))],
          total: data.page.totalElements,
          page: data.page.number,
          totalPages: data.page.totalPages,
          loadingMore: false,
        }
      })
      return true
    } catch (error) {
      if (isAbortError(error)) return true
      update((current) => (current.status === 'ready' ? { ...current, loadingMore: false } : current))
      return false
    }
  }, [loaded, requestKey, key, update])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  return { state, loadMore, retry }
}

// Сколько вакансий подходит под фильтры — для кнопки «Показать 128 вакансий» в нижней панели.
// Спрашиваем у сервера одну вакансию (size=1) и берём totalElements. null — пока не знаем.
export function useVacancyCount(query: VacancyQuery, enabled: boolean): number | null {
  const [count, setCount] = useState<number | null>(null)
  const key = JSON.stringify(query)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    // Небольшая пауза: пока двигают слайдер, не шлём запрос на каждый шаг
    const timer = window.setTimeout(() => {
      vacanciesApi
        .search({ ...(JSON.parse(key) as VacancyQuery), page: 0, size: 1 }, controller.signal)
        .then((data) => setCount(data.page.totalElements))
        .catch((error) => {
          if (!isAbortError(error)) setCount(null)
        })
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [key, enabled])

  return enabled ? count : null
}
