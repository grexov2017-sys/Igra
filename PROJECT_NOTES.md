

## Chess mobile vertical visibility — CI run #244 (2026-12-22)
- Run #244 for commit `6d30072f24b82eaee1cc751a37e1806e65b4cb2c` completed successfully. HTML invariants, coloring syntax/progression/persistence, the full game rules/campaign/lifecycle suite, and the 33-game + 4-screen Playwright mobile smoke all passed.
- The mobile smoke now scrolls the chess stage to the lower navigation and verifies the entire navigation row is visible inside the stage and ends above the fixed bottom dock. This check passed.
- Inspected the actual #244 mobile screenshot: chessboard and pieces render, board fits the narrow viewport, lower navigation controls remain inside the chess card, and the fixed bottom dock starts below the card rather than covering those controls.
- Main and release HTML were synchronized at the tested commit. This is Chromium automation at 320px, not a physical Honor/Android test.
- Remaining work is unchanged: manually inspect the knight at desktop/3D scale; continue auditing other games and portal screens; implement anonymous Supabase Auth and server-authoritative game adapters before enabling presence or universal duels. Migration is not deployed; all multiplayer registry entries remain disabled.
