# Jobflow API

Договор между бэкендом и фронтендом. Фронтенд пишет код по этому файлу; бэкенд обновляет его при каждом изменении эндпоинта.

Примеры ответов ниже сняты с работающего приложения (декабрь 2026).

## Содержание

- [Общие правила](#общие-правила)
- [Ошибки](#ошибки)
- [Известные проблемы](#известные-проблемы)
- [Auth — регистрация и вход](#auth--регистрация-и-вход)
- [Me — профиль](#me--профиль) 🔒
- [Applications — трекер откликов](#applications--трекер-откликов) 🔒
- [Vacancies — вакансии](#vacancies--вакансии)

| Метод | Путь | Что делает | Вход нужен | Успех |
|---|---|---|---|---|
| POST | `/api/auth/register` | Регистрация, возвращает токен | нет | 201 |
| POST | `/api/auth/login` | Вход, возвращает токен | нет | 200 |
| GET | `/api/me` | Мой профиль | да | 200 |
| PUT | `/api/me` | Изменить мой профиль | да | 200 |
| POST | `/api/applications` | Создать отклик (вручную или из вакансии) | да | 201 |
| GET | `/api/applications` | Мои отклики (фильтр, страницы) | да | 200 |
| GET | `/api/applications/stats` | Статистика откликов | да | 200 |
| GET | `/api/applications/{id}` | Один отклик | да | 200 |
| PUT | `/api/applications/{id}` | Изменить отклик | да | 200 |
| DELETE | `/api/applications/{id}` | Удалить отклик | да | 204 |
| GET | `/api/vacancies` | Поиск вакансий (фильтры, страницы) | нет | 200 |
| GET | `/api/vacancies/{id}` | Одна вакансия с описанием | нет | 200 |
| GET | `/api/vacancies/cities` | Города для фильтра | нет | 200 |

---

## Общие правила

**Адрес.** Локально `http://127.0.0.1:8080`. Продакшен (Render) — будет добавлен после деплоя.

**CORS (запросы из браузера).** API принимает запросы из браузера только с разрешённых адресов. По умолчанию разрешён `http://localhost:5173` (Vite). Другие адреса, например домен Vercel, бэкенд добавляет в настройку `jobflow.cors.allowed-origins`. Можно задать шаблон вида `https://jobflow-*.vercel.app` для превью-сборок. Если фронтенд запущен на другом порту или домене, браузер заблокирует ответ с ошибкой CORS в консоли: попросите бэкенд добавить адрес. Разрешены методы `GET`, `POST`, `PUT`, `DELETE` и заголовки `Authorization`, `Content-Type`. Cookie не используются, `credentials` в `fetch` указывать не нужно.

**Формат.** Тело запроса и ответа — JSON, заголовок `Content-Type: application/json`. Имена полей — camelCase.

**Авторизация (JWT).**
1. `register` или `login` возвращает `token`.
2. Фронтенд хранит его и отправляет в каждом запросе к закрытым эндпоинтам (🔒):
   ```
   Authorization: Bearer <token>
   ```
3. Токен живёт **24 часа** (`jwt.expiration=86400000` мс). Обновления токена (refresh) нет: после истечения сервер отвечает `401`, фронтенд отправляет пользователя на экран входа (S03).
4. Выхода на сервере нет: «Выйти» = удалить токен на фронтенде.

**Форматы значений.**

| Тип | Формат | Пример |
|---|---|---|
| Дата | `YYYY-MM-DD` | `"2026-11-20"` |
| Дата и время без пояса (отклики) | `YYYY-MM-DDTHH:mm:ss` | `"2026-12-10T15:00:00"` |
| Момент времени в UTC (вакансии) | ISO-8601 с `Z` | `"2026-12-17T08:53:56Z"` |
| Пустое значение | `null` (поле всё равно присутствует в ответе) | `"jobUrl": null` |

**Страницы (пагинация).** Списки принимают параметры:

| Параметр | Что значит | Пример |
|---|---|---|
| `page` | номер страницы, **с 0** | `page=0` |
| `size` | сколько элементов на странице | `size=20` |
| `sort` | `поле,направление` (`asc` / `desc`) | `sort=publishedAt,desc` |

Ответ-список всегда выглядит так:

```json
{
  "content": [ ... ],
  "page": {
    "size": 20,
    "number": 0,
    "totalElements": 13,
    "totalPages": 1
  }
}
```

`page.number` — текущая страница (с 0). Есть ли следующая: `page.number + 1 < page.totalPages`.

---

## Ошибки

Сервер отвечает ошибкой в одном из **двух форматов**.

**1. Ошибка с текстом** — объект с полем `error`:

```json
{ "error": "Invalid email or password" }
```

**2. Ошибки полей (валидация)** — объект «поле → сообщение», без поля `error`:

```json
{
  "email": "должно иметь формат адреса электронной почты",
  "password": "размер должен находиться в диапазоне от 8 до 72"
}
```

> ⚠️ Текст сообщений валидации может быть на разных языках: часть зависит от языка сервера (на локальной машине — русский, на Render, скорее всего, английский), часть всегда на английском. **Не показывайте этот текст пользователю как есть.** Ориентируйтесь на **имя поля** (ключ) и показывайте свой переведённый текст (kk / ru / en) под этим полем. Правила полей описаны у каждого эндпоинта.

**Коды ответов:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Ошибка в полях запроса | ошибки полей |
| 400 | Тело запроса не читается: битый JSON, неизвестное значение (`"status": "HIRED"`), дата не в том формате (`"20.11.2026"`) | `{"error": "Invalid request body"}` |
| 400 | Неверный параметр в адресе (`?status=FOO`, `/api/applications/abc`) | `{"error": "Invalid value for parameter 'status'"}` |
| 400 | Неверное поле сортировки (`?sort=abc`) | `{"error": "Unknown sort property 'abc'"}` |
| 400 | Адрес отклонён защитой сервера (например, содержит `%2e%2e`) | `{"error": "Bad Request"}` |
| 401 | Нет токена, токен неверный или истёк | **пустое тело** |
| 401 | Неверный email или пароль при входе | `{"error": "Invalid email or password"}` |
| 404 | Объект не найден (или он чужой) | `{"error": "..."}` |
| 404 | Нет такого адреса (`/api/nothing`) | `{"error": "Not Found"}` |
| 405 | Метод не поддерживается (`PATCH /api/applications/1`). Заголовок `Allow` перечисляет допустимые методы | `{"error": "Method Not Allowed"}` |
| 409 | Email уже занят | `{"error": "Email already registered"}` |
| 409 | Вакансия уже в трекере | `{"error": "Vacancy already in tracker"}` |
| 500 | Неожиданная ошибка на сервере. Подробности не раскрываются, их видно только в логах сервера | `{"error": "Internal Server Error"}` |

**Тело ошибки всегда JSON** с полем `error` или ошибками полей. Пустое тело только у `401` (нет токена) и у `403` (запрос из браузера с неразрешённого адреса, см. CORS).

**`401` с пустым телом всегда значит «нужно войти»**: токена нет, он неверный или истёк. Фронтенд может в этом случае удалять токен и вести на экран входа S03. (`401` с телом `{"error": "Invalid email or password"}` бывает только у `POST /api/auth/login` — это ошибка формы входа.) Одна оговорка: в закрытой части API (всё, кроме `/api/auth/**` и `GET /api/vacancies/**`) запрос **без токена** получит `401` раньше, чем сервер проверит, существует ли адрес. Так задумано: незнакомец не может перебором узнать, какие закрытые адреса есть.

---

## Известные проблемы

Сейчас известных проблем нет. Если бэкенд найдёт поведение, которое расходится с этим документом, он запишет его сюда.

---

## Auth — регистрация и вход

Используется на экранах S02 (Регистрация) и S03 (Вход).

### POST `/api/auth/register`

Создаёт пользователя и сразу возвращает токен (отдельно входить после регистрации не нужно).

**Тело запроса:**

| Поле | Тип | Обязательно | Правила |
|---|---|---|---|
| `email` | string | да | формат email, ещё не зарегистрирован |
| `username` | string | да | не пустое (это имя, которое показываем в интерфейсе) |
| `password` | string | да | от 8 до 72 символов |

```json
{
  "email": "almas@example.com",
  "username": "Almas",
  "password": "secret123"
}
```

**Ответ `201 Created`:**

```json
{
  "token": "eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOi...",
  "email": "almas@example.com",
  "username": "Almas"
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Поля не прошли проверку | `{"email": "...", "username": "...", "password": "..."}` — только поля с ошибками |
| 409 | Email уже занят | `{"error": "Email already registered"}` |

### POST `/api/auth/login`

**Тело запроса:**

| Поле | Тип | Обязательно |
|---|---|---|
| `email` | string | да |
| `password` | string | да |

```json
{
  "email": "almas@example.com",
  "password": "secret123"
}
```

**Ответ `200 OK`** — такой же, как у регистрации:

```json
{
  "token": "eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOi...",
  "email": "almas@example.com",
  "username": "Almas"
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Пустой email или пароль | `{"email": "...", "password": "..."}` |
| 401 | Неверный email **или** пароль | `{"error": "Invalid email or password"}` |

Ответ одинаковый для «нет такого email» и «неверный пароль» — специально, чтобы по ответу нельзя было узнать, кто зарегистрирован. На экране S03 показываем «Неверный email или пароль».

---

## Me — профиль

🔒 Требует `Authorization: Bearer <token>`. Экран S11 (Профиль), позже — S04 (Онбординг) и S22 (Настройки: язык).

`id` в адресе нет: сервер берёт пользователя из токена, поэтому получить или изменить чужой профиль невозможно.

**Направления** (`direction`):

| Значение | На экране |
|---|---|
| `BACKEND` | Backend |
| `FRONTEND` | Frontend |
| `FULLSTACK` | Fullstack |
| `MOBILE` | Mobile |
| `QA` | QA |
| `DEVOPS` | DevOps |
| `DATA` | Data |
| `DESIGN` | Design |
| `OTHER` | Другое |

**Уровни** (`level`):

| Значение | На экране |
|---|---|
| `STUDENT` | Студент |
| `JUNIOR` | Junior |
| `MIDDLE` | Middle |
| `SENIOR` | Senior |

**Объект «профиль»:**

| Поле | Тип | Может быть `null` | Описание |
|---|---|---|---|
| `email` | string | нет | email (только чтение — в `PUT` не меняется) |
| `username` | string | нет | имя |
| `direction` | string | да | направление |
| `skills` | string[] | нет | навыки в порядке, в котором их указал пользователь; может быть `[]` |
| `level` | string | да | уровень |
| `city` | string | да | город, свободный текст |
| `githubUrl` | string | да | ссылка на GitHub |
| `linkedinUrl` | string | да | ссылка на LinkedIn |
| `language` | string | нет | язык интерфейса: `kk`, `ru` или `en`. У нового пользователя — `ru` |

Аватара пока нет: на S11 показываем кружок с первой буквой имени.

### GET `/api/me`

**Ответ `200 OK`** — профиль. Сразу после регистрации:

```json
{
  "email": "almas@example.com",
  "username": "Almas",
  "direction": null,
  "skills": [],
  "level": null,
  "city": null,
  "githubUrl": null,
  "linkedinUrl": null,
  "language": "ru"
}
```

После входа фронтенд может взять отсюда `language` и переключить интерфейс на язык пользователя.

**Ошибки:** `401` — нет токена / токен истёк.

### PUT `/api/me`

Изменяет профиль.

> ⚠️ Это **полная замена**: отправляйте все поля формы. Поля, которых нет в запросе, станут пустыми (`null`, у `skills` — `[]`). Исключение — `language`: если его не прислать, останется прежним. Поэтому смена языка в S22 и редактирование профиля в S11 не мешают друг другу.

**Тело запроса:**

| Поле | Тип | Обязательно | Правила |
|---|---|---|---|
| `username` | string | да | не пустое, до 100 символов |
| `direction` | string | нет | значение из таблицы направлений |
| `skills` | string[] | нет | до 30 навыков, каждый не пустой и до 50 символов. Пробелы по краям убираются, повторы без учёта регистра выкидываются (`"Java"`, `"java"` → `"Java"`) |
| `level` | string | нет | значение из таблицы уровней |
| `city` | string | нет | до 100 символов |
| `githubUrl` | string | нет | только `https://github.com/...` или `https://www.github.com/...`; пустая строка = нет ссылки |
| `linkedinUrl` | string | нет | только `https://linkedin.com/...`, `https://www.linkedin.com/...` или региональный поддомен вроде `https://kz.linkedin.com/...`; пустая строка = нет ссылки |
| `language` | string | нет | `kk`, `ru` или `en` |

Ссылки проверяются строго, чтобы в профиль нельзя было сохранить опасную ссылку (например, `javascript:...`). Если пользователь ввёл `github.com/almas` без `https://`, фронтенду стоит дописать `https://` перед отправкой.

```json
{
  "username": "Almas",
  "direction": "BACKEND",
  "skills": ["Java", "Spring", "PostgreSQL"],
  "level": "STUDENT",
  "city": "Алматы",
  "githubUrl": "https://github.com/almas",
  "linkedinUrl": "https://www.linkedin.com/in/almas",
  "language": "kk"
}
```

**Ответ `200 OK`** — обновлённый профиль:

```json
{
  "email": "almas@example.com",
  "username": "Almas",
  "direction": "BACKEND",
  "skills": ["Java", "Spring", "PostgreSQL"],
  "level": "STUDENT",
  "city": "Алматы",
  "githubUrl": "https://github.com/almas",
  "linkedinUrl": "https://www.linkedin.com/in/almas",
  "language": "kk"
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Поля не прошли проверку | `{"language": "must be one of: kk, ru, en", "githubUrl": "must be a https://github.com/... link", "username": "..."}` — только поля с ошибками |
| 400 | Ошибка в конкретном навыке | ключ с номером навыка (с 0): `{"skills[0]": "..."}` |
| 400 | Неизвестное значение `direction` / `level`, битый JSON | `{"error": "Invalid request body"}` |
| 401 | Нет токена / токен истёк | пустое |

---

## Applications — трекер откликов

🔒 Все эндпоинты требуют `Authorization: Bearer <token>`. Используются на экранах S07 (Трекер) и S08 (Создание / редактирование отклика).

Пользователь видит и меняет **только свои** отклики. Чужой отклик отвечает `404`, как будто его нет.

**Статусы** (`status`):

| Значение | На экране (колонка канбана S07) |
|---|---|
| `APPLIED` | Отправлено |
| `INTERVIEW` | Собеседование |
| `OFFER` | Оффер |
| `REJECTED` | Отказ |

**Объект «отклик»** (так он приходит во всех ответах):

| Поле | Тип | Может быть `null` | Описание |
|---|---|---|---|
| `id` | number | нет | идентификатор |
| `companyName` | string | нет | компания |
| `jobTitle` | string | нет | должность |
| `jobUrl` | string | да | ссылка на вакансию |
| `status` | string | нет | один из статусов выше |
| `appliedDate` | string (дата) | нет | дата отклика, `YYYY-MM-DD` |
| `interviewDate` | string (дата и время) | да | дата собеседования, `YYYY-MM-DDTHH:mm:ss` |
| `notes` | string | да | заметки, до 2000 символов |
| `vacancyId` | number | да | из какой вакансии Jobflow создан отклик. `null` — добавлен вручную, **или вакансия уже удалена** как устаревшая (данные отклика при этом остаются) |

**Тело запроса для создания и изменения** (одинаковое):

| Поле | Тип | Обязательно | Правила |
|---|---|---|---|
| `companyName` | string | да* | не пустое, до 255 символов |
| `jobTitle` | string | да* | не пустое, до 500 символов |
| `jobUrl` | string | нет | до 1000 символов |
| `status` | string | нет | один из статусов; при создании по умолчанию `APPLIED` |
| `appliedDate` | string | да* | `YYYY-MM-DD` |
| `interviewDate` | string | нет | `YYYY-MM-DDTHH:mm:ss` |
| `notes` | string | нет | до 2000 символов |
| `vacancyId` | number | нет | id вакансии из `/api/vacancies`. Учитывается **только при создании**, в `PUT` игнорируется |

\* При создании из вакансии (`vacancyId` указан) эти поля можно не присылать — см. ниже.

### POST `/api/applications`

Создаёт отклик. Два способа.

**1. Вручную** (форма S08) — `companyName`, `jobTitle`, `appliedDate` обязательны:

```json
{
  "companyName": "Kaspi",
  "jobTitle": "Java Intern",
  "jobUrl": "https://example.com/job/1",
  "appliedDate": "2026-11-20",
  "notes": "Applied via site"
}
```

**Ответ `201 Created`:**

```json
{
  "id": 1,
  "companyName": "Kaspi",
  "jobTitle": "Java Intern",
  "jobUrl": "https://example.com/job/1",
  "status": "APPLIED",
  "appliedDate": "2026-11-20",
  "interviewDate": null,
  "notes": "Applied via site",
  "vacancyId": null
}
```

**2. Из вакансии** — кнопка «Добавить в трекер» на S06 (flow F2: сразу в колонку «Отправлено»). Достаточно одного поля:

```json
{ "vacancyId": 14 }
```

Сервер сам заполнит то, чего нет в запросе: `companyName` ← компания вакансии, `jobTitle` ← название, `jobUrl` ← ссылка на вакансию, `appliedDate` ← сегодня (по времени Казахстана). Поля, присланные в запросе, важнее данных вакансии — например, можно сразу передать `"status": "INTERVIEW"` или свою дату.

Ответ `201 Created`:

```json
{
  "id": 3,
  "companyName": "Lemon.io",
  "jobTitle": "Senior React Full-stack Developer",
  "jobUrl": "https://remotive.com/remote-jobs/software-development/senior-react-full-stack-developer-2091138",
  "status": "APPLIED",
  "appliedDate": "2026-12-20",
  "interviewDate": null,
  "notes": null,
  "vacancyId": 14
}
```

Одну вакансию можно добавить в свой трекер **только один раз** (у других пользователей — свои трекеры). Повторное нажатие вернёт `409` — на S06 его стоит показать как «Уже в трекере».

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Поля не прошли проверку | `{"appliedDate": "must not be null", "companyName": "must not be blank", "jobTitle": "must not be blank"}` — только поля с ошибками |
| 400 | Тело не читается (битый JSON, неизвестный статус, неверный формат даты) | `{"error": "Invalid request body"}` |
| 401 | Нет токена / токен истёк | пустое |
| 404 | Вакансии с таким `vacancyId` нет (или она удалена как устаревшая) | `{"error": "Vacancy not found"}` |
| 409 | Эта вакансия уже в моём трекере | `{"error": "Vacancy already in tracker"}` |

### GET `/api/applications`

Список моих откликов по страницам.

**Параметры (все необязательные):**

| Параметр | По умолчанию | Описание |
|---|---|---|
| `status` | — (все) | `APPLIED`, `INTERVIEW`, `OFFER`, `REJECTED` |
| `page` | `0` | номер страницы |
| `size` | `10` | размер страницы |
| `sort` | `appliedDate,desc` | поля: `id`, `companyName`, `jobTitle`, `status`, `appliedDate`, `interviewDate` |

Пример: `GET /api/applications?status=INTERVIEW&page=0&size=10&sort=appliedDate,desc`

> Для канбана S07 удобно делать 4 запроса — по одному на колонку с `status=...`, а цифры для шапки брать из `/api/applications/stats`.

**Ответ `200 OK`:**

```json
{
  "content": [
    {
      "id": 2,
      "companyName": "Kolesa",
      "jobTitle": "Backend Dev",
      "jobUrl": null,
      "status": "INTERVIEW",
      "appliedDate": "2026-12-01",
      "interviewDate": "2026-12-10T15:00:00",
      "notes": null,
      "vacancyId": null
    }
  ],
  "page": { "size": 10, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Неверный статус | `{"error": "Invalid value for parameter 'status'"}` |
| 400 | Неверное поле сортировки | `{"error": "Unknown sort property 'abc'"}` |
| 401 | Нет токена / токен истёк | пустое |

### GET `/api/applications/stats`

Статистика для шапки трекера S07.

**Ответ `200 OK`:**

```json
{
  "total": 2,
  "byStatus": { "APPLIED": 1, "INTERVIEW": 1, "REJECTED": 0, "OFFER": 0 },
  "interviewRate": 0.5,
  "offerRate": 0.0
}
```

| Поле | Описание |
|---|---|
| `total` | всего откликов |
| `byStatus` | сколько в каждом статусе; все 4 ключа есть всегда, даже с нулём |
| `interviewRate` | доля откликов, дошедших до собеседования: `(INTERVIEW + OFFER) / total`, от 0 до 1, три знака после запятой. Для процентов умножьте на 100 |
| `offerRate` | доля офферов: `OFFER / total`, от 0 до 1 |

Если откликов нет — `total: 0`, обе доли `0.0`.

**Ошибки:** `401` — нет токена / токен истёк.

### GET `/api/applications/{id}`

Один отклик. **Ответ `200 OK`** — объект «отклик».

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | `id` не число | `{"error": "Invalid value for parameter 'id'"}` |
| 404 | Нет такого или он чужой | `{"error": "Application not found: 999999"}` |
| 401 | Нет токена / токен истёк | пустое |

### PUT `/api/applications/{id}`

Изменяет отклик. Тело — как при создании.

> ⚠️ Это **полная замена**: отправляйте все поля формы. Поля `jobUrl`, `interviewDate`, `notes`, которых нет в запросе, станут `null`. Исключения: `status` — если его не прислать, он останется прежним; `vacancyId` в `PUT` игнорируется, связь с вакансией не меняется. `companyName`, `jobTitle`, `appliedDate` в `PUT` обязательны всегда.

Пример — перевести отклик в «Оффер»:

```json
{
  "companyName": "Kaspi",
  "jobTitle": "Java Intern",
  "jobUrl": "https://example.com/job/1",
  "status": "OFFER",
  "appliedDate": "2026-11-20",
  "interviewDate": null,
  "notes": "Applied via site"
}
```

**Ответ `200 OK`** — обновлённый объект «отклик».

**Ошибки:** как у создания (400, 401) плюс `404` — нет такого или он чужой.

### DELETE `/api/applications/{id}`

Удаляет отклик. **Ответ `204 No Content`**, тело пустое.

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 404 | Нет такого, чужой или уже удалён | `{"error": "Application not found: 1"}` |
| 401 | Нет токена / токен истёк | пустое |

---

## Vacancies — вакансии

Публичные: токен **не нужен**. Используются на экранах S01 (Главная — свежие вакансии, поиск), S05 (Список) и S06 (Карточка вакансии).

Вакансии загружаются с hh.kz и Remotive при запуске сервера и затем каждые 6 часов. Вакансии, которые не встречались в источнике 14 дней, удаляются — поэтому сохранённая ссылка на вакансию со временем может начать отвечать `404`.

**Значения-перечисления:**

`source` — источник (бейдж на карточке):

| Значение | Бейдж |
|---|---|
| `HH` | hh.kz |
| `REMOTIVE` | Remotive |

`experience` — требуемый опыт:

| Значение | На экране |
|---|---|
| `NO_EXPERIENCE` | Без опыта |
| `BETWEEN_1_AND_3` | 1–3 года |
| `BETWEEN_3_AND_6` | 3–6 лет |
| `MORE_THAN_6` | Более 6 лет |

**Объект «вакансия»:**

| Поле | Тип | Может быть `null` | Описание |
|---|---|---|---|
| `id` | number | нет | идентификатор в Jobflow |
| `source` | string | нет | `HH` или `REMOTIVE` |
| `title` | string | нет | название |
| `companyName` | string | да | компания |
| `companyLogo` | string | да | URL логотипа |
| `city` | string | да | город (на языке источника, например `"Алматы"`); у удалённых вакансий Remotive обычно `null` |
| `remote` | boolean | нет | удалённая работа |
| `locationNote` | string | да | где можно работать, текстом от источника (например `"USA"`, `"Worldwide"`) |
| `salaryFrom` | number | да | зарплата от |
| `salaryTo` | number | да | зарплата до |
| `salaryCurrency` | string | да | валюта: `KZT`, `RUR`, `USD`… |
| `salaryText` | string | да | зарплата строкой, когда источник не даёт чисел (Remotive: `"$75k - $95k"`) |
| `experience` | string | да | см. таблицу выше; у Remotive `null` |
| `employmentType` | string | да | тип занятости текстом от источника (`"Full time"`, `"Полная занятость"`) |
| `skills` | string[] | нет | навыки для чипсов; может быть пустым `[]` |
| `description` | string | да | **только в `GET /api/vacancies/{id}`**. Обычный текст без HTML; абзацы разделены `\n`, пункты списков начинаются с `• `. Выводить с сохранением переносов строк (`white-space: pre-line`) |
| `url` | string | нет | ссылка на вакансию на сайте источника — для кнопки «Откликнуться на сайте» |
| `publishedAt` | string | да | когда опубликована, UTC |

**Как показывать зарплату:** если есть `salaryFrom` или `salaryTo` — собрать из чисел и `salaryCurrency` («от 300 000 KZT», «до 500 000 KZT», «300 000 – 500 000 KZT»); иначе, если есть `salaryText`, — показать его; иначе — «Зарплата не указана».

### GET `/api/vacancies`

Поиск вакансий с фильтрами. Элементы списка — объект «вакансия» **без** `description`.

**Параметры (все необязательные; фильтры складываются через «И»):**

| Параметр | Тип | Описание |
|---|---|---|
| `q` | string | текст; ищется в названии, компании и навыках, без учёта регистра |
| `city` | string | город, точное совпадение без учёта регистра. Список городов — `GET /api/vacancies/cities` |
| `remote` | boolean | `true` — только удалённые, `false` — только офисные |
| `experience` | string | значение из таблицы опыта |
| `source` | string | `HH` или `REMOTIVE` |
| `salaryFrom` | number | желаемая зарплата: подходят вакансии, где `salaryTo` (или `salaryFrom`, если `salaryTo` нет) не меньше этого числа. Вакансии без чисел в зарплате отсекаются. Валюта не пересчитывается |
| `page` | number | по умолчанию `0` |
| `size` | number | по умолчанию `20`, максимум `100` (больше — сервер молча вернёт 100) |
| `sort` | string | **Только два поля:** `publishedAt` (дата) и `salaryFrom` (зарплата), направление `asc` или `desc`. По умолчанию `publishedAt,desc` (сначала новые). Для «по зарплате» — `salaryFrom,desc`. Любое другое поле → `400` |

**Как устроена сортировка:**
- Вакансии без значения в поле сортировки (без зарплаты, без даты) **всегда в конце списка**, в любом направлении.
- Если значения совпадают (одна дата, у всех вакансий Remotive нет зарплаты), порядок задаёт `id`: новее — выше. Поэтому порядок всегда один и тот же, и при листании страниц («Показать ещё») вакансии **не повторяются и не пропадают**. Оговорка: импорт раз в 6 часов добавляет и удаляет вакансии, и если он прошёл между запросами страниц, список сдвинется.

Пример: `GET /api/vacancies?q=java&city=Алматы&remote=false&experience=BETWEEN_1_AND_3&page=0&size=20`

**Ответ `200 OK`:**

```json
{
  "content": [
    {
      "id": 1,
      "source": "REMOTIVE",
      "title": "Relentlessly Curious Payments Operations Specialist",
      "companyName": "YNAB",
      "companyLogo": "https://remotive.com/job/2091220/logo",
      "city": null,
      "remote": true,
      "locationNote": "USA",
      "salaryFrom": null,
      "salaryTo": null,
      "salaryCurrency": null,
      "salaryText": "$75k - $95k",
      "experience": null,
      "employmentType": "Full time",
      "skills": ["accounting", "go", "sql"],
      "url": "https://remotive.com/remote-jobs/finance/relentlessly-curious-payments-operations-specialist-2091220",
      "publishedAt": "2026-12-17T08:53:56Z"
    }
  ],
  "page": { "size": 20, "number": 0, "totalElements": 13, "totalPages": 1 }
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | Неверное значение фильтра (`remote=abc`, `experience=GURU`) | ошибки полей: `{"remote": "Failed to convert value ..."}` — ключ = имя параметра |
| 400 | Сортировка по полю, кроме `publishedAt` и `salaryFrom` (`sort=abc`, `sort=salaryTo`, `sort=id`) | `{"error": "Unknown sort property 'abc'"}` |

### GET `/api/vacancies/{id}`

Одна вакансия — объект «вакансия» **с** полем `description`.

**Ответ `200 OK`:**

```json
{
  "id": 1,
  "source": "REMOTIVE",
  "title": "Relentlessly Curious Payments Operations Specialist",
  "companyName": "YNAB",
  "companyLogo": "https://remotive.com/job/2091220/logo",
  "city": null,
  "remote": true,
  "locationNote": "USA",
  "salaryFrom": null,
  "salaryTo": null,
  "salaryCurrency": null,
  "salaryText": "$75k - $95k",
  "experience": null,
  "employmentType": "Full time",
  "skills": ["accounting", "go", "sql"],
  "description": "About Us\n\nWe’re YNAB (“why-nab”), a fintech company...",
  "url": "https://remotive.com/remote-jobs/finance/relentlessly-curious-payments-operations-specialist-2091220",
  "publishedAt": "2026-12-17T08:53:56Z"
}
```

**Ошибки:**

| Код | Когда | Тело |
|---|---|---|
| 400 | `id` не число | `{"error": "Invalid value for parameter 'id'"}` |
| 404 | Нет такой вакансии (или она уже удалена как устаревшая) | `{"error": "Vacancy not found"}` |

### GET `/api/vacancies/cities`

Все города, в которых сейчас есть вакансии, по алфавиту — для выпадающего фильтра на S05.

**Ответ `200 OK`:**

```json
["Актобе", "Алматы", "Астана"]
```

Может быть пустым `[]` (например, пока не подключён hh.kz — у Remotive городов нет).
