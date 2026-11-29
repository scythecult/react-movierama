# Как добавить мок

В `local` и `test` браузер и SSR не вызывают Express API. Ответ `/v1` собирает MSW. Настоящий сервис в `src/server/services` при `npm run dev` не исполняется. Менять только его и проверять в `dev` — значит проверять не тот код.

Режимы — в [конфигурации](../infrastructure/configuration.md). Общая память моков — в [ограничениях](../architecture/limitations.md).

## Где что лежит

```
mocks/handlers/<ресурс>.ts   обработчики http.get / post / put
mocks/handlers/index.ts      общий массив handlers
mocks/data/<ресурс>.ts       фикстуры
mocks/state/store.ts         изменяемые пользователи и выбранный город
mocks/helpers/http.ts        сборка URL и JSON в форме API
mocks/node.ts                setupServer для SSR
mocks/browser.ts             setupWorker для браузера и Storybook
```

`apiUrl(path)` даёт шаблон `*/v1<path>`. Звёздочка совпадает и с origin SSR, и с origin API. В `watch` эти обработчики не стартуют, комментарий в хелпере про это напоминает.

`jsonData(payload)` отвечает `{ data: payload }` с нужным статусом — так же, как контроллеры. Ошибки собирайте через `jsonError` или `domainError`, чтобы клиентский `apiClient` разобрал `errorMap`.

## Новый обработчик

1. Фикстуру положите в `mocks/data`, если это постоянный набор. Если запись должна переживать запрос (новый пользователь, выбранный город), храните её в `mockApiStore` и добавьте метод. `reset()` обязан вернуть начальное состояние: E2E и тесты делят один экземпляр.
2. Создайте `mocks/handlers/<ресурс>.ts`. Путь импортируйте из `AppRoute` / `ApiRoute`, не копируйте строку.

```ts
export const filmsHandlers = [
  http.get(apiUrl(AppRoute.FILMS), () => {
    return jsonData({ films: MOCK_FILMS });
  }),
];
```

3. Добавьте массив в `handlers` в `mocks/handlers/index.ts`. И `listenMockServer`, и browser worker, и Storybook берут этот список. Третий список заводить не нужно.

Браузерный worker собирает тот же список и тянет импортированные модули, в том числе `User` и сущности зала. Эти модули не должны импортировать `src/server/env.ts`: значение уехало бы в бандл. Линтер это запрещает. Как устроены две схемы — в [конфигурации](../infrastructure/configuration.md).
4. Если ответ зависит от сессии, читайте `currentUser(request)` из `mocks/helpers/session.ts`. Cookie `seats.sid` — это сессия моков. `connect.sid` в `local` никто не ставит.

Обработчика нет в списке — MSW пишет предупреждение (`mocks/helpers/unhandled.ts`, для статики, `/src/` и хостов вроде `ip-api.com` предупреждение гасится) и пропускает запрос дальше. На origin SSR такой `/v1` доходит до Express и заканчивается текстом `Ssr not found`: рендер пути с `/v1` не рисует.

## Когда править ещё и сервер

`npm run dev:watch` и production мок не вызывают. Контракт `{ data }` и коды ошибок должны совпадать у handler и у контроллера. Фикстура и `src/server/db/mocks` могут расходиться по составу записей специально (разные хранилища), но форма объекта — общая, типы лежат в `src/common/entities`.

Storybook использует те же handlers. Если стори нужна особая выборка, наполните кэш через хелперы `.storybook/helpers.ts`, не заводите второй worker.

## Проверка

`npm run dev`, действие в UI, в консоли браузера нет непропущенного запроса MSW. Для SSR откройте документ и убедитесь, что разметка уже содержит данные: серверный `fetch` тоже перехвачен, иначе loader нарисовал бы пустое состояние.

Поведение настоящего маршрута проверяется отдельно, в `npm run dev:watch`.
