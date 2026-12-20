# HTML portal audit — initial baseline

Branch: `redesign/portal-foundation`
Source: `Hello World.html` (read-only inspection; no game code changed)
Audit status: preliminary static review, not runtime QA.

## Current baseline

- Main app is a single large HTML document with inline CSS and JavaScript.
- The document declares version `16.4.2`, build date `2026-12-14`, and advertises 32 games / 3000 levels.
- The shell is already mobile-oriented: viewport and safe-area handling, a constrained app shell, scrollable stage, touch-sized controls, fullscreen mode, and per-game theme variables.
- The source includes a local profile/economy layer, achievements, daily tasks, settings, game statistics, and local persistence.
- Storage includes localStorage and IndexedDB usage. These must be inventoried before any storage migration or reset.
- The source includes legacy Supabase REST / Realtime integration. It is intentionally out of scope for this HTML-first phase.
- A local hot-update mechanism reads `um12.hot` from localStorage and can replace the document at runtime. This needs a dedicated safety/compatibility review before release changes.
- Some 3D chess assets depend on an external CDN/WebGL path. Offline and fallback behavior needs runtime testing.

## Game identifiers found in the global theme map

| ID | Game |
|---|---|
| lights | Огни |
| rebus | Ребусы |
| anagram | Анаграммы |
| matches | Спички |
| riddles | Загадки |
| quiz | Викторина |
| pattern | Последовательности |
| sudoku | Судоку |
| wordsearch | Поиск слов |
| wordle | 5 букв |
| cryptogram | Криптограмма |
| g2048 | 2048 |
| tetris | Тетрис |
| sea | Морской бой |
| mines | Сапёр |
| p15 | Пятнашки |
| memory | Найди пару |
| hanoi | Ханойская башня |
| bulls | Быки и коровы |
| nono | Нонограммы |
| snake | Змейка |
| sokoban | Сокобан |
| schulte | Таблицы Шульте |
| stroop | Тест Струпа |
| maze | Лабиринт |
| cross | Кроссворд |
| chain | Цепочка |
| react | Реакция |
| chess | Шахматы |
| checkers | Шашки |
| block | Блок-пазл |
| gems | Кристаллы |

The map contains 32 game identifiers (excluding the `menu` shell).

## Preservation rules

1. Do not remove or rewrite game-generation, validation, scoring, or level-progression logic as part of a visual redesign.
2. Do not clear, rename, or migrate localStorage / IndexedDB keys without a documented migration and a tested backup/restore path.
3. Keep each game's individual visual identity, even when the portal receives a unified navigation and component system.
4. Keep Mafia Poker Club and Mafia Durak Society outside the public game catalog until each is separately complete and accepted.
5. Keep server/Supabase changes out of this phase. Do not delete tables, policies, functions, data, or realtime configuration.

## Work sequence

- [ ] Complete a source inventory: game registry, level generation, save keys, profile, shop, ads, support, update mechanism, and network calls.
- [ ] Map every game to its renderer, state shape, save behavior, and progression rules.
- [ ] Capture a baseline test checklist for mobile layouts and representative game flows.
- [ ] Build the new portal shell as an additive layer; do not replace game engines.
- [ ] Add local profile and virtual-currency shop only after confirming existing keys and economy behavior.
- [ ] Run regression tests before any merge to `main`.

## Known limitations of this audit

This is a static source review based on selected file ranges. It does not prove that all 32 games launch correctly, that all 3000 levels are present and reachable, or that online multiplayer currently works. Browser/device testing and a full save-key/network inventory are still required.
