import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi, type AuthResponse } from '../api/auth'
import { meApi } from '../api/me'
import i18n, { isLanguage, languageFromUrl, type Language } from '../i18n'
import { AuthContext } from './authContext'
import { authStorage } from './authStorage'

// Знает, вошёл ли пользователь, и даёт login / register / logout всем экранам.
// Ещё следит за языком вошедшего (flow F6): он хранится в профиле (language в /api/me).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(authStorage.getUser)
  // Язык, который сейчас записан в профиле. Нужен, чтобы не отправлять его обратно на сервер,
  // когда мы сами переключили интерфейс на язык из профиля.
  const profileLanguage = useRef<Language | null>(null)

  // Токен удалили (выход, истёк срок, 401 от сервера, выход в другой вкладке) — обновляем экран
  useEffect(() => authStorage.subscribe(() => setUser(authStorage.getUser())), [])

  // Взять язык из профиля и переключить на него интерфейс (после входа и при открытии сайта)
  const pullLanguage = useCallback(async () => {
    try {
      const { language } = await meApi.get()
      if (!isLanguage(language)) return
      profileLanguage.current = language
      if (i18n.resolvedLanguage !== language) await i18n.changeLanguage(language)
    } catch {
      // Не получилось — остаёмся на текущем языке, это не мешает работе
    }
  }, [])

  // Записать язык в профиль. PUT /api/me — полная замена, поэтому сначала берём профиль целиком.
  const pushLanguage = useCallback(async (language: Language) => {
    profileLanguage.current = language
    try {
      const { email: _email, ...profile } = await meApi.get()
      if (profile.language !== language) await meApi.update({ ...profile, language })
    } catch {
      profileLanguage.current = null // при следующей смене попробуем ещё раз
    }
  }, [])

  // Открыли сайт уже вошедшим — язык из профиля (если язык не задан в адресе через ?lang=)
  useEffect(() => {
    if (authStorage.getUser() && !languageFromUrl()) void pullLanguage()
  }, [pullLanguage])

  // Вошедший сменил язык (шапка, экраны входа, настройки) — сохраняем в профиль
  useEffect(() => {
    const onChange = (lng: string) => {
      if (!isLanguage(lng) || lng === profileLanguage.current || !authStorage.getUser()) return
      void pushLanguage(lng)
    }
    i18n.on('languageChanged', onChange)
    return () => i18n.off('languageChanged', onChange)
  }, [pushLanguage])

  const save = useCallback(({ token, email, username }: AuthResponse) => {
    authStorage.save({ token, email, username })
  }, [])

  const value = useMemo(
    () => ({
      user,
      login: async (body: Parameters<typeof authApi.login>[0]) => {
        save(await authApi.login(body))
        await pullLanguage() // ждём, чтобы следующий экран сразу открылся на языке пользователя
      },
      register: async (body: Parameters<typeof authApi.register>[0]) => {
        save(await authApi.register(body))
        // У нового пользователя в профиле «ru» — записываем язык, на котором он регистрировался
        const current = i18n.resolvedLanguage
        if (isLanguage(current)) void pushLanguage(current)
      },
      logout: () => {
        profileLanguage.current = null
        authStorage.clear() // выхода на сервере нет — просто забываем токен
      },
      updateUsername: (username: string) => authStorage.updateUsername(username),
    }),
    [user, save, pullLanguage, pushLanguage],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
