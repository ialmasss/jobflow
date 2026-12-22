import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check } from 'lucide-react'
import styles from './OptionsMenu.module.css'

export type Option<T extends string> = { value: T; label: string; lang?: string }

type Props<T extends string> = {
  options: Option<T>[]
  value: T | null
  onSelect: (value: T) => void
  onClose: () => void // Esc, Tab или клик мимо
  labelledBy?: string
  align?: 'start' | 'end'
}

// Дизайн: Select Menu — белое меню с тенью, выбранный пункт синий с галочкой.
// Общий для Select и выбора языка в шапке. Управление с клавиатуры:
// ↑/↓ — по пунктам, Home/End — в начало/конец, Enter/пробел — выбрать, Esc — закрыть.
export function OptionsMenu<T extends string>({ options, value, onSelect, onClose, labelledBy, align = 'start' }: Props<T>) {
  const id = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)))

  // При открытии фокус уходит в список, чтобы сразу работали стрелки
  useEffect(() => {
    listRef.current?.focus()
  }, [])

  // Клик мимо меню закрывает его
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const menu = listRef.current
      // Клик по кнопке, которая открыла меню, обрабатывает сама кнопка
      const trigger = labelledBy ? document.getElementById(labelledBy) : null
      if (menu && !menu.contains(event.target as Node) && !trigger?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [onClose, labelledBy])

  function onKeyDown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowDown':
        setActive((i) => (i + 1) % options.length)
        break
      case 'ArrowUp':
        setActive((i) => (i - 1 + options.length) % options.length)
        break
      case 'Home':
        setActive(0)
        break
      case 'End':
        setActive(options.length - 1)
        break
      case 'Enter':
      case ' ':
        onSelect(options[active].value)
        break
      case 'Escape':
      case 'Tab':
        onClose()
        return // Tab не отменяем — фокус уходит дальше как обычно
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <ul
      ref={listRef}
      role="listbox"
      tabIndex={-1}
      aria-labelledby={labelledBy}
      aria-activedescendant={`${id}-${active}`}
      className={`${styles.menu} ${align === 'end' ? styles.end : ''}`}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <li
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            lang={option.lang}
            aria-selected={selected}
            data-active={index === active || undefined}
            className={styles.option}
            onPointerEnter={() => setActive(index)}
            onClick={() => onSelect(option.value)}
          >
            <span className={styles.label}>{option.label}</span>
            {selected && <Check size={18} aria-hidden />}
          </li>
        )
      })}
    </ul>
  )
}
