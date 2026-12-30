# BLACK TIDE: EXTRACTION — Development Progress

## Этап 1 · Основа мобильного 3D-движка
**Статус:** исходники первого вертикального среза добавлены в `mobile-fps/`; Android CI исправляется по результатам первого запуска.

### Архитектура
- `mobile-fps/src/core` — жизненный цикл движка и кадр.
- `mobile-fps/src/graphics` — Three.js, ACES, PCF soft shadows, SSAO/Bloom и процедурные PBR-карты.
- `mobile-fps/src/physics` — Rapier3D WASM world и базовые коллайдеры.
- `mobile-fps/src/world` — тестовая сцена портового терминала.
- `mobile-fps/src/ui` — сенсорные зоны, виртуальный джойстик и обзор.
- `mobile-fps/src/weapons`, `src/ai`, `src/audio` — отдельные домены следующих этапов.
- Capacitor упаковывает Vite build в Android WebView; модуль изолирован от существующего портала Igra.

### Реализовано
- TypeScript strict, Vite, ESLint, Three.js и Rapier3D.
- Процедурная генерация albedo, normal, roughness, metalness и AO canvas-текстур.
- ACES tone mapping, PCF soft shadows, SSAO и bloom.
- Индустриальная сцена с закатным светом, туманом, укрытиями и портовыми конструкциями.
- Сенсорное движение/обзор, ADS-индикатор и базовые HUD-действия.
- Android CI: typecheck, lint, web build, Capacitor sync, Gradle debug APK и artifact upload.

### Проверки и блокеры
- Коммит этапа 1: `9a82daa17702c96d3b5563b5addcde9c5449da31`.
- Первый запуск Android CI #1 остановился на `android-actions/setup-android@v3`: runner попытался установить удалённый SDK-пакет `tools`. Workflow переведён на установку явных Android SDK packages через предустановленный sdkmanager; повторная проверка ожидается.
- Соседний portal static-check workflow завершился отдельно из-за существующей ошибки SHA-256 в `assets/images/ref01-winter-scene.svg`; FPS-файлы этот ресурс не меняют.
- Typecheck, lint и APK build ещё не подтверждены успешным CI.
- Реальное Android-устройство и стабильные 60 FPS не проверены.

### Известные ограничения
- Это прототип графической основы, не готовый AAA-шутер и не эквивалент графики GTA 5/6.
- Пока нет законченной стрельбы, баллистики, оружейных анимаций, тактического ИИ, ragdoll, режимов матча и PvP.
- PMREM и постобработка требуют профилирования на целевых мобильных GPU.

### Следующий этап
1. Довести typecheck/lint/Android APK workflow до зелёного CI.
2. Добавить физическое управление персонажем и коллизии карты.
3. Реализовать оружейный цикл, отдачу, боеприпасы и pooled effects.
4. Затем переходить к cover/AI и режимам матча.
