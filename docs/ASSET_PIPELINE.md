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

## Текущий фактический статус
На текущем коммите в репозитории **нет поставляемых MP3 и локальных игровых текстур**. Папки и логические слоты подготовлены, но манифест намеренно не объявляет отсутствующие файлы. Это не готовая музыкальная библиотека. Пазловый каталог содержит 1 000 записей Wikimedia Commons с данными лицензий и внешними HTTPS изображениями; сами 1 000 оригиналов не скачаны в локальную папку и не гарантируются офлайн. Для офлайн-поставки их надо отдельно скачать, проверить, атрибутировать, оптимизировать и включить в manifest.

## Запланированные аудиослоты
После добавления лицензированных/оригинальных файлов заполнить: menu loop; gameplay logic/words/arcade loops; victory stings; click/correct/wrong/board move/level-up/explosion SFX. Слоты не считаются файлами до фактической поставки.


## Automated legal/integrity gate

`scripts/verify-assets.cjs` runs in CI. It rejects missing files, unregistered binaries, paths outside `assets/`, missing creator/source/license data, unconfirmed redistribution/commercial use, absent CC attribution, missing BY-SA acknowledgement, and SHA-256 mismatch. It checks MP3/PNG/JPEG/WebP file signatures. Empty folders and empty manifest slots are permitted; they are not reported as shipped content. `tests/asset-manifest.test.cjs` exercises the acceptance and rejection cases.
