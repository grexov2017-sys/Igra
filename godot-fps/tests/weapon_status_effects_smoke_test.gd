extends SceneTree

const EffectRuntime = preload("res://scripts/equipment/ItemEffectRuntime.gd")

class EffectDummy extends Node3D:
    var received_damage := 0.0
    func apply_damage(amount: float) -> void:
        received_damage += amount

var failures := 0

func _initialize() -> void:
    call_deferred("_run")

func _check(value: bool, message: String) -> void:
    if not value:
        failures += 1
        push_error("BLACK TIDE WEAPON EFFECT CHECK FAILED: " + message)

func _run() -> void:
    var runtime := EffectRuntime.new()
    root.add_child(runtime)
    var cryo := EffectDummy.new()
    root.add_child(cryo)
    _check(runtime.apply_weapon_hit(cryo, "BT-SR12"), "BT-SR12 must apply its original cryo effect")
    _check(float(cryo.get_meta("weapon_slow_multiplier", 1.0)) <= 0.5, "Cryo hit must strongly reduce movement speed")
    _check(int(cryo.get_meta("weapon_frozen_until", 0)) > Time.get_ticks_msec(), "Cryo hit must briefly freeze movement")
    _check(int(cryo.get_meta("weapon_slow_until", 0)) > Time.get_ticks_msec(), "Cryo slow must have a finite active duration")
    _check(str(cryo.get_meta("last_weapon_effect", {}).get("id", "")) == "cryo", "Cryo effect identity must be exposed to HUD and FX")
    _check(not runtime.apply_weapon_hit(cryo, "BT-SR12"), "Repeated cryo procs must respect the per-target cooldown")
    var shock := EffectDummy.new()
    root.add_child(shock)
    _check(runtime.apply_weapon_hit(shock, "BT-SMG10"), "BT-SMG10 must apply its electrical arc effect")
    _check(str(shock.get_meta("last_weapon_effect", {}).get("id", "")) == "arc", "Electrical effect must retain its own identity")
    var burn := EffectDummy.new()
    root.add_child(burn)
    _check(runtime.apply_weapon_hit(burn, "BT-SG18"), "BT-SG18 must apply its thermal damage effect")
    _check(float(burn.get_meta("weapon_slow_multiplier", 1.0)) == 1.0, "Thermal effect must not apply an unrelated movement slow")
    await create_timer(1.75).timeout
    _check(cryo.received_damage > 0.0, "Cryo must deliver its configured damage-over-time ticks")
    _check(shock.received_damage > 0.0, "Arc must deliver its configured damage-over-time ticks")
    if failures > 0:
        quit(1)
        return
    print("BLACK TIDE WEAPON STATUS EFFECT TESTS PASSED")
    quit(0)
