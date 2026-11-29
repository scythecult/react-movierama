# Сборка

`npm run build` собирает три артефакта. Зачем их три — в [ADR-005](../decisions/005-vite-build.md). Как потом запустить — в [деплое](deployment.md). Какие значения запекаются на этом шаге — в [конфигурации](configuration.md).

Команда ждёт `npm install`. Окружение Vite-шагов: `NODE_ENV=production`, `APP_MODE=prod`, остальное из `.env` и уже заданных переменных. esbuild окружение в бандл не вшивает.

## Три шага

```bash
npm run build
```

### 1. `build:client`

`vite build --outDir dist/client`.

Собирает браузерный граф от `index.html`. Точка входа скрипта в шаблоне — `src/client/app/entrypoint/entryClient.tsx`. На выходе `dist/client/index.html` и файлы в `dist/client/assets/` с хешем в имени. Source map включён. CSS-модули получают имена `styles_[local]--[hash]`. SVG, импортированные из кода, обрабатывает SVGR.

`base` равен `BASE_URL`. Для корня сайта это `/`.

На этом шаге Vite подменяет каждое `process.env.ИМЯ` из `PUBLIC_ENV_KEYS`. Браузерный `apiClient` навсегда запоминает `APP_MODE`, `API_URL` и `SSR_URL` такими, какими они были во время сборки. Порты, `LOG_LEVEL`, `NODE_ENV` и `BCRYPT_SALT_ROUNDS` в этот бандл не попадают.

### 2. `build:ssr`

`vite build --ssr src/client/app/entrypoint/entryServer.tsx --outDir dist/ssr`.

Собирает функцию `renderSsrTemplate` и дерево React, которое она рисует. Результат — `dist/ssr/entryServer.js` (и чанки рядом). Это не HTTP-сервер. Express загружает файл в `loadServerEntry` при первом документе.

`define` применяется и здесь. URL, на который SSR-рендер ходит за JSON, тоже запечён. Смена `API_URL` только при запуске `node dist/ssr/index.js` этот бандл не обновляет.

Каталог `dist/ssr` общий со следующим шагом. Vite пишет `entryServer.js`, esbuild пишет `index.js`. Друг друга они не перезаписывают, пока имена входов разные.

### 3. `build:node`

`node scripts/build-node.mjs`.

esbuild, два прогона с общими настройками: бандл, code splitting, `platform: node`, `format: esm`, `packages: external`, source map.

| Вход | Выход |
| --- | --- |
| `src/server/ssr/index.ts` | `dist/ssr/index.js` |
| `src/server/api/index.ts` | `dist/api/index.js` |

`express`, `react` и остальные пакеты остаются в `node_modules` и подключаются в рантайме. Поэтому production-машина ставит зависимости (`npm install`), а не получает один файл без `node_modules`.

`src/server/env.ts` внутри этих двух файлов читает `process.env` при старте процесса. Порты, уровень лога, `NODE_ENV` и `BCRYPT_SALT_ROUNDS` берутся в момент `npm start`, а не в момент esbuild. Публичные поля (`APP_MODE`, URL, `IS_MOCK_GEOLOCATION`) в процессе Express тоже живые: esbuild их не запекает. Запечённая копия тех же публичных полей лежит отдельно, в бандлах Vite.

## Что оказывается в `dist`

```
dist/client/index.html
dist/client/assets/*
dist/ssr/index.js          HTTP-сервер документов
dist/ssr/entryServer.js    renderToString и loader-ы
dist/ssr/chunks/*
dist/api/index.js          HTTP API
```

Каталог `static/` сам по себе в `dist/client` не копируется. Файл попадает в `assets`, если на него ссылается обработанный Vite граф (импорт или URL в `index.html`, который сборщик смог разрешить). Как добавить ресурс — в [инструкции](../guides/adding-static-asset.md).

Повторный `build` перезаписывает `dist`. Чистить его вручную перед сборкой не требуется: Vite и esbuild пишут свои выходы заново.
