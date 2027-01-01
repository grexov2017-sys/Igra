# BLACK TIDE — профессиональный pipeline окружения

## Авторский источник

`tools/blender/build_industrial_interior.py` — воспроизводимый Blender 4.x/5.x-compatible authoring script. Он строит оригинальный индустриальный сервисный зал, а не набор внешних моделей. Все видимые части получают именованные mesh-объекты, bevelled hard-surface edges, UVMap и экспортируемые image-based PBR материалы.

## Выходные ресурсы

Blender экспортирует три самостоятельных GLB:

- `black_tide_industrial_interior.glb` — LOD0, детальная архитектура, двери, HVAC, трубопроводы, электрические шкафы, кабельные трассы, верстак, светильники и крепёж.
- `black_tide_industrial_interior_lod1.glb` — облегчённая геометрия для дальних дистанций.
- `black_tide_industrial_interior_collision.glb` — отдельные простые collision proxy meshes.

Материалы генерируют 512×512 Albedo, Roughness, Metallic и Normal maps. Карты назначаются через Principled BSDF и встраиваются в GLB экспортом glTF. Не нужно полагаться на Blender-only procedural node graphs, которые теряются при экспорте.

## Интеграция

`LevelBuilder.gd` загружает LOD0 в арене `factory`, назначает ему диапазон видимости 0–38 м, инстанцирует LOD1 с диапазоном 38–110 м и создаёт физические `StaticBody3D`/`CollisionShape3D` из collision proxy после добавления исходной сцены в дерево. Исходная collision-сцена скрыта от рендера. Это runtime-интеграция, а не только наличие экспортированных файлов; её корректность дополнительно проверяется Godot smoke test.

## Проверки

Android CI:
1. Устанавливает Blender.
2. Запускает генератор в background mode.
3. Проверяет GLB 2.0 headers, геометрию, материалы и PBR texture slots.
4. Импортирует проект в Godot.
5. Запускает world asset smoke test, который проверяет инстанцирование Blender-authored LOD0 и LOD1, наличие runtime collision bodies, а также OSM-геометрию и загрузку PBR-ресурса.
6. Экспортирует Android и Web builds.

## Художественный контроль

Автопроверки доказывают структуру файлов и ссылки на ресурсы, но не художественное качество. Для релизного gate всё ещё нужны Blender/Godot viewport captures, сравнение материалов при реальном освещении, проверка UV stretch, texel density, collision fit, визуальная оценка LOD transitions и GPU frame-time на целевых устройствах. Smoke test подтверждает наличие runtime-узлов, но не заменяет визуальную и физическую проверку на устройстве. Не маркировать интерьер как финальный production art до этого визуального review.
