import { authStorage } from '../auth/authStorage'

// Общий клиент для всех запросов к бэкенду.
// Делает три вещи, чтобы экраны о них не думали:
// 1) подставляет адрес сервера и токен (Authorization: Bearer …);
// 2) превращает любую ошибку в ApiError одного вида (два формата ошибок из docs/api.md);
// 3) при 401 с пустым телом («токен истёк») удаляет токен — AuthProvider отправит на вход.

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '')

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  readonly status: number // 0 — сервер не ответил (нет интернета, сервер выключен, CORS)
  readonly error: string | null // формат 1: {"error": "..."}
  readonly fieldErrors: FieldErrors // формат 2: {"поле": "сообщение"} — текст НЕ показываем, только ключи

  constructor(status: number, error: string | null, fieldErrors: FieldErrors = {}) {
    super(error ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.error = error
    this.fieldErrors = fieldErrors
  }

  get isNetwork() {
    return this.status === 0
  }

  hasField(field: string) {
    return field in this.fieldErrors
  }
}

type QueryValue = string | number | boolean | null | undefined
// Массив = параметр повторяется: city=Алматы&city=Астана (docs/api.md)
type Query = Record<string, QueryValue | QueryValue[]>

type RequestOptions = {
  query?: Query
  body?: unknown
  signal?: AbortSignal
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(API_URL + path)
  for (const [key, raw] of Object.entries(query ?? {})) {
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      // Пустые фильтры не отправляем совсем: так сервер понимает «без фильтра»
      if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, String(value))
    }
  }
  return url.toString()
}

// Разбираем тело ошибки в один из двух форматов
function toApiError(status: number, body: unknown): ApiError {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>
    if (typeof record.error === 'string') return new ApiError(status, record.error)
    const fields: FieldErrors = {}
    for (const [key, value] of Object.entries(record)) if (typeof value === 'string') fields[key] = value
    return new ApiError(status, null, fields)
  }
  return new ApiError(status, null)
}

async function request<T>(method: string, path: string, { query, body, signal }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = authStorage.getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause // запрос отменили сами — не ошибка
    throw new ApiError(0, null)
  }

  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    // 401 с пустым телом = «нужно войти заново» (токен истёк или неверный)
    if (response.status === 401 && !text && token) authStorage.clear()
    throw toApiError(response.status, data)
  }
  return data as T
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, options),
  post: <T>(path: string, body: unknown, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body: unknown, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('PUT', path, { ...options, body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('DELETE', path, options),
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
