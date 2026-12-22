import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import styles from './Button.module.css'

// Дизайн: компонент «Button» (primary / outline / text) + красная кнопка «Удалить» в Modal (danger)
// + светло-синяя soft («В трекер» на S06 mobile).
export type ButtonVariant = 'primary' | 'outline' | 'text' | 'danger' | 'soft'

type CommonProps = {
  variant?: ButtonVariant
  size?: 'md' | 'sm' // md — 48 px (основной), sm — 40 px (шапка)
  fullWidth?: boolean
  icon?: ReactNode // иконка слева от текста
  iconEnd?: ReactNode // иконка справа (например «внешняя ссылка»)
  children: ReactNode
  className?: string
}

type ButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    loading?: boolean // крутилка + блокировка повторного нажатия
    to?: never
    href?: never
  }

type LinkProps = CommonProps & {
  to: string // ссылка внутри приложения
  href?: never
}

type ExternalProps = CommonProps & {
  href: string // ссылка на чужой сайт, откроется в новой вкладке
  to?: never
  onClick?: () => void // например, запомнить, что человек ушёл откликаться (S06, flow F2)
}

function classes({ variant = 'primary', size = 'md', fullWidth, className }: CommonProps) {
  return [styles.button, styles[variant], styles[size], fullWidth && styles.full, className]
    .filter(Boolean)
    .join(' ')
}

export function Button(props: ButtonProps | LinkProps | ExternalProps) {
  if ('to' in props && props.to !== undefined) {
    const { to, icon, iconEnd, children } = props
    return (
      <Link to={to} className={classes(props)}>
        {icon}
        {children}
        {iconEnd}
      </Link>
    )
  }

  if ('href' in props && props.href !== undefined) {
    const { href, icon, iconEnd, children, onClick } = props
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes(props)} onClick={onClick}>
        {icon}
        {children}
        {iconEnd}
      </a>
    )
  }

  const {
    variant,
    size,
    fullWidth,
    icon,
    iconEnd,
    children,
    className,
    loading = false,
    disabled,
    type = 'button',
    ...rest
  } = props as ButtonProps

  return (
    <button
      {...rest}
      type={type}
      className={classes({ variant, size, fullWidth, className, children })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
    >
      {loading ? <LoaderCircle className="spin" size={18} aria-hidden /> : icon}
      {children}
      {!loading && iconEnd}
    </button>
  )
}
