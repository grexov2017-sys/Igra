# BLACK TIDE — visual direction and Modern Ops reference audit

Status: first visual redesign pass, not a claim of production-art parity.
Scope: `godot-fps/` only. All shipped BLACK TIDE artwork must remain original.

## Reference research

Use the following public material to study broad presentation patterns only:

- Modern Ops official Google Play listing: https://play.google.com/store/apps/details?id=com.edkongames.mobs
- Modern Ops official App Store listing: https://apps.apple.com/us/app/modern-ops-online-gun-fps/id1415791453
- Gameplay walkthrough (2020): https://www.youtube.com/watch?v=CciwyVSsvzA
- Android gameplay capture (2019): https://www.youtube.com/watch?v=gqtM9B1iTMg
- Lobby / operator presentation reference: https://www.bluestacks.com/ru/blog/game-guides/modern-ops-shooting-shooter-online/mogs-tips-tricks-ru.html
- Equipment / operator image reference: https://games.mydiv.net/images/screens/73375.jpg
- Combat HUD / first-person image reference: https://cdn.aptoide.com/imgs/6/8/4/684c9d7b45242ecd4647b59fcbb4b53f_screen.jpg

The references show a clear mobile-shooter hierarchy: a large 3D operator or weapon is the visual focus; currency and account status are compact; loadout is a separate focused surface; the primary battle action is obvious; in-match HUD keeps score, time, ammunition and touch controls in predictable screen zones. The current store listing also promotes real-time team battles, 10-player PvP, clans, seasons, weapons and customization.

Do not copy Modern Ops screenshots, models, UI assets, maps, names, icons, sounds, typography, animations, or distinctive graphic arrangements. Use references for general genre conventions and usability only.

## BLACK TIDE visual identity

- Base palette: deep navy / gunmetal (#07111b, #0b1b29, #122a3a).
- Primary highlight: cold cyan (#25c7d9).
- Action / reward highlight: warm amber (#f3a544).
- Text: warm white (#edf5f7), secondary steel blue (#9bb0bd).
- Art direction: contemporary industrial operations base, wet steel, controlled haze, hard rim lighting, small emissive safety strips, tactical equipment surfaces.
- Original hero identity: VECTOR / Operator 001; no Modern Ops operator likeness or borrowed character identity.

## What was visibly wrong in the previous lobby

1. The lobby used a plain grey box room with a single OmniLight and low-contrast surfaces.
2. It exposed nine stacked menu buttons and six additional quick links at the same time. This produced a settings-dashboard appearance rather than a game lobby.
3. It displayed long technical equipment strings and full mode descriptions on the first screen.
4. The lobby camera looked from positive Z while the rig's visor and chest faced negative Z, so the operator was presented from the back.
5. The first selected map was the OSM Shlyuz environment. That map can construct hundreds of building and road objects on mobile before the first match.
6. The default mode was Demolition, which introduces bomb-plant/defuse steps before the player has learned the basic controls.

## Implemented first-pass changes

- Replaced the flat room with a purpose-built 3D operator stage, metallic turntable, cyan ring, rear bulkhead, lighting strips, fog, filmic tone mapping, key/rim/warm lights and restrained glow.
- Turned the operator to face the lobby camera and tightened the hero framing.
- Replaced the menu dashboard with a compact lobby: title, wallet, network status, operator/loadout card, location/mode selectors, five primary navigation entries and one large battle action.
- Moved secondary sections into an Operations Center dialog.
- Styled dropdown popups and button states with the BLACK TIDE palette instead of relying on the default grey theme.
- Added an original cinematic boot/loading scene with a rigged operator, weapon, atmospheric stage, progress indicator and retry path.
- Changed the first-match defaults to the Harbor arena and Team Deathmatch so first play does not immediately build the heavy Shlyuz OSM scene or require bomb interaction.
- Added direct-pursuit fallback movement so offline bots can approach the player when no navigation mesh is baked.
- Added a lobby regression test for the active 3D camera, operator facing, compact navigation, primary battle CTA and loadout cycling.
- Added a Blender 4.x authoring pipeline for an original industrial service-bay interior: structural portal frames, blast door, HVAC, process pipes, electrical cabinets, cable trays, maintenance bench, luminaires and fasteners.
- The interior pipeline exports separate LOD0, LOD1 and collision-proxy GLBs, with 512×512 image-based Albedo, Roughness, Metallic and Normal maps; the factory arena loads the authored LOD0 GLB when imported.
- CI validates the generated GLB material slots and embedded texture dimensions, then runs the Godot world-asset integration test. This is structural/resource validation, not a substitute for art-direction review or device profiling.

## Next production-art steps

These are not yet completed by the first pass:

1. Replace rigid primitive character attachments with authored, skinned operator models and a full AnimationTree (idle, breathing, locomotion, ADS, reload, recoil, hit reactions).
2. Author a coherent weapon family with real silhouettes, UVs, PBR albedo/normal/roughness/metallic maps, attachments and first-person view models.
3. Build original map art kits per arena: modular architecture, decals, signage, clutter, props, vegetation, lighting probes, baked occlusion and LODs.
4. Replace generic HUD text buttons with icon-led touch controls, a minimap, clear ammo/health/armor grouping and tested safe-area layouts.
5. Run visual captures on low-, mid- and high-tier Android devices; tune render scale, shadows, fog, glow, texture formats and frame pacing.
6. Validate every navigation path, first match, pause/resume, settings, offline fallback, reconnect and map switch on a real device.

## Release gate

A successful headless import or APK export is not visual QA. A release candidate must also pass real-device launch, first-match, input, frame-time, memory, reconnect and screenshot review. Debug-signed APKs are not store-ready release binaries.
