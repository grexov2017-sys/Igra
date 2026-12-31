extends CharacterBody3D
var damage_total := 0.0
var last_impulse := Vector3.ZERO
func apply_damage(amount: float) -> void:
    damage_total += amount
func apply_impulse(value: Vector3) -> void:
    last_impulse = value
