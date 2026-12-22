# УМНЫЙ МОЗГ — рабочие заметки проекта

Дата контрольной точки: 2026-12-21
Ветка: `main`
Основной файл: `Hello World.html`

## Зафиксированный объём работ
- Игры «Дурак» и «Покер» исключены из проекта и не должны возвращаться.
- Продолжать доработку оставшихся игр: проверять правила, генераторы уровней, решения, порядок прохождения, обработку ошибок и мобильную адаптацию.
- Игровые панели и элементы управления должны быть удобными на телефоне.
- Не включать полноэкранный режим автоматически при запуске игры; переход в него — только по явному действию игрока.
- «Змейка»: на первом уровне обычная скорость, затем постепенное увеличение скорости по мере роста уровня/сложности.
- «Раскраски по номерам»: альбом категорий; в каждой категории сначала открыта только первая раскраска; следующие открываются по порядку после успешного завершения предыдущей; прогресс и открытия хранятся отдельно для каждой категории.
- Серверную интеграцию отложить до завершения HTML-проекта. Google-авторизацию сейчас не добавлять. Внутриигровая экономика — только виртуальные монеты, без реальных платежей.

- Реализован и встроен в однофайловую HTML-сборку альбом «Раскраски по номерам»: 10 тематических категорий, по 1000 генеративных картин на категорию, отдельная последовательность открытия для каждой темы, сохранение раскрашенных клеток и восстановление прогресса. Источник модуля: `games/coloring.js`; модуль также встроен в `Hello World.html` после основного приложения.
- Добавлены автоматические проверки: синтаксис игровых скриптов, версия сборки, запрет автополноэкранного запуска, регрессия «Спичек», логика и сохранение альбома. Тест альбома и статические проверки GitHub Actions прошли успешно.
- Добавлен мобильный браузерный smoke-тест для запуска всех 33 игр на узком viewport; ожидается первый результат GitHub Actions.

## Изменение в этой контрольной точке
- В `Hello World.html` скорректирована формула скорости «Змейки».
- Базовая скорость снижена до обычного стартового темпа; добавлен плавный прирост каждые 30 уровней (с ограничением), а сложность и свободные раунды дают умеренную прибавку.
- Изменение записано в commit `e4ff533859d54824fe66d337012170336cddbc98`.

- В модуле «Спички» исправлена запись истории при пошаговой подсказке: теперь отмена хода возвращает спичку из фактической целевой ячейки, а не из объекта подсказки. Commit: `333c761408d60f2bb4e6e0a71bfa140b09de9e7c`.

- Отключены автоматические переходы в CSS-полноэкранный режим при запуске игр (включая прежний автозапуск для Sudoku/Chess/Checkers/Block/Sokoban и нескольких отдельных экранов). Кнопка ручного полноэкранного режима сохранена. Commit: `74ff4d583c7c4b0af060da50ab8c7d2738f7b334`.

- Добавлен мобильный CSS-слой: центральные игровые карточки получают больше полезной ширины и внутреннего пространства, основные кнопки — увеличенные сенсорные зоны, поля ввода — читаемый размер шрифта. Commit: `cfb33f5acdf7d949cf45f554d0a3d600fd256639`.

- Версия HTML-сборки обновлена до `16.4.3` (сборка `2026-12-21`), а `version.json` синхронизирован с текущими изменениями.

- Статическая проверка после изменений: 37 исполняемых inline-скриптов успешно скомпилированы; 8 служебных/non-executable блоков пропущены; синтаксических ошибок не обнаружено. Поиск автоматического добавления класса `fs` в игровых модулях вернул 0 совпадений. Это статическая проверка, не замена тестированию в браузере/на Android.

- Дополнительно исправлен резервный сценарий генератора «Спички»: координаты переноса теперь соответствуют решению `7-1=2` → `1+1=2` (снять сегмент `a` с первой цифры и добавить вертикальный сегмент `v` к знаку минус). Commit: `3d63bf3c18abbd66d95f8aeb4bd10569e9d41471`.

- Найдена и исправлена основная ошибка подсказки «Спичек»: генератор сохранял направление переноса наоборот (координаты были от решения к ошибочному равенству, а нужны от текущей спички к целевой позиции). Исправлены координаты подсказки для всех генерируемых задач. Автоматический тест 18 наборов (3 сложности × 6 диапазонов), 160 задач в каждом: **2 880/2 880 решений корректны**, подсказка указывает на занятую спичку и пустую цель, перенос восстанавливает заданное верное равенство. Commit: `76710264b9d8dd3109d6cbd2e7e9a670aba8f0f8`.

- «Змейка»: ускорение теперь растёт плавно с каждым уровнем (`+1.2` к базовой скорости за уровень, максимум `+90`), при этом уровень 1 не получает надбавки за уровень. Это устраняет слишком редкий прирост раз в 30 уровней. Commit: `a67ce42bec8f13d5fa3bc259fefd7eac5da03862`.
- Выпуск обновлён до `16.4.4`, дата сборки `2026-12-22`; `version.json` синхронизирован. Коммиты метаданных: `25681d63947b3ec78a5918bb5f9b5d8d9c4d123c`, `4a0502b4e8d3c59795b3a478ed64f2d40e3e9786`.

- Повторная статическая проверка после исправления «Спичек»: 37 исполняемых inline-скриптов компилируются без ошибок; в каталоге 32 игры и для всех 32 найдены зарегистрированные игровые модули; `Дурак` и `Покер` в каталоге/модулях отсутствуют. HTML: ~2,14 МБ. Проверка не заменяет фактическое прохождение на Android.

- «Спички»: пул задач расширен до **3 000 уникальных равенств на каждую из 3 сложностей** (9 000 всего); пулы шести диапазонов теперь не пересекаются по стартовым равенствам. Для мягкой сложности диапазон чисел расширен до 19, средней — до 29 с умножением, сложной — до 49 с двумя действиями. Автотест: 9 000/9 000 задач имеют неверное исходное равенство, корректный единственный заданный перенос из подсказки восстанавливает правильное решение; повторов между пулами нет. Commit: `03a4df9100aad82c5c4106f65d3d9f7b98c48f79`.

- После расширения генератора «Спичек» выпуск синхронизирован до `16.4.5` (`2026-12-22`); `version.json` обновлён с описанием исправлений подсказки и пула 9 000 задач. Коммиты: `2501a162c37dc88610bb90610dcb7326c26b3db6`, `1e1f53a6014a68b00ddec06ff3da53925472ef0e`.

- Обновлены метаданные портала: в шапке, заголовке вкладки и заставке теперь указано 33 игры (32 основные + альбом раскрасок); достижение полного прохождения учитывает все 33 игры. Сборка синхронизирована до `16.4.6`, `version.json` обновлён. Коммиты: `613da01c27bccb34130c8a3436d2cd14b3070e4d`, `264e62459d4c84c02ac4de21d10de8ec6a4b3c01`, `dabc55882c70d65bd780ef79e2b09f41819227bf`.

- Улучшен модуль раскрасок: удалена лишняя генерация невидимых миниатюр при открытии альбома; подсказка теперь работает и если пользователь уже закрасил все клетки неправильными цветами. Добавлен регрессионный тест этого сценария. Изменения: `games/coloring.js`, встроенная копия в `Hello World.html`, `tests/coloring-album.test.cjs`. Коммиты: `b293a6ae3919fcd2f9e356692245e0b05619f030`, `0342d106bc6fb6365eb262bfcad58e78b9d7b315`, `3850dda1f56d1583a7e35c796b7628a543882b12`.

- Релиз обновлён до `16.4.7`: синхронизированы `Hello World.html` и `version.json`; в заметках выпуска отражена новая логика подсказки раскрасок. Коммиты: `b58b7dab26aec371b04ddd396e9eb93772fb19f8`, `48432fd5c561c0adda28c9b6d90d4c85ceeeeac5`.

- Добавлен `docs/SERVER_AUTHORITATIVE_MULTIPLAYER.md`: зафиксированы аудит текущих REST/Realtime-механик, риски клиентской записи полного состояния и целевая серверная схема (валидация каждого хода, контроль очереди/членства/версии, идемпотентность, атомарная запись, восстановление после разрыва). Это архитектурный план, не развернутый backend. Коммит: `5ccaf3b6b6c09867dcfbe9377365659494de35fd`.

## Статус проверки
- Изменение формулы сохранено в GitHub.
- Полный запуск игры на Android и регрессионное прохождение уровней ещё не выполнены; не считать это изменение полностью протестированным до проверки в браузере.

## Следующие задачи
1. Проверить новую скорость «Змейки» на уровнях 1, 30, 60 и на высокой сложности; убедиться, что управление остаётся отзывчивым.
2. Провести аудит автоматического fullscreen-вызова по всем играм и убрать запуск без явного нажатия.
3. Проверить мобильные размеры центральных карточек, кнопок и игровых полей.
4. Реализовать/проверить «Раскраски по номерам» с раздельным последовательным прогрессом по категориям.
5. Продолжить поигровой аудит оставшихся мини-игр и фиксировать результаты здесь.


## Удаление проектов «Дурак» и «Покер» (2026-12-22)
- По прямому указанию пользователя из отдельных веток `redesign/portal-foundation`, `portal-foundation` и `dist/Igra-standalone.html` удалены каталоги проектов Дурак/Покер, общие dealer-ресурсы, GLB-модели и клипы анимаций, общий Mafia renderer, тесты, скрипты сборки/проверки и профильные workflows.
- В ветке `portal-foundation` дополнительно очищены портал-оболочка, магазин, профиль, HTML-слой запуска игр и standalone HTML. Пересобранный standalone уменьшился с 11 885 397 до 2 213 902 символов; встроенных карточных проектов, моделей и launcher-шаблонов больше нет.
- Сохранены остальные игровые проекты, портал, каталог 32 основных игр и общая инфраструктура. Ветка `dist/Igra-standalone.html` синхронизирована с очищенной сборкой `portal-foundation`.
- Проверка синтаксиса обновлённого `portal/portal-shell.js`, build-скрипта и standalone-теста прошла. Полный browser smoke на Android не подтверждён; имеющийся старый smoke-run обнаружил отдельный дефект ширины поля Sudoku (197 px при доступной ширине 296 px), который относится к мобильной адаптации, а не к удалению карточных проектов. Статическая проверка ветки redesign после очистки прошла успешно. Последний mobile browser smoke остановился на указанной ширине Sudoku; отдельный CI на main также сообщил сбой теста плавных градиентов воды в «Морском бое». Эти два замечания остаются в очереди исправлений и не относятся к удалённым карточным проектам.


## Профессиональная диагностика интерфейса и логики (2026-12-22)
- Исправлен «Морской бой»: удалена повторяющаяся bitmap-текстура и удалена загрузка неиспользуемых удалённых водных текстур. Вода теперь рисуется локально несколькими плавными линейными и радиальными градиентами с мягкими волнами.
- Устранено принудительное отключение водной анимации на всех устройствах: ограничение включается только при слабом аппаратном профиле. Исправлены pause/resume и сброс RAF для водной сцены, 3D-шахмат, карты экспедиции, 3D-превью магазина и заставки; обработчики видимости снимаются при уничтожении соответствующих сцен.
- «Судоку»: изменён расчёт размера сетки — на узком экране размер клеток рассчитывается по доступной ширине, а не уменьшается из-за вертикального бюджета карточки. Сетка центрируется; цифровая панель остаётся сенсорно удобной.
- «Тетрис»: игровое поле и боковые панели центрируются по вертикали. Четыре сенсорные кнопки получили подписи, aria-label и title.
- «5 букв»: постоянный 350-мс опрос DOM удалён. Скрытие кнопок словаря выполняет MutationObserver; подключение тихого фильтра использует ограниченные повторные попытки.
- Синхронизированы runtime-версия и manifest: 16.4.8 / 2026-12-22; проверка теперь отдельно сверяет UM_VERSION и UM_BUILD с version.json.
- GitHub Actions для commit 7241d11a4c60c8c10d1dbec3efd867766e72efec завершился успешно: 38 исполняемых inline-скриптов компилируются; все rule/campaign/lifecycle тесты проходят; браузерный smoke запустил все 33 игры на viewport 320×740 без автоматического fullscreen, горизонтального переполнения страницы и необработанных JS-ошибок. Альбом раскрасок показал 10 категорий и последовательные блокировки. Отдельные тесты подтвердили 9 000 Sudoku-головоломок с единственным решением, 1 000 корректных флотов «Морского боя» и 1 048 576 пар для проверки повторяющихся букв в Wordle.
- Это автоматизированная проверка в Chromium на мобильном viewport, а не ручная проверка на реальном Honor/Android устройстве. Визуальные детали и фактическую отзывчивость на телефоне нужно дополнительно проверить после пользовательского тестирования.


## Профессиональная диагностика и визуальная доработка (2026-12-22)
- Обновлена отрисовка кораблей «Морского боя»: добавлены объёмные градиенты корпуса и металла, броневая палуба, швы настила, иллюминаторы, рубка/мостик, мачта, башни, стволы и заострённые дульные окончания. Поддержаны 4 размера, 4 состояния окраски и вертикальная/горизонтальная ориентация. Тест tests/sea-ship-art.test.cjs проверяет 16 сочетаний и геометрию SVG.
- В «Ребусе» выявлена возможность попадания в кампанию слов без подходящего 3D-образа. Генератор теперь отбирает только объекты с зарегистрированным 3D-ассетом; пары для 3000 уровней собираются из слов с точными изображениями. Добавлена поддержка медузы, API реестра API.img.supports/asset и проверка несовместимых старых сохранённых выборов. Если 3D-ресурс недоступен, запасное изображение остаётся семантически узнаваемым, а не безымянной фигурой.
- Локальная диагностическая проверка генератора «Ребуса»: 3 000/3 000 уровней, 6 001 визуальный блок, 203 уникальных объекта; неподдерживаемых изображений — 0; очередь — 3 000 заданий.
- Локальная проверка корабельного рендерера: 16 вариантов (4 размера × 4 состояния), по горизонтали и вертикали; один SVG-корень и один блок defs на изображение, пушки и детали корпуса присутствуют.
- Основной Hello World.html и канонический ru.umnymozg.igra.html синхронизированы; версия обновлена до 16.4.9.
- В последнем завершённом полном CI до текущих визуальных правок проходили все тесты правил/кампаний и мобильный Playwright smoke для 33 игр на viewport 320 px. После текущих изменений запущен новый CI; до его завершения не объявлять сборку полностью проверенной.
- Следующий этап: пройти весь портал по экранным сценариям (заставка, каталог, окна, кнопки, настройки, магазин, профиль/статистика, возврат из игры), затем отдельно проверить мобильные размеры/выравнивание каждой игровой панели. Проверить реальные изображения 3D на сетевом и офлайн-первом запуске; текущие Fluent 3D-ассеты являются 3D-рендерами PNG, а не интерактивными GLB-моделями.


## Mobile layout and release verification (2026-12-22)
- Corrected the Sudoku fit policy in `redesign/portal-foundation` and `portal-foundation`: calculate the 9×9 board from available width and allow vertical scrolling instead of shrinking the board to fit the full panel height. The 320px mobile browser smoke now passes.
- Main branch release artifact `ru.umnymozg.igra.html` was synchronized byte-for-byte with `Hello World.html` after a CI failure reported stale release HTML.
- Main HTML regression workflow passed: 38 inline scripts compiled, coloring progression/persistence tests passed, full game rules/campaign suite passed, mobile browser smoke launched all 33 games plus 4 portal screens at 320px without horizontal overflow, clipped controls, or automatic fullscreen.
- Verified Sudoku campaign suite: 9,000 generated puzzles, each with a valid complete solution and exactly one solution.
- Verified Sea Battle water renderer uses local linear/radial gradients and no repeated bitmap tiling or remote texture dependency.
- Rebuilt and verified card-free standalone distribution; `dist/Igra-standalone.html` synchronized with the latest verified standalone commit. No paths or HTML references matching Durak, Poker, Mafia dealer assets or templates remain in the four audited branches.

- Additional mobile polish: 2D/3D chess mode switches and 3D overlay controls now have at least 42px touch targets on phones; the mobile smoke test explicitly asserts both chess mode buttons meet that size.
- Multiplayer audit refinement: current browser `pid()` is a local profile identifier and requests use only the public Supabase key; neither is authenticated player identity. Before server-authoritative moves, add Supabase Auth without Google (anonymous Auth if enabled) and bind the server-side player to verified `auth.uid()`.


## Chess mobile touch-target correction (2026-12-22)
- The mobile smoke test was updated to inspect the visible chess toolbar switch `.chesspro-ico[data-a="view"]` instead of hidden legacy controls. The first run exposed a real UI mismatch: the visible toolbar buttons were still 36×36px while the test requires a 42×42px touch target.
- Increased the shared `.chesspro-ico` width/height and minimum dimensions to 42px in `Hello World.html`, then synchronized `ru.umnymozg.igra.html` to the same full content.
- Commits: `296d0d3a` (main HTML), `aa21251f` (release HTML). A fresh Actions run must pass before this correction is considered verified; do not mark the project ready based only on the source edit.


## Global game presence and duel notifications (2026-12-22)
- Corrected the chess social poll so pending chess invitations are checked across the portal, not only while chess is open. The poll is started once by the chess/social module and the per-chess duplicate poll timer is disabled.
- Existing chess challenge popups can now be surfaced while another mini-game or the portal menu is open. This does NOT yet implement invitations for every mini-game.
- Added `docs/DUEL_NOTIFICATIONS_AND_PRESENCE.md` defining open/close presence states, generic invite lifecycle, authenticated server contract, reconnect behavior, and acceptance tests. Generic invitations require a database migration, RLS/server functions, and per-game server adapters; they must not be faked with client-only state.
- Main client commit: `7b0b953f`; release HTML synchronized in the following commit. Keep generic all-game duels marked pending until backend and cross-device tests pass.


## Mobile regression follow-up (2026-12-22)
- The mobile smoke failure in run #179 was traced to a stale test locator: the current chess toolbar uses `.chesspro-tile[data-a="friends"]`, but the second Playwright locator still queried the removed `.chesspro-btn` class. Updated both wait and element lookup; retained the 42px touch-target assertion.
- Added a mobile smoke assertion for WordSearch: the live `GameSlovolov` module must mount its letter grid and at least three target words, must not render the interim fallback panel, and must occupy the mobile game width. The source contains a 3,000-level generator and category/theme data; this is a code inspection finding, not yet a passed browser test.
- Run #180 tests the intermediate selector-only commit and is not the final verification. Run #181 targets the corrected chess locator plus WordSearch checks; do not mark mobile verification complete until that run passes.


## Latest verification and server safety checkpoint (2026-12-22)
- GitHub Actions run #205 (commit `b667d40606813d6da2bb312de5aabc046327c766`) completed successfully. HTML/game invariants, coloring module syntax, coloring album progression/persistence, the full rules/campaign/lifecycle regression suite, Playwright/Chromium setup, local HTML serving, and the complete 33-game mobile smoke all passed.
- Mobile smoke ran at 320px width and confirmed the portal/game launch paths, usable controls, no horizontal overflow, no unintended fullscreen, and the chess friends tile target. This is an automated Chromium viewport test, not a physical-device test.
- The standalone release file `ru.umnymozg.igra.html` and `Hello World.html` were confirmed byte-for-byte identical at the latest source audit.
- Repaired `supabase/migrations/202612220001_universal_presence_and_game_invites.sql`: corrected table declaration/order, added the presence-to-room foreign key, hardened direct table privileges, and retained server-side recipient/sender authorization, expiry, idempotency, and atomic room membership creation. Structural migration checks pass in CI.
- Important rollout guard: every multiplayer game registry entry, including chess, is disabled by default. No duel can be created until a server-authoritative game adapter validates moves/actions. The migration is still only in GitHub; it has NOT been deployed to Supabase. Generic presence/invites are NOT live.
- The current chess knight is built from curved Bézier/Quadratic geometry, beveled extrusions, rounded ears/mane, and computed normals. Source inspection confirms smooth-curve construction, but the model still needs a real visual render/review at desktop and mobile scale before marking the user's appearance request complete.
- Next: add a source regression test for knight geometry, inspect/render the horse model rather than relying on code inspection, reconcile the stale mobile-regression notes above, then continue physical Android acceptance and server-authoritative multiplayer implementation. Do not mark the project ready yet.


- Серверная безопасность присутствия: найден риск прямой подмены клиентом `state` и `room_id`. В миграции убраны прямые INSERT/UPDATE права на `um_presence`; добавлена RPC `um_set_presence`, которая принимает только обычные состояния и вычисляет активную дуэль/комнату по серверному членству. Обновлены структурные тесты и документация. Коммиты: `496d42770e9efe22a4685351fa7b2214e7c8deac`, `6319a9f20a0e67ad63593fe75810fe9783e39037`, `f42130c8e07462f2895eceadb19ce374c59f782c`, `04ad1ea632278ae2c91581cfc8b9df8e6b67e1a6`, `a9d6b5a549ce230b5456029c46c7aa546bf60115`, `7b657c7a8fbca64ba735c3844ae278947282a881`.
- Важно: миграция всё ещё только в репозитории; в Supabase не применялась. Нужен CI и затем staging-интеграционный тест SQL/RLS/RPC до включения presence/дуэлей.


## Multiplayer room lifecycle hardening — 2026-12-22
- Accepted invitations create active rooms; `um_leave_game_room` closes a room, removes all memberships, and resets both players' presence. Source-level tests cover access checks and cleanup. Migration remains undeployed pending staging validation.


## Mobile visual audit — CI run #240 (2026-12-22)
- Run #240 for commit `ff9116043c2344132458c27af85873f32cb4ed1d` completed successfully: all source invariants, coloring syntax/progression/persistence, game rules/campaign regressions, and the 33-game + 4-screen Playwright mobile smoke passed at 320×740.
- Downloaded and inspected the actual `mobile-visual-audit` screenshot. Unlike the earlier failed audit, this image shows the chessboard and rendered pieces rather than the welcome splash. The board fits the phone width and the chess toolbar is visible. The knight is recognizable and smoothly curved at this scale, but this single viewport screenshot is not enough to certify the requested premium horse-head finish or desktop/3D appearance.
- Visual follow-up: the fixed bottom action dock overlaps the lower chess navigation controls in the captured viewport. The current smoke checks horizontal clipping and touch targets but does not detect vertical occlusion. Add a vertical-visibility/overlap assertion and correct the chess panel's mobile bottom spacing/scroll behavior before considering mobile chess UI complete.
- This is automated Chromium evidence only, not a physical Honor/Android acceptance test. Server-authoritative chess moves, anonymous Supabase Auth wiring, deployed migration, universal invitations for every game, and cross-device duel tests remain outstanding. Do not mark the project ready.
