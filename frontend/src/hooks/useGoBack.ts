import { useLocation, useNavigate } from 'react-router-dom'

// Кнопка «назад» в шапке экрана: если пришли с нашей же страницы — шаг назад по истории,
// если открыли ссылку напрямую (истории нет) — на запасной адрес, чтобы не уйти с сайта.
export function useGoBack(fallback: string) {
  const navigate = useNavigate()
  const location = useLocation()
  return () => {
    if (location.key !== 'default') navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
