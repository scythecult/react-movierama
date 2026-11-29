# Аутентификация

Вход и регистрация — HTTP-сценарии API. SSR пароль не проверяет и сессию не читает. Он пересылает cookie браузера на `/v1`, а затем вкладывает в HTML уже публичный профиль, который вернул `GET /auth/me`.

Поток сериализации — в [данных](data-flow.md). Почему сессия устроена так — в [ADR-007](../decisions/007-session-management.md). Что нельзя класть в документ — в [конфигурации](../infrastructure/configuration.md#ssr-и-безопасность).

## Два механизма сессии

Они не взаимозаменяемы. Режим выбирает, какой из них жив.

**API, режимы `watch` и `prod`.** `sessionMiddleware` подключает `express-session` с хранилищем по умолчанию (память процесса). Cookie называется `connect.sid`. Флаги: `httpOnly`, `secure: false`, `maxAge` 24 часа, `rolling: true`, `saveUninitialized: false`, `resave: false`. Секрет — строковый литерал в `src/server/middleware/session-middleware/sessionMiddleware.ts`, не переменная окружения.

В сессии лежат `userId` и `isPersistent`. Пароль и профиль там не хранятся. «Запомнить меня» ставит `maxAge` 30 суток в `ExpressSessionStore.setUser`. Вход вызывает `session.regenerate()` до записи `userId`. Выход вызывает `session.destroy()` и очищает cookie.

**MSW, режимы `local` и `test`.** Браузерный worker и Node-перехватчик не делят память, а `express-session` в этом режиме не запущен. Сессия — cookie `seats.sid`. В значении JSON: `userId` и публичный снимок пользователя. Так SSR после входа в браузере может ответить на `/auth/me`, прочитав ту же cookie. Код — `mocks/helpers/session.ts`.

## Как API узнаёт пользователя

Маршруты `src/server/routes/v1/auth`:

| Метод и путь | Сценарий |
| --- | --- |
| `GET /v1/auth/me` | `GetCurrentUserUseCase` по `request.session.userId`. Нет id или нет пользователя — `{ data: { user: null } }` |
| `POST /v1/auth/signin` | Схема `signInSchema`. Уже есть `userId` — конфликт. Иначе поиск по email или телефону, `bcrypt.compare`, regenerate, `setUser` |
| `POST /v1/auth/signup` | Схема `signUpSchema`. Хеш через `BCRYPT_SALT_ROUNDS`, запись в `mockUserDb`, затем та же связка regenerate и `setUser`, что и при входе |
| `POST /v1/auth/signout` | Уничтожение сессии |

Контроллер ловит доменные ошибки (`InvalidCredentialsError`, `AlreadyAuthenticatedError`, `AlreadyExistsError`) и превращает их в `CustomError` со статусами 401 и 409. `errorMiddleware` отдаёт JSON `{ error: { message, errors, code } }`. Поле `errors` — карта «поле → сообщение», её разбирает `apiClient` для статусов 422, 401 и 409.

Пароль в журнал не попадает: Zod-ошибка логируется как тип «Validation error» без входных данных, pino вырезает пути `password`, `cookie`, `authorization`.

Отдельного middleware «только для вошедших» на остальных маршрутах нет. Фильмы, новости и зал отдаются без сессии. Город тоже не привязан к `userId`: выбранный город лежит в общем `mockCurrentLocationDb` процесса.

## Как сессия доезжает до SSR

Браузер на `fetch` ставит `credentials: 'include'`.

В `watch` и `prod` страница открыта на `SSR_URL`, а JSON идёт на `API_URL`. CORS API разрешает origin `SSR_URL` с credentials. Для `localhost` разные порты остаются одним site, cookie сессии уходит на API.

В `local` и `test` JSON идёт на тот же origin, что и страница. MSW отвечает сам и ставит `seats.sid`.

Когда SSR рендерит документ, `toSsrRequestContext` копирует заголовок `Cookie` входящего запроса в `AsyncLocalStorage`. `apiClient` добавляет его к серверному `fetch`. API (или MSW) видит ту же сессию, что и браузер. SSR хранилище сессий не открывает.

`rootLoader` кладёт результат `/auth/me` в `loaderData` и в кэш Query. В HTML оказывается публичный пользователь. Сырая cookie в инлайн-скрипт не сериализуется.

## Что видит клиент

`authQueries.getOne` кэширует профиль. Формы входа и регистрации живут в `features/auth` и вызывают `useSignIn` / `useSignUp`. Мутация зовёт `auth.actions` и после успеха инвалидирует ключ `auth`, чтобы шапка перечитала `/me`. `useSignOut` делает то же с `signOut`.

Кнопка пользователя читает query, а не Zustand. Признака «я вошёл» в слайсе корзины нет.
