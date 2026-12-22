import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { ToastContext, type ToastOptions } from './toastContext'
import styles from './Toast.module.css'

const ICONS = {
  action: <Info size={20} className={styles.iconAction} aria-hidden />,
  success: <CircleCheck size={20} className={styles.iconSuccess} aria-hidden />,
  error: <CircleAlert size={20} className={styles.iconError} aria-hidden />,
}

// Дизайн: Toast action / success / error — тёмная плашка внизу экрана с 1–2 текстовыми кнопками.
// Это «картинка» тоста; показывать его на экране нужно через useToast().
export function Toast({ kind, text, actions = [], onDismiss }: ToastOptions & { onDismiss?: () => void }) {
  return (
    <div className={styles.toast}>
      {ICONS[kind]}
      <p className={styles.text}>{text}</p>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={`${styles.action} ${action.muted ? styles.muted : ''}`}
          onClick={() => {
            action.onClick?.()
            onDismiss?.()
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  )
}

type Current = ToastOptions & { key: number }

// Подключается один раз вокруг всего приложения (main.tsx).
// Одновременно показывается один тост: новый заменяет старый.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const dismiss = useCallback(() => setCurrent(null), [])

  const show = useCallback((options: ToastOptions) => {
    setCurrent({ ...options, key: Date.now() })
  }, [])

  // Тост с вопросом висит дольше: пользователю нужно успеть решить
  useEffect(() => {
    if (!current) return
    const duration = current.duration ?? (current.kind === 'action' ? 8000 : 5000)
    timer.current = window.setTimeout(dismiss, duration)
    return () => window.clearTimeout(timer.current)
  }, [current, dismiss])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Область объявлений: экранный диктор прочитает текст тоста. Ошибка — срочно (assertive) */}
      <div
        className={styles.region}
        role={current?.kind === 'error' ? 'alert' : 'status'}
        aria-live={current?.kind === 'error' ? 'assertive' : 'polite'}
      >
        {current && (
          <div
            key={current.key}
            className={styles.slot}
            onPointerEnter={() => window.clearTimeout(timer.current)}
            onPointerLeave={() => (timer.current = window.setTimeout(dismiss, 3000))}
          >
            <Toast kind={current.kind} text={current.text} actions={current.actions} onDismiss={dismiss} />
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
