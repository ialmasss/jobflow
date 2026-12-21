import { createContext, useContext } from 'react'

export type ToastAction = {
  label: string
  onClick?: () => void
  muted?: boolean // серая кнопка («Нет»); по умолчанию — светло-синяя («Да», «Открыть»)
}

export type ToastOptions = {
  kind: 'action' | 'success' | 'error'
  text: string
  actions?: ToastAction[]
  duration?: number // мс; по умолчанию 5 с, у вопроса — 8 с
}

type ToastApi = {
  show: (options: ToastOptions) => void
  dismiss: () => void
}

export const ToastContext = createContext<ToastApi | null>(null)

// Использование в компоненте:
//   const toast = useToast()
//   toast.show({ kind: 'success', text: t('tracker.added'), actions: [{ label: t('common.open'), onClick: ... }] })
export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast: оберните приложение в <ToastProvider>')
  return api
}
