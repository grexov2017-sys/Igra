# BLACK TIDE — Godot 4 mobile project

Independent Godot 4.4.1 project using the Mobile renderer. Existing Three.js code and protected portal modules are not modified.

Run with Godot 4.4.1 by opening `project.godot`; the configured startup scene is `scenes/boot_loading.tscn`. Desktop: WASD, mouse look, left mouse fire, R reload, Space jump, Ctrl crouch. Touch controls remain supported.

## Implemented systems

- First-person CharacterBody3D controller, weapon switching, hitscan, reload, recoil and weapon-class timing.
- Procedural operator rig poses for breathing, walk/run, ADS, recoil and reload.
- Remote 5v5 operator replicas, interpolated transforms, loadout, weapon fire, validated hit feedback, grenade throw/detonation and bomb state replication.
- Private Supabase Realtime room and clan channels; room RPCs for 5v5 creation/join, ten-player room cap, balanced teams and host event validation.
- Supabase host-side checks for movement speed, weapon-class fire rate, target distance, one hit per shot, server-derived weapon damage, armor absorption and match kill totals. The room host also runs the shared `CombatMath.gd` pre-check before sending a hit to the database.
- Cloud clans, clan membership, clan chat history and Realtime chat, player-ID friend requests, friend acceptance, squad invites, and a real Supabase top-100 leaderboard with local fallback.
- Season 01 daily/weekly contracts and exclusive milestone inventory rewards, plus battle-pass XP integration. Season task progress currently persists locally.
- Native Android billing bridge detection for `RuStoreBillingClient`, `GodotGooglePlayBilling`, and `HMSInAppPurchases`. Debug builds fall back to a deterministic sandbox. Native purchases are not credited until the Supabase receipt-verification endpoint confirms them.
- Tactical arena polish: sector A/B cover, floodlights, ambient particles, plus the Shlyuz OSM environment.
- Shlyuz OSM snapshot and street-graph GPS routing; 2K Poly Haven concrete/asphalt/metal/gravel PBR maps; navigation bots, cover-seeking movement and impulse-driven physical-segment deaths; synthesized audio and RU/EN radio text callouts.

## Supabase setup and security

The live project has the schema in `supabase/schema/black_tide_cloud_backend.sql`. Match tables are read-only to ordinary clients; match creation, joining and host events use narrowly scoped RPCs. Clan membership, friends, invites, chat and receipt reads have RLS policies. The room host RPC verifies host ownership before changing match state.

**Important online limitation:** this is a client-hosted authority model, not a dedicated authoritative game server. Server-side RPCs independently enforce movement speed, fire rate, weapon-derived damage and range, but the room host is still a trusted game client and can relay fabricated events. A production competitive release should move host authority and hit/visibility simulation to a dedicated trusted server. Match start currently requires ten authenticated connected players; there is no automatic bot fill for an online room.

## Billing release requirements

The native bridge calls the named Android singletons when they are bundled into the APK. This repository does not include third-party RuStore, Google Play Billing or Huawei SDK plugin binaries. Debug builds use sandbox purchases. The deployed Edge Function `verify-store-purchase` fails closed until the following Supabase secrets are configured:

- `BLACK_TIDE_STORE_VERIFIER_URL`: trusted backend endpoint that performs the platform-specific receipt verification.
- `BLACK_TIDE_STORE_VERIFIER_SECRET`: secret used only by the Edge Function to authenticate to that verifier.
- `RUSTORE_CONSOLE_APPLICATION_ID`: RuStore application identifier supplied to the native bridge at runtime.

The external verifier must validate RuStore, Google Play or AppGallery purchases with the corresponding vendor API. Until that is configured and the native plugin is bundled and tested, release purchases remain pending and no GOLD is credited. No service-role key or store secret is shipped in the client.

## Remaining production work

- Dedicated authoritative server, server-side line-of-sight/anti-cheat simulation and soak testing with ten real devices.
- Bundle and certify the native billing plugins, configure the vendor verifier credentials, and complete real sandbox/store test purchases.
- Final art/animation review on target Android devices; current remote operators and grenade replicas are procedural visual proxies.
- Season task cloud synchronization and additional live operations content.

## Runtime asset sources and licenses

- Rigged Blue Soldier Male, Assault Rifle 1, Sniper Rifle, SUV and V-Twin Chopper Motorcycle: CodeLove models library; source fetch pages declare CC0 1.0.
- Concrete, asphalt, metal, gravel and plaster 2K PBR surfaces: Poly Haven API (CC0).
- Shlyuz roads and buildings: OpenStreetMap via Overpass API; in-game GPS credits © OpenStreetMap contributors (ODbL-1.0).
- The workflow verifies the CC0 marker, caches source files, normalizes meshopt/quantized GLBs for Godot 4.4, and keeps procedural fallbacks when a source is unavailable.

## Release asset

The committed launcher icon is `assets/icon_black_tide.png` (512×512 RGBA). The CI workflow regenerates it deterministically before import as a build safeguard.
