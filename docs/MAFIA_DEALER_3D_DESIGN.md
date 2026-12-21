# Mafia Poker / Durak — 3D dealer and cinematic presentation design

Status: design specification, not an implementation claim. Target branch: `redesign/portal-foundation`.

## 1. Creative direction

The two card games belong to the same fictional city, Nocturne, but must not look like reskins of one another.

### Shared visual language
- Adult, clearly mature characters; tailored evening clothing, tasteful casino glamour, no nudity or sexualized camera framing.
- Walnut, aged brass, oxblood leather, dark green felt, warm practical lamps and restrained haze.
- Deliberate dolly, shallow focus on cards/eyes, slow rack focus, no rapid camera shake.
- Subtle acting: breathing, eye-line changes, small head turns. Cards and table remain the focal point.

### Mafia Poker Club — Vera Sol
- Location: private marble-and-walnut room above the city; brass lamps, burgundy leather, rain-streaked panoramic window.
- Wardrobe: fitted charcoal or deep-wine tailored suit, satin blouse, discreet gold jewelry.
- Performance: precise, economical dealing; pause before revealing a card; direct eye contact after a raise.
- Palette: oxblood, warm brass, charcoal, amber.

### Mafia Durak Society — society's dealer
- Location: older neighborhood backroom; worn green felt, dark timber, green-shaded lamp, rainy window.
- Wardrobe: mature adult dealer in a restrained dark waistcoat or tailored jacket; less luxurious than Vera's club.
- Performance: tactile card handling; hesitation before a trump card; glances toward the envelope.
- Palette: forest green, tobacco brown, muted brass, cool rainy blue.

## 2. Scene composition

Layer the scene without replacing the working HTML game:
1. Background room ambience.
2. Table and felt surface.
3. Dealer skinned mesh behind the far edge.
4. Deck and dealt-card props.
5. Existing DOM controls and accessible text remain authoritative and interactive.
6. Story overlay / subtitle layer.

The renderer is progressive enhancement. If WebGL, the model, clips, or GPU budget are unavailable, the CSS/DOM game remains playable and input is never blocked.

## 3. Character asset acceptance gate

Do not ship a model until all of these are true:
- Adult character identity and fully clothed casino wardrobe are visually reviewed.
- Redistributable commercial-use license is included beside the asset; preserve its terms.
- GLB opens offline in standalone build; no CDN, runtime download, or network font/texture dependency.
- Skeleton hierarchy, bone names, scale, forward axis, bind pose, materials, texture dimensions and clip names are recorded.
- Hand bones support card grip/release; otherwise use a separate hand/prop rig or keep the illustrated-hand fallback.
- Asset size and GPU memory fit mobile budget.
- No placeholder or fabricated binary GLB.

Candidate research is not approval. Female Party 01 is a stylized adult model with idle/talk/walk etc. clips, but no dealing clip; it requires visual review and a custom dealing animation. No model binary has been verified or committed.

## 4. Animation state machine

Shared animation controller, with game-specific timing and target positions:

```
IDLE -> REACH_DECK -> GRIP_CARD -> LIFT_CARD
     -> DEAL_TO_SEAT -> RELEASE_CARD -> RETURN_TO_IDLE -> IDLE
```

Required event markers:
- `grip`: attach card prop to hand socket only after fingers close.
- `release`: detach prop and transfer it to table/seat anchor.
- `settled`: allow the card to become interactive in the DOM layer.
- `cancel`: restore prop ownership and return to idle if the hand/round is interrupted.

Never visually slide a card between hand and table. Use one prop transform with explicit attach/detach ownership. The game engine remains the source of truth for card identity and rules; 3D props are presentation only.

### Poker timing
- Deal two private cards to each seat with a measured rhythm.
- After a raise, dealer gaze briefly tracks the active player; no forced camera cut during input.
- Board reveal uses three beats (flop, turn, river), synchronized with game state.
- At showdown, hold on the winning combination, then return to normal table camera.

### Durak timing
- Attack card is dealt with a quicker, tactile movement.
- Defense card moves to a paired offset; a trump reveal gets a short pause and subtle eye-line reaction.
- Take/pass/throw-in transitions never delay game input or AI turn.
- At round end, dealer hands return to neutral before next deal.

## 5. Camera and composition

- Desktop: 16:9, modest elevated three-quarter angle; dealer upper body visible without hiding opponents, table, cards or controls.
- Mobile: tighter safe composition; dealer head/shoulders and dealing hand remain in frame, card area and buttons never overlap.
- Fixed camera during player decisions. Brief non-blocking emphasis only on story beats or completed hands.
- Respect `prefers-reduced-motion`: disable dolly, breathing loop and secondary gestures; preserve only essential card movement or static fallback.
- Pause RAF/mixers while hidden; dispose on iframe teardown. If WebGL context is lost, hide the optional 3D canvas and fall back to the still-playable DOM game.

## 6. Performance and offline budgets

Initial targets, to validate on real devices:
- Character GLB target <= 2 MB compressed; hard review threshold 4 MB.
- Textures 1K maximum for primary character; reuse materials.
- Character mesh target <= 12k triangles; one skinned mesh preferred, two maximum.
- Dealer draw calls target <= 8.
- Device pixel ratio cap: 1.5 mobile, 2 desktop.
- No animation loop when hidden, paused, or reduced-motion is active.
- Bundle loader, decoder, model, textures and license locally in standalone package.
- Existing lightweight WebGL felt renderer remains optional decoration; it is not the character renderer.

## 7. Integration contract

- Shared module owns loading, animation state machine, prop sockets, resize, reduced-motion, visibility, context loss and teardown.
- Poker and Durak provide configuration only: model path, room palette, seat anchors, dealing order, timings and story callbacks.
- Controller must not modify chips, wallet, card values, turn order, AI or saved game state.
- Missing asset/loader failure falls back to existing SVG/CSS hand and DOM card presentation.
- Cosmetics may change approved wardrobe/room materials only after base model and licensing pass acceptance. Do not sell a dealer skin before it exists.

## 8. Test plan

Static checks:
- No remote runtime URLs or external model fetches.
- License file present and referenced.
- Asset manifest declares model size, SHA-256, license and redistribution rights, required hand bones and clips; CI refuses a ready state without local GLB/runtime files.
- Reduced-motion, visibility pause, context loss, disposal and fallback paths exist.

Browser checks:
- Standalone build opens offline with no failed local asset requests.
- Dealer loads in Poker and Durak with separate palettes and anchors.
- Grip/release markers do not leave cards attached after cancellation.
- Repeated iframe open/close does not leak canvases, RAF callbacks, observers or listeners.
- Model load failure leaves game playable and controls usable.

Manual acceptance:
- Desktop Chromium and Android WebView on a real device.
- Check low-end GPU, portrait/landscape rotation, thermal/performance behavior, touch targets, contrast and reduced motion.
- Verify no dealer animation blocks a legal game action.

## 9. Combined two-game trailer — 45-second edit plan

Production storyboard, not a rendered video file.

| Time | Picture / camera | Sound / title |
|---|---|---|
| 0–5s | Rain on nocturnal skyline; slow push toward a lit private-club window. | Low piano note, distant thunder. “НОКТЮРН” |
| 5–11s | Poker room: brass lamp, marble, Vera's hand places two cards; focus pulls from card edge to her eyes. | Card foley. “Mafia Poker Club” |
| 11–17s | Four shadowed guests; chip slides into pot; one guest looks toward exit. | Low pulse. “Каждая ставка раскрывает тайну.” |
| 17–23s | Match cut from poker's red velvet to Durak's green felt; envelope lands beside deck. | Piano darkens. “Mafia Durak Society” |
| 23–30s | Niko turns the letter; a trump card beats another; chair shifts in darkness. | Paper rustle, card snap. “Не каждый проигрыш — поражение.” |
| 30–38s | Intercut: Vera hides token; Niko pockets letter; cards fan across both tables. | Percussion rises, then silence. |
| 38–45s | Two tables side by side, city lights behind them; both leads look toward camera; title lockup. | “Две игры. Один город. Ни одному нельзя доверять.” Final: “Твой ход. Твоя роль. Твоя тайна.” |

## 10. First code foundation (2026-12-21)

- Added `projects/mafia-shared/dealer-sequence.js`: renderer-agnostic sequence controller for `REACH_DECK → GRIP_CARD → LIFT_CARD → DEAL_TO_SEAT → RELEASE_CARD → RETURN_TO_IDLE`.
- The adapter contract exposes animation markers `grip` / `release`, explicit card attach/release/restore ownership, cancellation, failure recovery, and disposal. It intentionally does not import a 3D library or fabricate a character asset.
- Added `tests/mafia-dealer-sequence.test.cjs` and wired it into Portal Static CI. It verifies successful deal sequence, marker order, cancellation while holding a card, missing-marker recovery, input validation, and teardown.
- This is a tested orchestration primitive only. It is not yet connected to either game's renderer and does not render a 3D dealer.

## 11. Offline rig-loader foundation (2026-12-21)

- Added `projects/mafia-shared/dealer-rig-loader.js`, a dependency-injected GLB inspection loader. It accepts a caller-provided local GLTF loader and Three.js `AnimationMixer`; no CDN or remote asset path is accepted.
- It validates that the GLB has a traversable scene, at least one skinned mesh, configured required bones and configured required animation clips. It returns scene/mixer/clip/bone handles and an idempotent disposal method for actions, skeletons, geometry and materials.
- Added `tests/mafia-dealer-rig-loader.test.cjs` with mocked loader/Three.js objects. Coverage includes remote/absolute/data URL rejection, successful rig inspection, missing bone/clip, non-skinned model and resource disposal. Wired into Portal Static CI.
- The loader is not yet instantiated by either game: there is no Three.js/GLTFLoader bundle or verified GLB in the repository. This is intentionally a testable seam, not a claim that the 3D dealer now renders.

## 12. Implementation order

1. Obtain and inspect one licensed, fully clothed adult character GLB plus license.
2. Verify local offline loading in an isolated test page before touching either game.
3. Implement shared loader/rig inspection and static fallback.
4. Add custom grip/release dealing animation and a single card prop.
5. Integrate first into Poker behind a feature flag; pass browser/mobile checks.
6. Reuse controller in Durak with separate styling, anchors and timing.
7. Only then add dealer cosmetics, cinematic camera beats, sound and trailer render.


## 13. WebGL context-loss behavior (2026-12-21)

- The isolated dealer stage listens for `webglcontextlost`, calls `preventDefault`, hides the optional canvas, stops the animation runtime and reports the loss through `onError`.
- It deliberately does not promise context restoration: the safe behavior is to keep the HTML game interactive and leave the 3D layer disabled until the stage is recreated.
- The listener is removed during idempotent stage disposal. Automated test covers event handling, runtime pause, fallback notification and listener teardown; CI is pending for this change.


## 14. Auditable asset readiness gate (2026-12-21)

- Added `projects/mafia-shared/dealer-assets.json`, currently `not-integrated`: this is an explicit, machine-readable statement that no approved GLB or local Three.js/GLTFLoader bundle is shipped.
- Added `scripts/verify-mafia-dealer-assets.cjs`. A future `ready` manifest must point to local relative runtime modules and GLB files, validate the GLB header, exact byte count and SHA-256, include a non-empty license file, explicitly allow commercial use and redistribution, and declare the hand bone and idle clip. Remote URLs, path traversal and oversized models are rejected.
- Added `tests/mafia-dealer-assets.test.cjs` with temporary valid/invalid fixtures; CI also runs the current repository manifest in planned mode. This gate intentionally passes today while reporting NOT INTEGRATED, rather than inventing or blessing a missing asset.

## 14. Candidate source review (not yet approved for shipping)

A current candidate source has been reviewed at CodeLove's model pages:

- [Female Party 01](https://models.codelove.in/models/female-party-01/): adult female, 10,254 triangles, 80-bone biped, 5 PBR textures, approximately 1.1 MB GLB, MIT license; direct model path `/models/female-party-01.glb`. The character file uses the shared female animation set rather than embedding a dealing action.
- [Businesswoman 02](https://models.codelove.in/models/business-female-02/): adult businesswoman, 8,640 triangles, 80-bone biped, 7 textures, approximately 1.4 MB GLB, MIT license; direct model path `/models/business-female-02.glb`.
- The source's [developer notes](https://models.codelove.in/developers/) say its GLBs use `EXT_meshopt_compression` and `EXT_texture_webp`, and its example loader uses a local Three.js `GLTFLoader` plus `MeshoptDecoder`. The female animation set is separately distributed under MIT: Idle `/animations/f_idle_neutral_01.glb`, Look Around `/animations/f_idle_look_around_01.glb`, Talk `/animations/f_gestic_talk_neutral_01.glb`, Thoughtful `/animations/f_gestic_thoughtful_01.glb`, Wave `/animations/f_wave_01.glb`, Cheer `/animations/f_cheer_01.glb`, Clap `/animations/f_claphands_01.glb`, Dance `/animations/f_dancing_neutral.glb`, Walk `/animations/f_walk_neutral_01.glb`, Run `/animations/f_run_neutral_01.glb`. The asset manifest gate now enforces a local decoder when the GLB declares meshopt as required.

These are candidates, not an accepted art asset. The actual downloadable GLB bytes, included MIT notice, node/bone names, clip names, texture extensions and appearance still need local inspection. The animation library has ten generic motion clips (Idle, Look Around, Talk, Thoughtful, Wave, Cheer, Clap, Dance, Walk, Run), but no documented card-dealing motion; a bespoke hand/arm animation must be authored and tested against the actual skeleton. Do not mark the manifest ready merely because the model page describes the asset. No model file has been added to the repository yet.

### Separate animation-clip loading

CodeLove distributes the female Biped motion clips as separate skeleton-only GLBs rather than embedding them in the character file. The shared rig loader now accepts a list of bundled relative `animationPaths`, loads each clip GLB locally, merges its named clips with any clips embedded in the character, rejects duplicate names, and disposes clip scenes with the rig. The scene stage forwards `animationPaths`. The asset manifest verifier can also describe separate `animationAssets`, validate their GLB structure/checksum/size, and require the animation nodes to contain the same required bone names as the character. This supports a locally bundled Idle/Talk/Thoughtful set while the custom card-dealing animation is authored. No external URL is accepted at runtime.

The scene stage now also injects the configured local `MeshoptDecoder` into every `GLTFLoader` instance, including separate animation-clip loads; it fails clearly if a decoder is configured but the loader cannot accept it. This prevents a future integration from silently using a loader that cannot decode the source's compressed GLBs.

### Provisional character assignment

- Poker / Vera Sol: use Businesswoman 02 as the first visual candidate because the catalogue classifies it as an adult businesswoman; apply a restrained oxblood/charcoal/brass palette only after checking its actual materials.
- Durak / society dealer: compare Female Party 01 as a separate adult character. If its silhouette or wardrobe does not suit the backroom scene, reuse the businesswoman rig with a distinct dark-green/ivory material treatment rather than shipping a mismatched model.

This assignment is provisional until the downloaded models have been rendered and reviewed. Do not recolor or modify the source GLB destructively; apply game-specific material overrides at runtime and preserve the original MIT notices.

### Animation channel compatibility gate

A clip name and matching bone-name list alone are not sufficient to guarantee that a separately exported animation will retarget onto the dealer. The asset verifier now inspects every embedded or external clip's glTF samplers and channels: sampler indices must be valid, input/output accessors must exist, target node indices and paths must be valid, and each animated node name must exist in the actual dealer model. This catches clips exported for a different Biped hierarchy before runtime. It does not replace visual validation of bind pose, axis conventions, skin weights or animation quality.

The asset gate also requires a provenance HTTPS URL and checks that the preserved license file contains the declared SPDX terms. At present it accepts only the reviewed `MIT` and `CC0-1.0` identifiers, and requires explicit commercial-use and redistribution approval. A non-empty arbitrary license string is not treated as proof. Keep the complete upstream license/notice alongside each redistributed asset.

### Source provenance rechecked (2026-12-21)

The current CodeLove developer catalogue and model pages confirm the following exact upstream records:

- Businesswoman 02: `https://models.codelove.in/models/business-female-02.glb`, 8,640 triangles, 80-bone Biped, 7 PBR textures, approximately 1.4 MB, MIT.
- Female Party 01: `https://models.codelove.in/models/female-party-01.glb`, 10,254 triangles, 80-bone Biped, 5 PBR textures, approximately 1.1 MB, MIT.
- Female clips are separate skeleton-only GLBs under `https://models.codelove.in/animations/`: `f_idle_neutral_01.glb`, `f_idle_look_around_01.glb`, `f_gestic_talk_neutral_01.glb`, `f_gestic_thoughtful_01.glb`, `f_wave_01.glb`, `f_cheer_01.glb`, `f_claphands_01.glb`, `f_dancing_neutral.glb`, `f_walk_neutral_01.glb`, `f_run_neutral_01.glb`. The library states the human rigs use a Biped hierarchy rooted at `Bip01` (child characters use `Bip02`); the shared female clips are intended to match female character bone names.
- The source says the MIT copyright notice is embedded in each GLB's `asset.copyright` / `asset.extras`, and the complete ZIP downloads include a separate license text. The exact upstream license is linked at `https://models.codelove.in/license/`.

This supersedes earlier shorthand notes that treated the direct model path as a `/library/` path: these two character downloads use `/models/<slug>.glb`; the animation files use `/animations/<clip>.glb`. Page metadata confirms age category Adult and the model specifications, but does not replace inspecting the actual downloaded geometry/materials and bone nodes. The binary downloads are still not committed, so the manifest remains `not-integrated`.

### Actual downloaded candidate inspection (2026-12-21)

The official source files were fetched into `projects/mafia-shared/assets/source-candidates/` and parsed on a GitHub Actions runner. They remain candidates and are not yet wired into either game.

- Businesswoman 02: 1,426,860 bytes; SHA-256 `e5a2baeb5955b8fb51104a1781184aa933751a70d476f58ca1970d5978e7d201`.
- Female Party 01: 1,169,128 bytes; SHA-256 `a6f61ae78bf89cb8e2d92205cd1361ab088c3c4d52e88c514df1a1572d646d27`.
- Both files have exactly 80 shared skin-joint names. The root node `Bip01` exists in the full node hierarchy but is not itself a skin joint. The actual right-hand skin bone is `Bip01 R Hand`; left hand is `Bip01 L Hand`. Do not use a generic `RightHand` alias in the runtime manifest.
- The source metadata embeds `Copyright (c) 2020 Microsoft. MIT License.` and the full MIT license text. The candidate license file preserves that upstream copyright and license; do not replace it with a CodeLove-only copyright notice.
- Downloaded female clips: Idle 110,432 bytes; Talk 454,908 bytes; Thoughtful 165,912 bytes; Walk 46,748 bytes. Each source GLB has a generic animation name `Take 001` (62, 64, 62 and 30 channels respectively). The rig loader now supports per-file semantic aliases (Idle/Talk/Thoughtful/Walk) without mutating the source clip object; the manifest gate checks one unique alias per clip. This is required because the source files all reuse the same generic clip name.

The acquisition runner verified each clip's 80-bone skeleton against both models and checked all channel targets against the model node hierarchy. The hand candidate is now known structurally; the actual gripping/dealing animation still needs to be authored and visually checked. The candidate inspection report records hashes, byte sizes, node names, hand candidates, extensions and source URLs. Do not mark the runtime manifest `ready` yet.

### Offline rig preview and local renderer bundle

A reproducible build script `scripts/build-mafia-three-bundle.mjs` now bundles pinned Three.js r180, `GLTFLoader`, and the local `MeshoptDecoder` into `projects/mafia-shared/vendor/mafia-three.bundle.js` (about 767 KB). The upstream Three.js MIT notice is copied beside it. The bundle exposes a single local `UMMafiaThree` namespace; no CDN or runtime network fetch is needed.

`projects/mafia-shared/dealer-preview.html` is a standalone, offline-only preview harness for both downloaded characters and the four aliased female clips. It uses the shared rig loader, scene stage, animation adapter and lifecycle runtime. It can switch Businesswoman 02 / Female Party 01 and play Idle / Talk / Thoughtful / Walk. A browser acceptance test verifies both GLBs load, all 80 named bones are present, `Bip01 R Hand` binds, the four semantic clip names are exposed, WebGL canvas exists, and Walk playback completes. This is a technical rig preview, not yet the Poker/Durak game integration and not a card-dealing animation.

### Runtime bone-name normalization

The first real GLTFLoader run revealed a naming transformation: the source GLB JSON stores names such as `Bip01 R Hand`, while Three.js exposes the same bones as `Bip01_R_Hand` (spaces sanitized to underscores). The shared rig loader now indexes actual runtime names and normalized aliases, so callers and the source manifest can continue to use the exact source bone names. The preview still requires `Bip01 R Hand`; the loader resolves it to the runtime Bone object. This is a name normalization only; it does not rename the source GLB or alter animation tracks.

### Game integration and standalone packaging gate

The preview now proves the models and animation clips can load in a normal local browser page. Before mounting the stage inside either Mafia game, the integration must also work in the generated standalone HTML, where Poker and Durak are embedded as iframe/srcdoc content and relative sibling paths are not guaranteed to resolve. Do not add bare relative GLB/script URLs to the game pages and assume standalone mode will work. The next integration step must extend the standalone builder to embed the local Three bundle and GLB payloads (or provide an equivalent same-origin byte-loading bridge), while preserving the strict relative-path loader for normal multi-file mode. Add browser coverage for both multi-file and standalone modes before enabling the stage in the actual game screens.
