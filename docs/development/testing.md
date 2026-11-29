# Тестирование

Четыре способа проверить изменение. Отдельного интеграционного раннера нет: сценарий «контроллер + замоканный use case» — это юнит-тест в среде Node. Сквозной путь «браузер → SSR → MSW» покрывает Playwright.

Команды и их окружение — в [скриптах](scripts.md). Почему E2E в один воркер — в [ADR-006](../decisions/006-e2e-workers.md).

## Unit

```bash
npm run test:unit
```

Vitest поднимает два проекта.

| Проект | Среда | Файлы |
| --- | --- | --- |
| `dom` | happy-dom | `src/**/*.unit.test.tsx` |
| `node` | node | `src/**/*.unit.test.ts` |

Файл лежит рядом с модулем. DOM-тесты рендерят через Testing Library. `data-test-id` назначен test id и в Vitest, и в Playwright.

`src/tests/vitest.setup.ts` до импорта приложения записывает `NODE_ENV=test`, `APP_MODE=test`, отдельные порты и `LOG_LEVEL=silent`. Логгер при `VITEST` тоже молчит, чтобы импорт pino не печатал в прогон. Хелперы — `src/tests/unit/helpers.ts` (`createTestQueryClient`, сессия для контроллеров).

Покрытие:

```bash
npm run test:coverage
```

Считается только `src/client`. Серверные тесты при этом выполняются, в процент не входят. Storybook и E2E из процента исключены.

Снепшот обновляется через `npm run test:unit:update`.

Что проверять юнитом: чистую функцию, слайс корзины, разбор схемы, контроллер с подменённым use case, компонент с переданным `QueryClient`. Сетевой стенд юнит не поднимает.

## Интеграционные тесты

Отдельной команды и отдельного каталога нет. Ближайший слой — юнит-тесты контроллеров (`src/server/routes/v1/**/*.unit.test.ts`) и use case: Express-объекты собираются руками, порт подменяется `vi.mock` или тестовым double. База и порт не поднимаются.

Если сценарий обязан пройти настоящий HTTP и браузер, это E2E, а не новый вид юнита.

## E2E

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright ищет `src/**/*.e2e.test.ts(x)`. Сейчас тесты лежат рядом с экранами: главная, заказ, зал, легенда, список корзины.

Конфиг `playwright.config.ts`:

- один воркер, `fullyParallel: false`;
- `baseURL` равен `Config.ssrUrl`;
- test id — `data-test-id`;
- `webServer` выполняет `npm run serve:test` и ждёт этот URL;
- вне CI уже запущенный сервер на URL переиспользуется;
- `trace: 'on-first-retry'`, в CI две повторные попытки, локально повторов нет;
- артефакты только при падении (`preserveOutput: 'failures-only'`).

`serve:test` — это SSR с `NODE_ENV=test` и `APP_MODE=test`. API не стартует, отвечает MSW. Состояние моков одно на процесс, поэтому второй воркер подключать нельзя: см. [ограничения](../architecture/limitations.md).

Типичный файл создаёт один `BrowserContext` и одну `Page` в `beforeAll`, открывает маршрут и в тестах проверяет видимость. Так устроен `Main.e2e.test.tsx`. Общего класса BrowserManager в репозитории нет: контекстом управляет сам тест через фикстуру `browser` из `@playwright/test`.

Окно браузера:

```bash
npm run test:e2e:debug
```

Новый сценарий — в [инструкции](../guides/writing-e2e-test.md).

## Storybook

```bash
npm run storybook
```

Порт `6006`. Сторисы `src/**/*.stories.tsx` рядом с компонентом. В `.storybook/preview.ts` декоратор готовит документ, loader вызывает `startStorybookMocks()`. Запросы сторисов перехватывает тот же набор handlers, что и приложение. Данные в конкретную стори кладут хелперы `.storybook/helpers.ts` (`seedFilms`, `seedNews`, `createStoryQueryClient`, `withProviders`).

Storybook проверяет внешний вид и состояния компонента без SSR. Он не заменяет E2E: роутер приложения и документ Express там не участвуют.

Сборка статического каталога сторисов: `npm run build-storybook`.
