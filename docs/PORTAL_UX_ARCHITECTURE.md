# Mobile-first portal UX architecture

Branch: `redesign/portal-foundation`
Status: architecture proposal grounded in the current HTML source. This document does not replace game logic or alter player data.

## 1. Current shell (verified)

The current application uses one `#stage` mount point and a shared top bar, HUD and bottom action dock. `Screens.menu()` builds the home screen and `Screens.games()` builds the 32-entry game center. Navigation to stats and settings is implemented. The home screen already exposes marathon continuation, a new marathon, game center, statistics, settings/themes, live ranking, news, about, updates, reviews, support, inbox, Telegram and UM2 backup.

The game center is a vertical list of tiles built from `META`; each tile starts its game through `Play.startFree(k)`. A marathon starts through `Play.startLevel()`. Keep these entry points stable during the visual redesign.

## 2. Target navigation

Use a compact mobile-first app shell with five persistent destinations:

1. **Главная** — greeting, profile summary, continue marathon, daily tasks, recent/favourite games, news.
2. **Игры** — searchable and filterable 32-game catalog, grouped into clear categories.
3. **Магазин** — virtual currency balance, featured items, category tabs, item details, buy/equip states, collection.
4. **Профиль** — editable nickname, avatar/frame preview, XP/level, achievements, stats, owned collection, local backup.
5. **Ещё** — settings, themes, sound, accessibility, support, reviews, news/about, update check and backup/import.

The bottom navigation must not be visible while an active game is running. During a game, retain the game's own controls and a clear, safe route back to the catalog. Do not cover the board or interfere with touch gestures.

## 3. Home screen hierarchy

- Header: brand mark, nickname/avatar, coin balance.
- Primary card: “Продолжить” with current marathon level and progress; if no progress, “Начать”.
- Daily tasks: up to three tasks with progress and reward.
- Quick access: recently played and favourites.
- Recommended categories/games: optional and deterministic; no intrusive autoplay.
- News/support content below gameplay actions.

Avoid putting settings, support and administrative links above the main play action.

## 4. Game catalog

- Keep all 32 existing keys and their current display names/descriptions unless a separate content review approves changes.
- Add a search field and category filters. Suggested categories are: логика, слова, память и внимание, головоломки, аркады, настольные.
- Keep per-game record/progress indicators already derived from `Stat` and game-specific DB keys.
- Use responsive cards with large tap targets; preserve game-specific visual identity in the game screen itself.
- Do not infer completion status from catalog presence. The «СпичКи» entry remains marked as under development until its mechanics are finished and tested.

## 5. Shop and profile

- Create one shared cosmetic inventory in a later implementation phase: item ID, category, display name, description, rarity, virtual coin price, owned flag and equipped flag.
- Planned categories: avatars, profile frames, card backs, table designs, interface themes, victory effects.
- Planned rarities: common, rare, epic, legendary.
- Migrate current ownership flags for `theme:<id>`, `board:<id>`, and `piece:<id>`; never reset or silently discard existing unlocks.
- Keep current local economy functional until migration is verified. The UI must explain that local coins/items are stored on this device and are not tamper-proof or cloud-synced.
- No real-money purchases, cash-out, coin transfers, betting or prizes with real-world value.

## 6. Visual direction

- Mobile-first, responsive from narrow phones upward.
- Modern, calm, high-contrast interface with generous spacing, readable type and consistent controls.
- A shared design system for navigation, cards, buttons, dialogs, badges and spacing.
- Each game retains its own palette, board, pieces, animation language and atmosphere; the portal shell must not flatten game identity.
- Respect reduced-motion preference and existing sound/vibration settings.
- Avoid excessive background animation and heavy image downloads on the home/catalog screens.

## 7. Technical constraints and compatibility

- Preserve `#stage`, `Screens.menu()`, `Screens.games()`, `Screens.stats()`, `Screens.settings()`, `Play.startLevel()` and `Play.startFree(k)` until adapter migration is complete.
- Preserve storage keys including `um11.save`, `um11.stat`, `um13.profile`, game-specific keys, IndexedDB database `um15vault`, and the `UM2.` import/export format.
- Do not call `DB.wipeGame()` in normal operation or tests.
- Do not remove Supabase REST/Realtime code in this HTML-first phase. Inventory and isolate dependencies first.
- Keep all new code namespaced to avoid collisions with the existing large single-file application.
- Use progressive enhancement and graceful fallback when localStorage, IndexedDB, network or image loading is unavailable.

## 8. Implementation sequence

1. Add the new navigation and design tokens behind a feature flag; preserve the legacy shell as fallback.
2. Build the home and catalog views using existing screen/game entry points; do not modify game rules.
3. Add profile view reading existing profile/stat structures.
4. Build unified shop data model and migration from current theme/chess cosmetic unlocks; test on a copied profile fixture.
5. Add collection/equip flows and virtual currency transaction ledger without changing reward rates until audited.
6. Run syntax checks and regression tests across all 32 launch paths; verify save/export/import compatibility.
7. Only then make the new shell default. Keep rollback path until user acceptance.

## 9. Acceptance checklist

- [ ] All 32 catalog entries still appear and launch.
- [ ] Marathon continue/new-start flows work.
- [ ] No changes to rules, generators, reward amounts or progression without separate audit.
- [ ] Existing profile, XP, coins, stats, achievements and cosmetic unlocks survive reload.
- [ ] UM2 export/import round-trip passes.
- [ ] Shop purchases reject insufficient balance and cannot double-charge on repeated taps.
- [ ] Equipping owned items is free; non-owned items cannot be equipped.
- [ ] Bottom navigation is hidden during active play and does not intercept game input.
- [ ] Phone viewport, landscape, safe areas and touch interactions are tested.
- [ ] No new backend, authentication or external identity provider is required for local play.
