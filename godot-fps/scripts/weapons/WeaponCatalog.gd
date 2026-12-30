extends RefCounted
class_name BlackTideWeaponCatalog

const GROUPS := {
    "assault": ["AR-17 «Вектор»","MK-55 «Шторм»","VX-9 «Молот»","TR-21 «Буря»","AK-109 «Гранит»","SC-16 «Кобра»","CR-7 «Фантом»","HX-4 «Титан»","AN-94M «Импульс»","G36-T «Кварц»","AUG-X «Сфера»","FAL-20 «Гроза»","M4-CQB «Вихрь»","SG-553 «Беркут»","ACR-8 «Спарта»","CZ-805 «Волк»","HK-417 «Монолит»","QB-95 «Дракон»","AS-V «Тень»","XT-99 «Абсолют»"],
    "smg": ["SMG-9 «Оса»","MP-45 «Вихрь»","KR-10 «Шершень»","PDW-7 «Стриж»","UZ-2 «Искра»","P90-X «Рой»","UMP-40 «Таран»","MPX-9 «Игла»","PP-19 «Буран»","MAC-11 «Молния»","EVO-3 «Скорпион»","MP7-A2 «Коготь»","TMP-9 «Шёпот»","CX4 «Рысь»","SR-2M «Вереск»","Bizon-K «Зубр»","Fennec-V «Лиса»","MX4 «Стилет»","QCW-05 «Тайфун»","Z-9 «Фантом»"],
    "lmg": ["MG-240 «Ураган»","RPK-74M «Бастион»","LMG-60 «Монолит»","LSW-8 «Вулкан»","PKP-M «Печенег-Т»","M249-S «Гром»","NEGEV-7 «Лавина»","HK-21 «Крепость»","QJY-88 «Дракон»","MG-4 «Шквал»","ULTIMAX-100 «Стена»","M60-E6 «Титан»","RPD-M «Молот»","MG-36 «Град»","STONER-96 «Атлант»","KAC-AMG «Легион»","PKM-Z «Зенит»","BREN-L4 «Клин»","TYPE-95L «Смерч»","VULCAN-X «Омега»"],
    "shotgun": ["SG-12 «Гром»","M870 «Таран»","SP-15 «Каратель»","DB-2 «Обрез»","AA-12 «Шторм»","SAIGA-12K «Медведь»","BENELLI-M4 «Ястреб»","KSG-12 «Дуплет»","STRIKER-12 «Барабан»","ORIGIN-12 «Вихрь»","USAS-12 «Молот»","M1014 «Клык»","VEPR-12 «Кабан»","TOZ-34T «Охотник»","DP-12 «Двойной удар»","MAG-7 «Кулак»","JACKHAMMER-X «Дробилка»","NOVA-PUMP «Вспышка»","R870-BREACH «Взломщик»","HELLHOUND-12 «Цербер»"],
    "sniper": ["SR-50 «Сокол»","AW-338 «Призрак»","SVD-M «Беркут»","M200 «Горизонт»","BAR-99 «Калибр»","SV-98T «Тайга»","M24-SWS «Стрела»","PSG-1 «Точность»","DSR-50 «Кувалда»","VSS-K «Выхлоп»","AS50 «Громовержец»","L115A3 «Ледник»","TRG-42 «Север»","M110-SASS «Кобра»","KAR-98T «Ветеран»","ORIS-T5000 «Сибирь»","NTW-20 «Антиматерия»","SCOUT-X «Следопыт»","HDR-50 «Зенит»","RAIL-SR «Импульс»"],
    "sidearm_melee": ["PX-9","DE-50 «Ястреб»","B93 «Тень»","G18-AUTO «Оса»","USP-T «Шёпот»","M1911-X «Классика»","P226 «Страж»","REVOLVER-44 «Магнум»","FIVE-SEVEN «Игла»","PL-15 «Лебедь»","Тактический нож «Кромка»","Клинок «Кунай»","Катана «Самурай»","Керамбит «Коготь»","Нож-бабочка «Мираж»","Томагавк «Викинг»","Мачете «Джунгли»","Стилет «Жало»","Тактический топор «Прорыв»","Энерго-клинок «Вектор»"]
}
static func all() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for category in GROUPS:
        for i in range(20):
            var name: String = GROUPS[category][i]
            var seed: int = abs(hash(name))
            var damage := 22 + posmod(seed, 39)
            var rpm := 480 + posmod(seed >> 3, 521)
            var accuracy := 55 + posmod(seed >> 7, 45)
            var mobility := 45 + posmod(seed >> 11, 51)
            var recoil := 18 + posmod(seed >> 15, 73)
            var magazine := 0 if category == "sidearm_melee" and i >= 10 else 7 + posmod(seed >> 19, 54)
            if category == "sniper": damage = 78 + posmod(seed, 43)
            if category == "shotgun": damage = 72 + posmod(seed, 53)
            if category == "lmg": magazine = 55 + posmod(seed, 66)
            if category == "sidearm_melee" and i >= 10: damage = 88 + posmod(seed, 45)
            var rarity := ["Обычное","Редкое","Эпическое","Легендарное","Мифическое"][posmod(seed,5)]
            result.append({"id":_slug(category,i,name),"name":name,"category":category,"damage":damage,"rpm":rpm,"accuracy":accuracy,"mobility":mobility,"recoil":recoil,"magazine":magazine,"rarity":rarity})
    return result
static func _slug(category: String,index: int,_name: String) -> String:
    return category + "_" + str(index+1).pad_zeros(2)
static func categories() -> Array[String]:
    return ["assault","smg","lmg","shotgun","sniper","sidearm_melee"]
static func get_weapon(weapon_id: String) -> Dictionary:
    for item in all():
        if str(item.id) == weapon_id: return item
    return {}
static func count_by_category(category: String) -> int:
    return 20 if GROUPS.has(category) else 0
