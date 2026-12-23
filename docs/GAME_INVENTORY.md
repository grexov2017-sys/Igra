# Game inventory — initial source audit

Branch: `redesign/portal-foundation`
Source: `Hello World.html` (source now includes external `games/extra-games.js`; lengths are tracked by current Git blobs)
Source blob SHA: `86dbfd386766231c0fdff8083cc7085a81059347`

## Scope

This is an inventory of the 38 core entries registered in `ORDER`/`META`. The coloring album is a separate additional module. Presence in the catalog is **not** proof that a game is complete or that every mode/level has been tested. Each entry remains pending a runtime and source audit.

## Existing catalog — 38 core games

| # | Key | Display name | Description in source |
|---:|---|---|---|
| 1 | `tictactoe` | Крестики-нолики | Играй против ИИ или вдвоём |
| 2 | `lights` | НеоОгни | Погаси все лампы |
| 3 | `rebus` | РеБуС | Числа прячут слова |
| 4 | `anagram` | АнаГраМ | Собери слово из букв |
| 5 | `riddles` | ЗагаДки | Народные и авторские |
| 6 | `quiz` | УмСчёт | Счёт в уме |
| 7 | `pattern` | УзоРы | Запомни и повтори |
| 8 | `matches` | СпичКи | Переложи одну спичку |
| 9 | `wordsearch` | СловоЛов | Найди слова свайпом |
| 10 | `wordle` | 5БуКв | 6 попыток на слово |
| 11 | `sudoku` | СуДоКу | 9×9, одно решение |
| 12 | `cryptogram` | КрипТо | Расшифруй цитату |
| 13 | `g2048` | Слияние+ | Свайп и слияние |
| 14 | `tetris` | TeТраПад | Стакан, линии, рекорд |
| 15 | `sea` | МорБой | Флот, залпы, умный ИИ |
| 16 | `mines` | СаПёр | Мины, флажки, первый клик безопасен |
| 17 | `p15` | ПятНашки | Собери порядок за минимум ходов |
| 18 | `memory` | Пара+ | Открой все пары карточек |
| 19 | `hanoi` | Ханой+ | Перенеси пирамиду по правилам |
| 20 | `bulls` | Быки&Коровы | Взломай секретный код |
| 21 | `nono` | НоноГраМ | Японский кроссворд по числам |
| 22 | `snake` | ЗмейКа | Расти и не врежься |
| 23 | `sokoban` | ЯщеДром | Толкай ящики на цели |
| 24 | `schulte` | Шульте+ | Найди числа по порядку |
| 25 | `stroop` | Струп+ | Цвет слова, а не смысл |
| 26 | `maze` | ЛабиРинт | Проведи к выходу свайпом |
| 27 | `cross` | КроссВорд | Сетка слов по подсказкам |
| 28 | `chain` | ЦепочКи | Считай цепочку в уме |
| 29 | `react` | РеакЦия | Жми точно в момент сигнала |
| 30 | `chess` | ШахМаты | Полные правила и сильный ИИ |
| 31 | `checkers` | ШашКи | Русские · летающие дамки |
| 32 | `block` | БлокПазл+ | 10×10 · сжигай линии |
| 33 | `gems` | КрисТаллы | Три в ряд · бонусы и каскады |
| 34 | `backgammon` | Нарды | Кости, шашки и движение по кругу |
| 35 | `solitaire` | Пасьянс | Классический пасьянс Косынка |
| 36 | `jigsaw` | Пазлы | Собирай картинку из фрагментов |
| 37 | `drawing` | Рисование | Свободное творчество на холсте |
| 38 | `bubbles` | Шарики | Прицеливайся и собирай группы цветов |

## Findings confirmed so far

- The main menu and game center are generated from `META`; the game center iterates over `Object.keys(META)`.
- The source includes profile, achievements, statistics, settings/themes, and local progress mechanisms. Their data migration and compatibility must be tested before redesigning screens.
- The legacy `matches` adapter still contains staged wording, but it is disabled/replaced by the active `mtFixJS` adapter (`MATCHES_V1_DISABLED` / `G.matches` override). The active module generates 3,000 unique solvable campaign levels; `tests/matches-module.test.cjs` validates generation/solutions/undo-safe hints, `tests/matches-lifecycle.test.cjs` validates delayed callback cleanup, and the browser smoke now executes a legal move, undo and reset. This evidence supersedes the older staged-status note; full device/manual acceptance remains separate.
- The code contains direct Supabase REST and Realtime integration. Do not remove or alter it during the HTML-first phase; map each dependency before any later migration.
- The source has a campaign/level framework and game-specific generators. The advertised total number of levels must be verified from actual constants and generators, not inferred from the catalog count.


## Shared architecture confirmed

- ``ORDER` contains the same 38 core keys as `META`; this is the intended catalog order.
- The shared campaign constant is `MAXLV = 3000`. This is a campaign framework limit, **not evidence that every one of the 38 games independently contains 3,000 authored levels**.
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


## Portal cosmetics: renderer integration blockers (2026-12-21)

- Existing chessboard and chess-piece cosmetics have real renderer integration through `UMX.opt.skin`, `UMX.opt.set`, `UMX.board()` and `UMX.pieceSet()`. They can be exposed in the portal shop without inventing a new renderer.
- A repository-wide source search did not identify a shared playing-card back renderer or a general table-surface skin contract in the main catalog. Therefore card backs and table designs remain non-purchasable in the portal shop. They should be activated only after a target renderer exposes a stable item ID and applies the selected skin in-game.
- Profile avatars and frames are currently rendered in the portal profile screen only. They are local profile cosmetics, not yet propagated into multiplayer identity or game HUDs.
- Victory effects are not yet wired to a portal-owned item selection. Existing generic win confetti is gameplay feedback and must not be mistaken for a purchasable victory-effect renderer.
- These are deliberate safeguards: do not sell cosmetic items that have no visible target integration.

## Removal of card-game projects

- Mafia Poker Club and Mafia Durak Society have been removed from the repository branch, including dealer models, animation clips, renderer assets, tests, scripts, shop items and embedded launchers.
- The 38 core portal games and their shared portal infrastructure are retained; the coloring album is an additional module.


## Scope correction — all 38 games are required (2026-12-23)

The user explicitly requires all 38 original games in one catalogue. Six games previously absent from the redesign branch have been restored from the 38-key source registry: `tictactoe`, `backgammon`, `solitaire`, `jigsaw`, `drawing`, `bubbles`. They are loaded from `games/extra-games.js`, registered in `ORDER`, `META`, and `GAME_LOCK`, and assigned portal categories. The coloring album remains an additional 39th catalogue entry. Poker and Durak remain excluded and are not among these 38.

Initial automated acceptance is now green: Mobile Browser Smoke #51290966948 successfully launched, rendered and exited all 38 core games plus coloring in both multi-file and standalone builds; it also ran targeted first-action/rules scenarios for the six restored games. Portal Static #51291494908 passed the six-engine generator/rule and Backgammon timer-cleanup checks. Expanded scenarios (Backgammon AI reply, Solitaire tableau/foundation, Jigsaw final win, Drawing PNG export) and a dedicated assertion that all 38 adapters are inlined in standalone are still pending. Android remains a separate manual acceptance step.


## Acceptance scope — all 38 games

The active catalogue is exactly the 38 core keys listed above, plus the separate coloring album. `games/extra-games.js` supplies `tictactoe`, `backgammon`, `solitaire`, `jigsaw`, `drawing`, and `bubbles`. The standalone builder must inline this module; the multi-file and standalone browser smoke must iterate all 38 keys. A catalogue entry, adapter registration, or successful generic render is not sufficient proof of rules correctness: each restored game also needs a focused interaction/rules regression and physical Android acceptance remains open.
