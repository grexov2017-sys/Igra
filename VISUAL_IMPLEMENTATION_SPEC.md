# Visual implementation contract — УМНЫЙ МОЗГ

This document turns the user's approved concept imagery into implementation acceptance criteria. It applies to the portal and every game screen, not only the home screen.

## Non-negotiable visual target

Use the approved bright, playful, premium cartoon-3D art direction as the unified visual language:
- deep vivid blue / cosmic-adventure atmosphere with warm gold and orange accents;
- glossy, dimensional, rounded surfaces with deliberate highlights, shadows and depth;
- original friendly mascot and illustration language belonging to УМНЫЙ МОЗГ;
- saturated but readable color coding, clear hierarchy and large touch-friendly controls;
- cohesive treatment across catalog, game stages, settings, profile, shop, dialogs, notifications and result screens.

The reference is a style direction, not a tracing source. Do not reproduce its exact composition, logo, lettering, mascot, rocket/planet artwork, icons, or recognizable third-party game assets. All new art must be independently composed and original, or have a documented license permitting the intended use.

## Image-to-implementation acceptance rule

Every game or interface element shown in an approved concept image is a real implementation requirement:
1. A pictured game tile must open the corresponding playable game; it must not be a decorative placeholder.
2. Every pictured control, tab, menu, counter, progress indicator, dialog and navigation element must have a real working behavior.
3. Reproduce the visible design language and proportions closely: silhouette, spacing, material, lighting, color relationships, typography hierarchy, icon treatment and animation character.
4. If the concept depicts 3D objects or a 3D board, implement actual 3D geometry/rendering and interaction. Do not substitute emoji, flat glyphs or a static illustration.
5. Preserve the actual rules, readable board state, feedback, win/loss conditions, progression and save behavior of the game.
6. On phones, keep the full game panel comfortably sized; controls must be legible and tappable, with no clipping, horizontal overflow or fixed-dock overlap. Do not auto-enter fullscreen.
7. Do not claim a visual match based only on CSS selectors, asset filenames, or a passing launch test. Inspect rendered screenshots at phone and desktop sizes and compare them against the approved concept.
8. Keep the 33-game scope currently in the release; «Дурак» and «Покер» remain excluded. Do not silently add an unverified game name from an unavailable reference image.

## Per-game completion checklist

For each game, record and verify:
- concept reference / screen being matched;
- original art assets and their license/source;
- title screen, active play, pause/help, success, failure and restart states;
- all visible controls and touch targets;
- desktop and narrow-phone screenshots;
- gameplay rules and level/progression regression tests;
- keyboard/touch accessibility and reduced-motion behavior where applicable;
- standalone release synchronization.

## Known art-catalog blocker

The coloring album's current 1,000 unlock slots per category are not 1,000 independently authored main illustrations. The generator still reuses a finite set of subject silhouettes across contextual compositions. Do not mark the coloring catalog visually complete until the primary subjects are independently distinct and reviewed as rendered images at phone size. Do not describe string-level SVG differences as distinct illustrations.

## Release safeguards

- Keep `Hello World.html` and `ru.umnymozg.igra.html` byte-identical.
- Preserve the existing game-rule, campaign, lifecycle, mobile-browser and release-sync tests.
- Automated Chromium evidence is not a physical Honor/Android device test.
- Do not enable multiplayer/presence/universal duels until the server-authoritative backend and migration are implemented and validated.
