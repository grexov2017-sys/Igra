extends Node
class_name BlackTideMasterySystem
signal points_changed(points: int)
signal perk_upgraded(perk_id: String, level: int)
const SAVE_PATH := "user://black_tide_mastery.json"
const PERKS := [
{"id":"caliber","tab":"АТАКА","name":"Калибр: автоматы","desc":"+2%..+10% урона автоматов","kind":"assault_damage","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"piercing","tab":"АТАКА","name":"Бронебойные","desc":"+3%..+15% пробития брони","kind":"armor_penetration","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"shrapnel","tab":"АТАКА","name":"Осколки","desc":"+4%..+20% урона гранат и C4","kind":"explosive_damage","values":[0.04,0.08,0.12,0.16,0.20]},
{"id":"close_combat","tab":"АТАКА","name":"Ближний бой","desc":"+2%..+10% урона ПП и дробовиков","kind":"close_damage","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"lmg_caliber","tab":"АТАКА","name":"Тяжёлый импульс","desc":"+2%..+10% урона пулемётов","kind":"lmg_damage","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"sidearm","tab":"АТАКА","name":"Резервный калибр","desc":"+2%..+10% урона пистолетов","kind":"sidearm_damage","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"critical","tab":"АТАКА","name":"Критический шанс","desc":"+1%..+5% критического шанса","kind":"critical_chance","values":[0.01,0.02,0.03,0.04,0.05]},
{"id":"finisher","tab":"АТАКА","name":"Добивание","desc":"+2%..+10% урона по ослабленной цели","kind":"finisher","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"sniper_reload","tab":"УСИЛЕНИЕ","name":"Ловкость: снайперка","desc":"+3%..+15% скорости перезарядки снайперок","kind":"sniper_reload","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"quick_hands","tab":"УСИЛЕНИЕ","name":"Быстрые руки","desc":"+3%..+15% перезарядки автоматов и ПП","kind":"rifle_reload","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"magazine","tab":"УСИЛЕНИЕ","name":"Магазин+","desc":"+10%..+25% боезапаса","kind":"ammo_capacity","values":[0.10,0.14,0.17,0.21,0.25]},
{"id":"swap","tab":"УСИЛЕНИЕ","name":"Смена оружия","desc":"+3%..+15% скорости смены оружия","kind":"swap_speed","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"stamina","tab":"УСИЛЕНИЕ","name":"Выносливость","desc":"+2%..+10% восстановления выносливости","kind":"stamina","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"grenade_ready","tab":"УСИЛЕНИЕ","name":"Готов к броску","desc":"+3%..+15% скорости подготовки гранат","kind":"grenade_ready","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"field_medic","tab":"УСИЛЕНИЕ","name":"Полевой медик","desc":"+3%..+15% скорости использования предметов","kind":"use_speed","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"reserve","tab":"УСИЛЕНИЕ","name":"Запасливый","desc":"+2%..+10% резервного боезапаса","kind":"reserve_ammo","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"toughness","tab":"ЗДОРОВЬЕ","name":"Закалка","desc":"+5..+25 максимального HP","kind":"max_hp","values":[5,10,15,20,25]},
{"id":"regen","tab":"ЗДОРОВЬЕ","name":"Регенерация","desc":"Восстановление HP вне боя","kind":"regeneration","values":[1,2,3,4,5]},
{"id":"sprinter","tab":"ЗДОРОВЬЕ","name":"Спринтер","desc":"+2%..+10% скорости бега","kind":"run_speed","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"stamina_pool","tab":"ЗДОРОВЬЕ","name":"Запас сил","desc":"+5%..+25% запаса выносливости","kind":"stamina_pool","values":[0.05,0.10,0.15,0.20,0.25]},
{"id":"medkit","tab":"ЗДОРОВЬЕ","name":"Перевязка","desc":"+2..+10 HP от аптечки","kind":"medkit","values":[2,4,6,8,10]},
{"id":"adrenaline","tab":"ЗДОРОВЬЕ","name":"Адреналин","desc":"+2%..+10% скорости после урона","kind":"adrenaline","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"healing","tab":"ЗДОРОВЬЕ","name":"Жизненная сила","desc":"+2%..+10% эффективности лечения","kind":"healing","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"recovery","tab":"ЗДОРОВЬЕ","name":"Восстановление","desc":"+2%..+10% восстановления","kind":"recovery","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"stabilization","tab":"МЕТКОСТЬ","name":"Стабилизация","desc":"−3%..−15% отдачи","kind":"recoil","values":[0.03,0.06,0.09,0.12,0.15]},
{"id":"sniper_grip","tab":"МЕТКОСТЬ","name":"Снайперский хват","desc":"−4%..−20% разброса от бедра","kind":"hip_spread","values":[0.04,0.08,0.12,0.16,0.20]},
{"id":"breath","tab":"МЕТКОСТЬ","name":"Дыхание","desc":"+25% времени задержки дыхания","kind":"breath","values":[0.25,0.25,0.25,0.25,0.25]},
{"id":"moving_accuracy","tab":"МЕТКОСТЬ","name":"Уверенная рука","desc":"+2%..+10% точности при движении","kind":"moving_accuracy","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"ads_accuracy","tab":"МЕТКОСТЬ","name":"Фокус","desc":"+2%..+10% точности в прицеле","kind":"ads_accuracy","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"headshot","tab":"МЕТКОСТЬ","name":"Меткий стрелок","desc":"+2%..+10% урона в голову","kind":"headshot","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"tracking","tab":"МЕТКОСТЬ","name":"Сопровождение","desc":"+2%..+10% контроля цели","kind":"tracking","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"range","tab":"МЕТКОСТЬ","name":"Дальняя дистанция","desc":"+2%..+10% точности вдали","kind":"range_accuracy","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"kevlar","tab":"ЗАЩИТА","name":"Кевлар","desc":"+5..+25 максимальной брони","kind":"max_armor","values":[5,10,15,20,25]},
{"id":"engineer","tab":"ЗАЩИТА","name":"Сапёр","desc":"−5%..−25% урона от взрывов","kind":"explosive_resist","values":[0.05,0.10,0.15,0.20,0.25]},
{"id":"helmet","tab":"ЗАЩИТА","name":"Шлем+","desc":"−4%..−20% урона в голову","kind":"head_resist","values":[0.04,0.08,0.12,0.16,0.20]},
{"id":"armor_regen","tab":"ЗАЩИТА","name":"Ремонт брони","desc":"+2%..+10% восстановления брони","kind":"armor_regen","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"blast_radius","tab":"ЗАЩИТА","name":"Гаситель волны","desc":"−2%..−10% радиуса взрыва","kind":"blast_radius","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"resilience","tab":"ЗАЩИТА","name":"Стойкость","desc":"−2%..−10% входящего урона","kind":"damage_resist","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"shielding","tab":"ЗАЩИТА","name":"Щит","desc":"+2%..+10% эффективности брони","kind":"armor_efficiency","values":[0.02,0.04,0.06,0.08,0.10]},
{"id":"last_stand","tab":"ЗАЩИТА","name":"Последний рубеж","desc":"+2%..+10% защиты при низком HP","kind":"last_stand","values":[0.02,0.04,0.06,0.08,0.10]}
]
var points: int = 10
var levels: Dictionary = {}
func _ready() -> void:
    _load()
func get_perks(tab: String) -> Array[Dictionary]:
    var out: Array[Dictionary] = []
    for perk in PERKS:
        if str(perk.tab) == tab:
            var item: Dictionary = perk.duplicate(true)
            item["level"] = int(levels.get(str(item.id), 0))
            out.append(item)
    return out
func upgrade(perk_id: String) -> bool:
    for perk in PERKS:
        if str(perk.id) == perk_id:
            var current: int = int(levels.get(perk_id, 0))
            var cost: int = current + 1
            if current >= 5 or points < cost: return false
            points -= cost
            levels[perk_id] = current + 1
            _save()
            points_changed.emit(points)
            perk_upgraded.emit(perk_id, current + 1)
            return true
    return false
func get_modifier(kind: String) -> float:
    for perk in PERKS:
        if str(perk.kind) == kind:
            var level: int = int(levels.get(str(perk.id), 0))
            if level > 0: return float(perk.values[level - 1])
    return 0.0
func add_points(amount: int) -> void:
    points = maxi(0, points + amount)
    _save()
    points_changed.emit(points)
func _load() -> void:
    if not FileAccess.file_exists(SAVE_PATH): _save(); return
    var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
    if file == null: return
    var data: Variant = JSON.parse_string(file.get_as_text())
    if data is Dictionary:
        points = maxi(0, int(data.get("points", points)))
        levels = data.get("levels", {}).duplicate(true)
func _save() -> void:
    var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
    if file: file.store_string(JSON.stringify({"points":points,"levels":levels}))
