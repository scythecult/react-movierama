# npm-скрипты

Каждая команда запускается из корня. `dotenv` в начале скрипта читает `.env` и раскрывает в нём `${...}`. Флаг `-v` перекрывает и файл, и переменные, уже бывшие в окружении. Полный приоритет — в [конфигурации](../infrastructure/configuration.md). Каталог имён — в [переменных](environment-variables.md).

Перед любым скриптом нужен `npm install`. Перед `start` нужен успешный `build`. Перед E2E нужен браузер Chromium (`npx playwright install chromium`).

## Разработка

### `npm run dev`

Поднимает один процесс: `tsx watch src/server/ssr/index.ts`.

- Делает: SSR с Vite middleware и MSW. API не запускается. `fetch` на `/v1` перехватывается моками.
- Режим: `-v APP_MODE=local`. `NODE_ENV` берётся из окружения или становится `development` по умолчанию схемы.
- Watch: изменение серверных файлов перезапускает tsx. Клиентские модули обновляет Vite внутри того же процесса.
- Куда открывать: `SSR_URL`.

### `npm run dev:watch`

`concurrently` держит два процесса и гасит оба, если один упал. В логе префиксы `[SSR]` и `[API]`.

- SSR: `tsx watch src/server/ssr/index.ts` с `-v APP_MODE=watch`. MSW на SSR выключен. И SSR-рендер, и браузер ходят на `API_URL`.
- API: `tsx watch src/server/api/index.ts`. Свой `-v` не передаётся, поэтому `APP_MODE` у этого процесса остаётся тем, что в `.env` (сейчас `local`). На поведение API это не влияет: сервер режим не читает.
- Зависимости: свободны оба порта, `SSR_PORT` и `API_PORT`.

## Сборка и production-запуск

### `npm run build`

Последовательно: `build:client`, `build:ssr`, `build:node`. Падает на первом же шаге.

| Шаг | Команда | Результат |
| --- | --- | --- |
| `build:client` | Vite, `outDir dist/client` | Браузерный бандл и `dist/client/index.html` |
| `build:ssr` | Vite `--ssr src/client/app/entrypoint/entryServer.tsx`, `outDir dist/ssr` | `dist/ssr/entryServer.js` |
| `build:node` | esbuild, `scripts/build-node.mjs` | `dist/ssr/index.js` и `dist/api/index.js` |

У двух Vite-шагов окружение одно: `-v NODE_ENV=production -v APP_MODE=prod`, плюс остальное из `.env`. В бандлы через Vite `define` попадают только имена из `PUBLIC_ENV_KEYS`: `APP_MODE`, `API_URL`, `SSR_URL`, `IS_MOCK_GEOLOCATION`. Порты, `LOG_LEVEL`, `NODE_ENV` и `BCRYPT_SALT_ROUNDS` этот `define` не подменяет. esbuild окружение не читает: он только упаковывает TypeScript, `node_modules` оставляет снаружи (`packages: 'external'`).

Исходники и карта файлов: `sourcemap: true`. Минификация включена, потому что `NODE_ENV=production`.

### `npm start`

`concurrently` запускает `start:ssr` и `start:api`. Оба с `-v NODE_ENV=production -v APP_MODE=prod`.

- `start:ssr` — `node dist/ssr/index.js`. Слушает `SSR_PORT`, статику берёт из `dist/client`, HTML рисует через `dist/ssr/entryServer.js`.
- `start:api` — `node dist/api/index.js`. Слушает `API_PORT`.

Нужен уже собранный `dist`. Vite в этих процессах нет. MSW нет.

`start:ssr` и `start:api` можно запустить по отдельности теми же командами, если второй процесс уже где-то живёт.

## Проверки

### `npm run lint`

`eslint .` по конфигу `eslint.config.js`. Окружение не читает.

### `npm run test:unit`

`vitest run`. Два проекта из `vitest.config.ts`:

- `dom` — файлы `src/**/*.unit.test.tsx`, среда happy-dom;
- `node` — файлы `src/**/*.unit.test.ts`, среда node.

`src/tests/vitest.setup.ts` выставляет тестовые `process.env` и `data-test-id` как test id. Пока процесс Vitest жив, Vite `define` отключён, иначе эти присваивания не сработали бы.

Режима watch у скрипта нет: прогон разовый.

### `npm run test:unit:update`

Тот же прогон с `-u`: перезапись снепшотов.

### `npm run test:coverage`

`vitest run --coverage`. Провайдер v8, отчёты `text` и `html` (каталог `coverage`). В покрытие входит `src/client/**/*.{ts,tsx}`, кроме `*.stories` и `*.e2e.test`. Серверный код в процент не входит, хотя его юнит-тесты исполняются.

### `npm run serve:test`

Один SSR без watch: `tsx src/server/ssr/index.ts` с `-v NODE_ENV=test -v APP_MODE=test`. MSW включён. Лог по умолчанию уровня `info`, без pretty-транспорта. Этот скрипт вызывает Playwright, руками он нужен, только если хочется открыть тестовый стенд и походить по нему.

### `npm run test:e2e`

`dotenv -- playwright test`. Ищет `src/**/*.e2e.test.ts(x)`. `baseURL` — `SSR_URL` из окружения Playwright (файл `.env`). `webServer` сам выполняет `npm run serve:test` и ждёт, пока `SSR_URL` ответит. Вне CI живой сервер на этом URL переиспользуется. Воркеров один. Подробности — в [тестах](testing.md).

### `npm run test:e2e:debug`

То же, плюс `-v IS_E2E_TEST_DEBUG_MODE=true`. Playwright запускает Chromium с окном.

## Storybook

### `npm run storybook`

Storybook на порту `6006`, Vite-фреймворк. Сторисы `src/**/*.stories.tsx`. В `preview` перед стори поднимается MSW, `mockServiceWorker.js` отдаёт плагин в `.storybook/main.ts`.

### `npm run build-storybook`

Статическая сборка Storybook в каталог, который выбирает Storybook по умолчанию (`storybook-static`). На SSR и API не влияет.
