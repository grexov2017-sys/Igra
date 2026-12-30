# BLACK TIDE — технический аудит и дорожная карта

Дата аудита: 2026-12-30  
Движок: Godot 4.4.1, GDScript, Mobile renderer  
Область: только `godot-fps/`, ветка `work/um-smart-brain-clean-2026-12-26`.

> Статус релизной готовности: **prototype / vertical slice, не production release**. В коде нет оснований помечать игровые подсистемы как «100% готовые». Импорт и Android export подтверждают синтаксическую/ресурсную собираемость, но не полноценную игровую валидацию на физических устройствах, сетевую нагрузку или соответствие требованиям магазинов приложений.

## 1. Технический аудит по модулям

| Модуль | Что уже реализовано | Ограничения / риск | До релиза |
|---|---|---|---|
| `project.godot`, Android export | Godot 4.4, Mobile renderer, Android export preset, CI import/export и проверка APK подписи | CI debug keystore — не production signing; нет матрицы устройств и длительных soak-тестов | Release keystore в защищённых secrets, device farm, min/target SDK audit, crash reporting |
| `main.gd`, `GameManager.gd` | Сборка сцены, запуск карты, матч/раунды demolition, боты, HUD, транспорт, лобби | Нет полноценной state machine всех режимов, reconnect/rejoin, server authority | Ввести MatchState/SessionService, интеграционные тесты переходов, обработку disconnect |
| `ShlyuzOSMBuilder.gd`, `LevelBuilder.gd`, GPS | OSM геометрия, улицы/строения/POI, локальный GPS-план | Данные OSM неполные; геометрия и высоты части домов оценочные; навигация AI не имеет полного navmesh bake для каждого участка | Зафиксировать версию данных, провести полевую сверку, bake navmesh/LOD, streaming по секторам |
| `PlayerController.gd` | CharacterBody3D, движение, прыжок, присед, ADS, touch/mouse | Нет полноценной locomotion-анимации, step-up/slide и сетевого prediction; физика пока одиночная | AnimationTree, mobile input rebinding, server reconciliation, device profiling |
| `WeaponSystem.gd`, `WeaponCatalog.gd` | Hitscan, reload, recoil, ammo, каталог 120 записей, переключение assault/sniper, формула урона | Каталог не означает 120 отдельных моделей; нет полного баллистического симулятора, attachment pipeline, серверной проверки попаданий; hitbox пока берётся из metadata/default chest | Data-driven weapon resources, server-authoritative traces, тесты TTK/penetration, recoil curves и weapon QA |
| `DetailedMeshGenerator.gd`, `CharacterCustomizer.gd` | SurfaceTool/ArrayMesh blockout, процедурная анатомия/экипировка, общие PBR noise maps, детализация оружия | Процедурная геометрия не заменяет скульпт/UV/skin weights; нет корректной скелетной анимации, реального ragdoll rig и проверенных 2K authoring assets | Blender source pipeline, LOD0–LOD2, skeleton/AnimationTree, physics ragdoll, texture atlases, normal/roughness baking |
| `GearCatalog.gd`, `GearMeshFactory.gd` | 50 масок и 20 перчаток в каталоге, базовые процедурные формы | Каталоговые записи не соответствуют 70 уникальным высокодетальным моделям; не все варианты применяются к мешу | Attach points, modular gear scenes, cosmetic preview, inventory ownership/equip validation |
| `BotAI.gd` | Патруль, flank/cover выбор, стрельба, простая смерть/фрагменты | Нет полноценного tactical squad brain, perception/cover graph, server authority и масштабируемой толпы | NavigationRegion3D, behavior trees/utility AI, perception budget, bot-vs-bot tests |
| `KillstreakSystem.gd` | 10 порогов, три выбранных слота, UAV scan, jammer metadata, turret, care package unlock, FPV/mortar/robot/helicopter/Juggernaut/Apogee prototypes | Несколько эффектов — локальные упрощённые прототипы: FPV без управляемого remote-control режима, авиаудары — локальный damage radius, вертолёт/робот — простые меши; отсутствует баланс в PvP и серверная авторизация | Разделить ability logic/presentation, серверный cooldown/ownership, collision/LOS, network replication, античит и telemetry |
| `BattleHUD.gd`, `Lobby3D.gd`, настройки | 3D lobby, кнопки разделов, меню серий, HUD, settings | Арсенал/экипировка/магазин не все являются полноценными законченными разделами; нет accessibility pass и адаптации под все aspect ratios | UI navigation stack, gamepad/accessibility, localization QA, UI automation |
| `StoreSystem.gd`, `GameState.gd`, `EconomyBalance.gd` | Локальные сохранения, точные формулы XP/кредитов, шансы кейсов, Supabase REST adapter | Store billing mock; cloud auth/RLS/guest behavior не проверены end-to-end; нет idempotency/retry/conflict strategy | Real Google Play Billing / StoreKit adapter, server receipt validation, transactional economy, offline merge tests |
| `AudioManager.gd`, `RadioVoiceManager.gd` | Процедурные сигналы, музыка/радио callouts RU/EN | Нет финального набора записанных SFX/VO, микширования и пространственной акустики уровня релиза | Licensed/original audio pack, loudness/mastering, audio focus, device tests |
| `VehicleController.gd`, `VehicleManager.gd` | SUV/motorcycle prototypes, VehicleBody3D, wheel physics, camera, mobile controls, added trim meshes | Нет законченной подвески с визуальными амортизаторами, damage, tire tracks, traffic/vehicle combat; motorcycle physics approximate | Vehicle handling calibration, wheel collider tests, suspension visuals, tire marks, exhaust/lighting, network ownership |
| Supabase | Anonymous auth adapter, REST load/upsert for `black_tide_progress` | Не Realtime authoritative match server; токен/session lifecycle, refresh, retries, row-level conflict and abuse validation not production-hardened | Server-side Edge Functions, Realtime channel auth, JWT refresh, RLS tests, audit log and rate limits |

### Производительность / память на мобильных GPU

1. **2048² runtime noise textures** в `DetailedMeshGenerator` создаются лениво и переиспользуются; это дорого по памяти и bandwidth, особенно при нескольких форматах/материалах. Для массового Android релиза нужны ASTC/ETC2 импортируемые карты, texture atlases и профильные 1K/512 LOD-наборы.
2. **SSAO, glow и cascaded shadows** включены в основном environment. На слабых Mali/Adreno могут дать заметный GPU cost. Нужны quality presets: low (SSAO off, 1 shadow cascade), medium (reduced shadow distance), high.
3. **GPUParticles3D** создаются при вызове серий и локальных эффектах. Необходимо pooling и ограничение active emitters; текущие prototypes не являются нагрузочным тестом.
4. **OSM scene geometry** потенциально содержит сотни зданий/дорог. Нужны occlusion/visibility ranges, MultiMesh для повторяющихся объектов, static batching и chunk streaming.
5. **Bot loops / physics** сейчас рассчитаны на малое число противников. 5v5 с большим количеством AI и транспорта потребует fixed tick budget, distance throttling и server-side AI.

### Точность формул

Формулы вынесены в `CombatMath.gd` и `EconomyBalance.gd`. Результат урона и поглощение округляются до 0.01.

**Урон:**

`Damage = BaseDamage × HitboxMultiplier × DistanceFalloff × PenetrationFactor × (1 + MasteryAttackBonus) × (1 - TargetArmorMitigation)`

Hitbox: head 2.25; chest 1.00; stomach 0.90; limbs 0.75. Falloff линейный между заданной дистанцией полного урона и дистанцией нулевого урона, ограничен диапазоном 0..1. Penetration ограничен 0..2; armor mitigation — 0..0.95.

**Броня:** 65% входящего урона направляется в durability брони, 35% — в здоровье. Если durability недостаточно, непоглощённая часть 65%-доли переносится в урон здоровья.

**Опыт:** `XP_Next(Level) = round(1000 × pow(Level, 1.35))`. Текущий `level_from_xp` вычитает стоимость каждого следующего уровня из накопленного XP.

**Кредиты:** `round((Kills × 35 + Assists × 15 + Headshots × 20 + (Win ? 150 : 0)) × LeagueMultiplier)`.

**Кейсы:** Common 55.00%, Rare 27.50%, Epic 12.00%, Legendary 4.50%, Mythic 1.00%; сумма ровно 100.00%. `case_drop_rates_valid()` доступен для автоматической проверки.

> Баланс — это спецификация параметров, а не доказательство соревновательной сбалансированности. TTK, weapon DPS, armor economy и league multipliers нужно проверять симуляциями и телеметрией.

## 2. Архитектурные векторы развития

### Вектор A — соревновательный PvP 5v5 и клановые войны

- **Клиент Godot:** `MatchClient` отвечает за input, prediction, interpolation, presentation. Нельзя доверять клиенту подтверждение урона, убийств, экономики или результатов.
- **Матч-сервер:** отдельный authoritative service (Godot headless или dedicated backend) владеет tick, hit validation, movement sanity, round state, killstreak cooldowns и результатом.
- **Supabase:** Auth — идентичность; Postgres — профили/рейтинги/сезоны/кланы; Realtime — lobby presence, ready state, room metadata и доставка server-authored событий, но не источник истины для физики/урона.
- **Схема:** `matches`, `match_players`, `match_events`, `rank_seasons`, `player_ratings`, `clans`, `clan_members`, `clan_wars`, `replay_chunks`.
- **Killcam/replay:** сервер записывает компактные input/event snapshots с tick IDs; клиент воспроизводит детерминированную presentation timeline. Подбор лучших моментов — post-match service по kill/headshot/multikill event scoring.
- **Релизные барьеры:** anti-cheat, reconnect, region matchmaking, latency compensation, rate limits, moderation/reporting, load tests на 10+ клиентов.

### Вектор B — открытый Шлюз PvPvE / BR / эвакуация

- **World streaming:** разбить расширенный регион от ГЭС/маяка до Бердского шоссе на spatial chunks; OSM import → cleaned GeoJSON → chunk scenes → navmesh sectors.
- **World simulation:** серверная погода и time-of-day service; профили «зима −18°C», «летний закат», «дождь» задают температуру, fog, precipitation, traction, visibility и audio ambience.
- **Loot:** server-owned spawn tables с rarity weights, container states, respawn windows, persistence только для extracted inventory.
- **AI:** faction patrol director, hearing/vision perception, alert propagation, reinforcement budgets.
- **Evacuation:** helicopter extraction zones с timed hold, contested state, server-confirmed manifest. BR zone shrink — deterministic server timer.
- **Оптимизация:** chunk streaming, MultiMesh vegetation, HLOD, impostors, baked lighting, navmesh streaming, entity relevance.

### Вектор C — глубокая кастомизация и крафт

- **Data:** item definitions как Resources/JSON с immutable IDs, rarity, slot, stat deltas, recipe tags, compatibility rules.
- **Inventory:** authoritative ownership and equip state; crafting consumes ingredients transactionally, blueprint unlocks recipe, output rolls are server-side.
- **Weapon customization:** attachment sockets, decal UV atlas, charms on named transforms, material instances, inspection animation state machine.
- **Workshop:** material parameter editor with bounded palette, wear/roughness/edge masks; server validates allowed presets.
- **Animation:** AnimationTree states for inspect, reload variants, equip/unequip, emotes; cosmetic animation cannot alter hitboxes.
- **Asset pipeline:** Blender → glTF → Godot import presets, LODs, texture compression, mesh validation and automated thumbnails.

### Вектор D — монетизация и социальные функции

- **BillingAdapter:** replace MockBillingProvider with Google Play Billing and StoreKit adapters; backend receipt verification before granting premium currency/items.
- **Battle pass:** season definition, XP milestones, daily/weekly contracts, free/premium tracks, expiry/claim rules and server-side entitlement.
- **Voice:** platform voice SDK / WebRTC SFU with party rooms, push-to-talk, mute/report, spatial channels, codec/bitrate adaptation.
- **Social:** friends, parties, clan roles, invitations, moderation and parental/privacy controls.
- **Compliance:** price display, restore purchases, refund handling, regional tax/consumer rules, age/privacy disclosures, fraud controls.

## 3. Реализационный порядок

1. Закрепить automated tests для CombatMath/EconomyBalance, hitbox and armor edge cases.
2. Утвердить weapon/armor balance через simulation and telemetry.
3. Finish character rig/animation and real asset authoring pipeline; replace procedural placeholders gradually.
4. Convert killstreak prototypes into server-authoritative abilities with dedicated presentation scenes and network replication.
5. Build backend match authority before any competitive ranking/Realtime PvP launch.
6. Replace mock billing and validate Supabase auth/session/RLS in end-to-end tests.
7. Profile on low/mid/high Android devices; set performance budgets (frame time, memory, thermal stability).
8. Conduct security, privacy, store compliance, crash-free and gameplay QA before release.

## 4. Release acceptance checklist

- [ ] Android release-signed APK/AAB, production keystore in secrets.
- [ ] Tested on representative Adreno/Mali devices with thermal soak.
- [ ] No script/resource errors in clean import; automated unit/integration tests pass.
- [ ] Server authority and anti-cheat before ranked PvP.
- [ ] Receipt verification and transactional economy.
- [ ] RLS, token refresh, offline merge and account recovery tested.
- [ ] All cosmetic IDs have validated assets, thumbnails, LOD and memory budgets.
- [ ] Accessibility, localization, moderation and privacy reviewed.
