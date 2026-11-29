# ADR-008: Публичные и серверные переменные окружения

## Status

Accepted

## Context

Один модуль `src/common/env.ts` читали и браузер, и Express. Vite `define` подменял каждое имя из общего списка, включая порты, `NODE_ENV`, `LOG_LEVEL` и `BCRYPT_SALT_ROUNDS`. Список совпадал со схемой, поэтому серверное значение оказывалось строковым литералом в `dist/client` и в `dist/ssr/entryServer.js`.

Отдельный риск — граф MSW. Браузерный worker импортирует `User` и хелперы из `src/server/lib`. Импорт `src/server/env.ts` из этого графа втащил бы в бандл все поля процесса, не только то имя, которое нужно хешу пароля.

## Decision

Две схемы.

`src/common/env.ts` хранит то, что имеет право увидеть браузер: `APP_MODE`, `API_URL`, `SSR_URL`. Список `PUBLIC_ENV_KEYS` лежит там же, и `vite.config.ts` подставляет только его. `IS_MOCK_GEOLOCATION` входит в список ради статического чтения в `mocks/helpers/geolocation.ts` и не является полем клиентского `Config`.

`src/server/env.ts` добавляет поля процесса: `NODE_ENV`, порты, `BASE_URL`, `LOG_LEVEL`, `IS_MOCK_GEOLOCATION`. Его импортируют API, SSR и `vite.config.ts`. Из `src/client`, `src/common`, `mocks` и из `src/server/lib/entities` / `helpers` импорт запрещён линтером.

`BCRYPT_SALT_ROUNDS` читает `readBcryptSaltRounds` рядом с `hashPassword`. В браузере нет `process`, worker берёт умолчание. `IS_E2E_TEST_DEBUG_MODE` читает только `playwright.config.ts`.

## Alternatives

- **Один модуль и урезанный `define`.** Серверные имена не вшиваются, пока их нет в списке. Импорт модуля из клиента всё равно исполняет разбор всей схемы в графе Vite, и следующее имя легко снова добавить в список.
- **Префикс `VITE_`.** Так Vite сам отдаёт `import.meta.env` в клиент. Проект уже читает `process.env` статически и проверяет его Zod. Второй канал только раздвоил бы имена.
- **Читать соль только на API и не хешировать в MSW.** Worker перестал бы тянуть `bcrypt`. Мок регистрации тогда расходится с `hashPassword`, которым пользуется API.

## Consequences

Плюсы: секрет и порты не попадают в браузерный бандл из-за общего списка. Сломанная серверная схема по-прежнему роняет `npm run build`, потому что конфиг Vite импортирует `src/server/env.ts`.

Минусы: одно имя иногда читается дважды. `IS_MOCK_GEOLOCATION` проверяет и хелпер worker, и серверная схема. `SSR_URL` запечён в React-бандле и отдельно читается процессом API для CORS. В `prod` клиент для запросов использует запечённый `API_URL`, а не `SSR_URL`.

## Related documents

- [Конфигурация](../infrastructure/configuration.md)
- [Переменные окружения](../development/environment-variables.md)
- [Как добавить переменную](../guides/adding-env-variable.md)
