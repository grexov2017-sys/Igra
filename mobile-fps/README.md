# BLACK TIDE: EXTRACTION — Mobile FPS prototype

## Requirements
- Node.js 22+
- Java 21
- Android SDK / Android Studio for local APK packaging

## Run in browser
```sh
npm install
npm run dev
```

## Verify and build
```sh
npm run typecheck
npm run lint
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

The Android workflow builds android/app/build/outputs/apk/debug/app-debug.apk and publishes it as a GitHub Actions artifact.

## Mobile controls
- Left touch zone: move; pushing forward engages sprint.
- Right touch zone: look.
- FIRE: hold to fire.
- ADS: hold to aim.
- JUMP / C: jump and crouch.
- R: reload.
- FRAG / FLASH: throw grenade.
- Tap weapon label to cycle primary weapons.
- Main menu: switch game mode, graphics quality, sensitivity, auto-fire and HUD layout editor.

## Scope
This repository contains a playable systems prototype, not a finished AAA commercial shooter. See root PROGRESS.md for implemented systems, verification status and known limitations.
