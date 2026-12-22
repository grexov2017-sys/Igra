

## Chess mobile vertical visibility — CI run #244 (2026-12-22)
- Run #244 for commit `6d30072f24b82eaee1cc751a37e1806e65b4cb2c` completed successfully. HTML invariants, coloring syntax/progression/persistence, the full game rules/campaign/lifecycle suite, and the 33-game + 4-screen Playwright mobile smoke all passed.
- The mobile smoke now scrolls the chess stage to the lower navigation and verifies the entire navigation row is visible inside the stage and ends above the fixed bottom dock. This check passed.
- Inspected the actual #244 mobile screenshot: chessboard and pieces render, board fits the narrow viewport, lower navigation controls remain inside the chess card, and the fixed bottom dock starts below the card rather than covering those controls.
- Main and release HTML were synchronized at the tested commit. This is Chromium automation at 320px, not a physical Honor/Android test.
- Remaining work is unchanged: manually inspect the knight at desktop/3D scale; continue auditing other games and portal screens; implement anonymous Supabase Auth and server-authoritative game adapters before enabling presence or universal duels. Migration is not deployed; all multiplayer registry entries remain disabled.


## Mobile audit splash-layer fix — CI run #248 (2026-12-22)
- Run #248 for commit `1c9e9149f0f1a1cb948eb3c5b55dde428f9901f5` completed successfully. HTML invariants, coloring module syntax, album progression/persistence, all game rules/campaign/lifecycle tests, and the 33-game Playwright mobile smoke passed.
- The mobile screenshot audit no longer assumes the optional `#splash` element exists; it hides the seasonal welcome layer only when present, avoiding the false failure from CI run #247.
- Inspected Mines and Nonogram screenshots: both boards render on a 320px-wide mobile viewport; Mines has an 8×8 playable grid and visible mode/hint/restart controls; Nonogram grid and row/column clues fit within the game card. The navy background and floating particles are the games' intentional visual theme, not a blocking overlay; the boards themselves are legible. Chessboard also fits the viewport and the knight is recognizable, though its small-scale 3D finish still merits a separate visual refinement.
- This confirms automated Chromium coverage, not physical-device testing on Honor/Android. Continue with visual polish and multiplayer architecture; Supabase migration remains undeployed and universal invites are not active.


## Mobile audit — CI run #253 (2026-12-22)
- Run #253 for commit `249413af6a13088bcbd1253b0b9e8dc5208eb9cc` completed successfully. HTML invariants, coloring module syntax and album progression/persistence, all game rules/campaign/lifecycle tests, and Playwright/Chromium launch of all 33 games passed.
- Mobile smoke now reports actionable button targets separately from Mines/Nonogram puzzle cells; puzzle-cell minimum size is checked independently (24px threshold), so grid tiles are not misclassified as compact controls.
- Inspected the #253 screenshots at a 320px CSS viewport: Mines 8×8 board and controls fit; Nonogram grid and clues fit; chessboard fits and the lower controls remain visible. The chess screenshot shows the 2D chess-symbol presentation in this automated browser capture, so it does not certify the sculpted Three.js knight's appearance. A dedicated visual review of the 3D knight remains outstanding.
- This is automated Chromium coverage, not physical-device testing on Honor/Android. Supabase migration remains undeployed; presence and universal duel invitations are not active, and server-authoritative chess moves remain future integration work.
