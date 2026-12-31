extends RefCounted
class_name BlackTideSkinnedCharacterBuilder

const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const Animator = preload("res://scripts/player/CharacterRigAnimator.gd")
const ArtDirection = preload("res://scripts/core/ArtDirection.gd")
const ARCHETYPES := [
    {"name":"Вектор","fabric":Color("#263A3A"),"armor":Color("#101D24"),"accent":Color("#2EC4B6")},
    {"name":"Призрак","fabric":Color("#202A35"),"armor":Color("#0B1119"),"accent":Color("#8FA2B0")},
    {"name":"Сокол","fabric":Color("#51432C"),"armor":Color("#252B28"),"accent":Color("#F59E0B")},
    {"name":"Бастион","fabric":Color("#343A3D"),"armor":Color("#171E25"),"accent":Color("#C4A46A")}
]

static func build(style_index: int = 0) -> Node3D:
    var style: Dictionary = ARCHETYPES[posmod(style_index, ARCHETYPES.size())]
    var root := Node3D.new()
    root.name = "BT_Skinned_Operator_" + str(style.name)
    var skeleton := Skeleton3D.new()
    skeleton.name = "OperatorSkeleton"
    root.add_child(skeleton)
    var defs := [
        ["root",-1,Vector3(0,0,0)],["pelvis",0,Vector3(0,0.86,0)],["spine",1,Vector3(0,0.42,0)],
        ["chest",2,Vector3(0,0.28,0)],["neck",3,Vector3(0,0.34,0)],["head",4,Vector3(0,0.12,0)],
        ["left_upper_arm",3,Vector3(-0.39,0.2,0)],["left_forearm",6,Vector3(-0.04,-0.34,0)],["left_hand",7,Vector3(-0.02,-0.28,-0.015)],
        ["right_upper_arm",3,Vector3(0.39,0.2,0)],["right_forearm",9,Vector3(0.04,-0.34,0)],["right_hand",10,Vector3(0.02,-0.28,-0.015)],
        ["left_thigh",1,Vector3(-0.17,-0.12,0)],["left_shin",12,Vector3(0,-0.39,0)],["left_boot",13,Vector3(0,-0.38,-0.06)],
        ["right_thigh",1,Vector3(0.17,-0.12,0)],["right_shin",15,Vector3(0,-0.39,0)],["right_boot",16,Vector3(0,-0.38,-0.06)]
    ]
    for d in defs:
        var index := skeleton.get_bone_count()
        skeleton.add_bone(str(d[0]))
        if int(d[1]) >= 0:
            skeleton.set_bone_parent(index, int(d[1]))
        skeleton.set_bone_rest(index, Transform3D(Basis.IDENTITY, d[2]))
    var fabric := MeshGen.material_for("skin_fabric_" + str(style.name), style.fabric, 0.08, 0.84)
    var armor := MeshGen.material_for("skin_armor_" + str(style.name), style.armor, 0.72, 0.38)
    var skin := MeshGen.material_for("skin_head", Color("#75513D"), 0.0, 0.9)
    var surface_tool := SurfaceTool.new()
    surface_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
    _ellipsoid(surface_tool, Vector3(0,0.9,0), Vector3(0.24,0.19,0.16), 1, 2, 0.22, fabric)
    _ellipsoid(surface_tool, Vector3(0,1.31,0), Vector3(0.29,0.34,0.17), 2, 3, 0.38, fabric)
    _ellipsoid(surface_tool, Vector3(0,1.35,-0.025), Vector3(0.31,0.23,0.19), 3, 2, 0.18, armor)
    _ellipsoid(surface_tool, Vector3(0,1.86,0), Vector3(0.15,0.19,0.14), 5, 4, 0.2, skin)
    for side in [-1.0, 1.0]:
        var left: bool = side < 0.0
        var upper := 6 if left else 9
        var fore := 7 if left else 10
        var hand := 8 if left else 11
        var thigh := 12 if left else 15
        var shin := 13 if left else 16
        var boot := 14 if left else 17
        _ellipsoid(surface_tool, Vector3(side*0.39,1.43,0), Vector3(0.135,0.25,0.14), upper, 3, 0.18, fabric)
        _ellipsoid(surface_tool, Vector3(side*0.44,1.12,-0.015), Vector3(0.105,0.22,0.11), fore, upper, 0.24, fabric)
        _ellipsoid(surface_tool, Vector3(side*0.46,0.91,-0.04), Vector3(0.105,0.1,0.12), hand, fore, 0.2, armor)
        _ellipsoid(surface_tool, Vector3(side*0.17,0.63,0), Vector3(0.145,0.3,0.15), thigh, 1, 0.2, fabric)
        _ellipsoid(surface_tool, Vector3(side*0.17,0.27,0.015), Vector3(0.105,0.27,0.11), shin, thigh, 0.26, fabric)
        _ellipsoid(surface_tool, Vector3(side*0.17,0.08,-0.07), Vector3(0.13,0.1,0.22), boot, shin, 0.18, armor)
        _ellipsoid(surface_tool, Vector3(side*0.46,0.89,-0.14), Vector3(0.035,0.045,0.035), hand, fore, 0.32, armor)
    var body_mesh := surface_tool.commit()
    var mesh_instance := MeshInstance3D.new()
    mesh_instance.name = "DeformingOperatorMesh"
    mesh_instance.mesh = body_mesh
    mesh_instance.skeleton = NodePath("../OperatorSkeleton")
    var skin_resource := Skin.new()
    for bone in range(skeleton.get_bone_count()):
        skin_resource.add_bind(bone, skeleton.get_bone_global_rest(bone).affine_inverse())
    mesh_instance.skin = skin_resource
    root.add_child(mesh_instance)
    _detail(root, skeleton, armor, style.accent)
    var animator := Animator.new()
    animator.name = "OperatorRigAnimator"
    root.add_child(animator)
    animator.setup(skeleton)
    root.set_meta("has_skeleton", true)
    root.set_meta("skinned_mesh", true)
    root.set_meta("rig_type", "weighted_arraymesh")
    root.set_meta("archetype", str(style.name))
    root.set_meta("bone_count", skeleton.get_bone_count())
    return root

static func _ellipsoid(st: SurfaceTool, center: Vector3, radius: Vector3, primary: int, secondary: int, blend: float, material: Material) -> void:
    var rings := 10
    var segments := 16
    for ring in range(rings):
        var v0 := float(ring) / float(rings) * PI
        var v1 := float(ring + 1) / float(rings) * PI
        for segment in range(segments):
            var u0 := float(segment) / float(segments) * TAU
            var u1 := float(segment + 1) / float(segments) * TAU
            var p00 := center + Vector3(radius.x*sin(v0)*cos(u0), radius.y*cos(v0), radius.z*sin(v0)*sin(u0))
            var p01 := center + Vector3(radius.x*sin(v0)*cos(u1), radius.y*cos(v0), radius.z*sin(v0)*sin(u1))
            var p10 := center + Vector3(radius.x*sin(v1)*cos(u0), radius.y*cos(v1), radius.z*sin(v1)*sin(u0))
            var p11 := center + Vector3(radius.x*sin(v1)*cos(u1), radius.y*cos(v1), radius.z*sin(v1)*sin(u1))
            _vertex(st,p00,primary,secondary,blend,material)
            _vertex(st,p10,primary,secondary,blend,material)
            _vertex(st,p11,primary,secondary,blend,material)
            _vertex(st,p00,primary,secondary,blend,material)
            _vertex(st,p11,primary,secondary,blend,material)
            _vertex(st,p01,primary,secondary,blend,material)

static func _vertex(st: SurfaceTool, p: Vector3, a: int, b: int, blend: float, material: Material) -> void:
    var normal := Vector3(p.x, p.y-1.0, p.z).normalized()
    st.set_normal(normal)
    st.set_bones(PackedInt32Array([a,b,0,0]))
    st.set_weights(PackedFloat32Array([1.0-blend,blend,0.0,0.0]))
    st.set_uv(Vector2(p.x*2.0,p.y*2.0))
    st.add_vertex(p)
    st.set_material(material)

static func _detail(root: Node3D, skeleton: Skeleton3D, armor: Material, accent: Color) -> void:
    var chest_anchor := BoneAttachment3D.new()
    chest_anchor.name = "WeightedChestGear"
    chest_anchor.bone_name = "chest"
    skeleton.add_child(chest_anchor)
    var carrier := MeshGen.beveled_block(Vector3(0.48,0.4,0.13), armor, 0.04)
    carrier.name = "IntegratedPlateCarrier"
    carrier.position = Vector3(0,-0.21,-0.19)
    chest_anchor.add_child(carrier)
    for side in [-1.0,1.0]:
        var pouch := MeshGen.beveled_block(Vector3(0.1,0.13,0.08), armor, 0.015)
        pouch.position = Vector3(side*0.25,-0.1,-0.18)
        chest_anchor.add_child(pouch)
    var pelvis_anchor := BoneAttachment3D.new()
    pelvis_anchor.name = "WeightedBeltGear"
    pelvis_anchor.bone_name = "pelvis"
    skeleton.add_child(pelvis_anchor)
    for side in [-1.0,1.0]:
        var belt := MeshGen.beveled_block(Vector3(0.12,0.12,0.1), armor, 0.02)
        belt.position = Vector3(side*0.23,0.14,-0.16)
        pelvis_anchor.add_child(belt)
    var head_anchor := BoneAttachment3D.new()
    head_anchor.name = "WeightedHeadGear"
    head_anchor.bone_name = "head"
    skeleton.add_child(head_anchor)
    var helmet := MeshGen.beveled_block(Vector3(0.34,0.17,0.31), armor, 0.07)
    helmet.name = "ModularHelmet"
    helmet.position = Vector3(0,0.17,0.01)
    head_anchor.add_child(helmet)
    var visor := MeshGen.beveled_block(Vector3(0.26,0.055,0.025), ArtDirection.material(Color("#2EC4B6"),0.48,0.16,true), 0.012)
    visor.name = "TacticalVisor"
    visor.position = Vector3(0,0.02,-0.13)
    head_anchor.add_child(visor)
    var stripe := MeshGen.beveled_block(Vector3(0.34,0.025,0.02), ArtDirection.shader_material(accent,0.55,0.32), 0.004)
    stripe.position = Vector3(0,-0.01,-0.21)
    chest_anchor.add_child(stripe)
