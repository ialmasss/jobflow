# Jobflow — фронтенд

React + TypeScript + Vite. Языки: қазақша (`kk`), русский (`ru`), English (`en`).

## Перед первым запуском
Нужен запущенный бэкенд (см. CLAUDE.md в корне: `docker-compose up -d`, `mvnw.cmd spring-boot:run`).
Адрес бэкенда по умолчанию — `http://127.0.0.1:8080`. Другой адрес: скопируйте `.env.example` в `.env.local` и поменяйте `VITE_API_URL`.
Фронтенд должен работать на порту **5173** — только его бэкенд пускает (CORS).

## Команды
```
npm install      # один раз: поставить зависимости
npm run dev      # dev-сервер: http://localhost:5173
npm run build    # проверка типов + сборка в dist/
npm run lint     # линтер (oxlint)
```

## Тесты (сами тесты пишет QA)
```
npm test             # модульные тесты Vitest: файлы src/**/*.test.ts(x), браузер не нужен
npm run test:watch   # то же, перезапуск при каждом сохранении
npm run e2e:install  # один раз: скачать Chromium для Playwright
npm run e2e          # тесты в браузере: e2e/**/*.test.ts, окно телефона 360×800
npm run e2e:report   # открыть отчёт последнего прогона
```
- Vitest: окружение jsdom, настройка — `src/test/setup.ts` (переводы, matchMedia, `<dialog>`).
  Отрисовать экран с роутером, входом и тостами: `renderWithProviders(<Page />, { route: '/login', language: 'kk' })` из `src/test/render.tsx`.
- Playwright: `playwright.config.ts`, адрес http://localhost:5173 (если dev-сервер не запущен — запустит сам).
  Проект «desktop» (1440×900) запускает только тесты с `@desktop` в названии. Бэкенд для e2e нужно запустить отдельно.

## Где что лежит
- `src/App.tsx` — роутинг экранов
- `src/paths.ts` — адреса страниц
- `src/pages/` — страницы (по одной на экран S01…S23)
- `src/components/ui/` — общие компоненты по странице «00 Design system» (кнопки, поля, карточки, тосты, окна…)
- `src/components/layout/` — шапка (desktop), нижняя навигация (mobile), каркас страниц
- `src/lib/format.ts` — зарплата, «2 ч назад», город/компания для карточек
- `src/api/` — запросы к бэкенду: `client.ts` (токен, ошибки в одном виде `ApiError`), `auth.ts`, `vacancies.ts`, `types.ts`
- `src/auth/` — вход: токен в localStorage, `useAuth()`, `RequireAuth` для закрытых экранов 🔒, возврат после входа (`?next=`)
- http://localhost:5173/dev/ui — все компоненты на одной странице (только в `npm run dev`)
- `?lang=kk` / `?lang=ru` / `?lang=en` в адресе — открыть сразу на нужном языке
- `src/i18n/locales/{kk,ru,en}.json` — переводы. Новый текст = новый ключ **во всех трёх файлах** (иначе `npm run build` упадёт)
- `vercel.json` — чтобы на Vercel прямые ссылки вроде `/vacancies/5` не давали 404
