extends Node3D
class_name BlackTideTrainingRange

signal drill_updated(shots: int, hits: int, accuracy: float, seconds_left: int)
signal drill_finished(shots: int, hits: int, accuracy: float)

const DRILL_DURATION := 60.0
const TARGET_POSITIONS := [
    Vector3(-7.0, 1.15, -18.0),
    Vector3(-3.0, 1.15, -22.0),
    Vector3(1.0, 1.15, -26.0),
    Vector3(5.0, 1.15, -22.0),
    Vector3(9.0, 1.15, -18.0),
    Vector3(1.0, 2.8, -30.0)
]

var shots := 0
var hits := 0
var seconds_left := int(DRILL_DURATION)
var active := false
var elapsed := 0.0
var targets: Array[Node3D] = []
var status_label: Label
var clock_label: Label

func _ready() -> void:
    _build_overlay()

func start_drill(weapon: Node3D) -> void:
    _clear_targets()
    shots = 0
    hits = 0
    elapsed = 0.0
    seconds_left = int(DRILL_DURATION)
    active = true
    if is_instance_valid(weapon):
        var shot_callback := Callable(self, "_on_weapon_fired")
        var kill_callback := Callable(self, "_on_kill_confirmed")
        if weapon.has_signal("weapon_fired"):
            if weapon.is_connected("weapon_fired", shot_callback):
                weapon.disconnect("weapon_fired", shot_callback)
            weapon.connect("weapon_fired", shot_callback)
        if weapon.has_signal("kill_confirmed"):
            if not weapon.is_connected("kill_confirmed", kill_callback):
                weapon.connect("kill_confirmed", kill_callback)
    for index in range(TARGET_POSITIONS.size()):
        var target := _create_target(index)
        target.position = TARGET_POSITIONS[index]
        add_child(target)
        targets.append(target)
    _refresh_overlay()

func stop_drill() -> void:
    var was_active := active
    active = false
    if was_active:
        drill_finished.emit(shots, hits, _accuracy())
        _refresh_overlay(true)
    _clear_targets()

func _process(delta: float) -> void:
    if not active:
        return
    elapsed += delta
    var next_seconds := maxi(0, int(ceil(DRILL_DURATION - elapsed)))
    if next_seconds != seconds_left:
        seconds_left = next_seconds
        drill_updated.emit(shots, hits, _accuracy(), seconds_left)
        _refresh_overlay()
    if elapsed >= DRILL_DURATION:
        stop_drill()

func _on_weapon_fired(_origin: Vector3, _direction: Vector3) -> void:
    if not active:
        return
    shots += 1
    drill_updated.emit(shots, hits, _accuracy(), seconds_left)
    _refresh_overlay()

func _on_kill_confirmed(target: Node3D, _hitbox: String) -> void:
    if not active or not is_instance_valid(target) or not target.is_in_group("training_target"):
        return
    hits += 1
    target.call("reset_target")
    drill_updated.emit(shots, hits, _accuracy(), seconds_left)
    _refresh_overlay()

func _accuracy() -> float:
    return 100.0 * float(hits) / float(maxi(1, shots))

func _create_target(index: int) -> StaticBody3D:
    var target := StaticBody3D.new()
    target.name = "TrainingTarget_%02d" % index
    target.set_script(load("res://scripts/core/TrainingTarget.gd"))
    target.add_to_group("training_target")
    target.set_meta("hitbox", "chest")
    target.set_meta("surface_type", "metal")
    var shape := SphereShape3D.new()
    shape.radius = 0.58
    var collision := CollisionShape3D.new()
    collision.shape = shape
    target.add_child(collision)
    var mesh := MeshInstance3D.new()
    var sphere := SphereMesh.new()
    sphere.radius = 0.55
    sphere.height = 1.1
    mesh.mesh = sphere
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.75, 0.18, 0.12)
    material.metallic = 0.35
    material.roughness = 0.48
    mesh.material_override = material
    target.add_child(mesh)
    return target

func _clear_targets() -> void:
    for target in targets:
        if is_instance_valid(target):
            target.queue_free()
    targets.clear()

func _build_overlay() -> void:
    var layer := CanvasLayer.new()
    layer.name = "TrainingOverlay"
    add_child(layer)
    var panel := PanelContainer.new()
    panel.position = Vector2(22, 22)
    panel.custom_minimum_size = Vector2(280, 76)
    layer.add_child(panel)
    var column := VBoxContainer.new()
    panel.add_child(column)
    status_label = Label.new()
    status_label.text = "BLACK TIDE · TRAINING"
    column.add_child(status_label)
    clock_label = Label.new()
    column.add_child(clock_label)
    _refresh_overlay()

func _refresh_overlay(finished: bool = false) -> void:
    if not is_instance_valid(status_label) or not is_instance_valid(clock_label):
        return
    var accuracy := _accuracy()
    status_label.text = "Попадания: %d / %d · точность %.1f%%" % [hits, shots, accuracy]
    clock_label.text = "Тренировка завершена" if finished else "Осталось: %02d сек" % seconds_left
