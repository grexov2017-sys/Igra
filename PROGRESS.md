# BLACK TIDE: EXTRACTION — Development Progress

## Current build · Phase 2 systems in integration

**Status:** substantial playable systems are now implemented in mobile-fps/; final verification is in progress. This is not a claim of production-complete AAA scope.

### Architecture and shared contracts
- src/core/types.ts: combatant, weapon, input, settings, match and event contracts.
- src/core/constants.ts: gameplay tuning, weapon definitions and defaults.
- src/core/EventBus.ts: typed event bus.
- src/core/ObjectPool.ts: reusable pooled runtime objects.
- src/core/Engine.ts: runtime composition, bounded frame delta, adaptive pixel ratio and lifecycle.

### Implemented gameplay modules
- src/graphics: Three.js WebGL renderer, ACES, PCF soft shadows, SSAO, Bloom, procedural PBR texture maps and PMREM environment.
- src/world: multi-level port warehouse blockout, mezzanines, stairs, breakable glass frontage, cover props, steam structures, explosive barrel interactions and pooled debris. CombatEffects adds pooled bullet impact decals and simulated glass shards.
- src/physics: Rapier3D WASM world, static scene collider baking, kinematic capsule character controller, wall sliding, stair autostep and ground snapping for the player.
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
- Player movement now uses a Rapier kinematic character controller against baked static scene colliders, including slide, autostep and snap-to-ground. Bot locomotion is still direct steering and is not yet Rapier-driven.
- Bot fire is tactical hitscan damage rather than full simulated bot projectile ballistics; grenade AI usage is not implemented.
- First-person weapon mesh is a procedural rifle assembly shared across weapon selection; unique polished models, hand rigs and full reload/inspect animation clips remain unfinished.
- Ragdoll is a simple death fall/pose, not a jointed physical ragdoll.
- Glass panes now shatter into pooled moving shards and bullet impacts create pooled surface decals. Decals are temporary runtime marks; full debris rigid-body simulation, complete material-specific penetration and destructible walls remain unfinished.
- Procedural audio is functional but not a recorded/production sound library.
- No claim of GTA 5/6 visual parity or sustained 60 FPS until tested on target devices.

### Phase 2 verification and remaining production work
- Rapier player controller and static level collider integration added; automated Android build must confirm runtime/type compatibility.
- Pooled bullet marks and glass-shard effects are wired to projectile impacts; breakable glass panes are tagged in the harbor scene.
- Not complete: Rapier bot navigation, jointed ragdoll bodies with hit impulses, full weapon-specific animated hand rigs, sniper scope camera/optics, coordinated AI grenade/peek tactics, complete A/B bomb rounds and device animation, 3D operator menu and live weapon customization, volumetric lighting, production audio, multiplayer, and target-device performance QA.
- Visual quality is a stylized procedural prototype; GTA 5/6 parity is not claimed.

### Next engineering priorities
1. Confirm typecheck, lint, web build and Android APK CI after Phase 2 changes.
2. Extend Rapier character movement to bots and add jointed ragdoll bodies with impact-driven impulses.
3. Build weapon-specific animated rigs and scoped aiming; complete A/B bomb round flow and squad tactics.
4. Add full 3D front-end/customization, production lighting/audio and device/browser regression tests.
5. Profile and tune low/medium/ultra presets on representative Android hardware.
