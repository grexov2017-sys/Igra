# Local storage inventory — preliminary

Branch: `redesign/portal-foundation`
Source: `Hello World.html`
Status: static scan of the current branch; not a backup and not a migration.

## Direct browser storage identifiers

### localStorage identifiers found

- `um12.hot` — runtime hot-update payload.
- `um12.hotBak` — hot-update backup slot.
- `um13.profile` — local profile, XP, virtual coins, unlocks, theme and counters.
- `um11.save` — main game save / progression.
- `umny_mozg_rebus_v2_img` — rebus image data/cache.
- `umny_mozg_rebus_v2_dict` — rebus dictionary data.
- `_t` — transient/legacy key; purpose requires tracing.

### IndexedDB database name found

- `um15vault`

## Literal keys passed to the DB wrapper

The static scan found these literal keys. Some are game-specific statistics or settings; exact schema and write frequency still need tracing.

```
um11.save
um11.stat
um17.rep
um13.profile
um11.wl
um11.tz
um11.sb
um11.g2048
um13.snake
um13.react
um13.snakeRound
um13.sch
um13.mem
um16.board
um16.gems
um17.exp
um13.g2tile
um16.block
um16.gemsMode
um16.gemsCamp
um16.chessLevel
um16.chess3d
um16.checkersLevel
um12.mailDraft
um14.mailTicket
um12.updAt
um12.hot
um12.hotBak
um17.revDraft
um17.revOut
um17.revMine
um18.gx.used
um18.gx.stars
um18.gx.lv
um18.gx.best
um18.gx.tab
um20.gk.mute
um20.gk.stars
um20.gk.lv
um22.hn.stars
um22.hn.lv
um23.sn.stars
um23.sn.lv
um24.st.stars
um24.st.lv
um25.mz.stars
um25.mz.lv
um26.bs2
```

Other storage keys are built from constants or variables and do not appear in the literal-call scan. Confirmed examples from source inspection:

- `um11.ledger` — uniqueness/repetition ledger.
- `um16.opt` — presentation and board options.
- `um16.tx` — virtual-currency transaction log.
- `um16.day` — daily economy counters.

## Important data and compatibility notes

- The profile is local to the browser/device. Client-side coins and unlocks are not tamper-proof and must not be treated as authoritative multiplayer balances.
- The current export format `UM2` includes selected save, statistics, profile and game data. It does not include every key listed above, all IndexedDB contents, browser caches, or the hot-update backup. It is not a full-device backup.
- The hot-update mechanism can replace the loaded HTML from local storage. Do not clear or rewrite its keys casually; review recovery and rollback behavior first.
- Rebus image/dictionary data may be caches or bundled user data. Determine their regeneration path before clearing.
- IndexedDB object stores and record schemas have not yet been enumerated.

## Rules before changing storage

1. Never call `localStorage.clear()` or delete the `um15vault` database as a cleanup shortcut.
2. Do not rename keys in place. If a future schema change is needed, add a versioned migration with a rollback path.
3. Preserve unknown fields when reading and writing profile/save objects.
4. Test old-save loading, export/import, app reload, and offline behavior on a copy before release.
5. Do not change Supabase or server-side data during this HTML-only phase.

## Remaining audit work

- [ ] Inspect the DB wrapper and its serialization/version behavior.
- [ ] Enumerate IndexedDB stores, indexes, and records used by the app.
- [ ] Trace all indirect storage keys and dynamic key construction.
- [ ] Verify which keys are included in UM2 export/import.
- [ ] Map every key to the feature that owns it and its migration risk.


## Follow-up DB/IndexedDB lifecycle audit (2026-12-21)

- [x] DB wrapper uses localStorage as the synchronous read-through/write-back store and mirrors persisted key/value JSON strings to IndexedDB store `kv` (record shape: `{k, v, ts}`).
- [x] IndexedDB database `um15vault`, version 1, creates exactly two stores: `kv` (keyPath `k`) and `imgs` (keyPath `id`). The `imgs` store is a binary Blob cache for theme/media/rebus assets (records include `id`, `blob`, `ts`); it is not part of UM2 profile backup.
- [x] On startup, IndexedDB restore fills only keys absent from localStorage and memory; existing localStorage values take precedence. Restore has a 4-second completion guard, while app boot has separate guards so an unavailable IDB does not indefinitely block startup.
- [x] Pending localStorage writes are synchronously flushed on `pagehide` and when document visibility changes to hidden. Quota failure keeps remaining keys dirty, marks localStorage unavailable, and attempts IndexedDB mirroring for already saved entries.
- [x] IDB open failure/blocked/timeout is handled by disabling the IDB queue; `onversionchange` closes the old connection. No destructive storage action was performed.
- [ ] Remaining: trace dynamic/indirect keys and verify migration/restore behavior on physical Android. Do not clear storage or alter schemas during this audit.


## UM2 export/import scope audit (2026-12-21)

- [x] `UM13.pack()` serializes: version/timestamp/pid; Save data; Stat data; Ledger; profile snapshot; selected game records (`wl`, `tz`, `sb`, `g2`, `snake`, `react`, `snakeRound`, `sch`, `mem`, `board`, `gems`, `exp`). JSON is base64-encoded and protected by a hash checksum.
- [x] `unpack()` checks prefix, size, checksum and JSON, sanitizes the parsed value, then requires at least one recognized progress field. Multipart `takePart()` accepts out-of-order chunks, limits part count/size and delegates the reconstructed payload to `unpack()`.
- [x] `apply()` is a merge, not a full restore: XP/coins/unlocks/cosmetic counters and campaign/stat records are merged; repeated application does not add the same coins/progress again. Save settings are not wholesale replaced.
- [x] Although serialized, profile `theme`, `daily`, and `pid` are not applied; the receiving device retains its local theme, daily state, and profile identity. `flash` is merged entry-by-entry: existing local entries are retained and incoming entries are added when absent. UM2 therefore does not replace the receiving device’s flash map wholesale.
- [x] Not included in UM2: `um16.opt` (presentation/board options), `um16.tx` (virtual-currency transaction log), `um16.day` (daily economy counters), every other unlisted/dynamic DB key, IndexedDB `imgs` binary cache, browser caches, and hot-update slots. UM2 must not be described as a complete device backup.
- [ ] Add regression assertions for this inclusion/exclusion contract, and perform Android Chrome/WebView export/import acceptance. No storage data or schema was changed during this audit.


## Delayed IndexedDB open during full reset (2026-12-21)

- [x] Previous race: full reset could reload while `indexedDB.open("um15vault")` was still pending, before stores `kv` and `imgs` were cleared.
- [x] `DB.wipeGame()` now records a pending wipe when the connection has not opened yet. The open-success handler clears both stores and calls the deferred finish only after the clear transaction completes.
- [x] Browser smoke includes a regression assertion for the pending-open guard and both-store clear path.
- [ ] CI verification pending for the source and test commits.
- [ ] Android Chrome/WebView reset and restore still require physical-device acceptance, including blocked/timeout cases.


- [x] Browser smoke additionally asserts that UM2 import preserves the receiving device's `profile.flash`, completing the four-field local-state check (`theme`, `daily`, `flash`, `pid`).
- [ ] Verify the latest regression test in Portal Static and Mobile Browser Smoke; physical Android acceptance remains outstanding.


### Startup restore ordering

- [x] IndexedDB open guard is 6 seconds; UM2/kv restore now waits 6.5 seconds before giving up, while the portal's fallback bootstrap waits 7 seconds. This prevents normal slow-open IndexedDB restores from being overtaken by profile initialization and its initial write.
- [ ] Confirm the timer-order regression assertions in Portal Static and Mobile Browser Smoke. This is a startup-order safeguard, not a physical Android acceptance result.
