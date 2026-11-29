# Как добавить API endpoint

Новый JSON-метод повторяет цепочку фильмов или авторизации: константа пути, схема, use case, контроллер, регистрация в `/v1`. Клиентский вызов сюда не входит — он в [инструкции про запрос](adding-api-request.md). Мок для `local` и `test` — в [инструкции про моки](adding-mock.md).

Разделение слоёв — в [структуре](../architecture/application-structure.md).

Пример ниже — `GET /v1/films/:id`. Подставьте свой ресурс.

## 1. Путь и схема

Путь добавьте в `src/common/constants/routes.ts`. Общий префикс ресурса уже может быть в `AppRoute` (`FILMS: '/films'`). Параметр маршрута Express задаётся в роутере, не в константе.

Вход проверяет Zod в `src/common/entities/<сущность>/`. Рядом лежит схема зала: `getHallplanQuerySchema`. Для params заведите свою, например объект с `id`.

Схему импортируют и сервер, и при желании клиент. Серверные классы в `src/common` не кладутся.

## 2. Use case и доступ к данным

Сценарий — класс в `src/server/lib/use-cases/<область>/` с методом `execute`. Он принимает уже понятные аргументы и порт, не `Request`.

Если данные уже умеет отдавать сервис (`FilmService.getAll`), добавьте метод сервиса и метод `MockFilmDb`. Сигнатуру наружу зафиксируйте в порте `src/server/lib/ports`. Use case зависит от порта, контроллер зависит от use case.

Доменная ошибка — класс из `src/server/lib/errors`, без HTTP-статуса. Статус выбирает контроллер, когда переводит её в `CustomError`. Готовые коды лежат в `ErrorCode`.

## 3. Контроллер

Файл `src/server/routes/v1/<ресурс>/<Имя>Controller.ts`. Конструктор принимает карту use case, как `FilmsController`.

Метод-обработчик:

- читает params и тело;
- вызывает `execute`;
- отвечает `{ data: ... }` и статусом из `http-status-codes`;
- доменную ошибку превращает в `CustomError` и пробрасывает её дальше. `errorMiddleware` сам напишет JSON.

`validationMiddlewareBuilder` результат `parse` обратно в `request` не кладёт. Если схема делает `z.coerce`, контроллер всё равно видит исходную строку. Либо читайте сырое значение и приводите его в use case явно, либо разбирайте схему внутри обработчика и используйте возврат `parse`. Существующие роуты рассчитывают на первый вариант.

## 4. Собрать роутер

В `src/server/routes/v1/<ресурс>/index.ts`:

```ts
router.get('/:id', validationMiddlewareBuilder({ params: getFilmParamsSchema }), controller.get);
```

Ключ карты схем — `body`, `query`, `params`, `headers` или `session`. Нет схемы — нет ключа, и middleware на этот маршрут не вешается (список фильмов так и сделан).

Подключите роутер в `src/server/routes/v1/index.ts`, если ресурса там ещё нет:

```ts
v1.use(AppRoute.FILMS, films);
```

Префикс `/v1` добавляет `createApiServer`. Итоговый путь: `/v1` + `AppRoute.FILMS` + путь роутера.

Сервис для конструктора берите из синглтона `src/server/services/<имя>/index.ts`. Новый синглтон создавайте там же, рядом с `new Service(mockDb)`, а не внутри обработчика на каждый запрос. Иначе потеряется общее хранилище. Помните, что это хранилище одно на процесс: см. [ограничения](../architecture/limitations.md).

## 5. Тест

`ИмяController.unit.test.ts` рядом с контроллером. Подмените use case, вызовите метод с тестовым `Request` и проверьте статус и тело. Образец — `FilmsController.unit.test.ts` и тесты `AuthController`.

Схему имеет смысл проверить отдельно, если в ней есть refine и union, как у `signInSchema`.

## 6. Проверить HTTP

Мок и настоящий API — разные хранилища. Пока вы в `npm run dev`, браузер до этого контроллера не дойдёт.

```bash
npm run dev:watch
```

Запрос на `http://localhost:9666/v1/films/<id>`. Успех — JSON `{ "data": ... }`. Ошибка схемы — статус 422 и `error.code = ERR_VALID`. Непойманное исключение — 500 и строка в логе API.

Юнит не заменяет эту проверку, если вы меняли путь или порядок middleware.
