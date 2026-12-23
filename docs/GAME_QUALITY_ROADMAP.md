# Game Quality & Reliability Roadmap

Дата фиксации: 2026-12-23  
Статус: **ПЛАН / НЕ ВЫПОЛНЕНО**. Этот документ задаёт целевую систему качества; перечисление инструмента или теста не означает, что он уже установлен, запущен или пройден.

## Текущий статус автоматической проверки — 2026-12-23

- Browser smoke #51273955416 SUCCESS: multi-file + offline standalone; все 32 игры + альбом. Sea Battle: pointercancel для ship drag и enemy aim; водный renderer останавливается в background, возобновляется при foreground и завершается на выходе из игры (когда анимация активна). Responsive viewport sweep прошёл. https://github.com/grexov2017-sys/Igra/actions/runs/51273955416.
- Static checks #51273955459 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51273955459.
- Физическая Android Chrome/WebView-приёмка, ручная проверка touch targets, клавиатуры и process kill/restore остаются открытыми.

- Browser smoke #51272752317 SUCCESS: multi-file + offline standalone; все 32 игры + альбом. Sea Battle pointercancel: отмена drag размещённого корабля не меняет флот; отмена aim на поле противника не производит выстрел и очищает aiming. Responsive viewport sweep прошёл. https://github.com/grexov2017-sys/Igra/actions/runs/51272752317.
- Static checks #51272752319 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51272752319.
- Физическая Android Chrome/WebView-приёмка, ручная проверка touch targets, клавиатуры и process kill/restore остаются открытыми.

- Browser smoke #51270960868 SUCCESS: multi-file + offline standalone; all 32 games + coloring album; keyboard runtime for Tetris, 2048, Maze, Hanoi, Sokoban, Sudoku, Lights, Nonogram, Mines and Block Puzzle; generic Escape dispatch to active adapter; campaign win → next-level → reload → dashboard continue. https://github.com/grexov2017-sys/Igra/actions/runs/51270960868.
- Static checks #51270960874 SUCCESS, all 48 steps. https://github.com/grexov2017-sys/Igra/actions/runs/51270960874.
- Физическая Android Chrome/WebView-приёмка, ручная проверка touch targets, клавиатуры и process kill/restore остаются открытыми.

- Browser smoke #51265126755 SUCCESS: multi-file + offline standalone; все 32 игры + альбом; Tetris + 2048 keyboard arrows; campaign win → in-game Next → reload → dashboard continue. https://github.com/grexov2017-sys/Igra/actions/runs/51265126755.
- Static checks #51265126727 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51265126727.
- Физическая Android Chrome/WebView-приёмка, ручная проверка touch targets, клавиатуры и process kill/restore остаются открытыми.

- Browser smoke #51264364196 SUCCESS на commit `955ec8b1c47da2d468ffd487438e9aad8d8c15de`: multi-file portal + offline standalone; все 32 игры + альбом; visibility/timer lifecycle; campaign win → next-level action → reload → dashboard continue; Tetris touch + keyboard arrows. https://github.com/grexov2017-sys/Igra/actions/runs/51264364196.
- Static checks #51264364246 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51264364246.
- Физическая Android Chrome/WebView-приёмка, реальный background/kill/restore и комплексная accessibility-проверка остаются открытыми.

- Browser smoke #51263517670 SUCCESS на commit `4f3b60eb64e32a08b99da811dff78b89cc610a13`: multi-file portal + offline standalone; все 32 игры + альбом; visibility/timer lifecycle; победа на кампанийном уровне, сохранение прогресса и запуск следующего уровня кнопкой «Продолжить марафон» после reload. https://github.com/grexov2017-sys/Igra/actions/runs/51263517670.
- Static checks #51263517702 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51263517702.
- Физическая Android Chrome/WebView-приёмка, реальный background/kill/restore и комплексная accessibility-проверка остаются открытыми.

- Browser smoke #51262729870 SUCCESS: multi-file + offline standalone; все 32 игры + альбом; campaign win в «НеоОгни» и сохранение следующего уровня после reload. https://github.com/grexov2017-sys/Igra/actions/runs/51262729870.
- Static checks #51262729877 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51262729877.
- Browser smoke #51262183340 SUCCESS: все игры и альбом проверены на шести мобильных/landscape viewport. https://github.com/grexov2017-sys/Igra/actions/runs/51262183340.
- Физическая Android Chrome/WebView-приёмка, ручная проверка touch targets и process kill/restore остаются открытыми.

- Browser smoke #51262729870 SUCCESS на commit `20ece5bcd7df1e7c9fdc10f2b3ca8a936788dffd`: multi-file portal + offline standalone, все 32 игры + альбом, реальные UI-ходы, visibility/timer lifecycle и победа на кампанийном уровне с сохранением следующего уровня после reload. https://github.com/grexov2017-sys/Igra/actions/runs/51262729870.
- Static checks #51262729877 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51262729877.
- Физическая Android Chrome/WebView-приёмка, реальный background/kill/restore и комплексная accessibility-проверка остаются открытыми.

- Browser smoke #51261556747 SUCCESS на commit `120c727ee9dad30468e214b74829def6a6e04f6a`: multi-file + offline standalone, все 32 игры + альбом, visibility lifecycle для всех экранов и timer restart assertions для соответствующих активных таймеров. https://github.com/grexov2017-sys/Igra/actions/runs/51261556747.
- Static checks #51261556896 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51261556896.
- Физическая Android Chrome/WebView-приёмка, реальный background/kill/restore и комплексная accessibility-проверка остаются открытыми.

- Browser smoke #51260628485 SUCCESS на commit `0761afa9a411c19360c34f12cc15a5b771df8c42`: multi-file portal + offline standalone, все 32 игры и альбом; visibility lifecycle для всех игр; Tetris pause/RAF/manual Continue flow. https://github.com/grexov2017-sys/Igra/actions/runs/51260628485.
- Static checks #51260628421 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51260628421.
- Физическая Android Chrome/WebView-приёмка, реальный background/kill/restore и комплексная accessibility-проверка остаются открытыми.

- Browser smoke #51259705967 SUCCESS на commit `692560472e62d617f68b17a7ac7d34aceb86f3c6`: multi-file portal и offline standalone; document.hidden/visible transitions для всех 32 основных игр + альбома раскрасок; Tetris RAF suspend/resume. https://github.com/grexov2017-sys/Igra/actions/runs/51259705967.
- Static checks #51259705920 SUCCESS, все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51259705920.
- Это не заменяет физическую Android Chrome/WebView-приёмку, реальный background/kill/restore и комплексную accessibility-проверку.

- Browser smoke #515 SUCCESS: все 32 активные игры + альбом раскрасок; multi-file portal и offline standalone прошли; повторные циклы запуска/выхода ТетраПада и blur/focus transitions прошли. https://github.com/grexov2017-sys/Igra/actions/runs/51257005280.
- Browser smoke #513 SUCCESS: UM2 profile/save/stat/ledger round-trip, multipart reassembly в обратном порядке и checksum tamper rejection прошли в обоих вариантах. https://github.com/grexov2017-sys/Igra/actions/runs/51256689331.
- Static checks #1383 SUCCESS на commit #515; все 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51257005225.
- Browser smoke #512 дополнительно проверил Home dashboard, recent games, favorites after reload, daily task launch, шесть категорий магазина и отсутствие исключённых card cosmetics. https://github.com/grexov2017-sys/Igra/actions/runs/51256290405.
- Это не означает полного прохождения всех уровней/исходов или ручной мобильной приёмки. Физическая Android Chrome/WebView-проверка остаётся обязательной; полный save/restore и все edge cases продолжают проверяться отдельно.

## 0. Область и неизменные ограничения

- Рабочая ветка: `redesign/portal-foundation`. `main` не менять и не сливать без отдельного разрешения.
- Активный продукт: 32 основные мини-игры каталога плюс дополнительный альбом «Раскраски по номерам». Состав сверять с `docs/GAME_INVENTORY.md` и текущими `META/ORDER`, не восстанавливать исключённые Poker/Durak.
- Все активные игры должны быть реализованы в исходниках, доступны через штатный каталог/адаптеры, входить в standalone-сборку и иметь проверки. Нельзя считать игру готовой только по наличию карточки/HTML.
- Сохранять локальные данные, ключи, профиль, статистику и формат экспорта/импорта `UM2.`; никогда не запускать `DB.wipeGame()`.
- Не менять Supabase/backend/OAuth, production-настройки и секреты на HTML-этапе. Не делать релиз самостоятельно.
- Автоматический Chromium не заменяет физическую Android Chrome/WebView-приёмку. Не заявлять проверку устройства без реального запуска.
- Не обещать «1000%»: цель — измеримое покрытие рисков, ноль известных блокирующих дефектов и воспроизводимые доказательства приёмки.

## 1. Целевая матрица инструментов

Использовать существующую инфраструктуру, а новые зависимости вводить только при конкретной потребности.

| Задача | Инструмент / подход | Результат |
|---|---|---|
| Репозиторий и ревью | GitHub, Pull Requests, protected checks | История изменений, review, запрет незелёных релизных изменений |
| CI | GitHub Actions | Повторяемые проверки на каждый push/PR |
| Стиль и ошибки JS | ESLint; Prettier при необходимости | Статические ошибки и единый формат |
| Типы | TypeScript или JSDoc + `checkJs` точечно | Контракты для новых/сложных модулей без рискованной массовой миграции |
| Unit/integration | Vitest либо существующий Node test runner | Чистая игровая логика, адаптеры, сохранения |
| Генеративные/свойственные тесты | fast-check (если добавлен и оправдан) | Большие наборы случайных и граничных состояний |
| Браузерная автоматизация | Playwright + Chromium | Реальные сценарии портала и каждой игры |
| DOM/accessibility | Testing Library, axe-core | Состояния UI, доступность, клавиатура и семантика |
| Производительность | Chrome DevTools, Lighthouse, Performance API | FPS/долгие задачи/память/загрузка |
| Мобильные браузеры | Android Studio Emulator; реальный Android; BrowserStack при доступе | Viewport, touch, WebView и кросс-браузерность |
| Ошибки в production (только после отдельного решения) | Sentry / OpenTelemetry | Диагностика сбоев с фильтрацией персональных данных |
| Безопасность | CodeQL, Dependabot, OWASP ZAP в безопасном тестовом окружении | Уязвимости кода и зависимостей |
| Контроль сборки | `scripts/build-standalone.cjs` + отдельные integrity tests | Исходники и единый HTML не расходятся |

Не подключать все продукты механически: сначала выяснить, какие инструменты уже есть в `package.json`, workflows и тестах. Не добавлять платные сервисы, внешнюю телеметрию или отправку пользовательских данных без необходимости и отдельного разрешения.

## 2. Этапы реализации

### Этап A — инвентаризация и базовая линия
- [ ] Сверить `docs/GAME_INVENTORY.md`, `META`, `ORDER`, `G`, адаптеры и все launch points.
- [ ] Для каждой активной игры записать: source module, adapter key, UI entry, правила/генератор, save keys, зависимости, тесты, standalone marker.
- [ ] Выявить orphan-код, дублирующие реализации, игры только в dist и игры в каталоге без рабочей реализации.
- [ ] Снять baseline: текущий HEAD, workflow status, список тестов, ошибки console, размеры сборки.
- [ ] Не удалять архивы/файлы до проверки ссылок, сохранений и standalone.

**Выходной артефакт:** актуальная таблица покрытия в `docs/GAME_INVENTORY.md`.

### Этап B — единый контракт игры и реестр
- [ ] Описать стабильный контракт запуска/остановки/паузы/возобновления/уничтожения игры.
- [ ] Для каждой игры проверить регистрацию в `META/ORDER/G`, адаптер и обратный переход в каталог.
- [ ] Проверить cleanup таймеров, requestAnimationFrame, listeners, observers, audio и fullscreen/orientation.
- [ ] Добавить машинно-читаемый registry/manifest, если текущая архитектура позволяет без массовой миграции.
- [ ] Добавить тест, который сверяет активный каталог с исходными реализациями и наборами проверок.

**Gate:** нет активной игры без исходника, адаптера и базового тестового набора.

### Этап C — игровые правила и генераторы
- [ ] Отделить чистые функции правил от DOM/UI там, где это безопасно.
- [ ] Для каждой игры описать корректные/некорректные ходы, границы, победу/поражение/ничью, отмену и рестарт.
- [ ] Проверять генераторы: диапазоны, валидность, решаемость, корректность ответа, дубликаты и сложность.
- [ ] Для настольных игр использовать независимый эталонный движок/валидатор, если он существует и совместим; не копировать слепо поведение неизвестного источника.
- [ ] Добавить property-based/fuzz тесты для сложных состояний и случайных последовательностей.
- [ ] Проверить подсказки, награды, достижения, статистику и уровни.

**Gate:** все критические правила подтверждены тестами; известные дефекты заведены и устранены либо явно блокируют приёмку.

### Этап D — lifecycle, сохранения и устойчивость
- [ ] Проверить новый старт, паузу, resume, скрытие вкладки, возврат из background, выход и повторный вход.
- [ ] Проверить cleanup RAF/timers/listeners/audio при смене экрана.
- [ ] Проверить save/load после перезагрузки, восстановления вкладки и обновления версии.
- [ ] Проверить миграции и совместимость старых ключей, статистики и `UM2.` export/import.
- [ ] Проверить повреждённые/частичные/отсутствующие данные без потери пользовательского прогресса.
- [ ] Проверить офлайн-режим и деградацию при недоступности необязательных сетевых ресурсов.

**Gate:** данные не теряются, жизненный цикл не оставляет фоновых задач и зависших блокировок.

### Этап E — UI, управление и доступность
- [ ] Проверить каждую игру на ширинах 320, 360, 390, 430 px и коротком/ландшафтном экране.
- [ ] Проверить горизонтальный overflow, обрезание, перекрытия, читаемость, контраст и масштабирование.
- [ ] Проверить touch targets, pointer/touch, клавиатуру, фокус, aria-label и видимые состояния.
- [ ] Проверить ошибочные вводы, двойные тапы, быстрые последовательности, отмену и блокировку во время анимаций.
- [ ] Прогнать axe-core на ключевых экранах, исправить критические нарушения.
- [ ] Проверить prefers-reduced-motion и отключение звука, если поддерживается.

**Gate:** все основные сценарии доступны на узком мобильном экране и не требуют точного попадания по мелким элементам.

### Этап F — браузерная автоматизация и регрессии
- [ ] Использовать Playwright для реального каталога: открыть игру штатным UI, начать, выполнить ход, завершить/выйти, вернуться и открыть повторно.
- [ ] Создать отдельный smoke сценарий на каждую активную игру, не подменять UI вызовами внутренних функций.
- [ ] Проверять отсутствие необработанных ошибок console/pageerror и критических failed requests.
- [ ] Снимать скриншоты ключевых состояний для диагностики, не хранить лишние персональные данные.
- [ ] Добавить тесты на регрессии каждого исправленного дефекта.
- [ ] Проверять несколько viewport и повторные циклы запуска/выхода.

**Gate:** все smoke-тесты активного каталога зелёные; каждый сбой классифицирован, а не скрыт retry без расследования.

### Этап G — standalone/build integrity
- [ ] Собирать `dist/Igra-standalone.html` только из канонических исходников.
- [ ] Проверять наличие всех активных игр и обязательных модулей/CSS в сборке.
- [ ] Проверять отсутствие ссылок на отсутствующие внешние файлы и запрещённые/исключённые игровые проекты.
- [ ] Проверять отсутствие потерянных script/style блоков, дублей ID и синтаксических ошибок после bundling.
- [ ] Запускать Playwright smoke непосредственно на standalone, включая offline сценарий.
- [ ] Сравнивать source HEAD и source commit, из которого построен dist; запрещать публикацию устаревшей сборки.
- [ ] Не редактировать dist вручную как замену исправлению исходника.

**Gate:** повторная сборка воспроизводима, все активные игры в ней запускаются, source/dist contract проходит.

### Этап H — производительность и совместимость
- [ ] Замерять FPS и input latency на тяжёлых сценах, размер DOM, длительные задачи и утечки памяти.
- [ ] Проверить canvas/WebGL fallback, загрузку шрифтов/ресурсов и поведение при медленной сети.
- [ ] Проверить длительные сессии и многократное открытие/закрытие игр.
- [ ] Использовать Lighthouse как диагностический инструмент, не как единственный критерий качества игры.
- [ ] Проверить поддерживаемые версии Chrome/Android WebView и Safari/iOS, если заявлена поддержка.
- [ ] Установить измеримые бюджеты производительности после снятия baseline, а не придумывать пороги заранее.

**Gate:** нет утечек/зависаний и критического падения производительности на целевых устройствах.

### Этап I — Android/iOS и ручная приёмка
- [ ] Выполнить автоматизированный Android Emulator smoke.
- [ ] Отдельно выполнить ручной тест на физическом Android: touch, back navigation, rotation, background/restore, offline и WebView.
- [ ] Проверить iOS Safari на реальном устройстве, если это часть поддерживаемой матрицы.
- [ ] Записать модель/версию ОС/браузера, дату, сценарии и фактические результаты в `docs/ANDROID_ACCEPTANCE.md`.
- [ ] Не отмечать физическую приёмку выполненной по результату desktop Chromium или эмулятора.

**Gate:** реальная мобильная приёмка задокументирована; иначе статус остаётся «не проверено на устройстве».

### Этап J — безопасность, мониторинг и релизная защита
- [ ] Включить CodeQL/Dependabot в подходящем безопасном режиме и разобрать результаты.
- [ ] Проверить XSS/HTML injection, небезопасные URL, хранение секретов и доверие к клиентским данным.
- [ ] OWASP ZAP запускать только против собственного тестового окружения с безопасной конфигурацией.
- [ ] Sentry/LogRocket/внешнюю телеметрию подключать только после отдельного решения о приватности, согласии и минимизации данных.
- [ ] Настроить branch/CI gates: блокировать публикацию при критических тестовых ошибках, stale build или отсутствующих играх.
- [ ] Сформировать release report с commit SHA, CI run, browser coverage, Android status и известными ограничениями.

**Gate:** ни один критический дефект не замалчивается; релизный статус основан на доказательствах.

## 3. Обязательный тестовый сценарий для каждой игры

1. Открытие через каталог, загрузка без ошибок.
2. Новый старт на каждом поддерживаемом режиме/сложности.
3. Минимум один корректный ход/действие.
4. Некорректный ввод/ход и восстановление управления.
5. Подсказка, пауза и возобновление (если доступны).
6. Победа, поражение, ничья или завершение уровня.
7. Следующий уровень, повторный старт и выход.
8. Возврат в каталог и повторный вход.
9. Сохранение, перезагрузка и восстановление прогресса.
10. Повторный запуск после скрытия/возврата вкладки.
11. Проверка touch и короткого viewport.
12. Повторение тех же сценариев на standalone.

Сценарии, неприменимые к конкретной игре, помечать N/A с объяснением, а не считать автоматически пройденными.

## 4. Целевые критерии приёмки

- 100% активных игр имеют исходник, реестр, launch path и тесты.
- 100% критических правил и переходов каждой игры покрыты проверками; процент line coverage сам по себе не доказывает правильность.
- 0 открытых blocker/critical дефектов.
- 0 необработанных ошибок в обязательных smoke-сценариях.
- 100% активных игр присутствуют в standalone и запускаются из него.
- 100% проверок сохранения/миграции проходят без потери старых данных.
- Все заявленные мобильные платформы имеют отдельное доказательство приёмки.
- Производительность соответствует измеренным бюджетам на целевых устройствах.
- Каждый результат связан с commit SHA и CI run; ручные проверки имеют дату и устройство.

## 5. Отчётность и ведение заметок

- Детальная матрица по каждой игре — `docs/GAME_INVENTORY.md`.
- Очередь этапов и текущий следующий шаг — `docs/WORK_PLAN.md`.
- Фактически выполненные изменения, commit SHA, CI и ограничения — `docs/REDESIGN_IMPLEMENTATION.md`.
- Физическая мобильная приёмка — `docs/ANDROID_ACCEPTANCE.md`.
- Этот документ — целевой стандарт инструментов, этапов и критериев.
- После каждого реального изменения обновлять план и журнал. Не отмечать пункты [x] до получения результата.
- Если работа прервана, записывать точку продолжения, незавершённый тест, точный блокер и следующий безопасный шаг.

## 6. Приоритетный ближайший порядок

1. Завершить актуальную проверку CI и установить точный HEAD/статус ветки.
2. Сверить инвентаризацию активных 32 игр + альбома раскрасок с source/registry/build.
3. Закрыть текущие незавершённые browser smoke и мобильные viewport проверки.
4. Выбрать следующую игру с подтверждённым дефектом lifecycle/правил и исправить её вместе с регрессионным тестом.
5. Расширять per-game Playwright smoke и standalone integrity tests.
6. Продолжить полный проход по всем играм, затем выполнить физическую Android-приёмку.


## Дополнительные подтверждённые проверки — 2026-12-23

- Home dashboard: навигация открывает redesigned home; recent games/favorites сохраняются после reload; daily task запускает зарегистрированную игру.
- Shop/profile: шесть поддерживаемых категорий имеют товары; удалённые карточные косметические категории отсутствуют в активном профиле.
- UM2: проверены profile/save/stat/ledger, multipart reassembly с обратным порядком частей и отказ при повреждённой checksum.
- Lifecycle: три повторных цикла запуска/выхода ТетраПада и blur/focus проходят на multi-file и standalone.
- Не закрыто: физическая Android Chrome/WebView-приёмка, полный тест всех вариантов исходов/уровней, длительная сессия и комплексная проверка восстановления после реального background/kill процесса. До закрытия этих gate не начинать backend/server integration.


### Проверки освобождения таймеров и Snake background lifecycle — 2026-12-23

- Browser smoke #51275027572 SUCCESS: multi-file + offline standalone, все 32 игры + альбом. На выходе из игры перехватывается clearInterval и проверяется освобождение активных таймеров Chain, Schulte, Mines, Nonogram, Crossword, Stroop, Chess и Checkers. Static #51275027597 SUCCESS, 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51275027597.
- Active Snake 2D: browser #51275544477 SUCCESS в multi-file и standalone; проверены RAF до hidden, остановка/пауза в background, безопасное состояние после foreground и Continue с возобновлением RAF. Static #51275544327 SUCCESS, 48 шагов. https://github.com/grexov2017-sys/Igra/actions/runs/51275544327.
- Legacy Snake fallback сохранён в visibility handler; Browser #51275688159 SUCCESS и Static #51275710893 SUCCESS после source fix. Это автоматические проверки, не реальный OS process kill.
- Остаются открытыми физическая Android Chrome/WebView-приёмка, ручные проверки на устройстве и длительная сессия.


## Scope correction and five restored games — 2026-12-23

The current required scope is **37 core games plus the separate coloring album** (38 catalogue cards total). The five restored adapters are `tictactoe`, `backgammon`, `solitaire`, `jigsaw` and `bubbles` in `games/extra-games.js`. Browser smoke iterates all 37 core keys in both multi-file and standalone builds; focused interaction checks cover the five restored engines. Portal Static #51303352709 and Portal Mobile Browser Smoke #51303352682 passed on commit `4f2455246513a10be8d02046e9cf57a14289345e`. Manual Android Chrome/WebView acceptance and expert visual review remain pending.
