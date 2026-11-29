# ADR-005: Сборка через Vite и esbuild

## Status

Accepted

## Context

В одном репозитории три разных графа:

- браузерный вход `entryClient.tsx` и `index.html`;
- серверный рендер React `entryServer.tsx`, которому нужны CSS-модули, SVG и `define` окружения, но не нужен слушающий сокет;
- HTTP-серверы Express, которым нужны пакеты Node и которые не должны тащить трансформацию Vite в production-процесс.

Один бандлер на все три графа либо тащит Vite в рантайм навсегда, либо лишает сервер внешних `node_modules` и ломает нативные ожидания пакетов.

## Decision

Сборка из трёх шагов.

1. Vite собирает клиент в `dist/client`.
2. Vite собирает `entryServer.tsx` как SSR-бандл в `dist/ssr/entryServer.js`.
3. esbuild собирает `src/server/ssr/index.ts` и `src/server/api/index.ts` в `dist/ssr/index.js` и `dist/api/index.js`. Пакеты остаются внешними (`packages: 'external'`), формат ESM, у чанков есть хеш.

В разработке Vite живёт внутри процесса SSR как middleware и собирает модули на лету. esbuild и `dist` в dev не участвуют. Production-процесс Vite не запускает: статику отдаёт `sirv`, рендер загружает уже собранный `entryServer.js`.

`process.env` в графах Vite подменяется на этапе сборки. В графах esbuild `Config` читает окружение при старте Node.

## Alternatives

- **Только Vite**, включая бандл Express. Один инструмент. Серверные пакеты и внешние зависимости сложнее удержать внешними, а рантайм всё равно не должен зависеть от dev-сервера.
- **Только esbuild / tsc.** Серверам хватает. Клиенту не хватает: HTML, CSS-модули, SVGR, middleware в dev.
- **Оставить tsx в production.** Так устроен dev. На сервере это лишний компилятор и отсутствие отдельного клиентского бандла со хешами.

## Consequences

Плюсы: production-SSR не поднимает Vite. Клиент получает хешированные `/assets/` и immutable-кэш. Серверные зависимости обновляются в `node_modules`, без пересборки их внутренностей.

Минусы: два каталога делят `dist/ssr`, и это нормально только пока имена входов разные. Окружение React фиксируется сборкой, окружение Express — стартом. Можно запустить процессы с новым `API_URL` и продолжить ходить по старому адресу из бандла. Source map включён и в клиенте, и в серверах.

## Related documents

- [Сборка](../infrastructure/build.md)
- [Деплой](../infrastructure/deployment.md)
- [Конфигурация](../infrastructure/configuration.md)
- [ADR-008](008-public-and-server-env.md)
