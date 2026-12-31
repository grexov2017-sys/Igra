extends Node
class_name BlackTideRagdollController

var skeleton: Skeleton3D
var simulator: PhysicalBoneSimulator3D
var physical_bones: Array[PhysicalBone3D] = []
var active := false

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
        physical.joint_type = PhysicalBone3D.JOINT_TYPE_CONE
        physical.mass = 2.0 if bone_name in ["chest", "spine", "pelvis"] else 0.8
        physical.can_sleep = true
        simulator.add_child(physical)
        physical_bones.append(physical)
    return not physical_bones.is_empty()

func activate(impulse: Vector3 = Vector3.ZERO, world_position: Vector3 = Vector3.ZERO) -> void:
    if active or not is_instance_valid(simulator):
        return
    active = true
    simulator.physical_bones_start_simulation()
    await get_tree().physics_frame
    for physical in physical_bones:
        if not is_instance_valid(physical):
            continue
        var distance := physical.global_position.distance_to(world_position) if world_position != Vector3.ZERO else 0.0
        var falloff := 1.0 / (1.0 + distance * 0.12)
        physical.apply_central_impulse(impulse * falloff / maxf(1.0, float(physical_bones.size()) * 0.22))

func reset_simulation() -> void:
    if is_instance_valid(simulator):
        simulator.physical_bones_stop_simulation()
    active = false
