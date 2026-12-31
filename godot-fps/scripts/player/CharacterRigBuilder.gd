extends RefCounted
class_name BlackTideCharacterRigBuilder

const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const RigAnimator = preload("res://scripts/player/CharacterRigAnimator.gd")
const SkinnedBuilder = preload("res://scripts/player/SkinnedCharacterBuilder.gd")

static func build_operator(style_index: int = 0) -> Node3D:
    return SkinnedBuilder.build(style_index)

static func _attach_part(skeleton: Skeleton3D, bone_name: String, part_name: String, local_position: Vector3, dimensions: Vector3, material: Material) -> void:
    var attachment := BoneAttachment3D.new()
    attachment.name = part_name + "Attachment"
    attachment.bone_name = bone_name
    skeleton.add_child(attachment)

    var mesh_node := MeshInstance3D.new()
    mesh_node.name = part_name
    if part_name == "Head":
        var head_mesh := SphereMesh.new()
        head_mesh.radius = 0.5
        head_mesh.height = 1.0
        head_mesh.radial_segments = 24
        head_mesh.rings = 16
        mesh_node.mesh = head_mesh
        mesh_node.scale = dimensions
    elif part_name == "BallisticHelmet":
        var helmet_mesh := SphereMesh.new()
        helmet_mesh.radius = 0.5
        helmet_mesh.height = 0.8
        helmet_mesh.radial_segments = 28
        helmet_mesh.rings = 16
        mesh_node.mesh = helmet_mesh
        mesh_node.scale = dimensions
    elif part_name in ["Sleeve", "ForearmGuard", "CombatTrousers", "KneeAndShinGuard", "TacticalBoot", "TacticalGlove"]:
        var soft_mesh := CapsuleMesh.new()
        soft_mesh.radius = 0.5
        soft_mesh.height = 1.8
        soft_mesh.radial_segments = 20
        soft_mesh.rings = 8
        mesh_node.mesh = soft_mesh
        mesh_node.scale = Vector3(dimensions.x, dimensions.y / 1.8, dimensions.z)
    else:
        mesh_node = MeshGen.beveled_block(dimensions, material, 0.035)
        mesh_node.name = part_name
    mesh_node.material_override = material
    mesh_node.position = local_position
    attachment.add_child(mesh_node)


static func apply_costume(skeleton: Skeleton3D, outfit_id: String) -> void:
    if not is_instance_valid(skeleton):
        return
    for child in skeleton.get_children():
        if child.name.begins_with("Costume_"):
            child.queue_free()
        if child is BoneAttachment3D:
            child.visible = outfit_id == "tactical_default" or not (str(child.name) in ["PelvisArmorAttachment","PlateCarrierAttachment","FrontPouchesAttachment","BallisticHelmetAttachment","EyeVisorAttachment","ForearmGuardAttachment","TacticalGloveAttachment","ThighUtilityPouchAttachment","KneeAndShinGuardAttachment","TacticalBootAttachment"])
    if outfit_id == "tactical_default":
        skeleton.set_meta("equipped_costume",outfit_id)
        return
    var jacket := MeshGen.material_for("costume_%s_jacket" % outfit_id, Color(0.055,0.12,0.24) if outfit_id == "business_classic" else (Color(0.52,0.055,0.075) if outfit_id == "holiday_knit" else Color(0.055,0.24,0.16)), 0.08, 0.78)
    var accent := MeshGen.material_for("costume_%s_accent" % outfit_id, Color(0.82,0.68,0.34) if outfit_id == "business_classic" else Color(0.9,0.76,0.18), 0.18, 0.62)
    var shirt := MeshGen.material_for("costume_%s_shirt" % outfit_id, Color(0.88,0.88,0.82), 0.0, 0.9)
    var dark := MeshGen.material_for("costume_%s_trousers" % outfit_id, Color(0.035,0.055,0.085) if outfit_id == "business_classic" else Color(0.075,0.09,0.105), 0.05, 0.86)
    var green := MeshGen.material_for("costume_%s_green" % outfit_id, Color(0.045,0.3,0.16), 0.0, 0.9)
    var red := MeshGen.material_for("costume_%s_red" % outfit_id, Color(0.72,0.035,0.055), 0.0, 0.9)
    if outfit_id == "business_classic":
        _costume_part(skeleton, "chest", "Costume_Jacket", Vector3(0,0.0,-0.075), Vector3(0.59,0.49,0.19), jacket)
        _costume_part(skeleton, "chest", "Costume_Shirt", Vector3(0,0.015,-0.18), Vector3(0.22,0.39,0.045), shirt)
        _costume_part(skeleton, "chest", "Costume_Tie", Vector3(0,-0.035,-0.211), Vector3(0.055,0.29,0.025), red)
        for side in [-1.0,1.0]:
            var lapel := MeshGen.beveled_block(Vector3(0.095,0.31,0.035),shirt,0.012)
            lapel.position = Vector3(side*0.105,0.045,-0.19)
            lapel.rotation.z = side*deg_to_rad(-12)
            var attachment := _costume_attachment(skeleton,"chest","Costume_Lapel_%s" % str(side))
            attachment.add_child(lapel)
            _costume_part(skeleton, "left_upper_arm" if side < 0 else "right_upper_arm", "Costume_SuitSleeve", Vector3(0,-0.16,0), Vector3(0.215,0.4,0.235), jacket)
            _costume_part(skeleton, "left_thigh" if side < 0 else "right_thigh", "Costume_DressTrousers", Vector3(0,-0.18,0.025), Vector3(0.255,0.44,0.305), dark)
            _costume_part(skeleton, "left_boot" if side < 0 else "right_boot", "Costume_DressShoe", Vector3(0,-0.02,-0.11), Vector3(0.235,0.13,0.4), dark)
        _costume_part(skeleton, "chest", "Costume_PocketSquare", Vector3(0.19,0.12,-0.18), Vector3(0.075,0.045,0.018), shirt)
    elif outfit_id == "holiday_casual":
        _costume_part(skeleton, "chest", "Costume_LightZipJacket", Vector3(0,0,-0.08), Vector3(0.59,0.49,0.2), green)
        _costume_part(skeleton, "chest", "Costume_ZipPanel", Vector3(0,0,-0.188), Vector3(0.045,0.43,0.025), accent)
        _costume_part(skeleton, "chest", "Costume_Scarf", Vector3(0,0.2,-0.18), Vector3(0.34,0.095,0.09), red)
        _costume_part(skeleton, "head", "Costume_KnitCap", Vector3(0,0.205,0.015), Vector3(0.34,0.13,0.33), red)
        for side in [-1.0,1.0]:
            _costume_part(skeleton, "left_upper_arm" if side < 0 else "right_upper_arm", "Costume_LightSleeve", Vector3(0,-0.16,0), Vector3(0.205,0.39,0.225), green)
            _costume_part(skeleton, "left_thigh" if side < 0 else "right_thigh", "Costume_CasualTrousers", Vector3(0,-0.18,0.025), Vector3(0.255,0.43,0.3), dark)
            _costume_part(skeleton, "left_boot" if side < 0 else "right_boot", "Costume_CasualSneaker", Vector3(0,-0.02,-0.11), Vector3(0.235,0.14,0.4), dark)
    else:
        _costume_part(skeleton, "chest", "Costume_ChristmasSweater", Vector3(0,0,-0.075), Vector3(0.59,0.5,0.2), red)
        _costume_part(skeleton, "chest", "Costume_SweaterCollar", Vector3(0,0.205,-0.17), Vector3(0.3,0.055,0.045), green)
        _costume_part(skeleton, "chest", "Costume_SnowflakeBand", Vector3(0,-0.11,-0.18), Vector3(0.54,0.075,0.025), green)
        for side in [-1.0,1.0]:
            _costume_part(skeleton, "left_upper_arm" if side < 0 else "right_upper_arm", "Costume_KnitSleeve", Vector3(0,-0.16,0), Vector3(0.205,0.39,0.225), red)
            _costume_part(skeleton, "left_thigh" if side < 0 else "right_thigh", "Costume_WinterTrousers", Vector3(0,-0.18,0.025), Vector3(0.255,0.43,0.3), dark)
            _costume_part(skeleton, "left_boot" if side < 0 else "right_boot", "Costume_WinterBoot", Vector3(0,-0.02,-0.11), Vector3(0.235,0.14,0.4), dark)
        for row in range(2):
            for col in range(5):
                var snow := MeshGen.beveled_block(Vector3(0.035,0.035,0.018),shirt,0.004)
                snow.position = Vector3(-0.18+float(col)*0.09,0.07-float(row)*0.12,-0.198)
                snow.rotation.z = deg_to_rad(45)
                var decoration := _costume_attachment(skeleton,"chest","Costume_Snow_%d_%d" % [row,col])
                decoration.add_child(snow)
    skeleton.set_meta("equipped_costume",outfit_id)

static func _costume_attachment(skeleton: Skeleton3D, bone_name: String, node_name: String) -> BoneAttachment3D:
    var attachment := BoneAttachment3D.new()
    attachment.name = node_name
    attachment.bone_name = bone_name
    skeleton.add_child(attachment)
    return attachment

static func _costume_part(skeleton: Skeleton3D, bone_name: String, part_name: String, local_position: Vector3, dimensions: Vector3, material: Material) -> void:
    var attachment := _costume_attachment(skeleton,bone_name,part_name)
    var mesh_node := MeshGen.beveled_block(dimensions,material,0.025)
    mesh_node.name = part_name + "Mesh"
    mesh_node.position = local_position
    attachment.add_child(mesh_node)
