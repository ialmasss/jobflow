import { useCallback, useId, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { OptionsMenu, type Option } from './OptionsMenu'
import styles from './Select.module.css'

type Props<T extends string> = {
  label: string
  options: Option<T>[]
  value: T | null
  onChange: (value: T) => void
  placeholder?: string // текст, пока ничего не выбрано
  disabled?: boolean
  hideLabel?: boolean // подпись только для экранных дикторов (город в поиске S01 desktop)
}

// Дизайн: Select closed / open — как поле ввода, справа стрелка; открытое — синяя рамка и меню.
export function Select<T extends string>({ label, options, value, onChange, placeholder, disabled, hideLabel }: Props<T>) {
  const id = useId()
  const labelId = `${id}-label`
  const buttonId = `${id}-button`
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  const close = useCallback(() => {
    setOpen(false)
    document.getElementById(buttonId)?.focus()
  }, [buttonId])

  return (
    <div className={styles.select}>
      <span id={labelId} className={hideLabel ? 'visually-hidden' : styles.label}>
        {label}
      </span>
      <div className={styles.anchor}>
        <button
          id={buttonId}
          type="button"
          className={styles.box}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={`${labelId} ${buttonId}`}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
            }
          }}
        >
          <span className={selected ? styles.value : styles.placeholder}>{selected?.label ?? placeholder}</span>
          {open ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
        </button>
        {open && (
          <OptionsMenu
            options={options}
            value={value}
            labelledBy={labelId}
            onClose={close}
            onSelect={(v) => {
              onChange(v)
              close()
            }}
          />
        )}
      </div>
    </div>
  )
}
