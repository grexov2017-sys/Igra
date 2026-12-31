extends RefCounted
class_name BlackTideItemProgression

const MAX_LEVEL := 7
const ARCHETYPES := ["precision","bulwark","vitality","recovery","status","mobility","hybrid"]

static func archetype(item_id: String, category: String) -> String:
    var id := item_id.to_lower()
    if category == "weapon":
        if id.contains("sr") or id.contains("sniper"): return "precision"
        if id.contains("sg") or id.contains("mg"): return "bulwark"
        if id.contains("smg") or id.contains("bl"): return "mobility"
    elif category == "mask":
        if id.contains("visor") or id.contains("шлем"): return "precision"
        if id.contains("resp") or id.contains("маск"): return "bulwark"
    elif category == "glove":
        if id.contains("снайпер") or id.contains("точность"): return "precision"
        if id.contains("сапёр") or id.contains("кевлар"): return "bulwark"
    var seed := absi(hash(item_id + "|" + category))
    return ARCHETYPES[posmod(seed, ARCHETYPES.size())]

static func profile(item_id: String, category: String, level: int = 1) -> Dictionary:
    var safe_level := clampi(level,1,MAX_LEVEL)
    var seed := absi(hash(item_id + "|" + category))
    var role := archetype(item_id,category)
    var rank := safe_level - 1
    var stats := {"accuracy_pct":0.0,"damage_pct":0.0,"defense_pct":0.0,"max_hp_pct":0.0,"regen_hp_per_sec":0.0,"first_wound_restore_pct":0.0,"reload_pct":0.0,"mobility_pct":0.0,"recoil_pct":0.0,"status_damage":0.0,"status_duration":0.0,"status_radius":0.0,"duration_pct":0.0,"tradeoff_accuracy_pct":0.0,"tradeoff_defense_pct":0.0,"tradeoff_mobility_pct":0.0}
    var signature := str(["precision","bulwark","vitality","recovery","status","mobility","hybrid"][posmod(seed >> 4,7)])
    if role == "precision":
        stats.accuracy_pct = 1.2 + float(posmod(seed,8))*0.12
        stats.damage_pct = 0.35 + float(posmod(seed >> 2,5))*0.08
        stats.recoil_pct = 1.0 + float(posmod(seed >> 3,7))*0.15
        stats.tradeoff_defense_pct = 0.35
    elif role == "bulwark":
        stats.defense_pct = 1.3 + float(posmod(seed,8))*0.12
        stats.max_hp_pct = 0.35 + float(posmod(seed >> 3,5))*0.08
        stats.tradeoff_mobility_pct = 0.45
    elif role == "vitality":
        stats.max_hp_pct = 1.0 + float(posmod(seed,7))*0.15
        stats.defense_pct = 0.45
        stats.tradeoff_accuracy_pct = 0.25
    elif role == "recovery":
        stats.regen_hp_per_sec = 0.12 + float(posmod(seed,6))*0.025
        stats.first_wound_restore_pct = 1.5 + float(posmod(seed >> 3,6))*0.2
        stats.tradeoff_defense_pct = 0.25
    elif role == "status":
        stats.status_damage = 1.4 + float(posmod(seed,8))*0.18
        stats.status_duration = 0.45 + float(posmod(seed >> 3,6))*0.12
        stats.status_radius = 0.1 + float(posmod(seed >> 6,5))*0.04
        stats.tradeoff_mobility_pct = 0.25
    elif role == "mobility":
        stats.mobility_pct = 1.1 + float(posmod(seed,8))*0.14
        stats.damage_pct = 0.25 + float(posmod(seed >> 2,5))*0.07
        stats.reload_pct = 0.6 + float(posmod(seed >> 3,6))*0.12
        stats.tradeoff_defense_pct = 0.3
    else:
        stats.accuracy_pct = 0.45
        stats.damage_pct = 0.3
        stats.defense_pct = 0.45
        stats.max_hp_pct = 0.35
        stats.reload_pct = 0.35
        stats.tradeoff_mobility_pct = 0.15
    for key in ["accuracy_pct","damage_pct","defense_pct","max_hp_pct","regen_hp_per_sec","first_wound_restore_pct","reload_pct","mobility_pct","recoil_pct","status_damage","status_duration","status_radius"]:
        stats[key] = snappedf(float(stats[key]) * float(rank),0.01)
    for key in ["tradeoff_accuracy_pct","tradeoff_defense_pct","tradeoff_mobility_pct"]:
        stats[key] = snappedf(float(stats[key]) * float(rank),0.01)
    if category == "killstreak":
        stats.damage_pct = (0.55+float(posmod(seed,7))*0.1)*float(rank)
        stats.status_damage = (0.2+float(posmod(seed >> 4,6))*0.05)*float(rank)
        stats.status_duration = (0.25+float(posmod(seed >> 8,5))*0.05)*float(rank)
        stats.duration_pct = (1.5+float(posmod(seed >> 12,6))*0.4)*float(rank)
    elif category == "grenade":
        stats.damage_pct = (0.7+float(posmod(seed,8))*0.15)*float(rank)
        stats.duration_pct = (1.2+float(posmod(seed >> 4,7))*0.35)*float(rank)
        stats.status_radius = (0.08+float(posmod(seed >> 8,5))*0.025)*float(rank)
    var effect_kind := "damage_over_time" if category in ["weapon","killstreak","grenade"] else str({"precision":"aim_focus","bulwark":"barrier","vitality":"vitality","recovery":"regeneration","status":"damage_over_time","mobility":"adrenaline","hybrid":"tactical_rhythm"}.get(role,"tactical_rhythm"))
    var effect_name: String = ["Метка цели","Импульс брони","Адреналиновый откат","Регенеративный контур","Термальный ожог","Лёгкий шаг","Тактическая синергия"][posmod(seed >> 7,7)]
    var effect_duration := 3.0 + float(posmod(seed >> 10,7))*0.5 + float(rank)*0.25
    var effect_damage := 10.0 + float(posmod(seed >> 13,7))*5.0 + float(rank)*1.5
    return {"item_id":item_id,"category":category,"level":safe_level,"max_level":MAX_LEVEL,"archetype":role,"signature":signature,"stats":stats,"effect":{"id":"item_proc_%d" % posmod(seed,99991),"name":effect_name,"kind":effect_kind,"duration_sec":snappedf(effect_duration,0.1),"damage_total":snappedf(minf(40.0,effect_damage),0.1),"tick_interval_sec":1.0,"trigger_chance_pct":clampf(8.0+rank*2.0+float(posmod(seed >> 16,9)),0.0,30.0)},"upgrade_cost":upgrade_cost(safe_level)}

static func upgrade_cost(current_level: int) -> int:
    var next_level := clampi(current_level + 1,2,MAX_LEVEL)
    return 100 * next_level * next_level

static func can_upgrade(level: int) -> bool:
    return level >= 1 and level < MAX_LEVEL

static func level_label(level: int) -> String:
    return "УРОВЕНЬ %d / %d" % [clampi(level,1,MAX_LEVEL),MAX_LEVEL]
