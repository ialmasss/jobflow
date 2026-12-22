/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Модульные тесты (npm test): Vitest в «браузере понарошку» jsdom.
  // Только src/**/*.test.ts(x); сценарии Playwright в e2e/ запускает npm run e2e.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } }, // имена классов в тестах как в коде: styles.card → "card"
    restoreMocks: true,
  },
})
