# Модель даних

## SearchJob

Містить query, city, filters, limit, status, лічильники, timestamps і `lastProcessedReference`. Внутрішні поля: `tabId`, `revision` та `failureCode`.

Статуси: `draft`, `starting`, `running`, `paused`, `completed`, `stopped`, `failed`.

## Lead

Зберігаються лише картки, що пройшли фільтри. Поля: `id`, `searchJobId`, `source`, `sourceReference`, `name`, `category`, `rating`, `reviewCount`, `address`, `phone`, `website`, `mapsUrl`, `latitude`, `longitude`, `businessStatus`, `hasWebsite`, `hasPhone`, `matchedFilters`, `duplicateKey`, `collectedAt`.

`businessStatus`: `open`, `temporarily_closed`, `permanently_closed`, `unknown`.

## JobReference

Checkpoint кожної виявленої картки: job id, source reference, стан `discovered|processed|filtered|duplicate|error`, optional error code і timestamp. Compound key запобігає повторній обробці після reload.

## SavedLead

Незалежна копія обраного ліда зі статусом `pending|processed|rejected`, часом збереження та часом останньої зміни статусу. Очищення загального списку лідів не видаляє збережені ліди.

## Додаткові таблиці

- `presets`: назва й повний знімок форми пошуку.
- `settings`: налаштування за ключем, зокрема діагностичний режим.
- `diagnostics`: останній стан парсера для завдання/вкладки.

## Дедуплікація

Ключ `v1:<sha256>` будується з першого доступного seed:

1. нормалізований стабільний Google Maps reference;
2. домен сайту й нормалізований телефон;
3. нормалізовані назва та адреса.

Усередині завдання дублікати не зберігаються. За ввімкненого `excludePreviouslyCollected` перевіряються ліди минулих завдань.

## Лічильники

- `foundCount`: унікальні виявлені references;
- `processedCount`: завершені спроби розбору;
- `matchedCount`: збережені ліди;
- `duplicateCount`: дублікати або раніше збережені компанії;
- `errorCount`: типізовані помилки розбору.

Ліміт стосується `matchedCount`.
