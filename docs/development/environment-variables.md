# Переменные окружения

Каталог имён, которые читает `src/common/env.ts`. Как файлы накладываются друг на друга, чем режимы отличаются и какие имена попадают в браузер — в [конфигурации](../infrastructure/configuration.md). Как добавить имя — в [инструкции](../guides/adding-env-variable.md).

Все переменные необязательны. Пустое значение заменяется умолчанием из Zod. Неверное значение (не тот enum, не URL, не `true`/`false`) роняет процесс в момент импорта `env.ts`, до `listen`.

Булевы поля принимают только строки `true` и `false`.

`APP_PORT` и `APP_URL` в таблицу включены, потому что они проходят схему и вшиваются в бандл. Код серверов их не читает: SSR слушает `SSR_PORT`, API слушает `API_PORT`.

Колонка «Где читается» означает процесс, который реально использует значение. Дополнительно каждое имя из списка `PROCESS_ENV_KEYS` в `vite.config.ts` подменяется в клиентском бандле и в Vite-бандле `entryServer.js` на этапе сборки. Сегодня в этом списке все переменные ниже.

| Переменная | Тип | По умолчанию | Пример | Где читается | Назначение |
| --- | --- | --- | --- | --- | --- |
| `NODE_ENV` | `development` \| `test` \| `production` | `development` | `production` | SSR, API, сборка Vite, клиентский бандл | Ветка статики, уровень лога, включение `pino-pretty`, минификация Vite |
| `APP_MODE` | `local` \| `watch` \| `prod` \| `test` | `local` | `watch` | SSR (решает, звать ли MSW), клиент и SSR-бандл React (базовый URL `apiClient`) | Какой источник JSON использовать. Код API на режим не ветвится |
| `SSR_PORT` | число | `3001` | `3001` | Процесс SSR | Порт `listen` |
| `SSR_URL` | URL | `http://localhost:3001` | `http://localhost:3001` | SSR (лог и CORS API как `Config.ssrUrl`), Playwright `baseURL`, клиент в `local`/`test` | Origin документов. API разрешает этот origin в CORS |
| `API_PORT` | число | `9666` | `9666` | Процесс API | Порт `listen` |
| `API_URL` | URL | `http://localhost:9666` | `http://localhost:9666` | Клиент и SSR-бандл React при `APP_MODE` `watch` или `prod`, лог API | Куда `apiClient` шлёт `/v1` |
| `APP_PORT` | число | `3001` | `5173` | Только схема и бандл | Сейчас не используется кодом listen |
| `APP_URL` | URL | `http://localhost:3001` | `http://localhost:5173` | Только схема и бандл | Сейчас не используется |
| `BASE_URL` | путь, начинается и заканчивается на `/` | `/` | `/` | Vite `base` при сборке и dev | Префикс ассетов |
| `IS_E2E_TEST_DEBUG_MODE` | `true` \| `false` | `false` | `false` | Процесс Playwright | `true` запускает браузер с окном |
| `IS_MOCK_GEOLOCATION` | `true` \| `false` | `false` | `false` | Процесс API (`GeolocationApi` или `GeolocationMockApi`) и MSW (`mocks/helpers/geolocation.ts`) | Не ходить в ip-api и взять город из фикстуры |
| `BCRYPT_SALT_ROUNDS` | число | `10` | `10` | Процесс API, `hashPassword` | Стоимость хеша пароля. Это не секрет, но и не настройка интерфейса |
| `LOG_LEVEL` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` \| `silent` | пусто: в development `debug`, в test и production `info` | `info` | SSR и API | Уровень pino. В юнит-тестах setup принудительно ставит `silent` |

Текущий `.env` задаёт порты, URL с подстановкой `${APP_PORT}` / `${SSR_PORT}` / `${API_PORT}`, `APP_MODE=local`, `IS_E2E_TEST_DEBUG_MODE=false`, `IS_MOCK_GEOLOCATION=false`, `BCRYPT_SALT_ROUNDS=10`. `NODE_ENV` и `LOG_LEVEL` в файле не заданы.

Секрета сессии среди переменных нет. Он записан литералом в `sessionMiddleware`. Новые секреты в эту таблицу и в `PROCESS_ENV_KEYS` не добавляются: список целиком вшивается в браузерный бандл. Порядок добавления серверной и клиентской переменной — в [инструкции](../guides/adding-env-variable.md).
