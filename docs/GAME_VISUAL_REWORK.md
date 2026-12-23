# Визуальная и игровая переработка четырёх игр

Дата: 2026-12-23  
Рабочая ветка: `redesign/portal-foundation`

## Обязательное визуальное направление проекта

Все четыре игры должны ощущаться частью «Умного мозга», а не отдельными демо-страницами и не копиями сторонних игр.

Базовые токены из `Hello World.html`:
- фон: `--void #03050c`, `--ink #070b18`;
- поверхности: `--card #10182e`, `--card2 #16203c`, `--card3 #1e2a4e`, `--card4 #26345e`;
- основной текст: `--txt #eaf0ff`, вторичный `--dim #93a1c9`;
- акценты: `--a1 #22d3ee` (cyan), `--a2 #a78bfa` (violet), `--gold #ffc247`, `--mint #3ddc97`, `--rose #ff4d9d`, `--blue #4d9dff`;
- интерактивная зона не меньше `--tap 46px`; скругления 12/15/20/24px; мягкие тени и переходы из общей темы.

Использовать существующие переменные темы и общие компоненты портала, не вводить несогласованные яркие случайные палитры и не заменять фирменную тёмную оболочку светлыми standalone-карточками. Игровое поле может иметь тематическую фактуру (дерево/стол/стекло/бумага), но рамка, статус, кнопки, модальные элементы и навигация должны оставаться в общей дизайн-системе.

## Что не соответствует требованиям сейчас

Повторная проверка исходников и реальных мобильных скриншотов уточнила первоначальный аудит. Ниже зафиксированы именно наблюдаемые ограничения текущей реализации:
1. «Шарики»: уже есть прицеливание, пунктирная траектория, отражение от стен, глянцевые пузыри и шестисоседняя staggered-сетка. Но выстрел пока не анимируется как непрерывный физический полёт: место прилипания вычисляется дискретным поиском ближайшего слота после трассировки. Нужны движение снаряда, точные столкновения и визуальные эффекты попадания/падения.
2. «Нарды»: классическая доска уже присутствует — 24 треугольных пункта, четыре секции, центральный бар, шашки и лотки снятых шашек. На узком мобильном экране поле слишком вытянуто по вертикали и его нижняя часть попадает под фиксированную нижнюю панель; нужно исправить масштабирование, прокрутку/компоновку и доступность всех пунктов.
3. «Пазлы»: контуры фрагментов уже фигурные, image crops используют общую иллюстрацию. Но pointer-события сейчас только меняют две детали местами; нет свободного drag, точного snap к целевым координатам и перемещения связанных групп. Также нужны более выразительные оригинальные изображения и сортировка деталей.
4. «Раскраски»: SVG line-art с замкнутыми интерактивными областями уже реализован; это не числовая пиксельная сетка. Но текущие иллюстрации и каталог визуально недостаточно выразительны: категориям нужны тематические миниатюры, рисункам — существенно более качественный оригинальный line-art, а экран альбома/редактора требует полноценной художественной компоновки.

Важное разделение: зелёный browser smoke подтверждает запуск, базовые действия и offline совместимость, но не подтверждает художественное качество, реалистичность анимации или физическую Android-приёмку. Скриншоты каждого экрана просматриваются отдельно.

## Требования к переработке

### Шарики / Bubble Shooter
- Геометрия — staggered hexagonal grid с корректными шестью соседями и коллизиями.
- Пушка внизу, текущий и следующий шар, направление прицеливания, отражение от боковых стен при наличии, ограниченная пунктирная траектория.
- Управление pointer/touch drag и tap-to-fire; не выбирать столбец напрямую.
- Выстрел движется по кадрам, сталкивается со стеной/пузырями, прилипает к ближайшему допустимому hex-слоту.
- Кластер из 3+ одного цвета удаляется; все отвязанные от потолка кластеры падают; счёт и серия промахов объяснимы.
- Сдвиг потолка после заданного числа промахов; проигрыш по реальному нижнему пределу; победа при очистке.
- Глянцевые объёмные сферы с бликом/объёмной тенью; тёмная арена в фирменной палитре cyan/blue/gold, цвет шара остаётся насыщенным и различимым.
- Анимации выстрела, прилипания, лопания, падения и потолка; prefers-reduced-motion и очистка RAF/listeners при выходе.

### Нарды / Backgammon
- Классическая доска: 24 вытянутых треугольных пункта в четырёх секциях, центральный бар, 15 шашек каждого цвета, лотки для снятых шашек, две кости и понятные зоны дома.
- Материалы доски — благородная тёмная древесина/индиго; пункты чередуют cyan/blue и amber/gold в приглушённых тонах, шашки объёмные, но фирменные.
- Сохранить компактную вертикальную мобильную доску: верхние и нижние 12 пунктов, центральный бар, не уменьшать шашки до нечитаемых значков.
- Подсвечивать выбранную шашку, только законные назначения и оставшиеся значения костей; drag/tap selection, бар и снятие шашек доступны без перекрывающих доску подсказок.
- Сохранить/доработать правила: обязательный вход с бара, блокировка закрытых пунктов, удары одиночных шашек, doubles, обязательное использование максимума костей и старшей при единственном ходе, снятие шашек с корректной проверкой старшей кости.
- Исправить направленную проверку oversize bearing-off для белых и синих в human, hasMove, AI generator и AI turn search; зеркальные регрессионные тесты.

### Пазлы / Jigsaw
- Оригинальные иллюстрации проекта высокого разрешения, а не одна примитивная SVG-картинка на все уровни.
- Настоящие взаимно совместимые контуры jigsaw с tabs/blank; каждый край совпадает с соседним.
- Перетаскивание одного фрагмента пальцем/мышью, группы соединённых фрагментов перемещаются вместе; snap к соседу и целевой позиции.
- Разделение стола/поля и лотка фрагментов, панорамирование/масштабирование на мобильном, preview исходной картинки, сортировка границ, перемешать/сбросить.
- Настраиваемая сложность; сохранение состояния и восстановление без потери прогресса; корректный подсчёт размещений и победы.
- Контрастные, аккуратные контуры, объём/тень бумаги и мягкая cyan/gold подсветка выбранного/прилипшего фрагмента.

### Каталог изображений пазлов — 1 000 работ
- 10 тематических разделов по целевым 100 изображений: природа, животные, море, космос, города, архитектура, путешествия, искусство, транспорт, растения.
- Поиск через Openverse API с фильтрами large, mature=false (без ограничения соотношения сторон) и commercial-friendly лицензиями (CC0, PDM, CC BY, CC BY-SA); минимальный размер 1200×800.
- Для каждой работы сохранять оригинальный URL, thumbnail, заголовок, автора/ссылку, первоисточник, точную лицензию и ссылку на её условия. Не включать результаты без подтверждённых полей лицензии/источника или с низким разрешением.
- Загружать каталог постранично, не делать массовые запросы при запуске; дедупликация по ID, кеширование страниц, обработка 429/ошибок. Целевой объём 1000 уникальных работ (10×100) проверяется по фактическому набору, не по счётчику-заглушке.
- Для offline standalone сохранять встроенную оригинальную иллюстрацию-запасной вариант; внешние изображения доступны при подключении к сети. Offline-кеш изображений и проверка прав/атрибуции — отдельная приёмка.

### Альбом раскрасок
- Удалить пиксельную числовую сетку как основной формат. Перейти на оригинальные чистые SVG line-art иллюстрации с замкнутыми областями и сохранением чёрных контуров поверх цвета.
- 10 тем и каталог страниц сохранить; первые наборы каждой темы должны содержать реальные различимые рисунки, а не повторяющиеся геометрические шаблоны.
- Заливка области по нажатию, кисть/ластик, палитра и текущий цвет, undo/redo, zoom/pan (pinch + drag), reset, локальное автосохранение, экспорт готовой картинки.
- Области должны заполняться без протекания через контуры; заливка не должна окрашивать линию; поддерживать детальные страницы и доступные touch targets.
- В каталоге — выразительные миниатюры line-art, категории и блокировки прогресса без переноса текста за пределы карточек.
- Оставить автономную работу без сети и обратную совместимость со старым сохранённым прогрессом (миграция/безопасный fallback; не стирать данные).

## Этапы реализации и приёмки

1. Сначала сделать общий визуальный контракт и тесты геометрии/правил, затем перерабатывать каждую игру отдельно.
2. Для каждой игры: unit tests правил/геометрии, browser action tests реального UI, responsive checks на 320/360/390/430px и landscape, screenshots и проверка lifecycle.
3. Скриншот — обязательная визуальная проверка: отсутствие наложений, обрезанного текста, пустого поля, неподходящих placeholder-изображений и нечитабельных элементов.
4. После каждого набора — Static + Mobile Browser Smoke + Coloring Album Checks (где применимо), затем проверить опубликованный standalone blob и состав всех 37 игр + альбома.
5. Не считать Chromium физическим Android. Ручная приёмка Chrome/WebView, touch, rotation, app resume и перезапуска процесса остаётся отдельным обязательным пунктом.
6. Supabase/server integration запрещены до завершения локальной функциональной и визуальной приёмки всех игр.

## Исследовательские источники

- Bubble Shooter classic rules and field behavior: https://cdn.bubbleshooter.com/ ; https://www.crazygames.com/game/bubble-shooter-classic
- Backgammon board/setup and checker movement: https://usbgf.org/backgammon-basics-how-to-play/ ; https://www.bkgm.com/rules.html ; https://www.world-backgammon-association.com/about-us/general-rules
- Jigsaw shapes, dragging, snapping and trays: https://happygiraffegames.com/jigsaw-puzzle ; https://puzzletronic.com/jigsaw/JS004001000160120190 ; https://support.arkadium.com/support/solutions/articles/44002863182--jigsaw-how-to-play-tips-scoring
- Coloring UX, line art, palettes, fill, undo and zoom: https://just-color.app/ ; https://www.coloring-app.com/ ; https://www.sketchjoy.com/online-coloring-guide/

Сторонние игры используются как источники общепринятых правил и UX-паттернов, не как визуальные шаблоны для копирования. Все иллюстрации и фирменные детали должны быть оригинальными для «Умного мозга».


### Bubble Shooter — continuous projectile physics and impact feedback (2026-12-23)

- Replaced the precomputed-path playback with per-frame projectile integration: sub-stepped movement, wall reflection, collision checks against occupied hex-grid cells and ceiling, then nearest valid-slot attachment from the actual impact coordinates.
- The dotted path remains an aiming preview; it no longer dictates the projectile's final landing. Reduced-motion preference uses an immediate shot path, and the active RAF is cancelled on game exit.
- Added a cyan impact ring and animated falling remnants for detached clusters; effect timers are owned by the game state and cleared by `G.bubbles.stop`.
- Browser smoke now asserts the projectile position changes between frames, the impact/fall effects render, and stop releases RAF/projectile/effect-timer resources. Existing deterministic checks still cover cluster popping, detached islands, five-miss ceiling shift and win/loss.
- This is Chromium automation; visual review and physical Android touch/orientation checks remain separate acceptance steps.

### Bubble Shooter continuous physics — CI accepted (2026-12-23)

- Source/test commit `a3fbf9e5487f2eb1a03d1a53921162a4fb7abc84`: Portal Static #51344641073 SUCCESS and Portal Mobile Browser Smoke #51344641167 SUCCESS.
- Browser smoke passed for all 37 core games + coloring in multi-file and offline standalone modes. The new Bubble Shooter assertions confirmed the projectile moves between frames, lands through actual collision checks, displays impact/falling-cluster effects, and releases RAF/projectile/effect timers on stop.
- The workflow uploaded screenshot artifact `portal-game-visual-review-51344641167`; the 320px multi-file and standalone Bubble Shooter captures both show the intended circular glossy bubbles and project styling.
- Published standalone commit `9c0d084f26ecf722716261c3344976213e16cb4d`; `dist/Igra-standalone.html` blob `00cdd2286fa2ffa5af42a81984ed8cb5525a27e9`, 2,339,842 bytes, 37 unique core keys + coloring, zero external script sources.
- Chromium acceptance is not physical Android acceptance. Real-device touch/orientation, process-kill/restore and extended sessions remain outstanding; backend/Supabase stays blocked.

### Backgammon compact mobile board (2026-12-23)

- Reduced the minimum height of the top and bottom point rows and board padding while keeping checker stacks legible; all 24 points, the central bar and both home halves remain intact.
- Added a 320×720 Chromium regression checking the board's maximum height, all 24 point hit areas, no horizontal overflow and no overlap with the fixed bottom dock.
- This checks the emulated narrow viewport; real-device Android touch and rotation acceptance remains separate.

### Mobile browser + offline standalone acceptance — 2026-12-23

- Source/test commit `b128b19c9b91ac24bac8b7df354c8c7aeae61fec`: Portal Static #51349578954 completed SUCCESS; Portal Mobile Browser Smoke #51349579030 completed SUCCESS.
- Mobile Chromium verified all 37 core games in the multi-file portal, then verified all 37 core games plus the coloring album in the generated standalone HTML with network access disabled. The workflow uploaded visual-review artifact `portal-game-visual-review-51349579030`.
- The workflow published standalone distribution in commit `3dacbd195c23d2f3f7d63804b24df9e7020c4262`. `dist/Igra-standalone.html` blob SHA: `8b22546472623410720f05e149972183bd72a23e`. This is a verified CI publication, not a physical-device release acceptance.
- Visual artifact review reconfirmed that the coloring album currently advertises 10,000 images but contains only ten base vector compositions with tiny index-based shifts. This is a real content-quality defect, not merely a screenshot preference. The next coloring task is to create genuinely distinct, category-appropriate original illustrations, make the displayed catalogue count truthful, and extend editor navigation/interaction while preserving `umColoring.album.v1`, `umColoring.paint.v1`, existing paintings and sequential unlock semantics.
- Chromium automation does not replace physical Android Chrome/WebView testing. Device touch, orientation, process-kill/restore and extended-session acceptance remain outstanding; backend/Supabase remains blocked.


### Coloring album content and mobile acceptance — 2026-12-23

- Source/test commit `0badbc463fef644a71a30f544eeb63936e2320ca`: replaced the misleading 10,000-card claim with a truthful 100-illustration catalogue (10 themes × 10 original vector compositions). Each illustration is built from closed SVG regions and has paintable cells; category-specific compositions are checked for distinct geometry.
- The album now shows ten cards per category and reports progress out of ten. Sequential unlock remains one-at-a-time. Existing `umColoring.album.v1` and `umColoring.paint.v1` storage keys are preserved; legacy progress is bounded to the actual ten-image catalogue without deleting saved paint records. No wipe/reset migration was used.
- Editor zoom range is extended and the scrollable canvas supports touch panning/pinch-zoom; palette, fill-by-number, undo/redo, clear, SVG export and per-picture local saves remain available.
- Coloring Album Checks #51352557908 — completed SUCCESS. Tests cover all 100 compositions, unique per-theme path signatures, closed paths, paintable regions, category locks, sequential unlock, persistence, painting, undo/redo, fill, and zoom.
- Portal Static #51352557892 — completed SUCCESS. Portal Mobile Browser Smoke #51352557882 — completed SUCCESS: all 37 games passed in the multi-file mobile Chromium portal and all 37 core games plus coloring passed in offline standalone mode. Screenshots were uploaded; standalone publication completed in commit `98843abc4769980ccf6348e06deb92b36593875c`.
- Published `dist/Igra-standalone.html`: blob SHA `1204aea4bc8d1f38ca7db20c15019e4cba54d578`, 2,351,020 bytes. This remains a browser/CI acceptance, not physical Android Chrome/WebView acceptance. Device touch, orientation, process-kill/restore and extended-session checks remain outstanding; Supabase remains blocked until local acceptance is complete.
- Next content-quality task: verify the real Openverse-backed jigsaw catalogue reaches 1,000 globally unique, validly licensed images; do not claim the target complete from mocked tests alone. Preserve the saved image order and do not skip unavailable sequence slots.
