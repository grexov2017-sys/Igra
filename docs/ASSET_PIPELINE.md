# Локальная система игровых ресурсов

## Структура
- `assets/manifest.json` — единственный индекс реально поставляемых ресурсов.
- `assets/images/games/` — изображения, фоны, спрайты и текстуры 2D-игр.
- `assets/audio/music/menu/` — музыка меню.
- `assets/audio/music/gameplay/` — фоновые игровые композиции.
- `assets/audio/music/victory/` — музыкальные темы победы.
- `assets/audio/sfx/` — короткие эффекты интерфейса и действий.
- `assets/3d/models/` и `assets/3d/textures/` — локальные 3D-модели и материалы.
- `assets/fonts/` — шрифты с разрешённым встраиванием.
- `assets/licenses/` — тексты лицензий и NOTICE.
- `games/resource-manager.js` — единый загрузчик, кэш изображений/звука, управление музыкой и эффектами.

## Контракт добавления ресурсов
Каждый бинарный файл обязан:
1. Находиться внутри соответствующей папки `assets/`; внешние URL и пути с обходом каталогов запрещены.
2. Иметь запись в `manifest.json` с точным относительным путём.
3. Иметь отдельную запись в `licenses[]`: `path`, SPDX ID, автор/правообладатель, HTTPS URL исходной страницы, HTTPS URL лицензии, SHA-256, право на распространение и коммерческое использование.
4. Иметь сохранённый текст лицензии/NOTICE в `assets/licenses/`, если лицензия этого требует.
5. Пройти проверку checksum, формата/декодирования и реального воспроизведения/рендеринга.
6. Быть протестированным в multi-file и standalone HTML, включая offline запуск.

Для Creative Commons BY/BY-SA обязателен видимый кредит автора, название/источник, лицензия и ссылка на лицензию; BY-SA также требует проверить совместимость условий распространения адаптаций. Нельзя считать найденную в интернете музыку свободной только потому, что она доступна для скачивания. Лицензии NC/ND не добавлять в коммерчески пригодный общий набор без отдельного юридического решения.

## Загрузка
- Игры используют логические ключи манифеста, а не произвольные URL.
- Загрузчик принимает только локальные пути внутри `assets/`.
- Манифест имеет версию; при недоступности (например, `file://`) используется безопасный встроенный fallback.
- `UMAssets.preloadGame(gameKey)` загружает ресурсы нужной игры; необязательные отсутствующие файлы не ломают запуск.
- Аудио запускается только после явного действия пользователя и уважает mute/reduced-data.
- Standalone builder встраивает манифест и код менеджера, чтобы офлайн-версия не зависела от сетевого manifest fetch.

## Автоматическая юридико-техническая проверка

Перед каждым CI release candidate выполняются `tests/asset-manifest-integrity.test.cjs` и `scripts/verify-assets.cjs`. Проверяются структура каталога, отсутствие ссылок на несуществующие файлы, локальные пути без обхода директорий, запись лицензии для каждого ресурса, явное разрешение на распространение и коммерческое использование, совпадение SHA-256 и отсутствие неучтённых медиафайлов. Пустой манифест допустим: он означает, что пока не добавлены бинарные файлы с подтверждёнными правами. Это намеренно безопаснее, чем фиктивные MP3/текстуры.

## Текущий фактический статус
На текущем коммите в репозитории **нет поставляемых MP3 и локальных игровых текстур**. Папки и логические слоты подготовлены, но манифест намеренно не объявляет отсутствующие файлы. Это не готовая музыкальная библиотека. Пазловый каталог содержит 1 000 записей Wikimedia Commons с данными лицензий и внешними HTTPS изображениями; сами 1 000 оригиналов не скачаны в локальную папку и не гарантируются офлайн. Для офлайн-поставки их надо отдельно скачать, проверить, атрибутировать, оптимизировать и включить в manifest.

## Запланированные аудиослоты
После добавления лицензированных/оригинальных файлов заполнить: menu loop; gameplay logic/words/arcade loops; victory stings; click/correct/wrong/board move/level-up/explosion SFX. Слоты не считаются файлами до фактической поставки.


## Automated legal/integrity gate

`scripts/verify-assets.cjs` runs in CI. It rejects missing files, unregistered binaries, paths outside `assets/`, missing creator/source/license data, unconfirmed redistribution/commercial use, absent CC attribution, missing BY-SA acknowledgement, and SHA-256 mismatch. It checks MP3/PNG/JPEG/WebP file signatures. Empty folders and empty manifest slots are permitted; they are not reported as shipped content. `tests/asset-manifest.test.cjs` exercises the acceptance and rejection cases.


## Server-only runtime and mandatory launch gate — 2026-12-25

- Runtime fetch requests are restricted to the application origin and its own Supabase project. External CDNs, raw Git hosts, Openverse and public proxies must not be required for gameplay. The CSP is an additional browser-level boundary.
- The 1,000 Commons puzzle records are metadata/attribution, not 1,000 already uploaded files. The manual server publication workflow mirrors and converts the images to WebP under assets/puzzles/{theme}/, then uploads them to Storage.
- Before the portal unlocks, UMAssets.preloadGame("jigsaw") verifies the complete 1,000-record/10-theme seed and loads the one initially unlocked image from each theme. The remaining images load from the same project Storage paths as users unlock them.
- The welcome progress displays the exact puzzle resource name and cannot report 100% or close until all critical tasks complete. Missing initial images leave the app inert and show a retryable error.
- Browser smoke does not substitute puzzle images, Three.js, or server API responses. It uses the real project Storage URLs and fails visibly when mandatory server resources are absent. Production requires the actual server WebP puzzle assets and pinned vendor modules; no test fixture is treated as a shipped resource.
- The project owner reported that the GitHub Actions secret `SUPABASE_SERVICE_ROLE_KEY` was added. GitHub does not expose secret values or presence through the read-only API available to this workflow; the publish workflow preflight is the authoritative verification.
- A fresh read-only database check on 2026-12-25 found the `game-assets` bucket public with 0 objects and 0 reported bytes. The Supabase organization is on the Free plan. This confirms that no puzzle/runtime files have been uploaded yet; it does not establish organization-wide storage headroom.
- Latest CI at `b3ed5788c1ad8e32bf1a64318983c8468212be42`: portal static checks passed. Mobile browser smoke built and verified the 4,002,558-byte standalone HTML and its 37 core games + Durak 3D + coloring catalogue, then stopped at the expected mandatory gate because the real initial `nature` puzzle image is absent. No test image was substituted. The standalone puzzle library is not certified offline.
- Server publication and runtime hosting remain unaccepted until the manual publish workflow completes and the real Storage objects, vendor modules, and browser tests are verified.
