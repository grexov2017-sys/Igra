# BLACK TIDE: EXTRACTION — Development Progress

## Этап 1 · Основа мобильного 3D-движка
**Статус:** исходники первого вертикального среза добавлены в `mobile-fps/`; требуется подтверждение CI-сборкой.

### Архитектура
- `mobile-fps/src/core` — жизненный цикл движка и кадр.
- `mobile-fps/src/graphics` — Three.js, ACES, PCF soft shadows, SSAO/Bloom и процедурные PBR-карты.
- `mobile-fps/src/physics` — Rapier3D WASM world и базовые коллайдеры.
- `mobile-fps/src/world` — тестовая сцена портового терминала.
- `mobile-fps/src/ui` — сенсорные зоны, виртуальный джойстик и обзор.
- `src/weapons`, `src/ai`, `src/audio` — отдельные домены следующих этапов.
- Capacitor упаковывает Vite build в Android WebView; модуль изолирован от существующего портала Igra.

### Реализовано
- TypeScript strict, Vite, ESLint, Three.js и Rapier3D.
- Процедурная генерация albedo, normal, roughness, metalness и AO canvas-текстур.
- ACES tone mapping, PCF soft shadows, SSAO и bloom.
- Индустриальная сцена с закатным светом, туманом, укрытиями и портовыми конструкциями.
- Сенсорное движение/обзор, ADS-индикатор и базовые HUD-действия.
- Android CI: typecheck, lint, web build, Capacitor sync, Gradle debug APK и artifact upload.

### Известные ограничения
- Это прототип графической основы, не готовый AAA-шутер и не эквивалент графики GTA 5/6.
- Пока нет законченной стрельбы, баллистики, оружейных анимаций, тактического ИИ, ragdoll, режимов матча и PvP.
- Реальное Android-устройство и стабильные 60 FPS не проверены.
- PMREM и постобработка требуют профилирования на целевых мобильных GPU.

### Следующий этап
1. Разобрать замечания typecheck/lint/CI по результатам сборки.
2. Добавить физическое управление персонажем и коллизии карты.
3. Реализовать оружейный цикл, отдачу, боеприпасы и pooled effects.
4. Затем переходить к cover/AI и режимам матча.
