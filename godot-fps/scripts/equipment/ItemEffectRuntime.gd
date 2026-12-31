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
