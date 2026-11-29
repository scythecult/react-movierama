# Как добавить Zustand-слайс

Zustand в этом проекте хранит состояние экрана, которое не является ответом API. Сейчас это корзина. Ответ `/v1` в слайс не кладётся: для него есть React Query, см. [поток данных](../architecture/data-flow.md).

Слайс — чистая фабрика. Middleware (`immer`, `devtools`) надеваются один раз, на общий store.

## 1. Фабрика

Рядом с сущностью, по образцу `src/client/entities/cart/model/cart.slice.ts`:

```ts
export const createExampleSlice: WithMiddlewareStateCreator<ExampleSlice> = (set) => ({
  value: 0,
  increment: () =>
    set(
      (state) => {
        state.value += 1;
      },
      undefined,
      'example:increment',
    ),
});
```

Третий аргумент `set` — подпись действия в devtools. `set` уже обёрнут в Immer: объект состояния можно менять, новый объект возвращать не обязательно.

Тип слайса экспортируйте из `model/index.ts` именованным экспортом. `export *` не используйте.

## 2. Включить в общий store

В `src/client/app/types/global.d.ts` добавьте слайс в пересечение:

```ts
type CombinedAppStore = CartSlice & ExampleSlice;
```

В `createAppStore` разверните фабрику рядом с корзиной:

```ts
immer((...store) => ({
  ...createCartSlice(...store),
  ...createExampleSlice(...store),
})),
```

Второй раз `devtools` или `immer` на фабрику не надевайте. Комментарий в `AppStore.ts` фиксирует это правило: иначе типы middleware разъедутся.

## 3. Решить, переживает ли поле SSR

`toPersistedAppState` перечисляет поля, которые `renderPage` вшивает в `window.__appInitialState__`. Сейчас там корзина и сумма.

Поле, которое должно совпасть у серверного HTML и первого клиентского кадра, добавляется в эту функцию. Поле только для браузера (открытая вкладка, черновик, который на сервере всё равно пустой) туда не добавляется: после hydration синглтон возьмёт значение из `createExampleSlice`, то есть начальное.

На сервере store создаётся заново на каждый документ и приходит в дерево пропом. Не импортируйте `AppStore` из компонента и из loader-а.

## 4. Читать из компонента

Только `useAppStore` из `src/client/shared/lib/store`. Он берёт store из контекста и бросает ошибку вне провайдера. Селектор выбирает поле или действие, как в `AddToCartButton`.

Провайдер уже стоит в `AppProviders`. Новый провайдер на слайс не нужен.

## 5. Тест

`cart.slice.unit.test.ts` показывает форму: создать store через ту же фабрику, вызвать действие, проверить состояние. Для компонента достаточно обернуть его в `AppStoreProvider` с отдельным `createAppStore()`, чтобы тест не делил синглтон с соседями.
