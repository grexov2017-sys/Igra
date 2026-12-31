# BLACK TIDE — параллельная реализация полного набора систем

Дата: 31.12.2026
Ветка: `work/um-smart-brain-clean-2026-12-26`
Область изменений: только `godot-fps/`

## Правила выполнения

- Не изменять `main` и файлы вне `godot-fps/`.
- Не считать каталог, ID, UI-кнопку или mock provider готовой игровой функцией.
- Сначала сохранять совместимость публичных API и форматов сохранения; изменения БД — только новыми timestamp migrations.
- Каждая подсистема получает тесты логики, интеграционные проверки и проверку UI/runtime там, где это возможно.
- Не включать ranked, real-money billing и production PvP, пока серверная авторизация не закрывает соответствующий путь.
- Все материалы BLACK TIDE создаются независимо от Modern Ops.

## Рабочие потоки

| Поток | Системы | Результат / критерий приёмки |
|---|---|---|
| A — Match Authority | authoritative match server, movement/fire/hit/LOS validation, anti-cheat, matchmaking, reconnect, event log | Клиент не может сам назначить урон, убийство, счёт, победу или награду; 10-клиентский soak test |
| B — Core Gameplay | TDM, Demolition, FFA, Capture, Arms Race, Sniper Duel, Hardcore, training | Для каждого режима есть отдельные правила, состояния раунда, HUD, победа/поражение, rewards и regression tests |
| C — Maps & Physics | 3 finished arenas, spawn fairness, navmesh, cover, destructibles, streaming, LOD, grenade/vehicle interaction | Проверенные маршруты/коллизии/спавны, серверное состояние разрушений, бюджет debris и физики |
| D — Weapons & Operators | 10 эталонных оружий, attachments, recoil, ADS, reload, cosmetics, skinned operator, IK/AnimationTree | Визуально и функционально завершённые образцы с сохранением loadout и тестами совместимости |
| E — Social & Competitive | profile, stats/history, friends, party, clan HQ, MMR/leagues, leaderboard, reporting | Облачные данные, RLS, роли, идемпотентность, корректные reconnect/invite flows |
| F — Progression & LiveOps | daily/weekly contracts, season events, battle pass, cloud rewards | Серверное время, cloud progress, idempotent claims, реальные предметы в инвентаре |
| G — Store & Monetization | inventory ledger, RuStore/Google Play/AppGallery adapters, receipt verification, restore/refund, optional rewarded ads | Проверенные sandbox purchases на устройствах; duplicate receipt не создаёт повторную выдачу |
| H — Mobile UX & Quality | HUD editor, minimap, scoreboard, killfeed, quick chat/voice, onboarding, accessibility, performance | Touch/safe-area QA, frame-time/memory budgets, device matrix и thermal soak |

## Порядок параллельной интеграции

1. **Foundation gate:** импорт Godot, parse/static checks, сцены загрузки, базовые smoke tests и CI должны быть зелёными. Блокирующие ошибки фиксируются до расширения зависимых потоков.
2. Потоки B, C, D и H могут развиваться параллельно на независимых ресурсах и интерфейсах. Потоки E и F развиваются параллельно с ними, но все награды и рейтинги используют только авторитетные серверные события из A.
3. Поток G может реализовывать UI и адаптеры независимо, но реальные выдачи остаются fail-closed до проверки чеков и серверного ledger.
4. Финальная интеграция — end-to-end: login → lobby/party → matchmaking → match → scoreboard → server reward → cloud profile/inventory → return to lobby.
5. Ranked и публичная монетизация включаются только после acceptance gates A и G соответственно.

## Текущие известные блокеры

- Realtime host остаётся доверенным клиентом; это не dedicated authoritative game server.
- Первичная регистрация destructible object ещё должна быть привязана к серверному manifest карты, а не приниматься как истина от первого клиента.
- Нужна проверка LOS/геометрии, скорострельности, ammo, позиции, частоты событий и server tick на доверенной стороне.
- Нужны реальные 10-клиентские сетевые тесты и Android device/thermal tests.
- Для production billing отсутствуют включённые native store SDK binaries и секреты внешнего vendor verifier; mock/sandbox не является доказательством реальной покупки.
- В README указана команда запуска через `main.tscn`, тогда как `project.godot` указывает `scenes/boot_loading.tscn`; документацию запуска необходимо привести к фактической стартовой сцене после проверки дерева сцен.

## Реестр статусов

| Поток | Статус | Следующая проверка |
|---|---|---|
| A — Match Authority | BLOCKED / PARTIAL | Server-owned manifest + authoritative simulation |
| B — Core Gameplay | PARTIAL | Отдельный integration test каждого режима |
| C — Maps & Physics | PARTIAL | Map manifest, spawn/navmesh/physics tests |
| D — Weapons & Operators | PARTIAL | Реальные модели, rig/animation and loadout tests |
| E — Social & Competitive | PARTIAL | UI lifecycle + cloud/RLS integration |
| F — Progression & LiveOps | PARTIAL | Cloud idempotent rewards |
| G — Store & Monetization | BLOCKED | Native SDK + vendor receipt verification |
| H — Mobile UX & Quality | PARTIAL | Device matrix and performance budgets |

Этот документ — рабочий реестр, а не заявление о завершении перечисленных функций. Статус меняется только по результатам проверяемых тестов.

## Журнал реализации — пакет 31.12.2026 (Realtime authority)

- Добавлен database-owned Broadcast для `bt_player_event` и `bt_damage_destructible`: результат рассылается из транзакции Postgres через `realtime.send`, а не пересылается клиентом.
- В `realtime.messages` policy заблокирована отправка клиентом зарезервированного события `server_result`; клиент принимает игровой state только при точном имени этого события.
- Privileged relay helpers перенесены в закрытую схему `private`; публичные RPC wrappers работают как `SECURITY INVOKER`. Прямое выполнение `bt_host_event` и внутреннего destructible RPC от authenticated отозвано.
- SQL migrations применены в Supabase: `20261231080615`, `20261231080637`, `20261231080654`. Функции, ACL и realtime write policy проверены запросом к каталогу; Security Advisors больше не показывают предупреждения для match relay helpers. Остались четыре прежних предупреждения по clan/match create/join RPC и одно INFO по `public.um_support`.
- Godot-клиент больше не публикует `server_result` сам и не рассылает непроверенные position snapshots напрямую. Результаты позиции, выстрела, попадания и разрушения приходят через DB Broadcast после server RPC.
- Это **не завершает authoritative simulation**: позиция и часть входных параметров всё ещё формируются клиентом; серверная проверка геометрического LOS, физики траекторий, точного spawn/map manifest и dedicated tick server остаются обязательными следующими задачами.
- Добавлены статические регрессионные проверки reserved event, RLS policy, private helper schema и точного Realtime topic.

## Журнал реализации — пакет 31.12.2026 (Training Range)

- Добавлен `TrainingRangeSystem.gd`: отдельная 60-секундная тренировка с шестью дистанционными мишенями, счётчиком выстрелов/попаданий, расчётом точности и экранным статусом.
- Добавлен `TrainingTarget.gd`: мишень принимает урон через существующий weapon raycast, отключает коллизию после уничтожения и может быть восстановлена для повторного упражнения.
- Тренировка запускается из существующего выбора режима `training` и подключается к текущему оружию; при выходе из тренировки мишени удаляются.
- Убийства тренировочных мишеней исключены из боевого прогресса и начисления killstreaks, чтобы не накручивать результаты матчей.
- Добавлены regression assertions на урон/сброс мишени, шесть мишеней, длительность упражнения и подключение к игровому циклу.
- Это первый законченный локальный тренировочный drill, но не полноценная учебная кампания: обучение гранатам, ADS, движению, ботам и серверному тренировочному сценарию ещё остаётся.

