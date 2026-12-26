# Automated project test matrix

**Active branch:** `redesign/portal-foundation`  
**Main source:** `Hello World.html`  
**Runtime layout:** one portal HTML entry plus isolated game modules and shared rendering engines.

## Catalog scope

- 37 core games.
- The separate 3D Durak game.
- The coloring album.
- 39 catalog cards in total. The 38-entry `ORDER` covers the 37 core games plus coloring; Durak has a dedicated isolated adapter and browser test.

## Verified baseline — 2026-12-26

| Check | Result |
|---|---|
| Portal Static #51932501074 | SUCCESS — 74 CI steps |
| Portal Mobile Browser Smoke #51932501044 | SUCCESS — multi-file and standalone builds |
| Durak 3D isolated browser smoke #51932501053 | SUCCESS — multi-file and standalone builds |
| Visual screenshots | 76 captures: 38 games in each portal build |

The browser smoke launches every entry in `ORDER`, checks that its game state and visible game-specific UI mount, captures a screenshot, checks Canvas dimensions, and exercises targeted game interactions. It also checks narrow phone, common phone, and landscape viewport sizes, plus save/restore and resource cleanup.

The Durak smoke checks the embedded Three.js runtime, offline bot party, card conservation, renderer budget/4K mode, 20 table skins, 20 card backs, one-finger input, pinch/gesture blocking, and return to the catalog.

## Additional static tests now included

- Physics engine: collisions, bounds, fixed timestep and disposal.
- Winter game-stage renderer: animation, resize handling and teardown.
- Active visual shell: shared game-stage scale, glossy cards and touch targets.
- Slovolov module API: deterministic generation and validation across 3,000 levels.
- Sea Battle ship artwork: horizontal and vertical variants.
- Snake: initial speed and gradual progression.
- Chess knight: curved 3D geometry, bevels, normals and shadows.
- Tic Tac Toe: win/draw rules, AI win/block choices and local turns.
- Coloring: original vector scenes, 10,000 deterministic compositions and enclosed-region fill.
- Story campaign: unique offline intros and save/restore.

The legacy `ru.umnymozg.igra.html` file is not the active source of truth; these checks target `Hello World.html` and the generated `dist/Igra-standalone.html`.

## Visual audit finding

The screenshot review exposed an empty-puzzle-board defect: when no server photo is available, the browser displayed broken-image alt text. The jigsaw board now uses a deliberate in-board empty-state message instead. It still refuses to enable pieces until a real server image loads; no synthetic replacement art is introduced. The mobile screenshot also showed the brand subtitle being ellipsized; its CSS now wraps the full text on narrow phones, and the visual-shell regression checks the actual active HTML layout rather than an obsolete release-copy selector.

## Acceptance boundaries

- Chromium CI is automated browser coverage, not physical Android-device acceptance.
- Screenshot capture and layout assertions do not replace a human review of every visual detail.
- Puzzle photography remains unavailable until licensed WebP files are actually present in Supabase Storage. A catalog manifest alone is not proof of uploaded images.
