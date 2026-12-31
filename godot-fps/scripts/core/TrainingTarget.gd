extends StaticBody3D
class_name BlackTideTrainingTarget

signal target_reset

var health := 100.0
var alive := true

func apply_damage(amount: float) -> void:
    if not alive or amount <= 0.0:
        return
    health = maxf(0.0, health - amount)
    if health <= 0.0:
        alive = false
        visible = false
        collision_layer = 0
        collision_mask = 0

func reset_target() -> void:
    health = 100.0
    alive = true
    visible = true
    collision_layer = 1
    collision_mask = 1
    target_reset.emit()
