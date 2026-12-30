# BLACK TIDE — Godot 4 mobile foundation

Independent Godot 4.4.1 project using the Mobile renderer. Existing Three.js code and protected portal modules are not modified.

Run with Godot 4.4.1 by opening project.godot and launching scenes/main.tscn. Desktop: WASD, mouse look, left mouse fire, R reload, Space jump, Ctrl crouch. Touch buttons are a first prototype; virtual joystick and HUD editor remain future work.

Included: first-person CharacterBody3D, ADS, jump/crouch, hitscan prototype, ammo/reload stages; Shlyuz-themed blockout and eight additional map blockouts; eight mode IDs and nine map IDs; synthesized music and tone-based 3D foley; RU/EN radio callout text; procedural equipment preview slots; local save, mock gold billing and Supabase adapter scaffold; Android preset and CI workflow.

Scope honesty: this is an early blockout, not a finished production shooter. Operative/weapon visuals are primitive meshes, not rigged high-poly GLB assets. Audio is synthesized and has no recorded voice actors, detailed weapon Foley or mastered stems. Radio callouts show localized text with a chirp. The OSM GeoJSON currently has zero features (awaiting OSM fetch), so Shlyuz is a procedural fallback, not a faithful street-level reconstruction. No third-party copyrighted assets are bundled.

Next milestones: ingest attributed Shlyuz OSM data; create original rigged GLB operators and weapon models; implement virtual joystick/HUD editor/GPS and vehicle entry; add bomb objectives, bots, online 5v5 and ragdolls; author RU/EN voice recordings and adaptive audio; verify Supabase guest auth and RLS.
