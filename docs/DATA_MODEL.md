# Модель данных

## SearchJob

Содержит query, city, filters, limit, status, счётчики, timestamps и `lastProcessedReference`. Внутренние поля: `tabId`, `revision` и `failureCode`.

Статусы: `draft`, `starting`, `running`, `paused`, `completed`, `stopped`, `failed`.

## Lead

Сохраняются только карточки, прошедшие фильтры. Поля: `id`, `searchJobId`, `source`, `sourceReference`, `name`, `category`, `rating`, `reviewCount`, `address`, `phone`, `website`, `mapsUrl`, `latitude`, `longitude`, `businessStatus`, `hasWebsite`, `hasPhone`, `matchedFilters`, `duplicateKey`, `collectedAt`.

`businessStatus`: `open`, `temporarily_closed`, `permanently_closed`, `unknown`.

## JobReference

Checkpoint каждой обнаруженной карточки: job id, source reference, состояние `discovered|processed|filtered|duplicate|error`, optional error code и timestamp. Compound key предотвращает повторную обработку после reload.

## Дополнительные таблицы

- `presets`: имя и полный снимок формы поиска.
- `settings`: настройки по ключу, включая диагностический режим.
- `diagnostics`: последнее состояние парсера для задачи/вкладки.

## Дедупликация

Ключ `v1:<sha256>` строится из первого доступного seed:

1. нормализованный стабильный Google Maps reference;
2. домен сайта и нормализованный телефон;
3. нормализованные название и адрес.

Внутри задачи дубликаты не сохраняются. При включённом `excludePreviouslyCollected` проверяются лиды прошлых задач.

## Счётчики

- `foundCount`: уникальные обнаруженные references;
- `processedCount`: завершённые попытки разбора;
- `matchedCount`: сохранённые лиды;
- `duplicateCount`: дубликаты или ранее сохранённые компании;
- `errorCount`: типизированные ошибки разбора.

Лимит относится к `matchedCount`.

