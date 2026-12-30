extends RefCounted
class_name BlackTideWeaponCatalog
const WEAPONS: Array[Dictionary] = [
    {"id":"ar17","name":"AR-17 «Вектор»","category":"assault","damage":28,"rpm":720,"accuracy":76,"mobility":72,"magazine":30},
    {"id":"mk55","name":"MK-55 «Шторм»","category":"assault","damage":31,"rpm":680,"accuracy":79,"mobility":68,"magazine":30},
    {"id":"vx9","name":"VX-9 «Молот»","category":"assault","damage":34,"rpm":610,"accuracy":70,"mobility":64,"magazine":28},
    {"id":"tr21","name":"TR-21 «Буря»","category":"assault","damage":27,"rpm":790,"accuracy":73,"mobility":76,"magazine":32},
    {"id":"ak109","name":"AK-109 «Гранит»","category":"assault","damage":35,"rpm":600,"accuracy":66,"mobility":62,"magazine":30},
    {"id":"sc16","name":"SC-16 «Кобра»","category":"assault","damage":29,"rpm":750,"accuracy":81,"mobility":74,"magazine":30},
    {"id":"cr7","name":"CR-7 «Фантом»","category":"assault","damage":30,"rpm":700,"accuracy":84,"mobility":70,"magazine":30},
    {"id":"hx4","name":"HX-4 «Титан»","category":"assault","damage":38,"rpm":540,"accuracy":68,"mobility":55,"magazine":25},
    {"id":"smg9","name":"SMG-9 «Оса»","category":"smg","damage":22,"rpm":900,"accuracy":65,"mobility":90,"magazine":32},
    {"id":"mp45","name":"MP-45 «Вихрь»","category":"smg","damage":24,"rpm":820,"accuracy":70,"mobility":86,"magazine":30},
    {"id":"kr10","name":"KR-10 «Шершень»","category":"smg","damage":25,"rpm":780,"accuracy":72,"mobility":88,"magazine":28},
    {"id":"pdw7","name":"PDW-7 «Стриж»","category":"smg","damage":20,"rpm":980,"accuracy":62,"mobility":94,"magazine":36},
    {"id":"uz2","name":"UZ-2 «Искра»","category":"smg","damage":26,"rpm":740,"accuracy":68,"mobility":84,"magazine":30},
    {"id":"mg240","name":"MG-240 «Ураган»","category":"lmg","damage":33,"rpm":650,"accuracy":65,"mobility":42,"magazine":75},
    {"id":"rpk74m","name":"RPK-74M «Бастион»","category":"lmg","damage":32,"rpm":620,"accuracy":72,"mobility":50,"magazine":60},
    {"id":"lmg60","name":"LMG-60 «Монолит»","category":"lmg","damage":36,"rpm":560,"accuracy":70,"mobility":38,"magazine":80},
    {"id":"lsw8","name":"LSW-8 «Вулкан»","category":"lmg","damage":29,"rpm":820,"accuracy":61,"mobility":45,"magazine":65},
    {"id":"sg12","name":"SG-12 «Гром»","category":"shotgun","damage":90,"rpm":90,"accuracy":45,"mobility":68,"magazine":8},
    {"id":"m870","name":"M870 «Таран»","category":"shotgun","damage":96,"rpm":75,"accuracy":42,"mobility":64,"magazine":7},
    {"id":"sp15","name":"SP-15 «Каратель»","category":"shotgun","damage":82,"rpm":130,"accuracy":48,"mobility":70,"magazine":10},
    {"id":"db2","name":"DB-2 «Обрез»","category":"shotgun","damage":120,"rpm":55,"accuracy":35,"mobility":76,"magazine":2},
    {"id":"sr50","name":"SR-50 «Сокол»","category":"sniper","damage":95,"rpm":42,"accuracy":96,"mobility":38,"magazine":5},
    {"id":"aw338","name":"AW-338 «Призрак»","category":"sniper","damage":100,"rpm":38,"accuracy":98,"mobility":34,"magazine":5},
    {"id":"svdm","name":"SVD-M «Беркут»","category":"sniper","damage":78,"rpm":110,"accuracy":88,"mobility":48,"magazine":10},
    {"id":"m200","name":"M200 «Горизонт»","category":"sniper","damage":110,"rpm":32,"accuracy":99,"mobility":30,"magazine":5},
    {"id":"bar99","name":"BAR-99 «Калибр»","category":"sniper","damage":92,"rpm":50,"accuracy":94,"mobility":40,"magazine":7},
    {"id":"px9","name":"PX-9","category":"pistol","damage":24,"rpm":420,"accuracy":72,"mobility":96,"magazine":15},
    {"id":"de50","name":"DE-50 «Ястреб»","category":"pistol","damage":58,"rpm":180,"accuracy":80,"mobility":78,"magazine":7},
    {"id":"b93","name":"B93 «Тень»","category":"pistol","damage":28,"rpm":600,"accuracy":68,"mobility":88,"magazine":18},
    {"id":"m9knife","name":"Тактический нож M9","category":"melee","damage":100,"rpm":120,"accuracy":100,"mobility":100,"magazine":0},
    {"id":"kunai","name":"Клинок «Кунай»","category":"melee","damage":95,"rpm":135,"accuracy":100,"mobility":100,"magazine":0},
    {"id":"katana","name":"Катана «Самурай»","category":"melee","damage":120,"rpm":80,"accuracy":100,"mobility":90,"magazine":0}
]
static func all() -> Array[Dictionary]:
    return WEAPONS.duplicate(true)
static func categories() -> Array[String]:
    return ["assault","smg","lmg","shotgun","sniper","pistol","melee"]
static func get_weapon(weapon_id: String) -> Dictionary:
    for item in WEAPONS:
        if str(item.id) == weapon_id:
            return item.duplicate(true)
    return {}
