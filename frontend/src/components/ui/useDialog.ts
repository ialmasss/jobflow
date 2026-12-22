import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react'

// Общая логика для Modal и BottomSheet на встроенном <dialog>:
// open=true → showModal() (браузер сам держит фокус внутри окна и затемняет фон),
// Esc и клик по затемнению → onClose(). Открыт ли диалог, решает родитель через open.
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return {
    ref,
    // Esc: не даём браузеру закрыть окно самому — пусть родитель поменяет open
    onCancel: (event: SyntheticEvent) => {
      event.preventDefault()
      onClose()
    },
    // Клик по затемнённому фону попадает в сам <dialog>, а не в его содержимое
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      if (event.target === event.currentTarget) onClose()
    },
  }
}
