// Хранение входа в браузере (localStorage), чтобы не входить заново после перезагрузки.
// Токен живёт 24 часа (docs/api.md); истёкший удаляем сразу при чтении.

export type AuthUser = { email: string; username: string }
type Saved = AuthUser & { token: string }

const KEY = 'jobflow.auth'
const listeners = new Set<() => void>()

// Срок жизни из самого токена (поле exp в середине JWT). Подпись не проверяем — это делает сервер.
function isExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload)) as { exp?: number }
    return typeof exp === 'number' && exp * 1000 <= Date.now()
  } catch {
    return false // не смогли прочитать — пусть решит сервер (ответит 401)
  }
}

function read(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Saved
    if (!saved.token || isExpired(saved.token)) {
      localStorage.removeItem(KEY)
      return null
    }
    return saved
  } catch {
    return null
  }
}

function notify() {
  for (const listener of listeners) listener()
}

export const authStorage = {
  getToken: () => read()?.token ?? null,
  getUser: (): AuthUser | null => {
    const saved = read()
    return saved ? { email: saved.email, username: saved.username } : null
  },
  save(saved: Saved) {
    localStorage.setItem(KEY, JSON.stringify(saved))
    notify()
  },
  // Имя поменяли в профиле (S11) — обновляем сохранённое, токен тот же
  updateUsername(username: string) {
    const saved = read()
    if (saved) this.save({ ...saved, username })
  },
  clear() {
    if (localStorage.getItem(KEY) === null) return
    localStorage.removeItem(KEY)
    notify()
  },
  // Подписка на вход/выход — в том числе из другой вкладки браузера
  subscribe(listener: () => void) {
    listeners.add(listener)
    const onStorage = (event: StorageEvent) => event.key === KEY && listener()
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  },
}
