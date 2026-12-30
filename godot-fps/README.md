# BLACK TIDE — Godot 4 mobile foundation

Independent Godot 4.4.1 project using the Mobile renderer. Existing Three.js code and protected portal modules are not modified.

Run with Godot 4.4.1 by opening project.godot and launching scenes/main.tscn. Desktop: WASD, mouse look, left mouse fire, R reload, Space jump, Ctrl crouch. Touch buttons remain a prototype.

Included: first-person CharacterBody3D; CC0 rigged soldier model with idle animation when available; CC0 assault and sniper rifle GLBs with weapon switching; CC0 SUV and motorcycle GLBs attached to a VehicleBody3D prototype with enter/exit, seated operator, third-person SpringArm camera and touch controls; Shlyuz OSM snapshot and street-graph GPS routing; 2K Poly Haven concrete/asphalt/metal/gravel PBR maps; NavigationRegion3D patrol bots, cover-seeking movement and impulse-driven physical-segment deaths; demolition round loop with A/B sites and plant/defuse timers; synthesized audio and RU/EN text radio callouts; local save, mock billing and Supabase adapter scaffold.

Scope honesty: the CC0 GLBs are optimized low-poly assets, not high-poly military scans. The vehicle model is visual geometry on a prototype physics rig; the motorcycle still uses a simplified two-wheel VehicleBody setup. Bot ragdolls are rigid-body segments, not a PhysicalBoneSimulator3D skeleton. Radio is localized text plus a synthesized radio chirp, not recorded or intelligible synthesized speech. Eight other map IDs and most other modes remain procedural prototypes; no online 5v5 is implemented.

## Runtime asset sources and licenses

- Rigged Blue Soldier Male, Assault Rifle 1, Sniper Rifle, SUV and V-Twin Chopper Motorcycle: CodeLove models library; each fetch page declares CC0 1.0.
- Concrete, asphalt, metal, gravel and plaster 2K PBR surfaces: Poly Haven API (CC0).
- Shlyuz roads and buildings: OpenStreetMap via Overpass API; in-game GPS credits © OpenStreetMap contributors (ODbL-1.0).
- The workflow verifies the CC0 marker, caches source files, normalizes meshopt/quantized GLBs for Godot 4.4, and keeps procedural fallbacks when a source is unavailable.


## Release asset

The committed launcher icon is `assets/icon_black_tide.png` (512×512 RGBA). The CI workflow regenerates it deterministically before import as a build safeguard.
