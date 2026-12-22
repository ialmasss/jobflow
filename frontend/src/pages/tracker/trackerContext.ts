import { useOutletContext } from 'react-router-dom'
import type { Application, ApplicationStatus } from '../../api/types'

// Что трекер S07 передаёт вложенной форме S08 (через <Outlet context>):
// форма после сохранения / удаления просит трекер обновиться, не загружая всё заново.
export type TrackerOutletContext = {
  tab: ApplicationStatus // открытая вкладка — чтобы после закрытия формы вернуться на неё
  onSaved: (app: Application) => void
  onDeleted: (app: Application) => void
}

export function useTrackerContext(): TrackerOutletContext {
  return useOutletContext<TrackerOutletContext>()
}
