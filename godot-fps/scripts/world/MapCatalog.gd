extends RefCounted
class_name BlackTideMapCatalog
const MAPS: Array[Dictionary] = [
 {"id":"shlyuz","name":"Микрорайон Шлюз (Новосибирск)","kind":"osm","theme":"siberian_urban","size":2400},
 {"id":"harbor","name":"Портовый терминал","kind":"arena","theme":"wet_industrial","size":220},
 {"id":"desert","name":"Пустынный аванпост","kind":"arena","theme":"hot_desert","size":220},
 {"id":"snow","name":"Арктическая станция","kind":"arena","theme":"polar","size":220},
 {"id":"rooftops","name":"Крыши небоскрёбов","kind":"arena","theme":"skyline","size":220},
 {"id":"factory","name":"Заброшенный завод","kind":"arena","theme":"rust","size":220},
 {"id":"night_dock","name":"Ночной неоновый док","kind":"arena","theme":"neon","size":220},
 {"id":"range","name":"Военный полигон","kind":"arena","theme":"training","size":220},
 {"id":"bunker","name":"Подземный бункер 09","kind":"arena","theme":"bunker","size":220},
 {"id":"oil_rig","name":"Нефтяная платформа","kind":"arena","theme":"storm","size":220},
 {"id":"monastery","name":"Горный монастырь","kind":"arena","theme":"mountain","size":220},
 {"id":"station","name":"Вокзал «Восточный»","kind":"arena","theme":"rail","size":220},
 {"id":"jungle","name":"Тропический комплекс","kind":"arena","theme":"jungle","size":220},
 {"id":"dam","name":"Каньон и Дамба","kind":"arena","theme":"hydro","size":220},
 {"id":"cyber_lab","name":"Кибер-лаборатория","kind":"arena","theme":"cyber","size":220},
 {"id":"old_town","name":"Старый город","kind":"arena","theme":"european","size":220},
 {"id":"airport","name":"Аэропорт «Север»","kind":"arena","theme":"airport","size":220},
 {"id":"chemical","name":"Химкомбинат","kind":"arena","theme":"chemical","size":220},
 {"id":"stadium","name":"Олимпийский стадион","kind":"arena","theme":"stadium","size":220},
 {"id":"sawmill","name":"Лесопилка в тайге","kind":"arena","theme":"taiga","size":220},
 {"id":"citadel","name":"Цитадель на скале","kind":"arena","theme":"fortress","size":220}
]
static func all_maps() -> Array[Dictionary]:
    return MAPS.duplicate(true)
static func get_map(map_id: String) -> Dictionary:
    for item in MAPS:
        if item.id == map_id: return item.duplicate(true)
    return MAPS[0].duplicate(true)
static func is_valid_map(map_id: String) -> bool:
    return get_map(map_id).id == map_id
