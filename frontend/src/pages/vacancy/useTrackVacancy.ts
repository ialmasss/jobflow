import { useCallback, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { applicationsApi } from '../../api/applications'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/authContext'
import { loginWithReturn } from '../../auth/returnTo'
import { useToast } from '../../components/ui/toastContext'
import { paths } from '../../paths'

// Кнопка «В трекер» на S06 (flow F2).
// idle — можно нажать; adding — запрос идёт, кнопка неактивна (BUG-002: двойной клик);
// added — только что добавили; exists — сервер ответил 409, вакансия уже в трекере.
export type TrackState = 'idle' | 'adding' | 'added' | 'exists'

export const TRACK_INTENT = 'track'

export function useTrackVacancy(vacancyId: number | null) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState<TrackState>('idle')
  // Защита от второго запроса, пока первый не вернулся (setState применяется не мгновенно)
  const busy = useRef(false)

  // Именованная функция: «Повторить» в тосте вызывает её же ещё раз
  const add = useCallback(async function addToTracker(): Promise<void> {
    if (vacancyId === null || busy.current) return
    if (!user) {
      // Гость: вход → возврат сюда → добавление выполнится само (intent=track)
      navigate(loginWithReturn(location.pathname, TRACK_INTENT))
      return
    }
    busy.current = true
    setState('adding')
    try {
      await applicationsApi.createFromVacancy(vacancyId)
      setState('added')
      toast.show({
        kind: 'success',
        text: t('tracker.added'),
        actions: [{ label: t('common.open'), onClick: () => navigate(paths.tracker) }],
      })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : -1
      if (status === 409) {
        setState('exists') // «Уже в трекере» — не ошибка, просто показываем на кнопке
      } else if (status === 401) {
        // Токен истёк (client.ts уже удалил его) — на вход и обратно с тем же действием
        setState('idle')
        navigate(loginWithReturn(location.pathname, TRACK_INTENT))
      } else if (status === 404) {
        setState('idle')
        toast.show({ kind: 'error', text: t('vacancy.gone') })
      } else {
        setState('idle')
        toast.show({
          kind: 'error',
          text: t('vacancy.addFailed'),
          actions: [{ label: t('common.retry'), onClick: () => void addToTracker() }],
        })
      }
    } finally {
      busy.current = false
    }
  }, [vacancyId, user, navigate, location.pathname, toast, t])

  return { state, add }
}
