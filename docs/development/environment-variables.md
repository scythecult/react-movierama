# Переменные окружения

Каталог имён, которые читают `src/common/env.ts` (публичные) и `src/server/env.ts` (процесс API и SSR). `IS_E2E_TEST_DEBUG_MODE` читает только Playwright. Как файлы накладываются друг на друга, чем режимы отличаются и какие имена попадают в браузер — в [конфигурации](../infrastructure/configuration.md). Как добавить имя — в [инструкции](../guides/adding-env-variable.md).

Все переменные необязательны. Умолчание Zod ставится, когда значение `undefined`, а не когда строка пустая. Пустая `LOG_LEVEL` до схемы заменяется на `undefined`. `BCRYPT_SALT_ROUNDS` и `IS_E2E_TEST_DEBUG_MODE` через Zod не проходят: пустое значение даёт умолчание, неверное роняет чтение. Остальные неверные значения (не тот enum, не URL, не `true`/`false`) роняют процесс в момент импорта схемы, до `listen`.

Булевы поля принимают только строки `true` и `false`. SSR слушает `SSR_PORT`, API слушает `API_PORT`.

Колонка «Где читается» означает процесс, который реально использует значение. `PUBLIC_ENV_KEYS` в `src/common/env.ts` — это список Vite `define`. `APP_MODE`, `API_URL` и `SSR_URL` входят в клиентский `Config` и в `entryServer.js`. `IS_MOCK_GEOLOCATION` из того же списка читает только хелпер браузерного MSW; production-сборка вырезает worker, и флаг в `dist/client` не остаётся. Процесс API читает этот флаг ещё раз из `src/server/env.ts` при старте. Остальные имена в `define` не входят.

| Переменная | Тип | По умолчанию | Пример | Где читается | Назначение |
| --- | --- | --- | --- | --- | --- |
| `NODE_ENV` | `development` \| `test` \| `production` | `development` | `production` | SSR, API, сборка Vite | Ветка статики, уровень лога, включение `pino-pretty`, минификация Vite. В клиентский `Config` не входит: браузерный MSW смотрит на `import.meta.env.PROD` |
| `APP_MODE` | `local` \| `watch` \| `prod` \| `test` | `local` | `watch` | SSR (решает, звать ли MSW), клиент и SSR-бандл React (базовый URL `apiClient`) | Какой источник JSON использовать. Код API на режим не ветвится |
| `SSR_PORT` | число | `3001` | `3001` | Процесс SSR | Порт `listen` |
| `SSR_URL` | URL | `http://localhost:3001` | `http://localhost:3001` | SSR (лог и CORS API как `Config.ssrUrl`), Playwright `baseURL`, клиент в `local`/`test` | Origin документов. API разрешает этот origin в CORS |
| `API_PORT` | число | `9666` | `9666` | Процесс API | Порт `listen` |
| `API_URL` | URL | `http://localhost:9666` | `http://localhost:9666` | Клиент и SSR-бандл React при `APP_MODE` `watch` или `prod`, лог API | Куда `apiClient` шлёт `/v1` |
| `BASE_URL` | путь, начинается и заканчивается на `/` | `/` | `/` | Vite `base` при сборке и dev | Префикс ассетов |
| `IS_E2E_TEST_DEBUG_MODE` | `true` \| `false` | `false` | `false` | Только Playwright | `true` запускает браузер с окном. В схемы `Config` не входит |
| `IS_MOCK_GEOLOCATION` | `true` \| `false` | `false` | `false` | Процесс API (`GeolocationApi` или `GeolocationMockApi`) и MSW, включая браузерный worker | Не ходить в ip-api и взять город из фикстуры. В `define` есть, в клиентский `Config` не входит |
| `BCRYPT_SALT_ROUNDS` | положительное целое | `10` | `10` | Процесс API и node-MSW, `hashPassword` | Стоимость хеша пароля. В бандл Vite значение не вшивается. Браузерный MSW видит умолчание `10`, потому что в браузере нет `process` |
| `LOG_LEVEL` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` \| `silent` | пусто: в development `debug`, в test и production `info` | `info` | SSR и API | Уровень pino. В юнит-тестах setup принудительно ставит `silent` |

Текущий `.env` задаёт порты, URL с подстановкой `${SSR_PORT}` / `${API_PORT}`, `APP_MODE=local`, `IS_E2E_TEST_DEBUG_MODE=false`, `IS_MOCK_GEOLOCATION=false`, `BCRYPT_SALT_ROUNDS=10`. `NODE_ENV` и `LOG_LEVEL` в файле не заданы.

Секрета сессии среди переменных нет. Он записан литералом в `sessionMiddleware`. Новый секрет добавляется в `src/server/env.ts` и не импортируется из клиентского графа, из `mocks/` и из `src/server/lib/helpers` / `entities`: эти модули доходят до браузерного worker. Порядок — в [инструкции](../guides/adding-env-variable.md).
