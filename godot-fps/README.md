# BLACK TIDE — Godot 4 mobile foundation

Independent Godot 4.4.1 project using the Mobile renderer. Existing Three.js code and protected portal modules are not modified.

Run with Godot 4.4.1 by opening project.godot and launching scenes/main.tscn. Desktop: WASD, mouse look, left mouse fire, R reload, Space jump, Ctrl crouch. Touch buttons remain a prototype.

Included: first-person CharacterBody3D, ADS, hitscan prototype, ammo/reload stages; Shlyuz blockout with a live OSM snapshot fetched during CI; GPS map with route search over OSM road segments; CC0 rigged soldier, assault/marksman rifle, SUV, motorcycle and ash tree GLBs loaded when available; 2K Poly Haven PBR maps; vehicle entry/exit, third-person spring camera and touch controls; NavigationRegion3D bots with physical-segment death; demolition round loop with plant/defuse timers and A/B sites; synthesized audio and RU/EN radio callout text; local save, mock billing and Supabase adapter scaffold.

Scope honesty: the downloaded soldier and weapons are CC0 low-poly GLBs, not high-poly military assets. Vehicles are visual GLBs mounted on a prototype VehicleBody3D physics rig. Bot ragdolls are impulse-driven rigid-body segments rather than a PhysicalBoneSimulator3D rig. Radio uses localized text and a synthesized radio chirp, not recorded or intelligible synthesized speech. Eight other map IDs remain procedural blockouts; this is not a finished production shooter or online 5v5 game.

## Runtime asset sources and licenses

- Rigged soldier GLB: CodeLove / Animated Characters collection (CC0 1.0).
- Assault and marksman rifle, SUV, motorcycle and ash tree GLBs: 3DAssets.dev (CC0 1.0).
- 2K PBR surfaces: Poly Haven API (CC0). The fetcher verifies source-page CC0 markers and imports PNG/JPEG/WebP texture maps; unsupported EXR files are skipped.
- Shlyuz roads and buildings: OpenStreetMap via Overpass API; in-game map credits © OpenStreetMap contributors (ODbL-1.0).
- If a source is unavailable or its CC0 marker cannot be verified, procedural fallbacks remain active. Downloaded assets are cached in GitHub Actions and are not committed as binaries.
