# Архитектура отдельных движков

## Принцип
Игровая логика не должна зависеть от DOM, CSS или конкретного экрана. Каждый самостоятельный движок живёт в engines/<game>-engine.js (или в существующем games/<game>.js до переноса), экспортирует стабильный API и имеет собственные unit/property tests. UI-адаптер отвечает только за ввод, визуализацию и жизненный цикл. Hello World.html остаётся входной точкой и подключает проверенные модули; scripts/build-standalone.cjs встраивает их в автономную сборку.

## Контракт нового движка
- createState(options, seed?) — создание детерминированного состояния.
- getLegalActions(state, actor) — допустимые действия.
- reduce(state, action) — чистое изменение состояния или явный отказ.
- getStatus(state) — playing / won / lost / draw.
- serialize(state) и restore(snapshot, version) — совместимые сохранения.
- dispose() — остановка принадлежащих движку таймеров, RAF, workers и listeners.
- Рандом должен передаваться извне или иметь seed, чтобы тесты воспроизводились.
- UI не изменяет внутреннее состояние напрямую; действия проходят через API движка.

## Экономический движок Мозгкоина
engines/braincoin-engine.js — отдельный адаптер над существующим кошельком UMX, а не вторая независимая база баланса. Это сохраняет совместимость UM13.profile.coins, магазина, старых транзакций um16.tx и формата экспорта/импорта UM2.
- Баланс и списание делегируются существующему UMX.
- awardOnce(eventId, amount, note) ограничивает повторную выдачу одного и того же события в локальном журнале.
- Виртуальная валюта не имеет денежной стоимости, вывода, перевода или обмена на деньги.
- Иконка — оригинальная векторная чеканка; SVG не использует сторонние шрифты, текстуры или чужие игровые ассеты.

## Инвентаризация извлечения
- Уже отдельные модули: games/slovolov.js, games/coloring.js, games/family-games.js, games/family-board-games.js, games/family-dots-boxes.js, games/resource-manager.js.
- Исторические игровые адаптеры в Hello World.html и games/extra-games.js пока остаются legacy runtime. Не считать их разделёнными движками только по наличию отдельного каталога или карточки.
- Переносить по одному домену за проход: сначала чистый rules core + тесты, затем UI adapter, lifecycle cleanup, multi-file smoke, standalone bundle. Не менять ключи сохранения и публичные точки входа Play.startFree, Play.startLevel, Screens.*.
- Онлайн-движки и серверную валидацию не подключать на HTML-этапе; отдельно утвердить threat model и серверный этап после приёмки.

## Рендеринг и анимация — первый слой
- `engines/render-core.js` определяет профиль качества по размеру viewport, DPR, доступной памяти/ядрам, экономии трафика и `prefers-reduced-motion`. Профиль ограничивает размер framebuffer до 4096 px по стороне и около 8,3 млн пикселей, поэтому 4K-экран поддерживается без безусловного выделения тяжёлого буфера на телефонах.
- `engines/canvas2d-renderer.js` — 2D backend с ResizeObserver, DPR scaling, паузой в скрытой вкладке и обязательным dispose.
- `engines/webgl2-renderer.js` — WebGL2 backend с проверкой доступности, shader/program helpers и освобождением GPU ресурсов.
- `engines/animation-engine.js` — общий API качества, tween, фабрики renderer и остановки активных задач; `engines/rendering.css` — общие поверхности/адаптивные стили.
- Все модули локальные и встраиваются в автономную сборку; внешние CDN и удалённые ассеты не обязательны.
- Это фундамент миграции, а не утверждение, что все старые эффекты уже переписаны. Legacy CSS/RAF эффекты переводятся группами с визуальными и lifecycle-тестами; при отсутствии WebGL2 используется Canvas2D/DOM fallback.

## Первый перенос игровой анимации на общий движок — Gems
- Частицы и лучи игры Gems переведены с собственного RAF цикла на `UMAnimationEngine.createCanvas()` и общий `Canvas2DRenderer`.
- Шаг физики нормализован по `frame.delta`, поэтому скорость движения частиц меньше зависит от частоты обновления дисплея.
- Максимум частиц берётся из профиля устройства; при `prefers-reduced-motion` частицы и лучевые эффекты отключаются.
- При перестроении игрового интерфейса и выходе из игры renderer получает `dispose()`; при ошибке контекста он также освобождается.
- Удалён прежний двойной вызов `requestAnimationFrame` в одном кадре, который создавал два конкурирующих цикла.
- Проверка закреплена в `tests/gems-renderer.test.cjs`; lifecycle registry дополнительно исправлен так, чтобы `stop()` Canvas2D renderer удалял его из общего набора активных ресурсов.


## Процедурный движок реалистичных материалов — 2026-12-25
- `engines/realism-engine.js` — общий локальный слой процедурной графики поверх `UMRenderCore` и `UMAnimationEngine`.
- Общие примитивы: кристалл с фасетами и бликами, трава с детерминированным seed, корабль с объёмным градиентным корпусом/палубой/килем/следом, деревянная спичка с горящей головкой, мозг с кубком для экранов результата.
- `createFire(canvas)` создаёт частичную симуляцию пламени/дыма/угольков с адаптивным лимитом частиц, delta-time и обязательным dispose; движок не загружает CDN и не подменяет правила игры.
- Десять палитр кораблей совпадают с локальным каталогом верфи; цены и право владения остаются в текущей экономике/магазине.
- `Hello World.html` подключает модуль; верфь использует процедурный рендер кораблей, попадание в Морском бое — общий fire renderer. Standalone builder встраивает движок.
- `tests/realism-engine.test.cjs` проверяет детерминированность, десять палитр, примитивы и 4K framebuffer budget; workflow Portal Static запускает тест.
- Важно: это процедурная 2D/Canvas основа, а не готовые фотореалистичные 3D-модели/скелетная 3D-анимация. WebGL2 backend уже существует, но миграция каждой игры и поставка лицензированных/оригинальных 3D-ассетов остаются отдельными задачами.

## Зимний визуальный движок и праздничный интерфейс — 2026-12-25
- [x] `UMRealismEngine.mountWinterMenu()` создаёт адаптивный Canvas2D-слой со снегом и мерцающими золотыми частицами, учитывает DPR и ограничивает число частиц.
- [x] Главная и каталог игр используют зимний слой и деревянные таблички с хвойно-золотой палитрой и анимированной гирляндой.
- [x] Общая игровая оболочка получила согласованное оформление верхней панели, HUD, нижних кнопок и диалогов.
- [x] Обновлён тест версии движка и наличие зимнего API.
- [ ] Проверить CI и мобильный browser smoke на новой версии; затем расширять художественные сцены отдельных игр.
- Примечание: текущая общая графика — адаптивная Canvas2D/SVG с процедурными эффектами, не полноценный фотореалистичный 3D-рендер.


## UMPhysicsEngine

`engines/physics-engine.js` provides an opt-in 2D simulation layer for games whose mechanics require physical motion. It exposes circle/box bodies, static bodies, gravity, per-body acceleration, friction, restitution, circle-circle and box-box collision resolution, playfield bounds, and a fixed-step world with capped catch-up work. Worlds expose `add`, `remove`, `update`, `clear`, and `dispose`. It is deliberately not auto-applied to deterministic board/logic games; adapters must own their world and dispose it on exit. The engine is loaded by `Hello World.html` and covered by `tests/physics-engine.test.cjs`.
