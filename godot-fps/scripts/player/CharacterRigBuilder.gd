extends RefCounted
class_name BlackTideCharacterRigBuilder

const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const RigAnimator = preload("res://scripts/player/CharacterRigAnimator.gd")

static func build_operator(style_index: int = 0) -> Node3D:
    var root := Node3D.new()
    root.name = "BT_Operator_Rigged"
    var skeleton := Skeleton3D.new()
    skeleton.name = "OperatorSkeleton"
    root.add_child(skeleton)
    var definitions := [
        ["root", -1, Vector3(0,0.0,0)],
        ["pelvis", 0, Vector3(0,0.86,0)],
        ["spine", 1, Vector3(0,0.42,0)],
        ["chest", 2, Vector3(0,0.28,0)],
        ["neck", 3, Vector3(0,0.34,0)],
        ["head", 4, Vector3(0,0.12,0)],
        ["left_upper_arm", 3, Vector3(-0.39,0.2,0)],
        ["left_forearm", 6, Vector3(-0.04,-0.34,0)],
        ["left_hand", 7, Vector3(-0.02,-0.28,-0.015)],
        ["right_upper_arm", 3, Vector3(0.39,0.2,0)],
        ["right_forearm", 9, Vector3(0.04,-0.34,0)],
        ["right_hand", 10, Vector3(0.02,-0.28,-0.015)],
        ["left_thigh", 1, Vector3(-0.17,-0.12,0)],
        ["left_shin", 12, Vector3(0,-0.39,0)],
        ["left_boot", 13, Vector3(0,-0.38,-0.06)],
        ["right_thigh", 1, Vector3(0.17,-0.12,0)],
        ["right_shin", 15, Vector3(0,-0.39,0)],
        ["right_boot", 16, Vector3(0,-0.38,-0.06)]
    ]
    for definition in definitions:
        var bone_index := skeleton.get_bone_count()
        skeleton.add_bone(str(definition[0]))
        if int(definition[1]) >= 0:
            skeleton.set_bone_parent(bone_index, int(definition[1]))
        skeleton.set_bone_rest(bone_index, Transform3D(Basis.IDENTITY, definition[2]))
    var fabric_colors: Array[Color] = [
        Color(0.12,0.17,0.15), Color(0.2,0.22,0.18), Color(0.34,0.25,0.16),
        Color(0.07,0.09,0.11), Color(0.35,0.39,0.38), Color(0.13,0.19,0.24)
    ]
    var fabric := MeshGen.material_for("rig_fabric_%d" % posmod(style_index, fabric_colors.size()), fabric_colors[posmod(style_index, fabric_colors.size())], 0.06, 0.91)
    var armor := MeshGen.material_for("rig_armor_%d" % posmod(style_index, fabric_colors.size()), Color(0.055,0.085,0.09), 0.64, 0.42)
    var skin := MeshGen.material_for("rig_skin", Color(0.34,0.23,0.18), 0.0, 0.86)
    var visor := MeshGen.glass_material()
    _attach_part(skeleton, "pelvis", "PelvisArmor", Vector3(0,0,0), Vector3(0.42,0.28,0.28), armor)
    _attach_part(skeleton, "spine", "Torso", Vector3(0,0.06,0), Vector3(0.62,0.66,0.34), fabric)
    _attach_part(skeleton, "chest", "PlateCarrier", Vector3(0,0,0.02), Vector3(0.53,0.46,0.16), armor)
    _attach_part(skeleton, "chest", "FrontPouches", Vector3(0,-0.13,-0.105), Vector3(0.42,0.13,0.075), fabric)
    _attach_part(skeleton, "head", "Head", Vector3(0,0,0), Vector3(0.31,0.37,0.29), skin)
    _attach_part(skeleton, "head", "BallisticHelmet", Vector3(0,0.13,0.015), Vector3(0.36,0.22,0.34), armor)
    _attach_part(skeleton, "head", "EyeVisor", Vector3(0,0.015,-0.15), Vector3(0.28,0.075,0.025), visor)
    for bone_name in ["left_upper_arm","right_upper_arm"]:
        _attach_part(skeleton, bone_name, "Sleeve", Vector3(0,-0.16,0), Vector3(0.2,0.39,0.22), fabric)
    for bone_name in ["left_forearm","right_forearm"]:
        _attach_part(skeleton, bone_name, "ForearmGuard", Vector3(0,-0.13,-0.015), Vector3(0.19,0.32,0.22), armor)
    for bone_name in ["left_hand","right_hand"]:
        _attach_part(skeleton, bone_name, "TacticalGlove", Vector3(0,-0.01,-0.02), Vector3(0.15,0.12,0.2), armor)
    for bone_name in ["left_thigh","right_thigh"]:
        _attach_part(skeleton, bone_name, "CombatTrousers", Vector3(0,-0.18,0), Vector3(0.25,0.43,0.3), fabric)
        _attach_part(skeleton, bone_name, "ThighUtilityPouch", Vector3(0.0,-0.04,-0.16), Vector3(0.16,0.17,0.09), armor)
    for bone_name in ["left_shin","right_shin"]:
        _attach_part(skeleton, bone_name, "KneeAndShinGuard", Vector3(0,-0.15,-0.015), Vector3(0.25,0.27,0.31), armor)
    for bone_name in ["left_boot","right_boot"]:
        _attach_part(skeleton, bone_name, "TacticalBoot", Vector3(0,-0.02,-0.1), Vector3(0.23,0.16,0.39), armor)
    var animator := RigAnimator.new()
    animator.name = "OperatorRigAnimator"
    root.add_child(animator)
    animator.setup(skeleton)
    root.set_meta("has_skeleton", true)
    root.set_meta("bone_count", skeleton.get_bone_count())
    root.set_meta("rig_type", "rigid_bone_attachments")
    return root

static func _attach_part(skeleton: Skeleton3D, bone_name: String, part_name: String, local_position: Vector3, dimensions: Vector3, material: Material) -> void:
    var attachment := BoneAttachment3D.new()
    attachment.name = part_name + "Attachment"
    attachment.bone_name = bone_name
    skeleton.add_child(attachment)
    var mesh_node := MeshGen.beveled_block(dimensions, material, 0.035)
    mesh_node.name = part_name
    mesh_node.position = local_position
    attachment.add_child(mesh_node)
