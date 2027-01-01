extends Node3D
class_name BlackTideCharacterRigAnimator

var skeleton: Skeleton3D
var elapsed := 0.0
var motion_state := "idle"
var recoil_amount := 0.0
var reload_phase := 0.0
var reload_active := false
var state_blend := 1.0
var previous_state := "idle"

func setup(target: Skeleton3D) -> void:
    skeleton = target

func set_motion_state(state: String) -> void:
    var next_state := state if state in ["idle", "walk", "run", "aim", "reload", "fire"] else "idle"
    if next_state != motion_state:
        previous_state = motion_state
        motion_state = next_state
        state_blend = 0.0

func trigger_recoil(amount: float = 0.12) -> void:
    recoil_amount = clampf(amount, 0.02, 0.35)

func trigger_reload() -> void:
    reload_active = true
    reload_phase = 0.0
    set_motion_state("reload")

func _process(delta: float) -> void:
    if not is_instance_valid(skeleton):
        return
    elapsed += delta
    recoil_amount = move_toward(recoil_amount, 0.0, delta * 1.8)
    state_blend = minf(1.0, state_blend + delta * 5.5)
    if reload_active:
        reload_phase += delta
        if reload_phase >= 1.25:
            reload_active = false
            if motion_state == "reload":
                set_motion_state("idle")

    var moving := motion_state == "walk" or motion_state == "run"
    var gait_speed := 10.0 if motion_state == "run" else 6.2
    var gait_strength := 0.34 if motion_state == "run" else 0.17
    var gait := sin(elapsed * gait_speed)
    var opposite_gait := sin(elapsed * gait_speed + PI)
    var breath := sin(elapsed * 1.65) * 0.012
    var reload_pose := reload_active or motion_state == "reload"
    var aiming := motion_state == "aim" or motion_state == "fire"

    _pose_position("pelvis", Vector3(0.0, sin(elapsed * gait_speed * 2.0) * (0.018 if moving else 0.0), 0.0))
    _pose("spine", Vector3(breath - recoil_amount * 0.3, 0.0, -gait * 0.025 * (1.0 if moving else 0.0)))
    _pose("chest", Vector3(breath * 0.55 - recoil_amount, 0.0, gait * 0.018 * (1.0 if moving else 0.0)))
    _pose("neck", Vector3(-breath * 0.18, 0.0, 0.0))
    _pose("head", Vector3(-breath * 0.32, sin(elapsed * 0.48) * 0.018, sin(elapsed * 0.7) * 0.008))

    if aiming:
        _pose("left_upper_arm", Vector3(-0.38, 0.0, -0.28))
        _pose("right_upper_arm", Vector3(-0.38 - recoil_amount * 0.12, 0.0, 0.28))
        _pose("left_forearm", Vector3(-0.82 - recoil_amount * 0.35, 0.0, 0.04))
        _pose("right_forearm", Vector3(-0.82 - recoil_amount * 0.45, 0.0, -0.04))
    elif reload_pose:
        var reload_angle := sin(reload_phase * 4.8) * 0.34
        _pose("left_upper_arm", Vector3(-0.24, 0.0, -0.2))
        _pose("right_upper_arm", Vector3(-0.2, 0.0, 0.2))
        _pose("left_forearm", Vector3(-0.48 + reload_angle, 0.0, 0.12))
        _pose("right_forearm", Vector3(-0.34 - reload_angle, 0.0, -0.12))
    else:
        _pose("left_upper_arm", Vector3(gait * gait_strength, 0.0, -0.12))
        _pose("right_upper_arm", Vector3(opposite_gait * gait_strength, 0.0, 0.12))
        _pose("left_forearm", Vector3(maxf(0.0, -gait) * 0.18, 0.0, 0.0))
        _pose("right_forearm", Vector3(maxf(0.0, -opposite_gait) * 0.18, 0.0, 0.0))

    var leg_swing := gait * (0.42 if motion_state == "run" else 0.24) if moving else 0.0
    _pose("left_thigh", Vector3(leg_swing, 0.0, 0.0))
    _pose("right_thigh", Vector3(-leg_swing, 0.0, 0.0))
    _pose("left_shin", Vector3(maxf(0.0, -leg_swing) * 0.9, 0.0, 0.0))
    _pose("right_shin", Vector3(maxf(0.0, leg_swing) * 0.9, 0.0, 0.0))
    _pose("left_boot", Vector3(-maxf(0.0, leg_swing) * 0.28, 0.0, 0.0))
    _pose("right_boot", Vector3(-maxf(0.0, -leg_swing) * 0.28, 0.0, 0.0))

func _pose(bone_name: String, euler: Vector3) -> void:
    var index := skeleton.find_bone(bone_name)
    if index >= 0:
        var target := Quaternion.from_euler(euler)
        var current := skeleton.get_bone_pose_rotation(index)
        skeleton.set_bone_pose_rotation(index, current.slerp(target, clampf(state_blend, 0.0, 1.0)))

func _pose_position(bone_name: String, offset: Vector3) -> void:
    var index := skeleton.find_bone(bone_name)
    if index >= 0:
        var current := skeleton.get_bone_pose_position(index)
        skeleton.set_bone_pose_position(index, current.lerp(offset, clampf(state_blend, 0.0, 1.0)))
