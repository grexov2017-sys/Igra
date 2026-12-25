# Параллельная программа разработки

## Пакеты с отдельными зонами ответственности
- A — исследование и правила: 37 audit sheets, ссылки на официальные правила, fixtures, legal move tables.
- B — портал и дизайн: семейный клуб, каталог, навигация, responsive 4K, accessibility.
- C — движки игр: чистые rules modules, детерминированные reducers, unit/property tests.
- D — offline UX: pass-and-play, AI, локальные сохранения, импорт/экспорт партии.
- E — online contracts: room/match schemas, move validation, reconnect, RLS policy plan; код backend только после approval.
- F — арт и движение: оригинальные иллюстрации, SVG, board rendering, transitions, reduced motion.
- G — качество и поставка: CI, browser smoke, test fixtures, standalone build, release notes.

## Правила параллельной работы
1. Контракт и формат state фиксируются до одновременной реализации UI и rules.
2. Один файл — один writer. Несвязанные файлы можно создавать параллельно; один и тот же файл не обновлять одновременно.
3. Каждый пакет создаёт тесты вместе с реализацией, не после неё.
4. Не интегрировать модуль с неизвестными зависимостями; сначала проверять API и пути.
5. Не делать массовый merge веток. Интеграция небольшими reviewable commits.
6. Параллельно можно вести исследование, аудит, дизайн, fixtures и независимые rules modules. Сборку и миграции — последовательно.
7. Никакой фальшивой готовности: статус "готово" только после CI, manual playtest и acceptance sheet.

## Definition of done per game
- Правила сверены минимум с двумя надёжными источниками или официальным rulebook.
- Все legal/illegal move tests и terminal state tests проходят.
- Touch, mouse, keyboard проверены.
- Save/reload работает в offline.
- Сцена адаптивна, читаема, анимация не мешает управлению.
- Для multiplayer: два клиента, серверная валидация, reconnect, stale/duplicate move tests.
- Документ аудита содержит score, ссылки, дефекты, commit и test run.

## Следующая последовательность
1. Закрепить Family Club UI.
2. Создать audit sheets для всех 37 игр.
3. Исправить блокирующие ошибки в текущих играх.
4. Реализовать P1 семейные игры через единый contract; уже добавлены проверяемые rules/UI для «Четыре в ряд», «Реверси», «Гомоку» и «Точки и квадраты».
5. Добавить pass-and-play/AI.
6. Запустить online turn-based rooms только после серверного threat model и отдельного одобрения.
7. Продолжить visual pass каждой игры, не заменяя жанровую механику декоративными эффектами.
