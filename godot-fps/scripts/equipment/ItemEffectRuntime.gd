extends Node
class_name BlackTideItemEffectRuntime

var rng := RandomNumberGenerator.new()

func _ready() -> void:
    rng.randomize()

func try_apply(target: Node3D, profile: Dictionary) -> bool:
    if not is_instance_valid(target) or not target.has_method("apply_damage"):
        return false
    var effect: Dictionary = profile.get("effect",{})
    var chance := clampf(float(effect.get("trigger_chance_pct",0.0)),0.0,30.0)
    if rng.randf()*100.0 >= chance:
        return false
    var effect_id := str(effect.get("id","item_effect"))
    var duration := clampf(float(effect.get("duration_sec",3.0)),3.0,12.0)
    var total_damage := clampf(float(effect.get("damage_total",10.0)),10.0,40.0)
    var interval := maxf(0.5,float(effect.get("tick_interval_sec",1.0)))
    var ticks := maxi(1,ceili(duration/interval))
    var tick_damage := total_damage/float(ticks)
    var effects: Dictionary = target.get_meta("active_item_effects",{})
    var now := Time.get_ticks_msec()
    if effects.has(effect_id) and int(effects[effect_id].get("until",0)) > now:
        return false
    var token := Time.get_ticks_usec()
    effects[effect_id] = {"name":str(effect.get("name","Тактический эффект")),"until":now+int(duration*1000.0),"token":token}
    target.set_meta("active_item_effects",effects)
    _run_effect(target,effect_id,token,duration,ticks,tick_damage,interval)
    return true

func _run_effect(target: Node3D, effect_id: String, token: int, duration: float, ticks: int, tick_damage: float, interval: float) -> void:
    for index in range(ticks):
        await get_tree().create_timer(minf(interval,duration-float(index)*interval)).timeout
        if not is_instance_valid(target):
            return
        if target.has_method("apply_damage"):
            target.call("apply_damage",tick_damage)
    if is_instance_valid(target):
        var effects: Dictionary = target.get_meta("active_item_effects",{})
        if effects.has(effect_id) and int(effects[effect_id].get("token",-1)) == token:
            effects.erase(effect_id)
            target.set_meta("active_item_effects",effects)


const WEAPON_EFFECTS := {
    "BT-SR12": {"id":"cryo","name":"Криоимпульс","slow":0.48,"freeze_duration":1.0,"duration":3.2,"damage":8.0,"ticks":2,"cooldown":1.8},
    "BT-SMG10": {"id":"arc","name":"Дуговой разряд","slow":0.72,"duration":2.0,"damage":12.0,"ticks":3,"cooldown":2.4},
    "BT-SG18": {"id":"thermal","name":"Термозаряд","slow":1.0,"duration":3.0,"damage":18.0,"ticks":3,"cooldown":2.0},
    "BT-MG04": {"id":"corrosion","name":"Коррозионный след","slow":0.88,"duration":4.0,"damage":16.0,"ticks":4,"cooldown":2.8},
    "BT-AR09": {"id":"pulse","name":"Импульсная метка","slow":0.82,"duration":2.4,"damage":6.0,"ticks":2,"cooldown":2.2}
}

func apply_weapon_hit(target: Node3D, weapon_id: String) -> bool:
    if not is_instance_valid(target) or not target.has_method("apply_damage") or not WEAPON_EFFECTS.has(weapon_id):
        return false
    var spec: Dictionary = WEAPON_EFFECTS[weapon_id]
    var now := Time.get_ticks_msec()
    var effect_id := str(spec["id"])
    var cooldowns: Dictionary = target.get_meta("weapon_effect_cooldowns", {})
    if int(cooldowns.get(effect_id, 0)) > now:
        return false
    cooldowns[effect_id] = now + int(float(spec["cooldown"]) * 1000.0)
    target.set_meta("weapon_effect_cooldowns", cooldowns)
    if float(spec["slow"]) < 0.99:
        target.set_meta("weapon_slow_until", maxi(int(target.get_meta("weapon_slow_until", 0)), now + int(float(spec["duration"]) * 1000.0)))
        target.set_meta("weapon_slow_multiplier", minf(float(target.get_meta("weapon_slow_multiplier", 1.0)), float(spec["slow"])))
    var freeze_duration := float(spec.get("freeze_duration", 0.0))
    if freeze_duration > 0.0:
        target.set_meta("weapon_frozen_until", maxi(int(target.get_meta("weapon_frozen_until", 0)), now + int(freeze_duration * 1000.0)))
    target.set_meta("last_weapon_effect", {"id":effect_id,"name":str(spec["name"]),"until":now+int(float(spec["duration"])*1000.0)})
    _run_weapon_damage(target, effect_id, float(spec["damage"]), int(spec["ticks"]), float(spec["duration"]))
    return true

func _run_weapon_damage(target: Node3D, effect_id: String, total_damage: float, ticks: int, duration: float) -> void:
    var count := maxi(1, ticks)
    var interval := duration / float(count)
    for _index in range(count):
        await get_tree().create_timer(interval).timeout
        if not is_instance_valid(target):
            return
        if target.has_method("apply_damage"):
            target.call("apply_damage", total_damage / float(count))
