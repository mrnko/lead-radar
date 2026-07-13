# Архитектура LocalScout

## Контексты расширения

- **Side Panel** — форма поиска, текущий прогресс и команды управления.
- **Extension page** — лиды, история, настройки и диагностика.
- **Service worker** — единственная точка записи задач, маршрутизация сообщений и открытие вкладок.
- **Content script** — управляет только видимой страницей Google Maps и вызывает `GoogleMapsDomProvider`.
- **IndexedDB/Dexie** — постоянный источник истины. Zustand содержит только состояние представления.

## Поток данных

1. UI валидирует форму Zod-схемой и отправляет `JOB_START`.
2. Worker создаёт задачу, открывает видимую Maps-вкладку и ждёт `CONTENT_READY`.
3. Content script последовательно обнаруживает reference, открывает карточку и разбирает details panel.
4. Каждый результат отправляется worker и фиксируется одной транзакцией: reference, lead, счётчики и checkpoint.
5. UI получает snapshot через типизированный runtime-протокол.

## Надёжность

- Сообщения — discriminated unions с Zod-проверкой на каждой границе.
- Повторная доставка безопасна благодаря ключу `[searchJobId+sourceReference]`.
- `starting`/`running` при старте worker переводятся в `paused`.
- Пауза применяется после текущей атомарной карточки; остановка сохраняет последний завершённый reference.
- Content script не хранит бизнес-данные и не обращается к IndexedDB.

## DataProvider

`DataProvider` содержит `detectPage`, `listCardReferences`, `openCard`, `parseCurrentCard` и `scrollFeed`. Методы возвращают `ProviderResult<T>`; исключения DOM преобразуются в `ProviderError` с кодом, сообщением и признаком recoverable.

Google Maps adapter использует роли, Maps-ссылки, `data-*`, accessibility-атрибуты и структурные fallback-стратегии. Русский текст не является единственной стратегией.

## Разрешения и CSP

- `sidePanel` для панели Chrome.
- Host access только к `https://www.google.com/maps/*`.
- Статический content script; разрешения `scripting`, `downloads` и доступ ко всем сайтам не нужны.
- Extension CSP: `script-src 'self'; object-src 'self'`.

