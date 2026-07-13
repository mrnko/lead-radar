# Архітектура LeadRadar

## Контексти розширення

- **Side Panel** — форма пошуку, поточний прогрес і команди керування.
- **Extension page** — ліди, історія, налаштування та діагностика.
- **Service worker** — єдина точка запису завдань, маршрутизація повідомлень і відкриття вкладок.
- **Content script** — керує лише видимою сторінкою Google Maps і викликає `GoogleMapsDomProvider`.
- **IndexedDB/Dexie** — постійне джерело істини. Zustand містить лише стан представлення.

## Потік даних

1. UI валідує форму Zod-схемою й надсилає `JOB_START`.
2. Worker створює завдання, відкриває видиму Maps-вкладку та очікує `CONTENT_READY`.
3. Content script послідовно виявляє reference, відкриває картку й розбирає details panel.
4. Кожен результат надсилається worker і фіксується однією транзакцією: reference, lead, лічильники та checkpoint.
5. UI отримує snapshot через типізований runtime-протокол.

## Надійність

- Повідомлення — discriminated unions із Zod-перевіркою на кожній межі.
- Повторна доставка безпечна завдяки ключу `[searchJobId+sourceReference]`.
- `starting`/`running` під час старту worker переводяться в `paused`.
- Пауза застосовується після поточної атомарної картки; зупинка зберігає останній завершений reference.
- Content script не зберігає бізнес-дані й не звертається до IndexedDB.

## DataProvider

`DataProvider` містить `detectPage`, `listCardReferences`, `openCard`, `parseCurrentCard` і `scrollFeed`. Методи повертають `ProviderResult<T>`; винятки DOM перетворюються на `ProviderError` із кодом, повідомленням та ознакою recoverable.

Google Maps adapter використовує ролі, Maps-посилання, `data-*`, accessibility-атрибути та структурні fallback-стратегії. Текст певною мовою не є єдиною стратегією.

## Дозволи та CSP

- `sidePanel` для панелі Chrome.
- Host access лише до `https://www.google.com/maps/*`.
- Статичний content script; дозволи `scripting`, `downloads` і доступ до всіх сайтів не потрібні.
- Extension CSP: `script-src 'self'; object-src 'self'`.
