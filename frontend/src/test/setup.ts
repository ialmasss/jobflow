// Подготовка перед каждым модульным тестом (Vitest, npm test). Сами тесты пишет QA.
import '@testing-library/jest-dom/vitest' // проверки вида expect(el).toBeInTheDocument(), toHaveTextContent()
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import '../i18n' // переводы — как в приложении

afterEach(() => {
  cleanup() // убрать отрисованный компонент
  localStorage.clear() // вход и язык не переходят из теста в тест
})

// В jsdom нет matchMedia (нужна useMediaQuery) — по умолчанию «телефон».
// Тест может поменять: window.matchMedia = mockMatchMedia(true) — «компьютер».
export function mockMatchMedia(matches: boolean) {
  return (query: string) =>
    ({
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}
window.matchMedia = mockMatchMedia(false)

// В jsdom нет <dialog>.showModal() (Modal, BottomSheet) — простая замена
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute('open')
}
