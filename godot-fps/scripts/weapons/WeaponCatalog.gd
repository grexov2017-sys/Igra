extends RefCounted
const GROUPS := {
    "assault": ["Вектор", "Шторм", "Молот", "Буря", "Гранит", "Кобра", "Фантом", "Титан", "Импульс", "Кварц", "Сфера", "Гроза", "Вихрь", "Беркут", "Спарта", "Волк", "Монолит", "Дракон", "Тень", "Абсолют"],
    "smg": ["Оса", "Вихрь", "Шершень", "Стриж", "Искра", "Рой", "Таран", "Игла", "Буран", "Молния", "Скорпион", "Коготь", "Шёпот", "Рысь", "Вереск", "Зубр", "Лиса", "Стилет", "Тайфун", "Призрак"],
    "lmg": ["Ураган", "Бастион", "Монолит", "Вулкан", "Печенег", "Гром", "Лавина", "Крепость", "Дракон", "Шквал", "Стена", "Титан", "Молот", "Град", "Атлант", "Легион", "Зенит", "Клин", "Смерч", "Омега"],
    "shotgun": ["Гром", "Таран", "Каратель", "Обрез", "Шторм", "Медведь", "Ястреб", "Дуплет", "Барабан", "Вихрь", "Молот", "Клык", "Кабан", "Охотник", "Двойной", "Кулак", "Дробилка", "Вспышка", "Взломщик", "Цербер"],
    "sniper": ["Сокол", "Призрак", "Беркут", "Горизонт", "Калибр", "Тайга", "Стрела", "Точность", "Кувалда", "Выхлоп", "Громовержец", "Ледник", "Север", "Кобра", "Ветеран", "Сибирь", "Антиматерия", "Следопыт", "Зенит", "Импульс"],
    "sidearm": ["Ястреб", "Тень", "Оса", "Шёпот", "Классика", "Страж", "Магнум", "Игла", "Лебедь", "Сокол"],
    "blade": ["Кромка", "Кунай", "Самурай", "Коготь", "Мираж", "Викинг", "Джунгли", "Жало", "Прорыв", "Вектор"],
}
static func all() -> Array[Dictionary]:
    var result: Array[Dictionary]=[]
    var categories=["assault","smg","lmg","shotgun","sniper","sidearm","blade"]
    var prefixes={"assault":"BT-AR","smg":"BT-SMG","lmg":"BT-MG","shotgun":"BT-SG","sniper":"BT-SR","sidearm":"BT-PT","blade":"BT-BL"}
    for category in categories:
        for i in range(GROUPS[category].size()):
            var name: String=GROUPS[category][i]
            var seed: int=absi(hash(category+name))
            var damage: int=25+posmod(seed,35)
            if category=="sniper": damage=82+posmod(seed,35)
            if category=="shotgun": damage=70+posmod(seed,45)
            if category=="blade": damage=90+posmod(seed,30)
            var magazine: int=0 if category=="blade" else 10+posmod(seed>>3,45)
            result.append({"id":prefixes[category]+str(i+1).pad_zeros(2),"name":prefixes[category]+str(i+1).pad_zeros(2)+" «"+name+"»","category":category,"damage":damage,"rpm":420+posmod(seed>>5,580),"accuracy":55+posmod(seed>>9,44),"mobility":48+posmod(seed>>13,48),"recoil":18+posmod(seed>>17,72),"magazine":magazine,"rarity":["Обычное","Редкое","Эпическое","Легендарное","Мифическое"][posmod(seed,5)]})
    return result
static func categories() -> Array[String]:
    return ["assault","smg","lmg","shotgun","sniper","sidearm","blade"]
static func get_weapon(weapon_id: String) -> Dictionary:
    for item in all():
        if str(item.id)==weapon_id: return item
    return {}
static func count_by_category(category: String) -> int:
    return GROUPS[category].size() if GROUPS.has(category) else 0
