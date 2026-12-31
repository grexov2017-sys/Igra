extends Node
class_name BlackTideRagdollController

var skeleton: Skeleton3D
var simulator: PhysicalBoneSimulator3D
var physical_bones: Array[PhysicalBone3D] = []
var active := false
var last_impulse := Vector3.ZERO

const JOINTS := {
    "neck": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.34, "twist": 0.28, "damp": 2.5},
    "head": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.22, "twist": 0.18, "damp": 2.5},
    "spine": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.18, "twist": 0.16, "damp": 2.5},
    "chest": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.22, "twist": 0.18, "damp": 2.5},
    "pelvis": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.16, "twist": 0.14, "damp": 2.5},
    "shoulder": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.82, "twist": 0.55, "damp": 2.5},
    "upperarm": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.9, "twist": 0.62, "damp": 2.5},
    "forearm": {"type": PhysicalBone3D.JOINT_TYPE_HINGE, "swing": 0.08, "twist": 1.95, "damp": 2.5},
    "hand": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.55, "twist": 0.42, "damp": 2.5},
    "thigh": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.78, "twist": 0.48, "damp": 2.5},
    "calf": {"type": PhysicalBone3D.JOINT_TYPE_HINGE, "swing": 0.06, "twist": 2.25, "damp": 2.5},
    "foot": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.35, "twist": 0.28, "damp": 2.5}
}

func setup(target_skeleton: Skeleton3D) -> bool:
    skeleton = target_skeleton
    if not is_instance_valid(skeleton) or skeleton.get_bone_count() == 0:
        return false
    simulator = PhysicalBoneSimulator3D.new()
    simulator.name = "BLACK_TIDE_PhysicalBoneSimulator"
    skeleton.add_child(simulator)
    for index in range(skeleton.get_bone_count()):
        var bone_name := skeleton.get_bone_name(index)
        if bone_name in ["root"]:
            continue
        var physical := PhysicalBone3D.new()
        physical.name = "Physical_" + bone_name
        physical.bone_name = bone_name
        var profile := _joint_profile(bone_name)
        physical.joint_type = int(profile.type)
        physical.mass = 3.2 if _contains_any(bone_name, ["pelvis", "chest", "spine"]) else (1.35 if _contains_any(bone_name, ["thigh", "upperarm"]) else 0.75)
        physical.angular_damp = 2.5
        physical.linear_damp = 0.8
        physical.set("joint_constraints", {
            "bias": 0.3,
            "damping": 2.5,
            "impulse_clamp": 0.0,
            "swing_span": float(profile.swing),
            "twist_span": float(profile.twist)
        })
        physical.set_meta("anatomical_joint_profile", profile.duplicate(true))
        physical.set_meta("angular_limit_upper", Vector3(float(profile.swing),float(profile.twist),float(profile.twist)))
        physical.set_meta("angular_limit_lower", Vector3(-float(profile.swing),-float(profile.twist),-float(profile.twist)))
        simulator.add_child(physical)
        physical_bones.append(physical)
    return not physical_bones.is_empty()

func _joint_profile(bone_name: String) -> Dictionary:
    var key := bone_name.to_lower()
    for part in JOINTS:
        if key.contains(part):
            return JOINTS[part]
    if _contains_any(key, ["elbow", "forearm"]):
        return JOINTS.forearm
    if _contains_any(key, ["knee", "calf", "shin"]):
        return JOINTS.calf
    if _contains_any(key, ["hip", "thigh"]):
        return JOINTS.thigh
    if _contains_any(key, ["arm", "shoulder"]):
        return JOINTS.upperarm
    if _contains_any(key, ["leg", "foot"]):
        return JOINTS.foot
    return JOINTS.spine

func _contains_any(value: String, fragments: Array) -> bool:
    for fragment in fragments:
        if value.contains(str(fragment)):
            return true
    return false

func activate(impulse: Vector3 = Vector3.ZERO, world_position: Vector3 = Vector3.ZERO) -> void:
    if active or not is_instance_valid(simulator):
        return
    active = true
    last_impulse = impulse
    simulator.physical_bones_start_simulation()
    await get_tree().physics_frame
    for physical in physical_bones:
        if not is_instance_valid(physical):
            continue
        var distance := physical.global_position.distance_to(world_position) if world_position != Vector3.ZERO else 0.0
        var falloff := 1.0 / (1.0 + distance * 0.12)
        var distributed := impulse * falloff / maxf(1.0, float(physical_bones.size()) * 0.22)
        if distributed.is_finite():
            physical.apply_central_impulse(distributed)
        physical.linear_velocity = physical.linear_velocity.limit_length(22.0)
        physical.angular_velocity = physical.angular_velocity.limit_length(12.0)

func reset_simulation() -> void:
    if is_instance_valid(simulator):
        simulator.physical_bones_stop_simulation()
    active = false
    last_impulse = Vector3.ZERO
