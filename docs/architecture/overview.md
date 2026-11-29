# Общая архитектура

Movierama — одно React-приложение и два Express-сервера в одном репозитории. Браузер получает HTML от SSR. JSON приходит либо от API, либо от MSW, в зависимости от `APP_MODE`.

Подробный путь одного запроса — в [рендеринге](rendering.md). Куда класть код — в [структуре](application-structure.md). Почему серверы разделены — в [ADR-004](../decisions/004-separate-servers.md).

## Какие приложения есть

В рантайме участвуют четыре части. Отдельный процесс есть только у SSR и у API. Клиент исполняется в браузере. MSW живёт внутри процесса, который его включил.

| Часть | Процесс | Ответственность |
| --- | --- | --- |
| Клиент | Браузер, бандл Vite | Hydration, навигация, повторные запросы, корзина |
| SSR | `src/server/ssr/index.ts` | HTML-документ, статика, `/health`, таймаут рендера |
| API | `src/server/api/index.ts` | JSON `/v1`, сессия, валидация, чтение данных |
| MSW | Тот же процесс, что SSR, и service worker в браузере | Подмена `/v1` в режимах `local` и `test` |

SSR не выбирает фильмы и не хранит сессию. API не собирает HTML и не знает про React. Клиент не импортирует `src/server`. Общие контракты (пути, типы ответов, Zod-схемы входа) лежат в `src/common` и доступны обеим сторонам.

## Как они взаимодействуют

```mermaid
flowchart TB
  browser["Браузер"]
  ssr["SSR Express"]
  api["API Express"]
  msw["MSW"]
  db["Данные в памяти процесса"]
  geo["ip-api.com"]

  browser -->|"GET страницы"| ssr
  browser -->|"JS, CSS, картинки"| ssr
  browser -->|"JSON /v1 в watch и prod"| api
  browser -->|"JSON /v1 в local и test"| msw
  ssr -->|"fetch во время рендера, watch и prod"| api
  ssr -->|"fetch во время рендера, local и test"| msw
  api --> db
  api --> geo
```

Браузер всегда открывает origin SSR (`SSR_URL`, в `.env` это `http://localhost:3001`). Документ рисует `renderMiddleware`. Файлы скриптов и стилей в dev отдаёт Vite в режиме middleware, в production — `sirv` из `dist/client`.

Запросы `/v1` из React идут через `apiClient` (`src/client/shared/api/api-client/api-client.ts`):

- `APP_MODE=watch` или `APP_MODE=prod` — базовый URL равен `API_URL`. SSR во время рендера и браузер после hydration ходят в настоящий API. MSW выключен.
- `APP_MODE=local` или `APP_MODE=test` — базовый URL равен `SSR_URL`. Отдельный API не нужен. `fetch` перехватывает MSW: в Node его включает SSR-сервер, в браузере — `enableMocks()` до hydration.

`npm run dev` поднимает только SSR в режиме `local`. `npm run dev:watch` поднимает оба процесса и переводит SSR в `watch`. Таблица команд — в [скриптах](../development/scripts.md).

## Границы ответственности

SSR (`createSsrServer`):

- выключает заголовок `X-Powered-By`, доверяет одному прокси-хопу (`trust proxy = 1`), сжимает ответ;
- в production раздаёт `dist/client` и кэширует `/assets/` как immutable;
- в остальных `NODE_ENV` встраивает Vite (`middlewareMode`, `appType: 'custom'`);
- в `local` (если это не production) и в `test` вызывает `listenMockServer()`;
- пишет access-лог после статики, чтобы шум от JS и CSS не попадал в журнал;
- отвечает `GET /health` телом `{ "ok": true }`;
- всё остальное под `/` отдаёт в рендер HTML;
- запросы к файлам и к `/v1` рендер пропускает дальше.

API (`createApiServer`):

- CORS с `origin = SSR_URL` и `credentials: true`;
- `cookie-parser`, JSON-тело, `express-session`;
- `trust proxy = true`, потому что SSR передаёт адрес зрителя в `X-Forwarded-For`;
- `GET /health` и маршруты `src/server/routes/v1`;
- ошибки в JSON через `errorMiddleware`.

Клиент после получения HTML гидрирует разметку и читает три глобальных объекта, которые SSR вставил в `<head>`: кэш React Query, снимок Zustand и данные роутера. Состав этого снимка и запрет класть туда секреты описаны в [конфигурации](../infrastructure/configuration.md#ssr-и-безопасность).

## Внешние зависимости

Продакшен-рантайм:

| Зависимость | Роль |
| --- | --- |
| React 19, React Router | UI и маршруты, в том числе статический роутер на сервере |
| TanStack Query | Серверное состояние и его сериализация |
| Zustand, Immer | Корзина и другие UI-состояния |
| Express 5 | Оба HTTP-сервера |
| express-session, cookie-parser, cors, compression | Сессия и обвязка API |
| Zod | Конфиг и проверка входа API |
| Pino, pino-http | Журналы |
| bcryptjs | Хеш пароля при регистрации через API |
| sirv | Статика в production SSR |
| [ip-api.com](http://ip-api.com/json/) | Город по IP. Вызов делает API, пакета в `package.json` нет |

Сборка и разработка: Vite, esbuild, tsx, dotenv-cli, concurrently, MSW, Vitest, Testing Library, Playwright, Storybook, ESLint.

Чего в репозитории нет: СУБД, Redis, Docker, CI-workflow, i18n-библиотеки, React Helmet. Эти пробелы и их последствия собраны в [ограничениях](limitations.md).

## Режимы одной фразой

Один и тот же код SSR ведёт себя по-разному из-за `NODE_ENV` и `APP_MODE`. Полная матрица — в [конфигурации](../infrastructure/configuration.md).

| Режим | Кто запущен | Откуда JSON |
| --- | --- | --- |
| `local` (`npm run dev`) | Только SSR + Vite | MSW |
| `watch` (`npm run dev:watch`) | SSR + Vite и API | API |
| `test` (`npm run serve:test`, его поднимает Playwright) | SSR без watch | MSW |
| `prod` (`npm start` после сборки) | SSR без Vite и API | API, статика из `dist/client` |
