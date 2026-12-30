extends Node
class_name BlackTideKillstreakSystem
signal streak_changed(kills: int, available: Array[String])
signal streak_activated(kind: String, message: String)
var kills := 0
var used: Dictionary = {}
var thresholds := {"radar":3,"turret":5,"missile":7,"drone":9}
var radar_time := 0.0
func _process(delta: float) -> void:
    radar_time = maxf(0.0,radar_time-delta)
func register_kill() -> void:
    kills += 1
    streak_changed.emit(kills,get_available())
func get_available() -> Array[String]:
    var result: Array[String] = []
    for kind in thresholds:
        if kills >= int(thresholds[kind]) and not used.has(kind):
            result.append(str(kind))
    return result
func activate(kind: String, operator: Node3D) -> bool:
    if not thresholds.has(kind) or kills < int(thresholds[kind]) or used.has(kind):
        return false
    used[kind] = true
    if kind == "radar":
        radar_time = 18.0
        streak_activated.emit(kind,"РАДАР: противники отмечены на 18 секунд")
    elif kind == "turret":
        _strike_nearby(operator.global_position,35.0,22.0)
        streak_activated.emit(kind,"ТУРЕЛЬ: сектор подавлен")
    elif kind == "missile":
        _strike_nearby(operator.global_position,65.0,55.0)
        streak_activated.emit(kind,"РАКЕТНЫЙ УДАР: цель поражена")
    elif kind == "drone":
        _strike_nearby(operator.global_position,90.0,42.0)
        streak_activated.emit(kind,"ДРОН: разведка и удар выполнены")
    return true
func _strike_nearby(origin: Vector3, radius: float, damage: float) -> void:
    var root := get_node_or_null("/root/BlackTide")
    if not root: return
    for node in root.get_children():
        if node is BlackTideBot and node.alive and node.global_position.distance_to(origin) <= radius:
            node.apply_damage(damage)
