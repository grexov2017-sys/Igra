extends RefCounted
class_name BlackTideLocalization
static var language: String = "ru"
const TEXT := {
    "ru": {"◀":"◀","▲":"▲","СТОП":"СТОП","ОГОНЬ":"ОГОНЬ","ADS":"ADS","RELOAD":"ПЕРЕЗАРЯДКА","SNIPER":"СНАЙПЕР","JUMP":"ПРЫЖОК","CROUCH":"ПРИСЕСТЬ","BOMB A/B":"ТОЧКА A/B","PLANT / DEFUSE":"УСТАНОВИТЬ / ОБЕЗВРЕДИТЬ","СЕСТЬ / ВЫЙТИ":"СЕСТЬ / ВЫЙТИ","GPS":"КАРТА","RU/EN":"ЯЗЫК","CASE":"КЕЙС","ARSENAL":"АРСЕНАЛ","GRENADE":"ГРАНАТА","C4":"ДЕТОНАТОР","⚙":"⚙","BLACK TIDE  /  НАСТРОЙКИ":"BLACK TIDE / НАСТРОЙКИ","УПРАВЛЕНИЕ":"УПРАВЛЕНИЕ","МЕДИА":"МЕДИА","ЯЗЫК":"ЯЗЫК","УЧЕТНАЯ ЗАПИСЬ":"УЧЁТНАЯ ЗАПИСЬ","ПО УМОЛЧАНИЮ":"ПО УМОЛЧАНИЮ","КАСТОМИЗАЦИЯ УПРАВЛЕНИЯ":"КАСТОМИЗАЦИЯ УПРАВЛЕНИЯ","КАСТОМИЗАЦИЯ ПРИЦЕЛА":"КАСТОМИЗАЦИЯ ПРИЦЕЛА"},
    "en": {"СТОП":"STOP","ОГОНЬ":"FIRE","ПЕРЕЗАРЯДКА":"RELOAD","ПРЫЖОК":"JUMP","ПРИСЕСТЬ":"CROUCH","ТОЧКА A/B":"SITE A/B","УСТАНОВИТЬ / ОБЕЗВРЕДИТЬ":"PLANT / DEFUSE","СЕСТЬ / ВЫЙТИ":"ENTER / EXIT","КАРТА":"MAP","ЯЗЫК":"LANGUAGE","КЕЙС":"CASE","АРСЕНАЛ":"ARSENAL","ГРАНАТА":"GRENADE","ДЕТОНАТОР":"DETONATOR","BLACK TIDE / НАСТРОЙКИ":"BLACK TIDE / SETTINGS","УПРАВЛЕНИЕ":"CONTROLS","МЕДИА":"MEDIA","УЧЁТНАЯ ЗАПИСЬ":"ACCOUNT","ПО УМОЛЧАНИЮ":"DEFAULTS","КАСТОМИЗАЦИЯ УПРАВЛЕНИЯ":"CUSTOMIZE HUD","КАСТОМИЗАЦИЯ ПРИЦЕЛА":"CUSTOMIZE CROSSHAIR"}
}
static func set_language(value: String) -> void:
    language = "en" if value == "en" else "ru"
static func translate(value: String) -> String:
    var dictionary: Dictionary = TEXT.get(language, TEXT["ru"])
    return str(dictionary.get(value, value))
