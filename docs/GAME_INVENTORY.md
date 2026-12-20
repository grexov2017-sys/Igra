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
