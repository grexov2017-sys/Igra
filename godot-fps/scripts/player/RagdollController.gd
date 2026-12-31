extends Node
class_name BlackTideRagdollController

var skeleton: Skeleton3D
var simulator: PhysicalBoneSimulator3D
var physical_bones: Array[PhysicalBone3D] = []
var anatomical_joints: Array[Generic6DOFJoint3D] = []
var active := false
var last_impulse := Vector3.ZERO

const JOINTS := {
    "neck": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.34, "twist": 0.28, "damp": 8.0},
    "head": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.22, "twist": 0.18, "damp": 8.0},
    "spine": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.18, "twist": 0.16, "damp": 8.0},
    "chest": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.22, "twist": 0.18, "damp": 8.0},
    "pelvis": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.16, "twist": 0.14, "damp": 8.0},
    "shoulder": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.82, "twist": 0.55, "damp": 8.0},
    "upperarm": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.9, "twist": 0.62, "damp": 8.0},
    "forearm": {"type": PhysicalBone3D.JOINT_TYPE_HINGE, "swing": 0.08, "twist": 1.95, "damp": 8.0},
    "hand": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.55, "twist": 0.42, "damp": 8.0},
    "thigh": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.78, "twist": 0.48, "damp": 8.0},
    "calf": {"type": PhysicalBone3D.JOINT_TYPE_HINGE, "swing": 0.06, "twist": 2.25, "damp": 8.0},
    "foot": {"type": PhysicalBone3D.JOINT_TYPE_CONE, "swing": 0.35, "twist": 0.28, "damp": 8.0}
}

func setup(target_skeleton: Skeleton3D) -> bool:
    skeleton = target_skeleton
    if not is_instance_valid(skeleton) or skeleton.get_bone_count() == 0:
        return false
    simulator = PhysicalBoneSimulator3D.new()
    simulator.name = "BLACK_TIDE_PhysicalBoneSimulator"
    skeleton.add_child(simulator)
    var bone_nodes: Dictionary = {}
    for index in range(skeleton.get_bone_count()):
        var bone_name := skeleton.get_bone_name(index)
        if bone_name in ["root"]:
            continue
        var physical := PhysicalBone3D.new()
        physical.name = "Physical_" + bone_name
        physical.bone_name = bone_name
        var profile := _joint_profile(bone_name)
        physical.joint_type = PhysicalBone3D.JOINT_TYPE_NONE
        physical.mass = 3.2 if _contains_any(bone_name, ["pelvis", "chest", "spine"]) else (1.35 if _contains_any(bone_name, ["thigh", "upperarm"]) else 0.75)
        physical.angular_damp = 8.0
        physical.linear_damp = 0.8
        var collider := CollisionShape3D.new()
        collider.name = "AnatomicalCapsule"
        var capsule := CapsuleShape3D.new()
        var dimensions := _capsule_dimensions(bone_name)
        capsule.radius = dimensions.x
        capsule.height = dimensions.y
        collider.shape = capsule
        physical.add_child(collider)
        physical.set_meta("anatomical_joint_profile", profile.duplicate(true))
        physical.set_meta("angular_limit_upper", Vector3(float(profile.swing),float(profile.twist),float(profile.twist)))
        physical.set_meta("angular_limit_lower", Vector3(-float(profile.swing),-float(profile.twist),-float(profile.twist)))
        simulator.add_child(physical)
        physical_bones.append(physical)
        bone_nodes[bone_name] = physical
    for i in range(physical_bones.size()):
        for j in range(i + 1, physical_bones.size()):
            physical_bones[i].add_collision_exception_with(physical_bones[j])
    for physical in physical_bones:
        var bone_index := skeleton.find_bone(physical.bone_name)
        var parent_index := skeleton.get_bone_parent(bone_index)
        var parent_physical: PhysicalBone3D = null
        while parent_index >= 0:
            var parent_name := skeleton.get_bone_name(parent_index)
            if bone_nodes.has(parent_name):
                parent_physical = bone_nodes[parent_name] as PhysicalBone3D
                break
            parent_index = skeleton.get_bone_parent(parent_index)
        if parent_physical:
            _create_anatomical_joint(parent_physical, physical, bone_index)
    return not physical_bones.is_empty() and not anatomical_joints.is_empty()

func _create_anatomical_joint(parent_bone: PhysicalBone3D, child_bone: PhysicalBone3D, bone_index: int) -> void:
    var profile := _joint_profile(child_bone.bone_name)
    var joint := Generic6DOFJoint3D.new()
    joint.name = "AnatomicalJoint_" + child_bone.bone_name
    simulator.add_child(joint)
    joint.transform = skeleton.get_bone_global_pose(bone_index)
    joint.node_a = NodePath("../" + parent_bone.name)
    joint.node_b = NodePath("../" + child_bone.name)
    for axis in ["x", "y", "z"]:
        joint.set("linear_limit_" + axis + "/enabled", true)
        joint.set("linear_limit_" + axis + "/lower_distance", 0.0)
        joint.set("linear_limit_" + axis + "/upper_distance", 0.0)
        joint.set("angular_limit_" + axis + "/enabled", true)
        joint.set("angular_limit_" + axis + "/restitution", 0.0)
        joint.set("angular_limit_" + axis + "/damping", 0.15)
        joint.set("angular_limit_" + axis + "/softness", 0.55)
        joint.set("angular_limit_" + axis + "/erp", 0.35)
    var swing := float(profile.swing)
    var twist := float(profile.twist)
    if int(profile.type) == PhysicalBone3D.JOINT_TYPE_HINGE:
        joint.set("angular_limit_x/lower_angle", -0.08)
        joint.set("angular_limit_x/upper_angle", twist)
        joint.set("angular_limit_y/lower_angle", 0.0)
        joint.set("angular_limit_y/upper_angle", 0.0)
        joint.set("angular_limit_z/lower_angle", 0.0)
        joint.set("angular_limit_z/upper_angle", 0.0)
    else:
        joint.set("angular_limit_x/lower_angle", -swing)
        joint.set("angular_limit_x/upper_angle", swing)
        joint.set("angular_limit_y/lower_angle", -twist)
        joint.set("angular_limit_y/upper_angle", twist)
        joint.set("angular_limit_z/lower_angle", -swing)
        joint.set("angular_limit_z/upper_angle", swing)
    joint.set_meta("angular_limit_upper", Vector3(swing,twist,swing))
    joint.set_meta("angular_limit_lower", Vector3(-swing,-twist,-swing))
    joint.set_meta("anatomical_bone", child_bone.bone_name)
    anatomical_joints.append(joint)

func _capsule_dimensions(bone_name: String) -> Vector2:
    var key := bone_name.to_lower()
    if _contains_any(key, ["head", "helmet"]):
        return Vector2(0.13,0.28)
    if _contains_any(key, ["chest", "spine", "torso"]):
        return Vector2(0.18,0.48)
    if _contains_any(key, ["pelvis", "hip"]):
        return Vector2(0.17,0.34)
    if _contains_any(key, ["thigh", "upperleg"]):
        return Vector2(0.105,0.46)
    if _contains_any(key, ["calf", "shin", "lowerleg"]):
        return Vector2(0.085,0.43)
    if _contains_any(key, ["upperarm", "shoulder"]):
        return Vector2(0.085,0.34)
    if _contains_any(key, ["forearm", "lowerarm"]):
        return Vector2(0.072,0.31)
    return Vector2(0.065,0.18)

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
    set_physics_process(true)
    last_impulse = impulse
    simulator.physical_bones_start_simulation()
    await get_tree().physics_frame
    var weights: Dictionary = {}
    var total_weight := 0.0
    for physical in physical_bones:
        if not is_instance_valid(physical):
            continue
        var distance := physical.global_position.distance_to(world_position) if world_position != Vector3.ZERO else 0.0
        var falloff := 1.0 / (1.0 + distance * 0.12)
        var weight := maxf(0.01, physical.mass) * falloff
        weights[physical.get_instance_id()] = weight
        total_weight += weight
    for physical in physical_bones:
        if not is_instance_valid(physical):
            continue
        var weight := float(weights.get(physical.get_instance_id(), 0.0))
        var distributed := impulse * weight / maxf(0.01, total_weight)
        if distributed.is_finite():
            physical.apply_central_impulse(distributed)
        physical.linear_velocity = physical.linear_velocity.limit_length(20.0)
        physical.angular_velocity = physical.angular_velocity.limit_length(10.0)

func _physics_process(_delta: float) -> void:
    enforce_safety_envelope()

func enforce_safety_envelope() -> void:
    if not active:
        return
    var origin := skeleton.global_position if is_instance_valid(skeleton) else Vector3.ZERO
    for physical in physical_bones:
        if not is_instance_valid(physical):
            continue
        if not physical.global_position.is_finite():
            physical.global_position = origin + Vector3.UP * 0.65
        else:
            var offset := physical.global_position - origin
            if offset.length() > 60.0:
                physical.global_position = origin + offset.normalized() * 60.0
        if not physical.linear_velocity.is_finite():
            physical.linear_velocity = Vector3.ZERO
        elif physical.linear_velocity.length() > 20.0:
            physical.linear_velocity = physical.linear_velocity.limit_length(20.0)
        if not physical.angular_velocity.is_finite():
            physical.angular_velocity = Vector3.ZERO
        elif physical.angular_velocity.length() > 10.0:
            physical.angular_velocity = physical.angular_velocity.limit_length(10.0)

func reset_simulation() -> void:
    if is_instance_valid(simulator):
        simulator.physical_bones_stop_simulation()
    active = false
    set_physics_process(false)
    last_impulse = Vector3.ZERO
