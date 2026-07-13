# Задачи

- [x] Этап 1: документация и scaffold
- [x] Этап 2: доменная логика и IndexedDB
- [x] Этап 3: MV3 runtime и восстановление
- [x] Этап 4: Google Maps DOM provider
- [x] Этап 5: интерфейс и пользовательские функции
- [x] Этап 6: MVP-проверка и E2E
- [x] Этап 7: Chrome Web Store package

## Журнал проверок

После каждого этапа записываются результаты `typecheck`, `lint`, `test` и `build`, затем создаётся отдельный логический commit.

- Этап 1: typecheck ✓, lint ✓, tests 1/1 ✓, build ✓.
- Этап 2: typecheck ✓, lint ✓, tests 22/22 ✓, build ✓.
- Этап 3: typecheck ✓, lint ✓, tests 27/27 ✓, build ✓.
- Этап 4: typecheck ✓, lint ✓, tests 32/32 ✓, build ✓; EN/UK/RU fixtures ✓.
- Этап 5: typecheck ✓, lint ✓, tests 32/32 ✓, build ✓; визуальная проверка desktop/400px ✓.
- Этап 6: typecheck ✓, lint ✓, unit/integration 32/32 ✓, Playwright 2/2 ✓, MV3 build audit ✓.
- Этап 7: typecheck ✓, lint ✓, unit/integration 33/33 ✓, Playwright 2/2 ✓, icons/screenshots/ZIP ✓, remote code/eval audit ✓.
- Финальный аудит: ожидание позднего feed, безопасная очистка активной задачи и upsert пресетов ✓.
- Исправление мигания UI: фоновое обновление больше не включает loading-state; регрессионный E2E ✓.
