import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n' // переводы подключаем до первого рендера
import './index.css'
import App from './App.tsx'
import { ToastProvider } from './components/ui/Toast'
import { AuthProvider } from './auth/AuthProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
)
