# Game inventory — initial source audit

Branch: `redesign/portal-foundation`
Source: `Hello World.html` (32,160 lines; 2,138,134 characters at audit time)
Source blob SHA: `86dbfd386766231c0fdff8083cc7085a81059347`

## Scope

This is an inventory of the 32 entries registered in the existing `META` catalog. Presence in the catalog is **not** proof that a game is complete or that every mode/level has been tested. Each entry remains pending a runtime and source audit.

## Existing catalog

| # | Key | Display name | Description in source |
|---:|---|---|---|
| 1 | `lights` | НеоОгни | Погаси все лампы |
| 2 | `rebus` | РеБуС | Числа прячут слова |
| 3 | `anagram` | АнаГраМ | Собери слово из букв |
| 4 | `riddles` | ЗагаДки | Народные и авторские |
| 5 | `quiz` | УмСчёт | Счёт в уме |
| 6 | `pattern` | УзоРы | Запомни и повтори |
| 7 | `matches` | СпичКи | Переложи одну спичку |
| 8 | `wordsearch` | СловоЛов | Найди слова свайпом |
| 9 | `wordle` | 5БуКв | 6 попыток на слово |
| 10 | `sudoku` | СуДоКу | 9×9, одно решение |
| 11 | `cryptogram` | КрипТо | Расшифруй цитату |
| 12 | `g2048` | Слияние+ | Свайп и слияние |
| 13 | `tetris` | TeТраПад | Стакан, линии, рекорд |
| 14 | `sea` | МорБой | Флот, залпы, умный ИИ |
| 15 | `mines` | СаПёр | Мины, флажки, первый клик безопасен |
| 16 | `p15` | ПятНашки | Собери порядок за минимум ходов |
| 17 | `memory` | Пара+ | Открой все пары карточек |
| 18 | `hanoi` | Ханой+ | Перенеси пирамиду по правилам |
| 19 | `bulls` | Быки&Коровы | Взломай секретный код |
| 20 | `nono` | НоноГраМ | Японский кроссворд по числам |
| 21 | `snake` | ЗмейКа | Расти и не врежься |
| 22 | `sokoban` | ЯщеДром | Толкай ящики на цели |
| 23 | `schulte` | Шульте+ | Найди числа по порядку |
| 24 | `stroop` | Струп+ | Цвет слова, а не смысл |
| 25 | `maze` | ЛабиРинт | Проведи к выходу свайпом |
| 26 | `cross` | КроссВорд | Сетка слов по подсказкам |
| 27 | `chain` | ЦепочКи | Считай цепочку в уме |
| 28 | `react` | РеакЦия | Жми точно в момент сигнала |
| 29 | `chess` | ШахМаты | Полные правила и сильный ИИ |
| 30 | `checkers` | ШашКи | Русские · летающие дамки |
| 31 | `block` | БлокПазл+ | 10×10 · сжигай линии |
| 32 | `gems` | КрисТаллы | Три в ряд · бонусы и каскады |

## Findings confirmed so far

- The main menu and game center are generated from `META`; the game center iterates over `Object.keys(META)`.
- The source includes profile, achievements, statistics, settings/themes, and local progress mechanisms. Their data migration and compatibility must be tested before redesigning screens.
- The `matches` / «СпичКи» adapter explicitly labels itself as a staged implementation: its help text says “Этап 1: каркас и изоляция установлены”, and its hint says later functionality is connected at a later stage. Treat it as **incomplete pending deeper audit**, not as a finished game.
- The code contains direct Supabase REST and Realtime integration. Do not remove or alter it during the HTML-first phase; map each dependency before any later migration.
- The source has a campaign/level framework and game-specific generators. The advertised total number of levels must be verified from actual constants and generators, not inferred from the catalog count.


## Shared architecture confirmed

- `ORDER` contains the same 32 keys as `META`; this is the intended catalog order.
- The shared campaign constant is `MAXLV = 3000`. This is a campaign framework limit, **not evidence that every one of the 32 games independently contains 3,000 authored levels**.
- The common game registry is `G`; game implementations/adapters are registered against these keys. A separate `Play` controller generates and starts games through `G[type]`.
- Main profile settings are loaded from `um11.save`; aggregate statistics use `um11.stat`. The shared `DB` wrapper reads/writes localStorage and also initializes IndexedDB. This means a redesign must preserve existing storage keys and migration compatibility.
- The source has a shared `UMX` module described in its own header as economy, shop, skins and appearance settings. Its actual purchase, ownership, equip and reward flows need a separate audit before redesign.
- Difficulty tiers are shared (easy/medium/hard); the campaign progression helper changes difficulty bands at levels 400 and 1400.


## Economy, cosmetics and profile audit (source-level)

### What exists

- The local profile is stored under `um13.profile`; it contains XP, coins, unlock flags (`unl`), selected theme, daily tasks, flash-event state, counters and a locally generated profile ID.
- The general save is stored under `um11.save`; aggregate statistics use `um11.stat`. Export/import uses a checksummed `UM2.` text package and includes profile, stats, level ledger and selected game records. Preserve this format or provide a tested migration.
- The economy module `UMX` defines rewards for level wins, free play, flash events, daily tasks, streaks and milestones. It also applies a reduced reward multiplier after repeated wins of the same game in one day (20 and 40 wins thresholds).
- Hints have three free daily uses, then charge a game-dependent virtual coin price. Continuing after a loss costs 12 coins where the game supports resume.
- Current general cosmetic catalog is limited: 5 chessboard appearances and 5 chess-piece sets, plus 15 listed global themes (one free theme and paid themes). These are not yet a unified cross-game inventory.
- Ownership is represented by local flags such as `board:<id>`, `piece:<id>` and `theme:<id>`. Theme and chess cosmetics have separate application paths.
- Achievements and daily tasks grant local XP and coins. The achievement registry contains 38 entries (including game-specific milestones); daily tasks are selected from a pool of 22 task types, three per date.
- Chess has an additional separate shop module for 3D chess cosmetics; it is not the same as a portal-wide collection system.


### More precise shop findings

- The shared `UMX` module provides the wallet, transaction history (`um16.tx`, capped at 200 entries), daily economy counters (`um16.day`), spending/reward helpers and cosmetic ownership helpers.
- The common UMX cosmetic catalog contains 5 chessboard skins (0–260 coins) and 5 chess-piece sets (0–320 coins). Their equipped selections are stored in UMX options; ownership flags are stored in `um13.profile.unl`.
- The global theme catalog is separate from UMX and has 15 themes. The global theme purchase path spends coins through `UMX.spend()`.
- A separate 3D chess shop exists inside the chess renderer and depends on WebGL/CDN availability. It is not a general portal shop.
- `UMX.shop` is explicitly initialized as an empty function in the screen setup. There is currently no unified shop screen wired into the main navigation.
- Therefore, the earlier description of “a shop module” means economy and individual cosmetic purchase helpers exist; it does **not** mean a complete shared shop UI is already implemented.

### Gaps versus the agreed future shop

- No evidence yet of a single normalized inventory with categories for avatars, profile frames, card backs, table designs, interface themes and victory effects.
- No rarity/quality system (common, rare, epic, legendary) was found in the audited economy/theme definitions.
- Current shop unlocks and balance are entirely client-side/local. They are suitable only as a local prototype; users can alter local storage or client code. They cannot provide authoritative balances, secure purchases or trusted multiplayer rewards.
- The existing profile has no verified account-backed cloud synchronization in this local module. Device loss/browser data clearing can lose local progress unless the user exports a backup.
- The local daily reward counters use the device's local date/time; without a trusted server, clock manipulation is possible.
- Do not use the existing `wipeGame` routine during development or testing: it deliberately clears game-related localStorage/sessionStorage and IndexedDB data. It is not part of this audit and has not been run.

### Product decision for the redesign

Keep the current economy working until a replacement is implemented and tested. Then introduce one portal-wide cosmetic model with explicit item IDs, category, rarity, price, ownership and equipped state. Maintain a migration from current theme/board/piece unlock flags so existing users do not lose purchases. Keep virtual coins non-transferable and non-redeemable; no real-money purchases or cash-out. Clearly label local balances as device-local until a trusted backend is approved.

## Audit checklist for each game

- [ ] Entry point and adapter registered correctly
- [ ] Start, restart, pause/resume, exit and return-to-catalog work
- [ ] Core rules and win/loss/draw conditions verified
- [ ] Difficulty and level progression verified
- [ ] Generator/content bounds and duplicate handling checked
- [ ] Hints, rewards, achievements and statistics checked
- [ ] Local save keys identified; reload/resume tested
- [ ] Mobile touch, orientation, viewport and fullscreen tested
- [ ] Keyboard/accessibility behavior checked where applicable
- [ ] Network/backend dependencies documented
- [ ] No regressions in adjacent games

## Next audit order

1. Extract the actual `META`, `G` adapter and level constants; map each catalog key to its implementation.
2. Audit shared shell, save system, profile and currency before changing the visual layer.
3. Audit games in small groups, starting with the core offline games.
4. Build the new mobile-first portal shell around stable game adapters; preserve each game's identity and rules.
5. Keep Mafia Poker Club and Mafia Durak Society as separate projects until each is complete and explicitly approved for catalog inclusion.


## Portal cosmetics: renderer integration blockers (2026-12-21)

- The main 32-game `META`/`ORDER` catalog contains chess and checkers as board games, but no dedicated playing-card game. The separately planned Mafia Poker Club and Mafia Durak Society are not part of this catalog and must remain separate until independently ready.
- Existing chessboard and chess-piece cosmetics have real renderer integration through `UMX.opt.skin`, `UMX.opt.set`, `UMX.board()` and `UMX.pieceSet()`. They can be exposed in the portal shop without inventing a new renderer.
- A repository-wide source search did not identify a shared playing-card back renderer or a general table-surface skin contract in the main catalog. Therefore card backs and table designs remain non-purchasable in the portal shop. They should be activated only after a target renderer exposes a stable item ID and applies the selected skin in-game.
- Profile avatars and frames are currently rendered in the portal profile screen only. They are local profile cosmetics, not yet propagated into multiplayer identity or game HUDs.
- Victory effects are not yet wired to a portal-owned item selection. Existing generic win confetti is gameplay feedback and must not be mistaken for a purchasable victory-effect renderer.
- These are deliberate safeguards: do not sell cosmetic items that have no visible target integration.

## Product change — Poker and Durak removed from active portal (2026-12-21)

- Per the user's latest direction, Mafia Poker Club and Mafia Durak Society are removed from the active game catalogue, the extra-games section, the card-game filter and the shop categories. The visible catalogue now reports only the 32 core games.
- Existing project source files are not destructively erased in this pass; they are retained as inactive historical material until the standalone build and all references are audited. They must not be presented as playable portal games.
- The 32 core games remain the only active scope for the quality pass. Existing campaign/engine tests are useful but do not by themselves prove full UI, mobile fit, lifecycle or level-order correctness.

## Mobile presentation pass (2026-12-21)

- Increased central catalogue and Home game tiles to 138px minimum height (150px on wider layouts), with larger icon/title/description and spacing.
- The game shell now uses the available viewport width up to 760px, removes unnecessary horizontal stage padding, and raises common game action touch targets to 48px (42px small, 38px extra-small).
- These are shared-shell improvements, not proof that every individual board/canvas/control group now fits. Each game still needs viewport-specific runtime inspection at narrow portrait, landscape and short-height sizes.
- Added regression assertions to the existing fullscreen-default test for larger cards, touch targets, 32-game catalogue and removal of Poker/Durak from active portal surfaces. Existing fullscreen assertions remain: fullscreen is opt-in.


## Дополнительная игра: «Раскраски по номерам»

- Ключ адаптера: coloring; отдельная 33-я позиция каталога поверх 32 основных игр.
- 10 независимых категорий, 1000 процедурных пиксельных шаблонов в каждой; названия картин формируются по тематическим наборам и порядковому номеру.
- В каждой категории доступна только первая картина. Завершение требует совпадения цвета каждой непустой клетки с её номером; только после этого открывается следующий номер.
- Прогресс хранится отдельно по категориям в umColoring.album.v1.
- Текущий контент — алгоритмические пиксельные шаблоны, не вручную нарисованный арт-пак. Нужна визуальная оценка разнообразия и дальнейшее расширение форм.
- Автоматический тест есть в tests/coloring-album.test.cjs; его фактический запуск и mobile browser smoke ожидают CI.


## Последние UI/механические правки

- Rebus: Clear сбрасывает зависший animation lock и очищает все редактируемые клетки, не стирая заблокированные подсказкой.
- Tetris: поле центрировано по доступной высоте; четыре touch-кнопки подписаны и имеют accessible labels.
- Sudoku и Crossword: мобильный browser smoke проверяет размер сеток; Crossword дополнительно проверяет визуальный контраст чёрных и доступных клеток.
