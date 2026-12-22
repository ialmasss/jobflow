import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from './locales/ru.json'
import kk from './locales/kk.json'
import en from './locales/en.json'

// Языки интерфейса. "kk" — код казахского языка по стандарту ISO 639-1,
// на экране показываем его как «KZ».
export const LANGUAGES = ['kk', 'ru', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

// Короткие подписи для переключателей. Это коды, их не переводим.
export const LANGUAGE_SHORT: Record<Language, string> = { kk: 'KZ', ru: 'RU', en: 'EN' }

const DEFAULT_LANGUAGE: Language = 'ru'
const STORAGE_KEY = 'jobflow.lang'

// Русский файл — эталон. `satisfies typeof ru` заставляет TypeScript
// проверить, что в kk.json и en.json есть все те же ключи.
// Формы множественного числа (_one, _few, _many, _other) есть во всех трёх файлах:
// казахскому и английскому нужны только _one и _other, остальные — для этой проверки.
export const resources = {
  ru: { translation: ru },
  kk: { translation: kk satisfies typeof ru },
  en: { translation: en satisfies typeof ru },
} as const

export function isLanguage(value: string | null | undefined): value is Language {
  return value != null && (LANGUAGES as readonly string[]).includes(value)
}

// Язык задан в адресе (?lang=kk) — удобно для ссылок и проверки. Такой выбор главнее языка из профиля.
export function languageFromUrl(): Language | null {
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  return isLanguage(fromUrl) ? fromUrl : null
}

// Язык браузера: первый из navigator.languages, который мы знаем. «kk-KZ» → kk, «en-US» → en.
function browserLanguage(): Language | null {
  const list = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const tag of list) {
    const code = tag?.toLowerCase().split('-')[0]
    if (isLanguage(code)) return code
  }
  return null
}

// Язык при запуске (flow F6): адрес → сохранённый на устройстве → язык браузера → русский.
// Для вошедшего потом подставляется язык из профиля (auth/AuthProvider.tsx).
function initialLanguage(): Language {
  return languageFromUrl() ?? savedLanguage() ?? browserLanguage() ?? DEFAULT_LANGUAGE
}

function savedLanguage(): Language | null {
  const saved = localStorage.getItem(STORAGE_KEY)
  return isLanguage(saved) ? saved : null
}

// При каждой смене языка: запоминаем выбор и обновляем <html lang="...">
// (нужно для экранных дикторов и правильных переносов слов).
i18n.on('languageChanged', (lng) => {
  if (isLanguage(lng)) {
    localStorage.setItem(STORAGE_KEY, lng)
    document.documentElement.lang = lng
  }
})

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false }, // React сам защищает от XSS
})

document.documentElement.lang = i18n.language

export default i18n
