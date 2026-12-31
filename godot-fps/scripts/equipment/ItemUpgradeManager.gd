extends Node
class_name BlackTideItemUpgradeManager

const Progression = preload("res://scripts/equipment/ItemProgression.gd")
const SAVE_PATH := "user://item_upgrades.cfg"
var levels: Dictionary = {}
var store: Node

func _ready() -> void:
    store = get_node_or_null("/root/BlackTide/StoreSystem")
    var cfg := ConfigFile.new()
    if cfg.load(SAVE_PATH) == OK:
        levels = cfg.get_value("items","levels",{})

func get_level(item_id: String) -> int:
    return clampi(int(levels.get(item_id,1)),1,Progression.MAX_LEVEL)

func get_profile(item_id: String, category: String) -> Dictionary:
    return Progression.profile(item_id,category,get_level(item_id))

func upgrade(item_id: String, category: String) -> Dictionary:
    var current := get_level(item_id)
    if not Progression.can_upgrade(current):
        return {"ok":false,"reason":"max_level","level":current}
    if not is_instance_valid(store):
        store = get_node_or_null("/root/BlackTide/StoreSystem")
    if not is_instance_valid(store):
        return {"ok":false,"reason":"store_unavailable"}
    var cost := Progression.upgrade_cost(current)
    if int(store.get("credits")) < cost:
        return {"ok":false,"reason":"insufficient_credits","cost":cost,"level":current}
    store.set("credits",int(store.get("credits"))-cost)
    levels[item_id] = current + 1
    _save()
    if store.has_method("save_local"):
        store.call("save_local")
    return {"ok":true,"item_id":item_id,"category":category,"level":current+1,"profile":get_profile(item_id,category)}

func get_upgrade_preview(item_id: String, category: String) -> Dictionary:
    var level := get_level(item_id)
    return {"current":Progression.profile(item_id,category,level),"next":Progression.profile(item_id,category,mini(Progression.MAX_LEVEL,level+1)),"maxed":level>=Progression.MAX_LEVEL}

func _save() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("items","levels",levels)
    cfg.save(SAVE_PATH)
