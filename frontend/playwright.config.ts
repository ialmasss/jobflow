import { defineConfig, devices } from '@playwright/test'

// Сценарии в настоящем браузере (npm run e2e). Тесты лежат в e2e/*.test.ts, пишет их QA.
// Нужны: бэкенд на http://127.0.0.1:8080 (mvnw.cmd spring-boot:run) и база в Docker.
// Фронтенд Playwright запустит сам (npm run dev) или возьмёт уже запущенный на :5173.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.test.ts',
  fullyParallel: false, // сценарии создают аккаунты и отклики в одной локальной базе — по очереди надёжнее
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure', // при падении — запись шагов: npx playwright show-trace …
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      // Главный проект по просьбе R4: телефон 360×800 (самый узкий экран из docs/design/brief.md)
      name: 'mobile 360×800',
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        viewport: { width: 360, height: 800 },
      },
    },
    {
      // Компьютер 1440×900 — только тесты с @desktop в названии (один проект: npm run e2e -- --project=desktop)
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      grep: /@desktop/,
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true, // уже запущенный npm run dev не трогаем
    timeout: 60_000,
  },
})
