extends Node3D
class_name BlackTideCharacterRigAnimator

var skeleton: Skeleton3D
var elapsed := 0.0
var motion_state := "idle"

func setup(target: Skeleton3D) -> void:
    skeleton = target

func set_motion_state(state: String) -> void:
    motion_state = state if state in ["idle","walk","run","aim"] else "idle"

func _process(delta: float) -> void:
    if not is_instance_valid(skeleton):
        return
    elapsed += delta
    var breath := sin(elapsed * 1.7) * 0.012
    var arm_swing := 0.0
    if motion_state == "walk":
        arm_swing = sin(elapsed * 6.5) * 0.16
    elif motion_state == "run":
        arm_swing = sin(elapsed * 10.0) * 0.38
    elif motion_state == "aim":
        arm_swing = -0.08
    _pose("spine", Vector3(breath, 0.0, 0.0))
    _pose("chest", Vector3(breath * 0.6, 0.0, 0.0))
    _pose("head", Vector3(-breath * 0.3, sin(elapsed * 0.55) * 0.025, 0.0))
    _pose("left_upper_arm", Vector3(arm_swing, 0.0, -0.12))
    _pose("right_upper_arm", Vector3(-arm_swing, 0.0, 0.12))
    if motion_state == "aim":
        _pose("left_forearm", Vector3(-0.2,0.0,0.0))
        _pose("right_forearm", Vector3(-0.2,0.0,0.0))
    else:
        _pose("left_forearm", Vector3.ZERO)
        _pose("right_forearm", Vector3.ZERO)

func _pose(bone_name: String, euler: Vector3) -> void:
    var index := skeleton.find_bone(bone_name)
    if index >= 0:
        skeleton.set_bone_pose_rotation(index, Quaternion.from_euler(euler))
