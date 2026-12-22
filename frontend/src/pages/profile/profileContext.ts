import { useOutletContext } from 'react-router-dom'
import type { Profile } from '../../api/me'

// Что профиль S11 передаёт вложенной форме редактирования: загруженный профиль и «сохранено»
export type ProfileOutletContext = {
  profile: Profile | null
  onSaved: (profile: Profile) => void
}

export function useProfileContext(): ProfileOutletContext {
  return useOutletContext<ProfileOutletContext>()
}
