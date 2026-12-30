# BLACK TIDE: EXTRACTION — Development Progress

## Current build · Modular playable prototype

**Status:** substantial playable systems are now implemented in mobile-fps/; final verification is in progress. This is not a claim of production-complete AAA scope.

### Architecture and shared contracts
- src/core/types.ts: combatant, weapon, input, settings, match and event contracts.
- src/core/constants.ts: gameplay tuning, weapon definitions and defaults.
- src/core/EventBus.ts: typed event bus.
- src/core/ObjectPool.ts: reusable pooled runtime objects.
- src/core/Engine.ts: runtime composition, bounded frame delta, adaptive pixel ratio and lifecycle.

### Implemented gameplay modules
- src/graphics: Three.js WebGL renderer, ACES, PCF soft shadows, SSAO, Bloom, procedural PBR texture maps and PMREM environment.
- src/world: multi-level port warehouse blockout, mezzanines, stairs, glass frontage, cover props, steam structures, explosive barrel interactions and pooled debris.
- src/physics: Rapier3D WASM world bootstrap and stepping.
- src/weapons: procedural first-person rifle assembly, weapon selection, magazine/reserve state, reload timing, recoil, sway/bob, ADS positioning, projectile travel, gravity, material penetration and hit-zone damage.
- GrenadeSystem: pooled thrown frag/flash grenades, bounce, fuse, area damage and AI flash stun.
- src/ai: player hit zones and tactical bots with target selection, line-of-sight checks, cover selection, advance/flank/engage states, fire, stun and elimination reactions.
- src/game: team deathmatch, free-for-all and bomb objective state machine.
- src/audio: user-gesture-unlocked procedural WebAudio cues.
- src/ui: multi-pointer mobile controls, auto-sprint, ADS, jump/crouch, reload/grenades, persistent HUD layout editing, graphics preset and sensitivity controls.

### Mobile and build
- Capacitor Android packaging and landscape manifest patch.
- GitHub Actions pipeline for dependency install, typecheck, lint, Vite build, Android Gradle APK and artifact upload.
- Existing portal/game files are not changed by the FPS implementation.

### Verification status and known limitations
- Initial Android CI attempts exposed setup-android/sdkmanager issues before npm install; workflow now uses the runner-provisioned Android SDK rather than the failing yes | sdkmanager --licenses pipe.
- Latest full TypeScript, lint and APK results must be confirmed from the next CI run.
- Character movement currently uses a lightweight camera controller; Rapier world is initialized/stepped but player movement and all map collisions are not yet bound to Rapier character-controller contacts.
- Bot fire is tactical hitscan damage rather than full simulated bot projectile ballistics; grenade AI usage is not implemented.
- First-person weapon mesh is a procedural rifle assembly shared across weapon selection; unique polished models, hand rigs and full reload/inspect animation clips remain unfinished.
- Ragdoll is a simple death fall/pose, not a jointed physical ragdoll.
- Glass breakage, detailed decal persistence, destructible wall materials, advanced locomotion, multiplayer networking and complete bomb-site rules remain unfinished.
- Procedural audio is functional but not a recorded/production sound library.
- No claim of GTA 5/6 visual parity or sustained 60 FPS until tested on target devices.

### Next engineering priorities
1. Confirm and fix CI typecheck/lint/Gradle issues.
2. Connect player movement and map colliders to Rapier character controller.
3. Add proper weapon-specific models, hand animation state machine, casing/decal pools and ballistic tests.
4. Expand AI squad tactics and objective logic; add browser/device regression tests.
5. Profile and tune low/medium/ultra presets on representative Android hardware.
