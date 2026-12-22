/// <reference types="vite/client" />

// Переменные окружения фронтенда (см. .env.example)
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
