# Документация

Точка входа в документацию Movierama. Корневой [README](../README.md) объясняет, что это за продукт. Этот файл объясняет, какой документ открывать дальше.

Каждая тема описана в одном месте. Остальные документы ссылаются на него, а не повторяют текст.

## Первый день

1. [Запуск](development/getting-started.md) — поставить зависимости и открыть приложение.
2. [Общая архитектура](architecture/overview.md) — какие процессы есть и кто за что отвечает.
3. [Структура кода](architecture/application-structure.md) — куда класть страницу, запрос и use case.
4. Нужный сценарий из [инструкций](#инструкции).

Дальше по задаче: [жизненный цикл SSR](architecture/rendering.md), [состояние](architecture/data-flow.md), [сессия](architecture/authentication.md), [переменные окружения](development/environment-variables.md).

## Архитектура

| Документ | Содержание |
| --- | --- |
| [Обзор](architecture/overview.md) | Процессы, границы, внешние зависимости, схема |
| [Структура приложения](architecture/application-structure.md) | Каталоги, слои клиента и сервера, кто чем владеет |
| [Рендеринг](architecture/rendering.md) | Путь HTTP-запроса до HTML и hydration |
| [Поток данных](architecture/data-flow.md) | React Query, Zustand, передача состояния в браузер, изоляция запросов |
| [Аутентификация](architecture/authentication.md) | Сессия, cookie, как API узнаёт пользователя |
| [Ограничения](architecture/limitations.md) | Известные пределы SSR, памяти и общих mutable-зависимостей |

## Разработка

| Документ | Содержание |
| --- | --- |
| [Старт](development/getting-started.md) | Требования, установка, первый запуск |
| [Переменные окружения](development/environment-variables.md) | Каталог переменных |
| [Скрипты](development/scripts.md) | Что делает каждая npm-команда |
| [Тесты](development/testing.md) | Unit, E2E, Storybook |

Режимы `local`, `watch`, `test`, `prod`, приоритет `.env` и правила SSR описаны в [конфигурации](infrastructure/configuration.md).

## Сборка и запуск

| Документ | Содержание |
| --- | --- |
| [Сборка](infrastructure/build.md) | Три шага `npm run build` и каталог `dist` |
| [Деплой](infrastructure/deployment.md) | Как поднять production-процессы |
| [Конфигурация](infrastructure/configuration.md) | Режимы, Zod, доступность переменных браузеру, безопасность SSR |

## Инструкции

Короткие сценарии. Их достаточно, чтобы сделать изменение, не перечитывая всю архитектуру.

| Сценарий | Документ |
| --- | --- |
| Новая страница | [adding-page](guides/adding-page.md) |
| Новый API endpoint | [adding-api-endpoint](guides/adding-api-endpoint.md) |
| Новый запрос с клиента | [adding-api-request](guides/adding-api-request.md) |
| Новый Zustand-слайс | [adding-zustand-slice](guides/adding-zustand-slice.md) |
| Данные на SSR | [adding-ssr-data](guides/adding-ssr-data.md) |
| Новая переменная окружения | [adding-env-variable](guides/adding-env-variable.md) |
| Новый мок | [adding-mock](guides/adding-mock.md) |
| E2E-тест | [writing-e2e-test](guides/writing-e2e-test.md) |
| Локаль | [adding-locale](guides/adding-locale.md) |
| Статический файл | [adding-static-asset](guides/adding-static-asset.md) |
| Отладка | [debugging](guides/debugging.md) |

## Решения

Почему система устроена так, а не иначе: [каталог ADR](decisions/README.md). ADR фиксирует контекст и выбор. Порядок внедрения описан в инструкциях, не в ADR.
