# Как добавить данные на SSR

Prefetch страницы — это её loader. `renderSsrTemplate` перед `renderToString` выполняет все loader-ы совпавшего маршрута, включая корневой. Отдельного хука «загрузить на сервере» нет.

Жизненный цикл целиком — в [рендеринге](../architecture/rendering.md). Как устроен сам query — в [запросе к API](adding-api-request.md).

## 1. Query options

Заведите чтение в `entities/<сущность>/api` с стабильным ключом. Тот же объект options пойдёт и в loader, и в `useQuery`. Два разных ключа на одни данные дадут второй запрос сразу после hydration.

## 2. Loader

Файл страницы, например `src/client/pages/main/model/main.loader.ts`:

```ts
export const mainLoader = async () => {
  const queryClient = getRouteQueryClient();
  const films = await loadQuery(queryClient, filmsQueries.list());

  return { films: films ?? null };
};
```

`getRouteQueryClient()` на сервере возвращает клиент из `AsyncLocalStorage` этого документа. Импорт синглтона `queryClient` свяжет кэши разных зрителей.

`loadQuery` нужен вместо прямого `queryClient.query`: ошибка сети становится `undefined`, документ рисуется. Отмена рендера (таймаут, обрыв сокета) пробрасывается, и документ обрывается. Это правильное поведение, ловить abort в loader-е не надо.

Несколько независимых чтений собирайте через `Promise.all`, как корень собирает пользователя, города и текущий город.

Если одни и те же данные нужны и корню, и странице, вынесите функцию, которая принимает `QueryClient`, и зовите её из обоих loader-ов. `prefetchOrder` и `ensureResolvedLocation` так устроены. У `ensureResolvedLocation` на повторном вызове `staleTime: Infinity` у текущего города, чтобы второй loader не начинал новый запрос в том же рендере.

## 3. Подключить к маршруту

В `appRoutes.tsx` укажите `loader` на том маршруте, которому данные принадлежат. Данные шапки — на корне. Данные экрана — на экране. Loader ребёнка выполняется вместе с родительским.

Возврат loader-а попадает в `loaderData` и в `window.__staticRouterHydrationData`. Кэш Query попадает в `window.__pageQueryData__` целиком, специальный список «эти ключи сериализовать» не ведётся. Query со статусом `error` сериализуется тоже.

## 4. Компонент

Читайте кэш тем же options через `useQuery` или читайте `useLoaderData`. Оба источника после hydration уже заполнены. `staleTime` 60 секунд удерживает от немедленного refetch, поэтому первый кадр совпадает с HTML.

Не записывайте ответ в Zustand ради «чтобы было на клиенте». Снимок Query для этого уже есть.

## 5. Проверить

`npm run dev`, документ маршрута, просмотр HTML: внутри инлайн-скрипта есть данные этого ключа, внутри `#root` есть разметка, которая из них собрана.

Затем клиентский переход на маршрут с другой страницы. Loader выполнится в браузере, MSW (в `local`) или API (в `watch`) должен ответить тем же контрактом. Если серверный HTML полный, а клиентский переход пустой, расходятся обработчик MSW и серверный сервис: это два хранилища, см. [моки](adding-mock.md).

Юнит loader-а, как `main.loader.unit.test.ts`, подменяет `getRouteQueryClient` и проверяет форму возврата. Он не поднимает Express.
