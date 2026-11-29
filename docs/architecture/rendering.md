# Жизненный цикл запроса

Этот документ — путь одного документа от сокета SSR до hydration в браузере. Состояние, которое при этом сериализуется, разобрано в [потоке данных](data-flow.md). Ошибки конфигурации и правила того, что можно класть в HTML, — в [конфигурации](../infrastructure/configuration.md).

Точка входа SSR — `src/server/ssr/index.ts`. Она вызывает `createSsrServer()` и слушает `SSR_PORT`.

## Как запрос попадает в Express

Цепочка middleware в `createSsrServer`:

1. `compression`.
2. В `local` (когда `NODE_ENV` не `production`) и в `test` — MSW начинает перехватывать серверный `fetch`.
3. В production `sirv` отдаёт файлы из `dist/client`. Запрос на `*.html` пропускается дальше, чтобы документом всегда занимался рендер. Для путей внутри `/assets/` выставляется `Cache-Control: public, max-age=31536000, immutable`.
4. Вне production на это место встаёт Vite (`middlewareMode`, `appType: 'custom'`). Он трансформирует исходники и отдаёт модули.
5. `httpLoggerMiddleware` пишет access-лог. Статика в лог не попадает.
6. `GET /health` отвечает `{ "ok": true }` и до рендера не доходит.
7. `renderMiddlewareBuilder` обрабатывает остальные пути под `/`.
8. `errorMiddleware` ловит то, что middleware передали через `next(error)`.
9. Отдельный обработчик `*not-found` отвечает текстом `Ssr not found`, если запрос так и не был закрыт. Сюда попадают промахи статики и `/v1` на порту SSR. Обычная неизвестная страница туда не попадает: её рисует React Router.

`trust proxy` равен `1`. `request.ip` — адрес зрителя за одним прокси. Этот адрес потом уходит в API как `X-Forwarded-For`.

## Как определяется маршрут

Рендер игнорирует статику (`isStaticRequest`) и любой URL, в котором есть `/v1`, и вызывает `next()`. Остальное — документ.

`renderPage` загружает HTML-шаблон и функцию `renderSsrTemplate`:

- в production шаблон читается один раз из `dist/client/index.html`, функция — из `dist/ssr/entryServer.js`. Успешная загрузка кэшируется на жизнь процесса. Неудачная загрузка сбрасывает кэш, следующий запрос пробует снова;
- вне production Vite на каждый запрос трансформирует корневой `index.html` и загружает `src/client/app/entrypoint/entryServer.tsx` через `ssrLoadModule`.

Шаблон обязан содержать маркеры `<!-- app html -->` и `<!-- app-initial-data -->`. Без них рендер падает.

`renderSsrTemplate` собирает Web `Request` через `createDocumentRequest`: берёт `originalUrl`, отбрасывает запрещённые заголовки Fetch (`host`, `connection`, `content-length`, `transfer-encoding`) и срезает хвостовой слэш. Дальше `createStaticHandler(appRoutes).query(request)` сопоставляет маршрут с деревом из `src/client/app/routers/appRoutes.tsx`.

Дерево сейчас такое:

| id | Путь | Loader | Элемент |
| --- | --- | --- | --- |
| `root` | layout | `rootLoader` | `Layout` |
| `main` | `/` | `mainLoader` | `Main` |
| `film` | `/films/:id` | нет | `Film` |
| `order` | `/order` | `orderLoader` | вложенный index `Order` и `checkout` |
| `unknown` | `*` | `unknownPageLoader` | текст «Page not found», HTTP 404 |

Один и тот же массив `appRoutes` использует сервер (`createStaticHandler`) и браузер (`createBrowserRouter`). Отдельной серверной таблицы страниц нет.

## Как загружаются данные

Loader — это и есть prefetch. Отдельного шага «сначала данные, потом роутер» нет.

`rootLoader` на каждой странице запрашивает текущего пользователя, список городов и выбранный город. `mainLoader` добавляет фильмы и новости. `orderLoader` через `prefetchOrder` берёт город и схему зала.

Loader получает `QueryClient` из `getRouteQueryClient()`. На сервере это клиент текущего запроса. Функция `loadQuery` выполняет `queryClient.query`. Сетевая или прикладная ошибка query превращается в `undefined`, и страница всё равно рисуется. Исключение — отмена: abort пробрасывается наружу и обрывает документ.

`apiClient` во время этого `fetch` читает контекст запроса и добавляет заголовки `cookie`, `x-forwarded-for`, `user-agent`, `accept-language`, `x-request-id`. Так API или MSW видят ту же сессию и тот же адрес, что и исходный документ. В `local` и `test` вызов перехватывает MSW. В `watch` и `prod` он уходит на `API_URL`.

## Как создаётся QueryClient

Внутри `renderSsrTemplate`, на каждый HTTP-запрос:

```ts
const queryClient = createQueryClient({ retry: false });
const store = createAppStore();
```

`retry: false` обязателен на сервере: повтор держал бы соединение, повтор делает уже браузер. `staleTime` по умолчанию — 60 секунд, чтобы гидрация не запускала немедленный refetch и разметка совпала.

Пара `queryClient` + снимок заголовков кладётся в `AsyncLocalStorage` вызовом `runWithRequestContext`. Хранилище создаётся в `entryServer.tsx` и регистрируется через `setRequestContextStorage`. Клиентский бандл `node:async_hooks` не импортирует: в браузере `getRequestContext()` пуст, и `getRouteQueryClient()` возвращает модульный синглтон.

Zustand-store на сервере тоже создаётся на запрос и передаётся в `ServerApp` пропом. Модульный `AppStore` из `AppStore.ts` в серверный рендер не подставляется.

Ограничение: loader, который импортирует синглтон `queryClient` напрямую, смешает кэши разных зрителей. На сервере читается только `getRouteQueryClient()`.

## Как выполняется серверный рендеринг

После `staticHandler.query` возможны три исхода.

**Редирект.** `query` вернул `Response` с `Location`. HTML пустой, SSR отвечает этим статусом и заголовком `Location`. `Cache-Control` документа — `private, no-store`.

**Ошибка маршрута.** В `context.errors` что-то есть. `renderSsrTemplate` бросает эту ошибку. Её ловит render middleware.

**Успех.** Создаётся `createStaticRouter`, затем `renderToString` рисует `ServerApp`: `QueryClientProvider`, провайдеры store и модалки, `StaticRouterProvider` с `hydrate={false}`. Данные loader-ов в разметку роутера не вшиваются, они уезжают отдельным скриптом в `<head>`. Статус документа — `context.statusCode` (для неизвестного пути это 404).

Вокруг рендера стоит `AbortController` (`beginRenderAbort`):

- 10 секунд, затем `TimeoutError`;
- событие `close` сокета, если ответ ещё не дописан, — `AbortError`.

Сигнал передаётся и в Web `Request` роутера, и в `fetch` через контекст.

## Как сериализуются данные

`dehydrate(queryClient)` забирает кэш. В снимок попадают и query в статусе `error`, иначе клиент не узнает о неудаче и начнёт запрос заново с другим UI.

Рядом сохраняются:

- `toPersistedAppState(store)` — сейчас это `cart` и `cartTotalPrice`;
- `loaderData`, `actionData`, `errors` статического контекста роутера.

`renderPage` подставляет их вместо маркеров:

```html
<script>
  window.__pageQueryData__ = ...
  window.__appInitialState__ = ...
  window.__staticRouterHydrationData = ...
</script>
```

`serializeForInlineScript` делает `JSON.stringify` и экранирует `&`, `<`, `>`, U+2028 и U+2029. Так значение вроде `</script>` не закрывает тег. В HTML уходит только этот JSON. Cookie сырьём в скрипт не копируется.

Готовый документ уходит с `Content-Type: text/html; charset=utf-8` и `Cache-Control: private, no-store`. Документ персональный (в нём пользователь и корзина), его нельзя класть в общий кэш.

## Как происходит hydration

`entryClient.tsx` находит `#root`. В `local` и `test` он сначала дожидается `worker.start()` у MSW, и только потом вызывает `hydrateRoot`. Иначе первые клиентские запросы ушли бы в сеть мимо моков. В `watch` и `prod` `enableMocks()` сразу завершается.

`ClientApp` оборачивает дерево в `HydrationBoundary` со `window.__pageQueryData__` и в `AppProviders` со `window.__appInitialState__`. Провайдер один раз вызывает `store.setState(initialState)` на браузерном синглтоне. `createBrowserRouter(appRoutes)` читает `window.__staticRouterHydrationData` сам: так устроен React Router, отдельно прокидывать объект не нужно.

Дальше навигация идёт уже в браузере. Пока query свежий (`staleTime` 60 секунд), повторного запроса на первый кадр нет.

## Что происходит при ошибках SSR

| Ситуация | Ответ |
| --- | --- |
| Query внутри loader упал | Страница рисуется, данных нет (`loadQuery` → `undefined`). Ошибочный query всё равно дегидрируется |
| Loader или рендер бросил, клиент ещё на связи | HTML с текстом «The page could not be rendered.», статус 500. В dev Vite поправляет stack через `ssrFixStacktrace`. В лог пишется `Ошибка рендеринга страницы` |
| Рендер дольше 10 секунд | HTML «The page took too long to render.», статус 504 |
| Клиент закрыл сокет | Ответ не дописывается, в лог это не пишется как ошибка рендера |
| Заголовки уже ушли | Ошибка передаётся в `errorMiddleware` |
| Неизвестный маршрут приложения | React-страница «Page not found», статус 404 |
| Файл не найден / `/v1` на порту SSR | Текст `Ssr not found`, статус 404 |
| Невалидный `Config` при старте | Процесс падает на импорте `src/server/env.ts` (он подключает и `src/common/env.ts`), до `listen` дело не доходит |

`errorMiddleware` отвечает JSON. На успешном пути документа он не участвует: пользователь видит HTML из `sendDocument`.
