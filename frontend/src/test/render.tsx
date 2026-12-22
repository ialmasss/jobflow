import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthProvider'
import { ToastProvider } from '../components/ui/Toast'
import i18n, { type Language } from '../i18n'

type Options = {
  route?: string // адрес страницы, например '/vacancies?q=java'
  language?: Language // язык интерфейса, по умолчанию русский
}

// Отрисовать компонент со всем, что нужно приложению: переводы, роутер, вход, тосты.
//   const { getByRole } = await renderWithProviders(<LoginPage />, { route: '/login?next=/tracker', language: 'kk' })
export async function renderWithProviders(ui: ReactElement, { route = '/', language = 'ru' }: Options = {}) {
  await i18n.changeLanguage(language)
  return render(
    <ToastProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </AuthProvider>
    </ToastProvider>,
  )
}
