# Конфигурация

Как окружение превращается в `Config`, чем режимы отличаются и какие данные имеют право оказаться в HTML. Имена и умолчания перечислены один раз, в [каталоге переменных](../development/environment-variables.md).

Публичная схема — `src/common/env.ts`. Серверная — `src/server/env.ts`, она добавляет к публичной поля процесса. Умолчания — `src/common/constants/defaults.ts`. Почему схемы две — в [ADR-008](../decisions/008-public-and-server-env.md).

## Как загружается `.env`

Скрипты вызывают `dotenv-cli`. Он ищет `.env` в текущем каталоге, подставляет переменные и раскрывает ссылки вида `${SSR_PORT}`.

Приоритет, от сильного к слабому:

1. Флаги `-v ИМЯ=значение` в npm-скрипте. Они записываются в окружение последними и перекрывают всё.
2. Переменные, которые уже были в окружении процесса до dotenv. Без флага `--override` / `-o` файл их не затирает. Скрипты этот флаг не используют.
3. Значения из `.env`.
4. Умолчание Zod, если после всех шагов значение `undefined`.

Пример: `.env` содержит `APP_MODE=local`, а `npm run dev` передаёт `-v APP_MODE=local` (то же значение явно). `npm run dev:watch` передаёт SSR `-v APP_MODE=watch`, и процесс SSR работает в `watch`, даже если в файле написано `local`.

Отдельных файлов `.env.development` и `.env.test` проект не подключает. Тестовые значения юнитов задаёт `src/tests/vitest.setup.ts`, не файл.

## Проверка Zod

`envSchema.parse` выполняется при первом импорте модуля. Ошибка схемы — исключение на старте, не HTTP-ответ. Процесс не доходит до `listen`.

Схема приводит типы сама: порт через `z.coerce.number()`, булево через строки `true` и `false`, URL через `z.url()`, `BASE_URL` через регулярное выражение «начинается и заканчивается на `/`». Неизвестные переменные окружения игнорируются: в объект `env` они не копируются.

Импорт `Config` есть и у Vite (`vite.config.ts`). Сломанный `.env` ломает и `npm run build`, и `npm run dev`.

## Режимы

`NODE_ENV` и `APP_MODE` независимы. Скрипты ставят их парами.

| | `local` | `watch` | `test` | `prod` |
| --- | --- | --- | --- | --- |
| Как включить | `npm run dev` | `npm run dev:watch` | `npm run serve:test`, его же зовёт E2E | `npm start` после сборки |
| `NODE_ENV` | `development`, если его не задали снаружи | то же | `test` | `production` |
| Процесс API | нет | да | нет | да |
| Vite внутри SSR | да | да | да, без watch | нет, статика из `dist/client` |
| MSW | да | нет | да | нет |
| Куда `apiClient` шлёт `/v1` | `SSR_URL` | `API_URL` | `SSR_URL` | `API_URL` |
| Лог | pino-pretty, уровень `debug` | то же | JSON, уровень `info` | JSON, уровень `info` |

`APP_MODE` читает SSR, когда решает, слушать ли MSW (`local` вне production, либо `test`). Тот же режим читает `apiClient` в React-коде. Процесс API ветки по `APP_MODE` не имеет.

В `dev:watch` режим `watch` принудительно получает только процесс SSR. Процесс API на режим не смотрит.

## Что видит браузер

`vite.config.ts` подставляет имена из `PUBLIC_ENV_KEYS` (`src/common/env.ts`). Для каждого имени сборка заменяет в исходнике выражение `process.env.ИМЯ`:

- переменная задана — на строковый литерал;
- не задана — на идентификатор `undefined`. У `APP_MODE`, `API_URL` и `SSR_URL` Zod затем ставит умолчание внутри бандла. У `IS_MOCK_GEOLOCATION` умолчание `false` ставит хелпер MSW, не схема клиента.

Сейчас в списке `APP_MODE`, `API_URL`, `SSR_URL` и `IS_MOCK_GEOLOCATION`. Подмена действует на клиентский бандл и на Vite SSR-бандл `entryServer.js`. Пока идёт Vitest, подмена выключена: тесты пишут в `process.env` сами.

`NODE_ENV`, `BASE_URL`, порты, `LOG_LEVEL` и `BCRYPT_SALT_ROUNDS` читает `src/server/env.ts` в процессах API и SSR. esbuild эти чтения не заменяет. `IS_E2E_TEST_DEBUG_MODE` читает `playwright.config.ts` и в `Config` не входит.

Отсюда два следствия.

**Секрет добавляется в `src/server/env.ts` и никуда больше.** Модуль нельзя импортировать из `src/client`, `src/common`, `mocks` и из `src/server/lib/helpers` / `entities`: последние доходят до браузерного worker через `User`. Иначе значение окажется в `dist/client/assets/*.js` и в `dist/ssr/entryServer.js`. `BCRYPT_SALT_ROUNDS` в эти бандлы не вшивается. Секрет cookie по-прежнему записан литералом в `sessionMiddleware`, не в окружении.

**Сборка и старт расходятся.** Express-входы `dist/ssr/index.js` и `dist/api/index.js` читают `process.env` при запуске: порты, лог, `NODE_ENV`, bcrypt, флаг геокодера, CORS `SSR_URL`. React-код в `dist/client` и `dist/ssr/entryServer.js` помнит `APP_MODE`, `API_URL` и `SSR_URL` момента `vite build`. `IS_MOCK_GEOLOCATION` вшивается только в браузерный worker; в production-бандле этого модуля нет, а API по-прежнему читает флаг при старте. `BASE_URL` задаёт `base` Vite на шаге сборки, но в JS-бандл отдельным полем не попадает.

В dev расхождения нет: Vite поднят внутри уже запущенного SSR и видит его окружение. После правки `.env` процесс нужно перезапустить.

Docker в репозитории нет. Если он появится, то же правило: `API_URL`, `SSR_URL`, `APP_MODE`, `IS_MOCK_GEOLOCATION` и `BASE_URL` передаются на `docker build` (шаги Vite). `SSR_PORT`, `API_PORT`, `LOG_LEVEL`, `NODE_ENV` и `BCRYPT_SALT_ROUNDS` имеют смысл и на `docker run`, потому что их читает процесс Express. `IS_MOCK_GEOLOCATION` на `docker run` переключает геокодер API. Браузерный worker, если он вообще попал в сборку (`local` / `test`), хранит флаг момента `docker build`. `API_URL` на `docker run` без пересборки бандла запросы страницы не перенаправит.

## SSR и безопасность

Документ — это HTML конкретного зрителя. Его нельзя кэшировать общим кэшем: ответ помечается `Cache-Control: private, no-store`.

### Что разрешено вшить в HTML

Инлайн-скрипт в `<head>` содержит только JSON трёх объектов:

- дегидрированный кэш React Query;
- `{ cart, cartTotalPrice }`;
- `loaderData` / `actionData` / `errors` роутера.

В кэше и в `loaderData` допустимы публичные DTO: фильмы, новости, схема зала, город, пользователь без пароля. `User.toPublicUser` и мок `toPublicUser` пароль отрезают до того, как объект попадёт в query.

`serializeForInlineScript` экранирует символы, которыми значение могло бы закрыть тег `<script>`.

### Что в HTML не кладётся

- Сырая cookie и заголовок `Cookie`. Они идут отдельным заголовком серверного `fetch` и остаются в банке браузера.
- Пароль, хеш пароля, секрет сессии, `BCRYPT_SALT_ROUNDS` как часть ответа API.
- Тело неудачной валидации с полем password. В журнал пишется факт ошибки, не разобранный ввод. В документ эта ошибка попадает только если её сами положили в кэш Query.

Новый query, который кэширует секрет, обходит это правило: dehydrate сериализует кэш целиком. Секрет не должен оказываться в `queryFn`.

### Cookie и пользователь

Браузерный `fetch` ходит с `credentials: 'include'`.

В `watch` и `prod` сессия — cookie `connect.sid` (`httpOnly`, не `secure`, память процесса API). SSR видит её как заголовок входящего документа и пересылает на API. Прочитать `connect.sid` из JavaScript страница не может.

В `local` и `test` сессия — cookie `seats.sid`, её ставит MSW. В значении лежит `userId` и публичный профиль, потому что два процесса MSW не делят память. Это компромисс режима моков, не образец для production-cookie. Подробности — в [аутентификации](../architecture/authentication.md).

### AsyncLocalStorage

На документ создаются два независимых хранилища.

**Контекст запроса** (`src/client/shared/api/request-context.ts`, хранилище создаётся в `entryServer.tsx`). Внутри `runWithRequestContext` лежат cookie, `request.ip`, user-agent, accept-language, id запроса, `AbortSignal` и `QueryClient` этого рендера. `apiClient` читает их в момент `fetch`. После выхода из callback хранилище пустое. Клиентский бандл модуль `node:async_hooks` не импортирует.

**Логгер** (`src/server/lib/infra/logger/logger.ts`). `httpLoggerMiddleware` связывает pino-логгер запроса на время `next()`. `getModuleLogger` дочерний лог пишет в этот экземпляр.

Оба хранилища не заменяют изоляцию данных. Её дают новые `QueryClient` и Zustand-store на каждый вызов `renderSsrTemplate`. Модульные `mockCurrentLocationDb`, `mockUserDb` и MemoryStore сессий остаются общими на процесс. Это записано в [ограничениях](../architecture/limitations.md).

### Как API понимает, кто вошёл

Только по cookie, которую прислал браузер или переслал SSR. Заголовок `X-Forwarded-For` API использует как адрес зрителя (`trust proxy` включён), не как признак входа. Идентификатор пользователя — `request.session.userId`. Отдельного доверенного заголовка «я вот этот user» нет, и добавлять его нельзя: браузер такой заголовок может прислать сам, а `X-Forwarded-For` SSR как раз пересылает от зрителя.
