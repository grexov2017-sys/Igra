extends Node
signal mastery_changed(points: int)
const TABS = {
    "АТАКА":[["assault_damage","Калибр: Автоматы",0.02],["armor_pen","Бронебойные",0.03],["explosive_damage","Осколки",0.04],["sidearm_damage","Пистолетный калибр",0.02],["melee_damage","Сильный удар",0.04],["killstreak_power","Поддержка огня",0.03],["objective_bonus","Тактический захват",0.02],["finisher_xp","Боевой опыт",0.03]],
    "УСИЛЕНИЕ":[["sniper_reload","Ловкость: Снайперка",0.03],["rifle_reload","Быстрые руки",0.03],["ammo_capacity","Магазин+",0.10],["swap_speed","Смена оружия",0.03],["sprint_duration","Выносливость",0.04],["vehicle_speed","Механик",0.02],["grenade_ready","Быстрый бросок",0.03],["pickup_bonus","Снабжение",0.03]],
    "ЗДОРОВЬЕ":[["max_hp","Закалка",5.0],["regeneration","Регенерация",0.2],["run_speed","Спринтер",0.02],["revive_speed","Первая помощь",0.04],["heal_bonus","Медик",0.03],["fall_resist","Приземление",0.05],["stamina","Запас сил",0.04],["respawn_bonus","Возвращение",0.02]],
    "МЕТКОСТЬ":[["recoil","Стабилизация",0.03],["hip_spread","Снайперский хват",0.04],["breath_time","Дыхание",0.25],["ads_speed","Быстрый прицел",0.03],["aim_sway","Контроль колебаний",0.04],["headshot","Точный выстрел",0.02],["range_bonus","Дальняя дистанция",0.03],["tracking","Сопровождение цели",0.03]],
    "ЗАЩИТА":[["max_armor","Арамидная защита",5.0],["damage_resist","Сапёр",0.05],["head_resist","Шлем+",0.04],["blast_resist","Противовзрыв",0.05],["flash_resist","Антиблик",0.05],["smoke_resist","Фильтр",0.05],["armor_regen","Бронепластины",0.03],["cover_bonus","Укрытие",0.03]]
}
var points := 0
var levels: Dictionary = {}
const SAVE_PATH="user://black_tide_mastery.cfg"
func _ready() -> void: _load()
func add_points(amount: int) -> void:
    points=maxi(0,points+amount)
    mastery_changed.emit(points)
    _save()
func upgrade(tab: String, index: int) -> bool:
    if not TABS.has(tab) or index<0 or index>=TABS[tab].size(): return false
    var key=str(TABS[tab][index][0])
    var level=int(levels.get(key,0))
    if level>=5 or points<level+1: return false
    points-=level+1
    levels[key]=level+1
    mastery_changed.emit(points)
    _save()
    return true
func get_modifier(key: String) -> float:
    var tab_data: Array=[]
    for tab in TABS:
        for perk in TABS[tab]:
            if str(perk[0])==key:
                return float(perk[2])*int(levels.get(key,0))
    return 0.0
func get_level(key: String) -> int: return int(levels.get(key,0))
func _save() -> void:
    var c=ConfigFile.new()
    c.set_value("mastery","points",points)
    c.set_value("mastery","levels",levels)
    c.save(SAVE_PATH)
func _load() -> void:
    var c=ConfigFile.new()
    if c.load(SAVE_PATH)==OK:
        points=int(c.get_value("mastery","points",0))
        levels=c.get_value("mastery","levels",{})
