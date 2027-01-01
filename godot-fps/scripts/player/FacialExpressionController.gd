extends Node
class_name BlackTideFacialExpressionController

@export var blink_interval_min := 3.0
@export var blink_interval_max := 5.0
@export var blink_duration := 0.13
@export var eye_tracking_strength := 0.28
var facial_meshes: Array[MeshInstance3D] = []
var eye_nodes: Array[Node3D] = []
var eye_layers: Array[Node3D] = []
var blink_clock := 0.0
var next_blink := 4.0
var blink_phase := -1.0
var look_target: Node3D
var expression_weights: Dictionary = {}
var rig_animator: Node
var _was_firing := false

func _ready() -> void:
    randomize()
    next_blink = randf_range(blink_interval_min, blink_interval_max)
    _scan(get_parent())
    rig_animator = _find_rig_animator()
    _apply_skin_scattering()

func _process(delta: float) -> void:
    blink_clock += delta
    if blink_phase < 0.0 and blink_clock >= next_blink:
        blink_phase = 0.0
        blink_clock = 0.0
    if blink_phase >= 0.0:
        blink_phase += delta
        var half := blink_duration * 0.5
        var weight := clampf(blink_phase / half, 0.0, 1.0) if blink_phase <= half else clampf((blink_duration - blink_phase) / half, 0.0, 1.0)
        set_expression("Blink_L", weight)
        set_expression("Blink_R", weight)
        _set_eye_blink(weight)
        if blink_phase >= blink_duration:
            blink_phase = -1.0
            next_blink = randf_range(blink_interval_min, blink_interval_max)
            set_expression("Blink_L", 0.0)
            set_expression("Blink_R", 0.0)
            _set_eye_blink(0.0)
    _sync_combat_rig()
    _update_eye_tracking(delta)

func set_expression(shape_name: String, weight: float) -> void:
    expression_weights[shape_name] = clampf(weight, 0.0, 1.0)
    for mesh_instance in facial_meshes:
        if not is_instance_valid(mesh_instance) or mesh_instance.mesh == null:
            continue
        for index in range(mesh_instance.mesh.get_blend_shape_count()):
            if mesh_instance.mesh.get_blend_shape_name(index) == shape_name:
                mesh_instance.set_blend_shape_value(index, expression_weights[shape_name])

func set_combat_state(aiming: bool, firing: bool, damaged: bool) -> void:
    set_expression("Brow_Frown", 0.72 if aiming or firing else 0.0)
    set_expression("Eye_Squint", 0.8 if aiming else 0.0)
    set_expression("Snarl_Combat", 0.75 if firing or damaged else 0.0)
    if firing and not _was_firing:
        trigger_blink(0.35)
    _was_firing = firing

func set_lobby_expression(enabled: bool) -> void:
    set_expression("Smirk_Lobby", 0.28 if enabled else 0.0)
    set_expression("Brow_Raise", 0.12 if enabled else 0.0)

func set_viseme(viseme: String, strength: float = 0.8) -> void:
    for name in ["Viseme_A", "Viseme_O", "Viseme_E", "Mouth_Open", "Jaw_Drop"]:
        set_expression(name, 0.0)
    if viseme in ["Viseme_A", "Viseme_O", "Viseme_E"]:
        set_expression(viseme, strength)
        set_expression("Mouth_Open", strength * 0.65)
        set_expression("Jaw_Drop", strength * 0.35)

func trigger_blink(strength: float = 1.0) -> void:
    set_expression("Blink_L", strength)
    set_expression("Blink_R", strength)
    _set_eye_blink(strength)
    blink_phase = -1.0
    blink_clock = 0.0
    next_blink = randf_range(blink_interval_min, blink_interval_max)

func set_look_target(target: Node3D) -> void:
    look_target = target

func speak_visemes(sequence: Array[String], interval: float = 0.12) -> void:
    for viseme in sequence:
        set_viseme(viseme, 0.78)
        await get_tree().create_timer(maxf(0.04, interval)).timeout
    for name in ["Viseme_A", "Viseme_O", "Viseme_E", "Mouth_Open", "Jaw_Drop"]:
        set_expression(name, 0.0)

func _find_rig_animator() -> Node:
    var ancestor: Node = get_parent()
    while ancestor != null:
        var found := ancestor.find_child("OperatorRigAnimator", true, false)
        if found != null:
            return found
        ancestor = ancestor.get_parent()
    return null

func _sync_combat_rig() -> void:
    if not is_instance_valid(rig_animator):
        return
    var state := str(rig_animator.get("motion_state"))
    var recoil := float(rig_animator.get("recoil_amount"))
    var aiming := state == "aim" or state == "fire"
    var firing := state == "fire" or recoil > 0.16
    set_combat_state(aiming, firing, recoil > 0.24)

func _scan(node: Node) -> void:
    if node is MeshInstance3D:
        var mesh_instance := node as MeshInstance3D
        if mesh_instance.mesh and mesh_instance.mesh.get_blend_shape_count() > 0:
            facial_meshes.append(mesh_instance)
        var eye_name := str(node.name)
        if eye_name.contains("EyeWhite_") or eye_name.contains("_Iris_") or eye_name.contains("_Pupil_") or eye_name.contains("_Cornea_"):
            eye_nodes.append(node as Node3D)
        if eye_name.contains("EyeWhite_") or eye_name.contains("_Iris_") or eye_name.contains("_Pupil_") or eye_name.contains("_Cornea_") or eye_name.contains("_Tearline_"):
            eye_layers.append(node as Node3D)
    for child in node.get_children():
        _scan(child)

func _apply_skin_scattering() -> void:
    for mesh_instance in facial_meshes:
        for surface in range(mesh_instance.mesh.get_surface_count()):
            var material := mesh_instance.get_active_material(surface) as StandardMaterial3D
            if material == null:
                continue
            material.subsurf_scatter_enabled = true
            material.subsurf_scatter_skin_mode = true
            material.subsurf_scatter_strength = 0.45
            material.subsurf_scatter_transmittance_enabled = true
            material.subsurf_scatter_transmittance_boost = 0.28
            material.subsurf_scatter_transmittance_color = Color(1.0, 0.48, 0.32, 1.0)
            material.subsurf_scatter_transmittance_depth = 0.08
            material.roughness = 0.48

func _set_eye_blink(weight: float) -> void:
    for layer in eye_layers:
        if is_instance_valid(layer):
            layer.visible = weight < 0.92

func _update_eye_tracking(delta: float) -> void:
    if not is_instance_valid(look_target):
        return
    for eye in eye_nodes:
        var local_target := eye.to_local(look_target.global_position)
        var horizontal := maxf(0.001, absf(local_target.y))
        var target_yaw := clampf(atan2(-local_target.x, horizontal), -eye_tracking_strength, eye_tracking_strength)
        var target_pitch := clampf(atan2(local_target.z, horizontal), -eye_tracking_strength * 0.65, eye_tracking_strength * 0.65)
        eye.rotation.y = lerp_angle(eye.rotation.y, target_yaw, clampf(delta * 5.0, 0.0, 1.0))
        eye.rotation.x = lerpf(eye.rotation.x, -target_pitch, clampf(delta * 5.0, 0.0, 1.0))
