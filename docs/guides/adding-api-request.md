# Как добавить запрос к API

Клиент ходит в `/v1` только через `apiClient`. Чтение оформляется как query options сущности. Запись — как action и мутация фичи. Страница эти функции не копирует.

Endpoint, которого ещё нет, сначала добавляется по [инструкции сервера](adding-api-endpoint.md). Чтобы `npm run dev` его увидел, нужен ещё [мок](adding-mock.md).

## Куда класть файлы

В `src/client/entities/<сущность>/api`:

| Файл | Содержимое |
| --- | --- |
| `*.loaders.ts` | Функция чтения: `apiClient.get`, вернуть данные, а не обёртку `{ data }` |
| `*.actions.ts` | Функция записи: `apiClient.post` или `put` |
| `*.queries.ts` | `queryOptions`: ключ, `queryFn`, при необходимости пустой `initialData` |
| `*.hooks.ts` | Инвалидация ключей после мутации |
| `index.ts` | Именованный реэкспорт наружу |

Мутация, которая означает действие пользователя, подключается в `src/client/features/<действие>/model` через `useMutation`. Образец — `useSignIn` в `features/auth/model/auth.hooks.ts`: он вызывает `signIn` из entity и затем `useInvalidateAuth`.

## Чтение

Повторите форму `films.queries.ts`.

1. Ключ — функция от общего корня: `all()`, затем `lists()` или `one(id)`. В ключ входят все части URL, от которых зависит ответ, включая id города.
2. `queryFn` вызывает loader.
3. Если компоненту нужен плейсхолдер до ответа, задайте `initialData` и `initialDataUpdatedAt: STALE_INITIAL_DATA_UPDATED_AT`. Нулевая метка не даёт плейсхолдеру притвориться свежим ответом.
4. Ошибки 401, 409 и 422 `apiClient` превращает в `{ data, errorMap }`, а не в исключение. Loader должен решить, что вернуть наружу. Остальные не-OK статусы бросают `Error`.

Компонент или loader страницы использует эти `queryOptions`, а не собирает ключ на месте.

На сервере тот же options передаётся в `loadQuery(getRouteQueryClient(), entityQueries.list())`. Так prefetch и хук делят ключ. Порядок подключения к странице — в [SSR-данных](adding-ssr-data.md).

## Запись

1. Action принимает поля формы и вызывает `apiClient.post`.
2. `useMutation` в фиче указывает `mutationFn: action`.
3. `onSuccess` инвалидирует query, которые ответ делает устаревшими. После входа это ключ текущего пользователя.
4. Поля формы и текст ошибки остаются в компоненте фичи. В Zustand ответ записи не копируется.

`apiClient` сам добавит `credentials: 'include'` и, если рендер идёт на сервере, заголовки из `AsyncLocalStorage`. Вручную cookie не собирайте.

Базовый URL выбирает `APP_MODE`. В `local` и `test` запрос должен совпасть с обработчиком MSW. В `watch` и `prod` его должен принять Express. Проверяйте тот режим, в котором будете отлаживать: зелёный мок не доказывает, что маршрут API зарегистрирован.
