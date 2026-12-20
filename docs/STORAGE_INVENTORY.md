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
