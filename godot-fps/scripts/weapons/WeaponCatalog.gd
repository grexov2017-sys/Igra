extends RefCounted
class_name BlackTideWeaponCatalog

const GROUPS := {
    "assault": ["Вектор","Шторм","Молот","Буря","Гранит","Кобра","Фантом","Титан","Импульс","Кварц","Сфера","Гроза","Вихрь","Беркут","Спарта","Волк","Монолит","Дракон","Тень","Абсолют"],
    "smg": ["Оса","Вихрь","Шершень","Стриж","Искра","Рой","Таран","Игла","Буран","Молния","Скорпион","Коготь","Шёпот","Рысь","Вереск","Зубр","Лиса","Стилет","Тайфун","Фантом"],
    "lmg": ["Ураган","Бастион","Монолит","Вулкан","Печенег-Т","Гром","Лавина","Крепость","Дракон","Шквал","Стена","Титан","Молот","Град","Атлант","Легион","Зенит","Клин","Смерч","Омега"],
    "shotgun": ["Гром","Таран","Каратель","Обрез","Шторм","Медведь","Ястреб","Дуплет","Барабан","Вихрь","Молот","Клык","Кабан","Охотник","Двойной удар","Кулак","Дробилка","Вспышка","Взломщик","Цербер"],
    "sniper": ["Сокол","Призрак","Беркут","Горизонт","Калибр","Тайга","Стрела","Точность","Кувалда","Выхлоп","Громовержец","Ледник","Север","Кобра","Ветеран","Сибирь","Антиматерия","Следопыт","Зенит","Импульс"],
    "sidearm_melee": ["Ястреб","Тень","Оса","Шёпот","Классик","Страж","Магнум","Игла","Лебедь","Скат","Кромка","Кунай","Самурай","Коготь","Мираж","Викинг","Джунгли","Жало","Прорыв","Вектор"]
}
const PREFIX := {"assault":"BT-AR","smg":"BT-SMG","lmg":"BT-MG","shotgun":"BT-SG","sniper":"BT-SR","sidearm_melee":"BT-PT"}

static func all() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for category in GROUPS:
        for i in range(20):
            var name: String = str(GROUPS[category][i])
            var seed: int = absi(hash(category + ":" + str(i)))
            var code: String = str(PREFIX[category]) + str(i + 1).pad_zeros(2)
            var display_name: String = code + " «" + name + "»"
            var damage: int = 22 + posmod(seed, 39)
            var rpm: int = 480 + posmod(seed >> 3, 521)
            var accuracy: int = 55 + posmod(seed >> 7, 45)
            var mobility: int = 45 + posmod(seed >> 11, 51)
            var recoil: int = 18 + posmod(seed >> 15, 73)
            var magazine: int = 7 + posmod(seed >> 19, 54)
            var weapon_class: String = category
            if category == "sniper":
                damage = 78 + posmod(seed, 43)
            elif category == "shotgun":
                damage = 72 + posmod(seed, 53)
            elif category == "lmg":
                magazine = 55 + posmod(seed, 66)
            elif category == "sidearm_melee":
                if i >= 10:
                    weapon_class = "melee"
                    damage = 88 + posmod(seed, 45)
                    magazine = 0
                else:
                    weapon_class = "sidearm"
                    damage = 28 + posmod(seed, 27)
                    magazine = 10 + posmod(seed, 16)
            var rarities: Array[String] = ["Обычное","Редкое","Эпическое","Легендарное","Мифическое"]
            var rarity: String = rarities[posmod(seed, 5)]
            result.append({"id":code.to_lower().replace("-","_"),"code":code,"name":display_name,"category":category,"weapon_class":weapon_class,"damage":damage,"rpm":rpm,"accuracy":accuracy,"mobility":mobility,"recoil":recoil,"magazine":magazine,"rarity":rarity})
    return result

static func categories() -> Array[String]:
    return ["assault","smg","lmg","shotgun","sniper","sidearm_melee"]

static func get_weapon(weapon_id: String) -> Dictionary:
    for item in all():
        if str(item.id) == weapon_id or str(item.code) == weapon_id:
            return item
    return {}

static func count_by_category(category: String) -> int:
    return 20 if GROUPS.has(category) else 0
