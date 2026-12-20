# Redesign implementation notes

## Status

This document records the source-level audit and the first additive portal-shell implementation. The shell files are linked from the HTML entry point on the redesign branch. Browser/runtime validation on a real phone has not yet been completed.

Target branch: `redesign/portal-foundation`
Legacy entry point: `Hello World.html`

## Existing application shell

The legacy application is a single HTML document with a large shared stylesheet and a shared JavaScript runtime.

Stable DOM anchors observed in the source:

- `#app`: main application frame, centered with a 600px maximum width on ordinary screens.
- `#top`: shared top bar and brand/actions.
- `#hud`: shared game progress header; hidden unless enabled.
- `#stage`: primary screen/game mount point and scroll container.
- `#dock`: shared bottom action dock; used for contextual game actions.
- `#fsBar`: fullscreen controls.
- `#toast`: shared status messages.
- `#splash`: initial loading/intro layer.

The shell already accounts for safe-area insets, dynamic viewport height, touch scrolling, fullscreen mode and reduced-motion preferences. The new portal should build on these behaviours rather than replacing them.

## Existing visual system

The current global CSS uses a dark navy base, cyan/violet/gold accent variables, rounded cards, glass modes and per-game accent variables selected through `body[data-game]`. It is already mobile-oriented, but the main shell and legacy screen layouts are visually dense and share a game-oriented visual language.

Individual game styles are extensive and include game-specific palettes and layout rules. These styles must remain isolated during the portal redesign. The portal should provide a consistent navigation and content system while preserving each game's own visual identity after launch.

## Integration constraints

1. Keep `#stage` as the stable mount point until all screens have been migrated and verified.
2. Keep the existing game registry and adapters intact. Do not bulk-rewrite locked game sections as part of shell work.
3. Preserve current screen entry points and game launch contracts, including `Screens.menu()`, `Screens.games()`, `Screens.stats()`, `Screens.settings()`, `Play.startLevel()` and `Play.startFree(key)`.
4. Keep current profile, save, statistics, inventory and export/import formats compatible. In particular, do not rename or clear existing local storage or IndexedDB records during UI work.
5. Do not call destructive reset helpers such as `DB.wipeGame()` during development.
6. Do not change Supabase schema, functions, project settings or production data during the HTML-only phase.
7. Do not expose service-role keys, database passwords or other privileged credentials in client-side HTML/JavaScript. Any credential that may have been privileged must be reviewed and rotated before server rollout.

## Proposed migration sequence

### Phase A — isolated portal shell

- Implement a feature-flagged portal shell without deleting the legacy shell.
- Add the five portal destinations: Home, Games, Shop, Profile and More.
- Hide portal bottom navigation while a game is active.
- Keep a reversible fallback to the legacy menu.
- Use semantic buttons, visible focus states, touch targets of at least 44px and safe-area-aware spacing.
- Respect `prefers-reduced-motion`.

### Phase B — screen migration

- Migrate Home first, using existing profile and progress data read-only at first.
- Migrate the 32-game catalogue while preserving existing keys and display names.
- Connect game cards to the existing `Play.startFree(key)` contract.
- Migrate Profile and More without changing save formats.
- Add the unified shop only after the economy and legacy ownership flags have been mapped and migration rules are tested.

### Phase C — game compatibility

- Test each game launch, return-to-portal path, fullscreen path, HUD visibility, audio controls and save/resume.
- Preserve each game's distinct atmosphere and custom full-screen layout.
- Do not mark staged games as complete merely because their catalogue card exists.

### Phase D — server integration (later)

Only after the HTML portal is accepted:

- Design a server-authoritative data model and access policies.
- Keep privileged credentials server-side.
- Add authenticated ownership and economy transactions, with idempotency and audit records.
- Add room/match identifiers, ordered move versions, authoritative validation, reconnect snapshots and realtime event reconciliation.
- Test multiplayer with two real clients; do not infer working multiplayer from a local bot or local simulation.

## Acceptance checks for the first shell milestone

- Legacy mode remains available and can be restored without data loss.
- The portal fits narrow phone screens and devices with display cut-outs.
- The bottom navigation does not cover game controls.
- Existing game adapters and storage keys are unchanged.
- Launching and leaving a game returns to the correct portal state.
- No new console errors are introduced in the tested flows.
- No privileged backend credentials are added to client code.

## Current finding

The safest first implementation is an additive, feature-flagged portal layer. Replacing the existing shell in one large edit would create unnecessary risk because the current app is a large single-file document with many game-specific style and runtime sections.


## Security follow-up

The legacy client configuration contains a hard-coded mail integration token/identifier. Its privilege level has not been established in this audit. Before enabling or expanding server-side integrations, verify whether it is public-only or privileged; rotate it if privileged and move privileged operations behind a server endpoint. Do not copy this value into the new portal module.


## Automated static check

Added `.github/workflows/portal-static-check.yml`. On pushes to the redesign branch and pull requests targeting `main`, it checks the portal JavaScript syntax with Node.js and verifies that the CSS/JS assets exist and are linked from the HTML entry point. This does not replace browser testing on Android or testing every game launch/return path.


### Проверка профиля косметики (2026-12-20)
- Добавлена защитная нормализация локального профиля перед чтением/записью коллекции аватаров и рамок: `unl` и `c` проверяются и при необходимости инициализируются.
- Покупка теперь дополнительно проверяет доступность `UMX.spend`; счётчик `c.skins` обновляется только после успешного списания.
- Сохранение выполняется существующим `UM13.putProfile()`; формат `um13.profile` и экспорт/импорт не менялись.
- Коммит: `66fa63b47d590aa6bb3053411e24b43ff65d3ca4`.
- GitHub Actions для этого коммита обнаружен, на момент проверки находился в состоянии `queued`; успешное выполнение пока не подтверждено.
- Ограничение проверки: реальный браузерный запуск и проверка на телефоне не выполнялись.


### Исправление монтирования экранов портала (2026-12-21)
- При повторной проверке обнаружено, что legacy-функция `mount()` объявлена внутри изолированной области главного HTML и не доступна как `window.mount` из отдельного `portal-shell.js`.
- Ранее оболочка проверяла `W.mount` и при его отсутствии не добавляла новый экран в `#stage`. Исправлено: `frame()` теперь непосредственно очищает и заполняет существующий `#stage`, не меняя API игровых экранов.
- Проверено по исходнику: `#stage` и `#app` присутствуют в главном HTML. Это статическая проверка связей, не заменяет запуск в браузере.
- Коммит исправления: `918dc9286932d7ea30f1bc443b71561dc801e989`.


### Расширение статических проверок портала (2026-12-21)
- CI теперь проверяет не только синтаксис и наличие подключённых файлов, но и наличие `#stage`, прямое монтирование портала в игровой stage, отсутствие зависимости от закрытой `W.mount`, пять основных пунктов навигации и адаптеры запуска марафона/отдельной игры.
- Добавлена проверка, что неподключённые категории косметики остаются недоступными для покупки.
- Проверка остаётся статической: она не заменяет браузерный smoke test и проверку на Android.
- Коммит: `4450efeadc73ab756de70a380ba3c4f8a2ca4e7e`.

### Проверка жизненного цикла игры и каталога (2026-12-21)
- По исходнику подтверждено: выход в меню/каталог вызывает общий `shellScreen()`, который вызывает `stop()` у текущего игрового адаптера (если он предусмотрен), очищает игровое состояние `Play.state` и сбрасывает блокировки.
- Кнопка возврата из игры ведёт в `Screens.games()`; кнопка меню результата ведёт в `Screens.menu()`. Обе точки входа переопределены порталом, поэтому возвращают пользователя в новый каталог/домашний экран.
- Проверено, что глобальные `var`-объявления `UM13`, `UMX`, `THM`, `Screens` и `Play` находятся в основном классическом script-блоке HTML, а `askName` объявлена там же как функция. Это подтверждает доступность этих API из внешнего portal script на уровне модели глобальной области классического скрипта.
- В каталоговом слое есть категории для всех 32 ключей `ORDER`; названия и ключи остаются исходными.
- Это статический анализ исходника, а не подтверждение фактического запуска всех 32 игр. Проверки в браузере/на Android, сохранения и повторного запуска ещё не выполнены.

### Проверка сложных игровых адаптеров (2026-12-21)
- Шахматы: метод `stop(S)` отменяет/инвалидирует задачу ИИ, очищает таймер, закрывает магазин 3D-доски, снимает CSS-класс 3D-режима и уничтожает объект доски.
- Русские шашки: `stop(S)` инвалидирует асинхронный ход ИИ, отменяет токен поиска, очищает таймер и уничтожает объект доски.
- «СпичКи»: обнаружен отдельный поздно устанавливаемый адаптер, который заменяет `G.matches` через accessor и содержит собственный этапный код. В его описании прямо указано «Этап 1: каркас и изоляция установлены»; поэтому игру нельзя считать полностью готовой по факту наличия карточки или адаптера.
- «СпичКи» также управляет отдельным альбомным оверлеем и блокировкой ориентации. Общий `shellScreen()` вызывает `stop()` у текущей игры перед очисткой состояния; фактическое поведение на Android всё равно требует ручного smoke test.
- Это статический анализ исходника. Сценарии партии, ход ИИ, отмена/возврат, ориентация, звук и повторный запуск в реальном браузере не выполнялись.


## Таймеры и фоновые циклы игр

Дополнительная статическая проверка lifecycle охватывает несколько классов игровых ресурсов: интервальные таймеры интерфейса (Сапёр, Нонограмма, Шульте, Кроссворд), короткий таймер раунда (Струп), таймер подсказки лабиринта, несколько синхронизированных таймеров цепочки, а также requestAnimationFrame-циклы змейки и тетриса. В проверку CI добавлены точечные контрактные assertions, чтобы последующие изменения не удалили соответствующие cleanup hooks незаметно.

Проверка исходного кода подтвердила, что перечисленные адаптеры содержат остановку своих основных таймеров/циклов при выходе. Это статический аудит исходников и наличие контрактов, а не доказательство отсутствия всех возможных гонок: реальные переходы между экранами и длительные игровые сессии всё ещё требуют браузерного/Android smoke-тестирования.


## Сохранение при сворачивании и закрытии

В DB обнаружена небольшая уязвимость по времени: обычные записи сначала ставятся в очередь через короткий таймер, поэтому мгновенное закрытие вкладки или сворачивание приложения могло произойти до выполнения отложенной записи. Добавлен синхронный сброс ожидающих записей в localStorage при событии `pagehide` и при переходе документа в скрытое состояние. IndexedDB остаётся резервным зеркалом; синхронный обработчик гарантирует попытку записи в основное хранилище, но не обещает завершение асинхронной транзакции IndexedDB.

Добавлены CI assertions для этого контракта. Изменение не сбрасывает, не переименовывает и не мигрирует существующие ключи сохранения. Это улучшение надёжности на уровне исходного кода; фактическое поведение на Android WebView ещё требует smoke-теста.


### Уточнение обработки ошибки записи

При повторной проверке обнаружил крайний случай в новом сбросе: если localStorage выдаёт ошибку на одной записи, последующие записи из той же очереди тоже должны остаться отмеченными как ожидающие. Исправлено: при ошибке сохраняется весь необработанный хвост очереди, а успешно записанная часть дополнительно отправляется в IndexedDB-зеркало. Добавлены CI-проверки обоих условий. Это не удаляет и не перезаписывает существующие данные другими значениями.


### Исправление устаревшей CI-проверки

Фактический запуск GitHub Actions выявил не ошибку приложения, а устаревшее строковое ожидание в тесте: проверка искала старую форму возврата в каталог, тогда как текущий обработчик клавиатуры вызывает `Screens.games()` внутри условия активной игры. Assertion приведён к реальному исходному коду. Проверка JS-синтаксиса до этого шага прошла; после исправления ожидается повторный полный прогон.


### Дополнительная защита фоновой очереди сохранений

Проверен не только синхронный сброс при `pagehide`, но и обычный отложенный обработчик `DB.set`. В нём обнаружился отдельный путь: при ошибке localStorage очередь очищалась до попытки записи, а необработанные ключи не возвращались в очередь. Исправлено: необработанная часть остаётся dirty, успешно записанная часть зеркалируется в IndexedDB, а при уже недоступном localStorage очередь не выбрасывается. Добавлены статические CI-контракты. Проверка не выполняла очистку или импорт реальных пользовательских данных.


### Идемпотентность восстановления UM2

Проверка импорта выявила повторяемое начисление: при каждом повторном применении одного и того же резервного кода количество виртуальных монет складывалось с текущим балансом. Поскольку импорт работает как объединение локальной копии и резервной копии, а не как перевод средств, заменил сложение на максимум текущего и импортированного баланса. Повторный импорт теперь не увеличивает баланс повторно; более высокий сохранённый баланс не уменьшается. Добавлена CI-проверка этого правила.


### Валидация содержимого UM2

Добавлена проверка, что корректная контрольная сумма и JSON-объект ещё не означают валидную резервную копию: в ней должен присутствовать хотя бы один известный раздел прогресса. Пустой объект и посторонний JSON теперь отклоняются до вызова `apply`, вместо сообщения об успешном восстановлении без изменений. Список включает текущие разделы и основные поля совместимых старых копий. Добавлена статическая CI-проверка.


### Аудит миграции профиля и статистики

Проверен порядок инициализации: `Stat.load()` и `Ledger.load()` выполняются до `UM13.init()`, а нормализация профиля создаёт безопасные объекты `unl`, `c` и `flash` до дальнейшего использования. Статистика очищает неизвестные игровые ключи, нормализует счётчики и историю оценок. Восстановление UM2 объединяет основные счётчики и достижения по ключам игр; активная серия не перезаписывается резервной копией. Новые статические CI-контракты защищают нормализацию профиля и статистики от случайного удаления. Это аудит исходников и проверка контрактов, не полноценный запуск в браузере.


### Дополнительная проверка UM2

В проверке содержимого резервной копии найден крайний случай: JSON с единственным распознанным полем, равным `null`, проходил проверку наличия поля, хотя не содержал восстанавливаемых данных. Теперь `unpack()` требует, чтобы хотя бы одно распознанное поле было не `null`; нулевые числовые значения остаются допустимыми. Добавлена статическая CI-проверка этого условия. Реальные сохранения не импортировались и не менялись.


### Совместимость формата UM2 и политика объединения

Проверен экспорт `UM13.pack()` и импорт `unpack()/apply()`: формат остаётся `UM2.` с JSON в Base64 и контрольной суммой; версия исходной сборки и timestamp экспортируются, но импорт не требует точного совпадения версии, что сохраняет переносимость между сборками. Прогресс марафона, накопительные счётчики и рекорды объединяются по максимуму; для некоторых показателей «меньше — лучше» (реакция и отдельные режимы Шульте) применяется минимум при наличии двух значений. Игровые достижения и использованные задания объединяются по ключам с проверкой допустимых игр. Многосоставной импорт собирает части по номеру и общему количеству, затем проверяет итоговую контрольную сумму перед применением. Проверка проведена по исходному коду; реальный импорт и пользовательские данные не запускались.


### Исправление владельца состояния при переключении игр (2026-12-21)

- В `Play.set()` обнаружена ошибка порядка: `startLevel()` и `startFree()` меняют `Play.type` до передачи нового состояния в `set()`. Старое состояние при этом всё ещё принадлежит предыдущей игре, но очистка вызывалась через уже новый `Play.type`.
- Добавлено отдельное поле `Play.stateType`: при принятии состояния фиксируется адаптер, который его создал. Перед заменой состояния `Play.set()` вызывает `stop()` именно у прежнего адаптера; затем сохраняет тип нового состояния.
- `shellScreen()` также использует сохранённый тип владельца и очищает его при выходе. Публичные методы запуска и структура игровых сохранений не меняются.
- Добавлены статические CI assertions для трекинга владельца, остановки предыдущего адаптера и очистки при выходе.
- Это исправление подтверждено анализом исходника и CI-контрактами; фактические переходы между играми в браузере/Android всё ещё требуют smoke-тестирования.


### Аудит сохранения активной игры и прогресса марафона (2026-12-21)

- Основное сохранение `um11.save` хранит уровень марафона и настройки; `um11.stat` — статистику. Победа в режиме марафона увеличивает сохранённый уровень, а запуск уровня сначала записывает его номер, затем генерирует задание с вариантом `0`. Генерация уровня использует детерминированный seed по типу/номеру/сложности, поэтому после перезапуска можно заново открыть тот же уровень, но не восстановить точное состояние уже сделанных ходов.
- Свободная игра создаёт случайный уровень и не заменяет сохранённый номер марафона. Это отдельный режим, и сохранение текущего хода свободной игры в общем ядре не предусмотрено.
- `saveFull()` сохраняет профиль, статистику, реестр использованных заданий и настройки; состояние игрового объекта `Play.state` целиком в общий storage не сериализуется. Это намеренное ограничение текущей архитектуры: состояние может содержать RNG, DOM-ссылки, таймеры и другие runtime-объекты, поэтому сохранять его как обычный JSON небезопасно.
- Проверены pause/resume-ветви при скрытии и возвращении приложения. Теперь они определяют тип игры через `Play.stateType` (с fallback на `Play.type`), чтобы очистка таймеров и возобновление выполнялись для адаптера, которому принадлежит активное состояние.
- CI дополнен контрактами для обоих lifecycle-путей и сохранения уровня марафона. Это статический аудит исходника, а не проверка фактического поведения в Android WebView или браузере.


### Пауза шахматного и шашечного ИИ при сворачивании (2026-12-21)

- В проверке visibility lifecycle обнаружено отличие: шахматы и шашки перезапускали ИИ при возвращении приложения, но при уходе в фон активная асинхронная задача ИИ не отменялась явно.
- Исправлено: при скрытии приложения шахматы увеличивают job-token, сбрасывают состояние подсказки, отменяют `ChessBrain` и очищают таймер; шашки увеличивают job-token, отменяют токен `CheckersAI`, сбрасывают thinking/hint flags и очищают таймер.
- Существующие resume-ветви уже запускают ход ИИ заново, если после возврата очередь принадлежит чёрным; поэтому после отмены фоновой задачи ИИ может корректно продолжить с актуального состояния.
- Добавлены статические CI assertions для обеих ветвей. Это предотвращает продолжение устаревшей AI-задачи в фоне на уровне проверяемого контракта, но фактическое поведение WebView/браузера всё ещё требует smoke-теста.


### Пауза анимации воды в «МорБое» (2026-12-21)

- Проверен общий RAF-движок SeaWater. Ранее при сворачивании приложение не останавливало его явно; если цикл прекращался после проверки скрытого документа, флаг `running` мог оставаться установленным, из-за чего `resume()` не запускал новый цикл.
- Добавлен `SeaWater.suspend()`: отменяет ожидающий RAF, обнуляет его handle и `running`, обновляет CSS-класс активности. При переходе документа в скрытое состояние вызывается suspend; существующий resume при возвращении теперь может безопасно запустить цикл снова.
- Выход из самой игры по-прежнему использует `stopAll()` и очищает движки полностью.
- Добавлены CI assertions для вызова suspend и сброса состояния цикла. Это статическая проверка; фактическое поведение на Android WebView/браузере не проверено.


### Защита от устаревших таймеров в тесте реакции (2026-12-21)

- В тесте реакции были отложенные callbacks для ложного сигнала, промежуточной паузы и перехода к следующему раунду. Часть вложенных `wait()` не принадлежала `S.timer`, поэтому одной очистки основного таймера при сворачивании было недостаточно: callback мог сработать уже после возврата и продвинуть раунд повторно.
- Добавлен `reactWait()` с lifecycle token. Каждый отложенный callback проверяет, что игра всё ещё активна и token не был инвалидирован.
- При уходе приложения в фон token увеличивается, текущий таймер очищается, фаза переводится в idle. Существующая resume-ветвь запускает новый раунд для idle-состояния.
- CI проверяет наличие invalidation и token guard. Это статический контракт; поведение в браузере/Android требует отдельного smoke-теста.


### Согласование принудительного fullscreen с владельцем активной игры (2026-12-21)

- В обработчике выхода из fullscreen и в `fullscreenchange` принудительный полноэкранный режим для «Тетриса» и «Змейки» определялся через `Play.type`. После введения отдельного `Play.stateType` это могло расходиться с фактическим адаптером активного состояния при переходе между играми.
- Обе проверки теперь используют `Play.stateType || Play.type`, как и lifecycle pause/resume. Условия и список игр не менялись.
- Добавлен статический CI-контракт. Реальные fullscreen-переходы зависят от Android WebView и браузерных разрешений, поэтому требуют ручного smoke-теста на устройстве.


### Завершение согласования keyboard/fullscreen с активным адаптером (2026-12-21)

- Повторная проверка после fullscreen-фикса выявила ещё три оставшихся обращения к `Play.type`: принудительный fullscreen в `fullscreenchange`, выбор обработчика игры для Escape и общий dispatch клавиатуры.
- Все эти ветви теперь разрешают владельца состояния через `Play.stateType || Play.type`. Это важно при переходах, где `Play.type` уже может обозначать следующую игру, а текущее `Play.state` ещё принадлежит предыдущему адаптеру.
- CI проверяет keyboard dispatch и fullscreen ownership. Статическая проверка не заменяет тестирование клавиш и системного fullscreen на реальном устройстве.


### Согласование общего рендера с владельцем активного состояния (2026-12-21)

- В общей функции `view(S,...)` выбор `viewKey()` выполнялся через `G[Play.type]`. При переходе, когда тип уже переключён, а старое состояние ещё существует, это могло запросить ключ вида у нового адаптера.
- Теперь общий рендер выбирает адаптер через `Play.stateType || Play.type`, согласованно с `Play.set()`, keyboard dispatch и lifecycle.
- CI проверяет этот контракт. Это не меняет структуру состояния игры или формат сохранений.


### Последние центральные обращения к Play.type в UI (2026-12-21)

- Диалог правил и специальная обработка touchmove для Wordle также переключены на `Play.stateType || Play.type`.
- Остальные найденные обращения находятся преимущественно в игровых расширениях/онлайн-обвязках и требуют отдельной проверки контекста каждого модуля; массовая замена не выполнялась.
- CI проверяет оба центральных UI-контракта.


### Остальные центральные проверки владельца игрового состояния (2026-12-21)

- Обработчик ориентации/закрытия панели «Спички», сброс панели и resize морского боя теперь проверяют `Play.stateType || Play.type`.
- Расчёт размера шахматной/шашечной доски в полноэкранном режиме также использует фактического владельца состояния.
- Для этих точек добавлены CI-утверждения. Обращения внутри отдельных онлайн- и игровых расширений не переписывались автоматически: там `Play.type` может обозначать выбранный режим/игру до создания состояния, поэтому требуется отдельная проверка контракта.


### Онлайн-обвязка: redraw и шахматные часы (2026-12-21)

- Онлайн-redraw теперь вызывает draw адаптера, которому принадлежит `Play.state`, а не адаптера, выбранного для следующего запуска.
- Шахматный clockTick проверяет `Play.stateType || Play.type` вместе с идентичностью состояния перед обновлением часов.
- Добавлены статические CI-проверки. Сетевой протокол и правила партий не менялись; реальный сетевой прогон не выполнялся.


### Онлайн-слой: привязка опроса и панели комнаты к состоянию (2026-12-21)

- Опрос шахматной социальной активности теперь проверяет `Play.stateType || Play.type`.
- Панель сетевой комнаты и переход в lobby используют владельца текущего игрового состояния, а не потенциально уже выбранный тип следующей игры.
- Повторный вход в шахматную комнату также проверяет владельца существующего состояния. Выбор игры для новой комнаты оставлен отдельным параметром.
- CI проверяет эти условия. Серверный протокол и данные комнат не менялись.


### Мобильная доступность навигации (2026-12-21)

- Нижний отступ `#stage` теперь включает `safe-area-inset-bottom`, чтобы контент не уходил под фиксированную навигацию на устройствах с системной безопасной областью.
- Добавлен контрастный `:focus-visible` для навигации и основных интерактивных карточек/кнопок.
- Для элементов управления задан `touch-action: manipulation`; игровые жесты внутри экранов игр не менялись.
- Добавлены статические CI-проверки. Физическая проверка на телефонах с вырезом/системными панелями ещё не проводилась.


### Мобильная доступность поиска игр (2026-12-21)

- Поле поиска каталога использовало шрифт 14 px. На iOS Safari это может вызывать автоматическое увеличение страницы при фокусе на поле ввода.
- Размер шрифта поля увеличен до 16 px, чтобы избежать такого zoom-поведения; добавлен отдельный контрастный `:focus-visible` для клавиатурной навигации.
- CI проверяет оба CSS-контракта. Проверка проведена статически; поведение Safari/Android WebView на физических устройствах ещё не проверено.
