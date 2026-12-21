import { paths } from '../paths'

// Flow F1: «после входа вернуть туда, откуда пришёл, и выполнить действие».
// Адрес возврата едет в параметре ?next=… (переживает перезагрузку и переход вход ↔ регистрация).
// Действие — часть этого адреса, например next=/vacancies/5?intent=track: экран вакансии
// увидит intent после возврата и сам добавит вакансию в трекер.

export const NEXT_PARAM = 'next'
export const INTENT_PARAM = 'intent'

// Только адреса нашего сайта: «/что-то», но не «//evil.com» и не «https://…» (защита от подмены ссылки)
export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null
  return value
}

// Ссылка на вход с адресом возврата: loginWithReturn('/vacancies/5', 'track')
export function loginWithReturn(next: string, intent?: string): string {
  return withNext(paths.login, intent ? addParam(next, INTENT_PARAM, intent) : next)
}

export function withNext(path: string, next: string | null): string {
  return next ? `${path}?${new URLSearchParams({ [NEXT_PARAM]: next })}` : path
}

function addParam(path: string, key: string, value: string): string {
  const url = new URL(path, window.location.origin)
  url.searchParams.set(key, value)
  return url.pathname + url.search + url.hash
}
