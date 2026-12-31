extends RefCounted
class_name BlackTideArmorCatalog

const VESTS := [
    {"id":"vest_01","name":"BT-V01 «Лёгкий»","class":"light"},
    {"id":"vest_02","name":"BT-V02 «Разведчик»","class":"recon"},
    {"id":"vest_03","name":"BT-V03 «Штурм»","class":"assault"},
    {"id":"vest_04","name":"BT-V04 «Бастион»","class":"heavy"},
    {"id":"vest_05","name":"BT-V05 «Медик»","class":"support"},
    {"id":"vest_06","name":"BT-V06 «Сапёр»","class":"engineer"},
    {"id":"vest_07","name":"BT-V07 «Снайпер»","class":"marksman"},
    {"id":"vest_08","name":"BT-V08 «Экзопанцирь»","class":"elite"}
]

static func all() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for item in VESTS:
        var seed := absi(hash(str(item.id)))
        result.append({"id":str(item.id),"name":str(item.name),"class":str(item["class"]),"rarity":["Обычное","Редкое","Эпическое","Легендарное"][posmod(seed,4)]})
    return result
