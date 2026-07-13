# Завдання

- [x] Етап 1: документація та scaffold
- [x] Етап 2: доменна логіка й IndexedDB
- [x] Етап 3: MV3 runtime і відновлення
- [x] Етап 4: Google Maps DOM provider
- [x] Етап 5: інтерфейс і користувацькі функції
- [x] Етап 6: MVP-перевірка й E2E
- [x] Етап 7: Chrome Web Store package

## Журнал перевірок

Після кожного етапу записуються результати `typecheck`, `lint`, `test` і `build`, потім створюється окремий логічний commit.

- Етап 1: typecheck ✓, lint ✓, tests 1/1 ✓, build ✓.
- Етап 2: typecheck ✓, lint ✓, tests 22/22 ✓, build ✓.
- Етап 3: typecheck ✓, lint ✓, tests 27/27 ✓, build ✓.
- Етап 4: typecheck ✓, lint ✓, tests 32/32 ✓, build ✓; EN/UK/RU fixtures ✓.
- Етап 5: typecheck ✓, lint ✓, tests 32/32 ✓, build ✓; візуальна перевірка desktop/400px ✓.
- Етап 6: typecheck ✓, lint ✓, unit/integration 32/32 ✓, Playwright 2/2 ✓, MV3 build audit ✓.
- Етап 7: typecheck ✓, lint ✓, unit/integration 33/33 ✓, Playwright 2/2 ✓, icons/screenshots/ZIP ✓, remote code/eval audit ✓.
- Фінальний аудит: очікування пізнього feed, безпечне очищення активного завдання й upsert пресетів ✓.
- Виправлення мерехтіння UI: фонове оновлення більше не вмикає loading-state; регресійний E2E ✓.
- Українська локалізація та перейменування на LeadRadar: typecheck ✓, lint ✓, unit/integration 33/33 ✓, Playwright 3/3 ✓, screenshots/ZIP ✓.
- Google Maps parser v2: коректне визначення details panel і fallback на публічну картку видачі без `details_timeout`; typecheck ✓, lint ✓, tests 34/34 ✓, Playwright 3/3 ✓, build/ZIP ✓.
- LeadRadar 0.2.0: заголовки розділів, автодоповнення запитів і міст України, футер, журнал змін, клікабельні адреси та GitHub-файли; typecheck ✓, lint ✓, unit/integration 36/36 ✓, Playwright 4/4 ✓, build audit ✓.
- LeadRadar 0.3.0: очищення лідів та історії, типовий ліміт 25 і плаваючий live-віджет пошуку; typecheck ✓, lint ✓, unit/integration 39/39 ✓, Playwright 4/4 ✓, build audit ✓.
- LeadRadar 0.3.1: адаптивне прискорення збору, backoff при помилках і типовий ліміт 50; typecheck ✓, lint ✓, unit/integration 42/42 ✓, Playwright 4/4 ✓, build audit ✓.
