extends SceneTree

const GrenadeScript = preload("res://scripts/weapons/GrenadeArsenal.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var arsenal := GrenadeScript.new()
    _check(arsenal.has_method("throw_item"), "Grenade throw API missing")
    _check(arsenal.has_method("detonate_c4"), "Remote C4 detonation API missing")
    _check(arsenal.has_method("_damage_nearby"), "Occlusion-aware blast damage API missing")
    _check(arsenal.has_method("_spawn_dense_smoke_visual"), "Dense smoke visual implementation missing")
    _check(arsenal.has_method("_apply_grenade_control_effect"), "Grenade status effects missing")
    arsenal.free()
    print("BLACK TIDE GRENADE / SMOKE / C4 REGRESSION TESTS PASSED")
    quit(0)

func _check(condition: bool, message: String) -> void:
    if not condition:
        push_error(message)
        quit(1)
