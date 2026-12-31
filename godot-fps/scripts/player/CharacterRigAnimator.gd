extends Node3D
class_name BlackTideCharacterRigAnimator

var skeleton: Skeleton3D
var elapsed := 0.0
var motion_state := "idle"
var recoil_amount := 0.0
var reload_phase := 0.0
var reload_active := false

func setup(target: Skeleton3D) -> void:
    skeleton = target

func set_motion_state(state: String) -> void:
    motion_state = state if state in ["idle", "walk", "run", "aim", "reload", "fire"] else "idle"

func trigger_recoil(amount: float = 0.12) -> void:
    recoil_amount = clampf(amount, 0.02, 0.35)

func trigger_reload() -> void:
    reload_active = true
    reload_phase = 0.0
    motion_state = "reload"

func _process(delta: float) -> void:
    if not is_instance_valid(skeleton):
        return
    elapsed += delta
    recoil_amount = move_toward(recoil_amount, 0.0, delta * 1.8)
    if reload_active:
        reload_phase += delta
        if reload_phase >= 1.25:
            reload_active = false
            if motion_state == "reload":
                motion_state = "idle"

    var breath := sin(elapsed * 1.7) * 0.012
    var arm_swing := 0.0
    if motion_state == "walk":
        arm_swing = sin(elapsed * 6.5) * 0.16
    elif motion_state == "run":
        arm_swing = sin(elapsed * 10.0) * 0.38

    _pose("spine", Vector3(breath - recoil_amount * 0.35, 0.0, 0.0))
    _pose("chest", Vector3(breath * 0.6 - recoil_amount, 0.0, 0.0))
    _pose("head", Vector3(-breath * 0.3, sin(elapsed * 0.55) * 0.025, 0.0))

    if motion_state == "aim" or motion_state == "fire":
        _pose("left_upper_arm", Vector3(-0.38, 0.0, -0.28))
        _pose("right_upper_arm", Vector3(-0.38, 0.0, 0.28))
        _pose("left_forearm", Vector3(-0.82 - recoil_amount * 0.4, 0.0, 0.04))
        _pose("right_forearm", Vector3(-0.82 - recoil_amount * 0.4, 0.0, -0.04))
    elif reload_active or motion_state == "reload":
        var reload_angle := sin(reload_phase * 4.8) * 0.38
        _pose("left_upper_arm", Vector3(-0.22, 0.0, -0.18))
        _pose("right_upper_arm", Vector3(-0.22, 0.0, 0.18))
        _pose("left_forearm", Vector3(-0.45 + reload_angle, 0.0, 0.12))
        _pose("right_forearm", Vector3(-0.3 - reload_angle, 0.0, -0.12))
    else:
        _pose("left_upper_arm", Vector3(arm_swing, 0.0, -0.12))
        _pose("right_upper_arm", Vector3(-arm_swing, 0.0, 0.12))
        _pose("left_forearm", Vector3.ZERO)
        _pose("right_forearm", Vector3.ZERO)

func _pose(bone_name: String, euler: Vector3) -> void:
    var index := skeleton.find_bone(bone_name)
    if index >= 0:
        skeleton.set_bone_pose_rotation(index, Quaternion.from_euler(euler))
