# BLACK TIDE — полный аудит функций Modern Ops и план функционального паритета

Дата: 31.12.2026  
Проверяемая ветка: `work/um-smart-brain-clean-2026-12-26`  
Область изменений: только `godot-fps/`  
Референс: Modern Ops от Edkon Games. Используется только как функциональный ориентир.

## 1. Итог аудита

BLACK TIDE уже содержит широкий технический фундамент мобильного FPS, но пока не сопоставима с Modern Ops по полноте законченного игрового продукта. Главный разрыв — не отсутствие названий систем или каталогов, а отсутствие завершённого игрового цикла, UI, сохранения и серверной проверки у части этих систем.

Ключевое правило оценки: наличие класса, массива ID, пункта меню или прототипа не означает, что функция готова. Функция считается реализованной только если игрок может открыть её из интерфейса, выполнить действие, получить корректный игровой результат, сохранить его, а онлайн- и платёжные операции подтверждаются сервером.

**Текущий статус:** playable prototype / vertical slice, не production release.

## 2. Сравнение по основным функциям Modern Ops

Легенда:
- **Основа есть** — кодовая основа или рабочий прототип существует.
- **Частично** — часть поведения работает, но нет полного игрового цикла, интерфейса, сохранения или серверной защиты.
- **Нет / не подтверждено** — в проверенных исходниках нет законченной реализации.
- **Блокер релиза** — нельзя выпускать как соревновательную или коммерческую функцию до устранения риска.

| Функция Modern Ops | BLACK TIDE: что подтверждено исходниками | Оценка | Что требуется для паритета |
|---|---|---|---|
| Онлайн PvP до 10 игроков, матчи 5v5 | Supabase Realtime room manager, создание/вступление в 5v5, реплики игроков, передача выстрелов/гранат и матчевых событий | Частично; host — доверенный клиент, старт требует десять подключённых игроков, нет автоматического заполнения ботами | Dedicated authoritative match server, matchmaking, latency compensation, reconnect/rejoin, server tick, server-side hit/LOS validation, нагрузочные тесты 10+ клиентов |
| Team Deathmatch | Есть общий матчевый таймер, командный счёт и завершение по лимиту | Основа есть; требуется проверить полную боевую петлю, респаун, spawn protection, баланс команд, итоговую таблицу и награды | Закончить режим как основной вертикальный срез и покрыть интеграционными тестами |
| Free-for-All | Индивидуальные очки, таблица лидеров HUD, выбор победителя по личному счёту и ничья при равенстве | Игровая логика частично реализована; индивидуальные spawn/death/assist и серверная авторизация результата ещё не закрыты | Доделать индивидуальный spawn, kill/death/assist scoring, server-owned result and rewards |
| Capture / контроль точек | ID режима есть; самостоятельный цикл захвата/удержания точек в GameManager не подтверждён | Не реализован | Несколько objective-зон, прогресс захвата, contest/neutralize, score-over-time, HUD и серверная авторизация |
| Demolition / установка бомбы | Есть таймер раунда, установка/обезвреживание, A/B site, сетевые события | Частично | Проверка сторон атакующих/защитников, радиуса/LOS, отмены при движении/уроне, серверного таймера и победных условий |
| Arms Race / прогресс оружия в матче | Индивидуальные weapon levels, таблица лидеров HUD, последовательная смена catalog weapon после убийства и обязательное melee-устранение на финальной ступени | Частично; прогресс локального клиента, серверная фиксация ladder и reset-on-death rules не подтверждены | Перенести ladder progression и финальное melee-условие в authoritative match RPC; добавить правила смерти и серверные награды |
| Sniper Duel | Есть ID, отдельные правила и ограничения класса не подтверждены | Не реализован | Снайперский loadout lock, правила выстрела/попадания, респаун и матчевый счёт |
| Hardcore | Есть ID, но нет подтверждённого отдельного набора модификаторов | Не реализован | Preset урона/HP/HUD/radar/friendly fire с серверной синхронизацией |
| Training / тир | Есть fallback режима и полигон в каталоге карт | Частично | Интерактивные мишени, упражнения на точность/реакцию, таймеры, результаты, обучение ADS/reload/grenade |
| Современный арсенал: 30+ единиц | WeaponCatalog выдаёт 120 записей в 7 классах: assault, SMG, LMG, shotgun, sniper, sidearm, blade | Каталог есть; 120 записей не равны 120 уникальным моделям и проверенному балансу | 6–10 авторских эталонных моделей по классам, затем расширение; уникальные силуэты, view/world models, анимации, звуки, recoil curves и TTK-тесты |
| Классы оружия | Поддержаны основные классы и переключение двух основных образцов | Частично | Полноценные primary/secondary/melee slots, ограничение классов в режимах, экипировка и пресеты |
| ADS, recoil, reload, hitboxes/headshots | Есть FPS-контроллер, hitscan, ADS/reload/recoil, CombatMath, hitbox multipliers и armor mitigation | Основа есть; нужен device/online QA и server authority | Проверить все классы, отдачу по кривым, отдачу при движении, headshot/penetration/falloff, latency compensation |
| Weapon attachments | Есть AttachmentBuilder и 25 GLB attachment-моделей, но полный каталог совместимости и эффектов на оружие не доказан | Частично | Слоты, совместимость по оружию, отдельные меши и sockets, stat deltas, ADS/recoil/reload changes, UI preview, сохранение |
| Weapon upgrades / mastery | Есть MasterySystem с 5 ветками по 8 перков; ItemUpgradeManager и ItemProgression | Частично | Понятные ветки и зависимости, caps, цены, эффекты, UI карточки, cloud save и баланс, запрет pay-to-win |
| Weapon skins / camos / blueprints | Есть BlueprintAndWeaponCosmetics и сезонные blueprint rewards | Частично | Полноценные авторские UV/PBR skins, decals, wear masks, preview, ownership/equip, редкость и коллекции |
| Оператор и skins | Есть процедурный оператор, CharacterCustomizer, rig/animator и skinned builder как база | Частично; procedural proxy не равен финальной skinned модели | Проверенный humanoid Skeleton3D, skin weights, retarget, AnimationTree, IK рук, idle/run/sprint/crouch/jump/ADS/fire/reload/hit/death, косметические слоты |
| Экипировка: броня/маски/перчатки | Есть ArmorCatalog, GearCatalog (50 масок/20 перчаток), OutfitCatalog и mesh factory | Частично; каталог не гарантирует 70 отдельных качественных моделей и полный equip flow | Инвентарь, слоты, совместимость, реальные модели/превью, броня и визуальная экипировка, сохранение |
| Гранаты и гаджеты | GrenadeArsenal и remote grenade replication; есть C4 и метаданные предметов | Основа есть | Flash/smoke/frag/utility gameplay с server validation, radius/LOS, friendly-fire rules, cooldown/ammo, эффекты и обучение |
| Killstreaks | Есть KillstreakSystem и прототипы UAV, jammer, turret, care package, FPV/mortar/robot/helicopter/Juggernaut и др. | Частично; часть способностей — локальные presentation/damage prototypes | Серверные пороги, ownership, cooldown, контрмеры, LOS/range, network replication, UI slots, баланс и тесты |
| Maps / arenas | MapCatalog содержит 21 ID, Shlyuz OSM builder и процедурный TacticalArenaBuilder | Частично; каталог ID не означает 21 законченную карту | Сначала 3 законченные карты с уникальной геометрией, spawn fairness, navmesh, cover graph, lighting/audio, collision, LOD, perf budget; затем расширение |
| Map destruction / environment | DestructibleSystem, физические контакты, стекло и интерьерная генерация/streaming | Основа есть, покрытие карт не полное | Список разрушаемых объектов по карте, сетевое состояние, debris budget, восстановление, тесты производительности и синхронизации |
| Clans | Supabase clan tables/RPC, создание/поиск/вступление, роли/чат | Частично; UI/полная модерация/клановые активности не подтверждены | Полный Clan HQ, роли/права, заявки, управление участниками, история, отчётность, клановые задачи/войны |
| Friends / squads / invites | Есть friend request и squad invite API / Realtime | Частично; UX и жизненный цикл группы требуют завершения | Поиск игроков, статусы, запрос/принятие/блокировка, party до 5, ready, invite, rejoin, privacy controls |
| Ranked leagues / seasons | Есть leaderboard API/top 100 и локальные cups; SeasonEventManager | Частично; глобальная серверная MMR/лиги/сезонный рейтинг не подтверждены | Server-owned MMR, placements, league tiers, promotion/demotion, anti-smurf/anti-boost, сезонные награды и история |
| Contracts / quests / daily-weekly | Есть локальные daily/weekly tasks и progression contracts | Частично; local save, ограниченный набор и потенциальные дубли событий | Backend-owned progress/claim, календарные окна UTC, ротация, разнообразные objectives, idempotent rewards, UI |
| Battle Pass | Есть 50 уровней, free/premium claim и локальное сохранение | Частично; награды generic text/валюта, premium использует локальную оплату GOLD, не store entitlement | Сезонный контент, реальные item rewards, бесплатная и premium дорожки, cloud entitlements, expiry/claim, purchase verification |
| Events / LiveOps | Есть SeasonEventManager и season rewards | Частично | Remote config, расписание, тематические события, challenges, server time, ротация карт/режимов, rollback и аналитика |
| Profile / stats / match history | GameState/Progression хранят часть XP, K/D, W/L, kills/headshots | Частично; полный профильный UI и подтверждённая история матчей не доказаны | Профиль игрока, ID, avatar/frame/title, K/D/W-L/headshots/assists/time, recent matches, privacy, cloud sync |
| Leaderboards | Supabase view/API top 100 плюс локальная сортировка | Частично | Пагинация, сезонные/друзья/клановые вкладки, серверная валидация, антинакрутка, награды |
| In-match HUD | HP/armor, score/time, ammo, touch movement/fire/ADS/reload/jump/crouch/swap/grenade, GPS | Основа есть; интерфейс перегружен текстовыми действиями и не имеет полноценного layout editor | Minimap combat overlay, killfeed, scoreboard, objective state, streak slots, weapon wheel, hit markers, safe-area layouts, drag editor, profiles, haptics |
| Voice / quick chat | Есть RU/EN radio callouts и SquadVoiceAdapter | Только локальные callouts/adapter; live voice transport не подтверждён | WebRTC/SFU voice, party/team channels, push-to-talk, mute/report, moderation, bitrate adaptation; quick chat wheel |
| Shop / economy | Credits/Gold, local case rolls, local ownership and purchases | Частично; StoreSystem defaults to MockBillingProvider, sandbox and native bridge detection are not proof of production billing | Server ledger, authoritative grants, item shop rotations, bundles, purchase history, restore/refund, receipts, anti-duplication, regional prices |
| Real-money payments | Billing adapters and receipt verification Edge Function scaffold exist | Блокер: native SDK binaries and vendor verifier secrets/configuration absent per README | Official store plugins, product IDs, test tracks, receipt verification, restore/refund/revocation, tax/compliance |
| Monetization ads | Reward/ad concepts documented | Нет интегрированного ad SDK | Optional rewarded ads only, consent, frequency caps, platform policy compliance, privacy and analytics |
| Tutorials / onboarding | Boot scene and local controls exist | Полный интерактивный onboarding не подтверждён | First-launch tutorial, movement/aim/shoot/reload/grenade/objective, bot practice, skip/replay and learning analytics |
| Audio / SFX / VO | AudioManager, procedural audio, RU/EN radio synthesis | Частично; нет финального набора записанных и сведённых звуков | Weapon-specific reports, tails, footsteps/materials, impacts, reload/foley, ambience, voice mix, spatial audio and loudness QA |
| Mobile optimization | Mobile renderer, MobilePerformanceGuard/Monitor, Android export CI | Основа есть; real-device/thermal/load matrix not confirmed | 30/60 FPS presets, dynamic resolution, texture budgets, low/mid/high GPU profiles, pooling, thermal soak and frame-time telemetry |
| Release / support | Android CI APK export pipeline | Debug signing and incomplete store readiness; no verified production release | Release AAB/APK signing, crash analytics, privacy/terms, account deletion, moderation/support, store compliance |

## 3. Системы, которые нельзя объявлять готовыми по одному факту наличия файла

1. **8 режимов** — в `GameManager.gd` перечислено 8 ID, но текущий код общего scoring не даёт настоящие FFA, Capture, Arms Race, Sniper Duel или Hardcore rules.
2. **21 карта** — MapCatalog содержит 21 запись, но это не 21 завершённая, оптимизированная, проверенная карта.
3. **120 оружий** — WeaponCatalog генерирует 120 data entries; ProceduralWeaponBuilder/DetailedMeshGenerator не создают 120 авторских высокодетальных моделей.
4. **70 элементов экипировки** — маски и перчатки каталожные записи; не каждая запись является готовой моделью с превью и equip/save.
5. **10 killstreaks** — наличие ability prototypes не доказывает полноценный сетевой и соревновательный gameplay.
6. **Online 5v5** — Supabase Realtime room host не является dedicated authoritative server; клиент-host не должен определять финальные попадания, убийства, рейтинг и награды.
7. **Battle Pass / season** — локальный прогресс нельзя считать серверным entitlement.
8. **Store** — mock/sandbox billing и Edge Function scaffold не означают, что реальная покупка может быть безопасно завершена.

## 4. Приоритетный план реализации

### Фаза 0 — стабилизация основания (P0)
- Чистый Godot import, все headless smoke/integration tests, Android export.
- Единый MatchState и тесты всех переходов: lobby → matchmaking → match → scoreboard → rewards → lobby.
- Исправить дублирование XP/season XP/rewards и обеспечить единый источник истины для wallet.
- Убрать ложные обещания о доступных режимах/картах: заблокировать неготовые режимы либо реализовать их.

**Критерий:** чистый CI, без parse/runtime errors; один матч полностью проходим с корректным итогом и наградами.

### Фаза 1 — законченный боевой цикл (P1)
- TDM 5v5 с респауном, spawn protection, score/killfeed/scoreboard, завершением и результатами.
- Demolition с командами, корректными plant/defuse conditions, раундами и серверной проверкой.
- FFA как индивидуальный режим.
- Training range с упражнениями и результатами.
- Три полностью готовые карты с проверенными спавнами, collision/navmesh, cover routes, lighting/audio and mobile budgets.
- 6–10 разных по силуэту/поведению эталонных оружий по всем основным классам, затем расширение арсенала.

**Критерий:** каждый режим имеет уникальные правила победы/поражения, таймер, respawn/round logic, HUD, награды и автоматические тесты.

### Фаза 2 — конкурентная онлайн-основа (P0 для публичного PvP)
- Dedicated authoritative server: movement validation, server hit traces/LOS, fire-rate/ammo, damage/armor, killstreaks, match timer and score.
- Matchmaking, region/latency buckets, reconnect/rejoin, party queue, disconnect handling.
- Anti-cheat signals, rate limits, replay/event logs, reporting and moderation.
- Supabase остаётся identity/profile/social/metadata persistence; Realtime — доставка presence/lobby events, а не authority над уроном.

**Критерий:** 10 реальных клиентов в soak test, сетевые сбои/rejoin и проверка невозможности подделать урон/награды.

### Фаза 3 — арсенал и оператор (P1)
- Полный weapon attachment graph and compatibility.
- Реальные first-person/world models, unique class silhouettes, animation rigs, PBR materials, muzzle/impact effects and sounds.
- Humanoid skinned operators, AnimationTree/IK, modular armor/cosmetics and saved loadouts.
- Weapon upgrade/mastery and cosmetics with validated ownership.

**Критерий:** каждая доступная позиция визуально корректна, применима, сохраняется, имеет тесты и не создаёт pay-to-win.

### Фаза 4 — мета-игра и социальная система (P2)
- Profile/statistics/history, ranked leagues/MMR, friends/party, Clan HQ, clan missions and tournaments.
- Daily/weekly contracts, season events, 50-tier battle pass with real item rewards.
- Server-owned rewards and cloud synchronization.

**Критерий:** состояние сохраняется в облаке, награды идемпотентны, прогресс не теряется и не может быть подделан клиентом.

### Фаза 5 — магазин и коммерческие функции (P0 для монетизации)
- Authoritative inventory/economy ledger.
- Native RuStore/Google Play/AppGallery billing, receipt verification, restore/refund/revocation.
- Optional rewarded ads only after consent and platform review.
- Terms, privacy, account deletion, age rating, support/moderation.

**Критерий:** реальные sandbox test purchases на устройствах; повторный receipt не выдаёт второй раз валюту; refund/revocation корректно обрабатываются.

### Фаза 6 — финальная мобильная полировка (P1)
- Art pipeline with LOD, atlases, texture compression, light baking, occlusion and pooled effects.
- 30/60 FPS profiles, safe areas, input customization, haptics, audio focus.
- Device matrix, thermal soak, crash analytics and frame-time/memory budgets.

**Критерий:** подтверждённый стабильный запуск/матч на слабом, среднем и флагманском Android.

## 5. Первый рекомендуемый vertical slice

Вместо того чтобы одновременно объявить готовыми все 21 карты и 120 оружий, сначала завершить продуктовый набор:
- TDM 5v5 — основной быстрый матч.
- Demolition — тактический режим.
- FFA — индивидуальный режим.
- Training Range — обучение и тестирование оружия.
- Три карты: Harbor, Shlyuz (секторами), Arctic Station.
- 10 авторских оружий по классам, полные attachments, базовые cosmetics.
- Профиль, статистика, рейтинг, friends/party, clan basics.
- Contracts + Season 01 battle pass.
- Серверный матчевый authority до включения ranked.

Остальные режимы, карты, оружия и LiveOps выпускать как реальные готовые пакеты после прохождения их acceptance tests.

## 6. Правовые и продуктовые границы

Modern Ops — только референс для категории функций и общих UX-принципов. Для BLACK TIDE создаются независимо:
- код и архитектура;
- названия, lore, faction/operator identities;
- карты, layout, архитектура и signage;
- оружейные модели, силуэты, текстуры, анимации и звуки;
- иконки, шрифты, панели, композиции и motion design;
- экономика, цены, прогрессия, season rewards and balance.

Не переносить исходные ассеты, скриншоты, точные макеты, тексты, названия, карты, брендинг или distinctive visual arrangements Modern Ops.

## 7. Источники сравнения

- Google Play — Modern Ops official listing, key features: 30+ guns/camos, up to 10 PvP players, team battles, clans, killstreaks, ranked seasons, friends, contracts/quests, mobile controls and updates: https://play.google.com/store/apps/details?id=com.edkongames.mobs
- Apple App Store — current Modern Ops description: 5v5 modes, FFA, weapon classes, attachments, ADS/headshots, tactical maps, ranked competition and killstreaks: https://apps.apple.com/us/app/modern-ops-online-gun-fps/id1415791453
- Official publisher social links/support are listed in the store pages; feature availability may vary by platform, region and game version.

---
**Этот документ — baseline gap audit.** Изменение статуса любого пункта допускается только после проверки исходников, UI, persistence, runtime tests and (where relevant) server-side validation.
