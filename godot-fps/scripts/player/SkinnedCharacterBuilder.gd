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
    root.add_to_group("player_operator")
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
    for eye in [["Eye_L", Vector3(-0.058,0.083,-0.11)], ["Eye_R", Vector3(0.058,0.083,-0.11)]]:
        var eye_index := skeleton.get_bone_count()
        skeleton.add_bone(str(eye[0]))
        skeleton.set_bone_parent(eye_index, 5)
        skeleton.set_bone_rest(eye_index, Transform3D(Basis.IDENTITY, eye[1]))
    var glove_armor := MeshGen.material_for("skin_glove_phalanx", Color("#111a20"), 0.46, 0.48)
    glove_armor.cull_mode = BaseMaterial3D.CULL_DISABLED
    for side in ["left", "right"]:
        var hand_bone := 8 if side == "left" else 11
        for finger in ["thumb", "index", "middle", "ring", "pinky"]:
            var parent_bone := hand_bone
            for phalanx in range(1, 4):
                var finger_index := skeleton.get_bone_count()
                skeleton.add_bone("%s_%s_%d" % [side, finger, phalanx])
                skeleton.set_bone_parent(finger_index, parent_bone)
                var spread := -0.035 if finger in ["thumb", "index"] else (0.035 if finger in ["ring", "pinky"] else 0.0)
                skeleton.set_bone_rest(finger_index, Transform3D(Basis.IDENTITY, Vector3(spread, -0.025, -0.018)))
                var phalanx_mesh := MeshGen.beveled_block(Vector3(0.034, 0.058, 0.026), glove_armor, 0.008)
                phalanx_mesh.name = "Glove_%s_%s_Phalanx_%d" % [side, finger, phalanx]
                _attach_gear(skeleton, "%s_%s_%d" % [side, finger, phalanx], phalanx_mesh, Vector3(0.0, -0.025, -0.012))
                parent_bone = finger_index
    var fabric := MeshGen.material_for("skin_fabric_" + str(style.name), style.fabric, 0.08, 0.84)
    var armor := MeshGen.material_for("skin_armor_" + str(style.name), style.armor, 0.72, 0.38)
    var skin := MeshGen.material_for("skin_head", Color("#75513D"), 0.0, 0.9)
    # The operator mesh is viewed from every angle in the lobby and can be mirrored by skinning transforms.
    # Double-sided rendering prevents thin weighted anatomy/armor surfaces from disappearing on WebGL/mobile.
    fabric.cull_mode = BaseMaterial3D.CULL_DISABLED
    armor.cull_mode = BaseMaterial3D.CULL_DISABLED
    skin.cull_mode = BaseMaterial3D.CULL_DISABLED
    var fabric_tool := SurfaceTool.new()
    var armor_tool := SurfaceTool.new()
    var skin_tool := SurfaceTool.new()
    fabric_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
    armor_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
    skin_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
    _ellipsoid(fabric_tool, Vector3(0,0.9,0), Vector3(0.24,0.19,0.16), 1, 2, 0.22)
    _ellipsoid(fabric_tool, Vector3(0,1.31,0), Vector3(0.29,0.34,0.17), 2, 3, 0.38)
    _ellipsoid(fabric_tool, Vector3(0,1.16,0.005), Vector3(0.235,0.20,0.15), 2, 3, 0.30)
    _ellipsoid(armor_tool, Vector3(0,1.35,-0.025), Vector3(0.31,0.23,0.19), 3, 2, 0.18)
    _ellipsoid(skin_tool, Vector3(0,1.68,0), Vector3(0.105,0.16,0.11), 4, 3, 0.18)
    _ellipsoid(skin_tool, Vector3(0,1.86,0), Vector3(0.15,0.19,0.14), 5, 4, 0.2)
    # Secondary facial anatomy volumes: jaw, cheek planes, brow and ears.
    _ellipsoid(skin_tool, Vector3(0,1.755,-0.052), Vector3(0.112,0.105,0.105), 5, 4, 0.28)
    for side in [-1.0, 1.0]:
        _ellipsoid(skin_tool, Vector3(side*0.095,1.865,-0.035), Vector3(0.058,0.085,0.082), 5, 4, 0.22)
        _ellipsoid(skin_tool, Vector3(side*0.142,1.855,0.005), Vector3(0.028,0.052,0.038), 5, 4, 0.2)
        _ellipsoid(skin_tool, Vector3(side*0.061,1.91,-0.105), Vector3(0.052,0.035,0.032), 5, 4, 0.18)
        _ellipsoid(skin_tool, Vector3(side*0.038,1.79,-0.112), Vector3(0.045,0.035,0.035), 5, 4, 0.18)
    _ellipsoid(skin_tool, Vector3(0,1.835,-0.125), Vector3(0.028,0.045,0.045), 5, 4, 0.15)
    _ellipsoid(skin_tool, Vector3(0,1.795,-0.132), Vector3(0.045,0.018,0.025), 5, 4, 0.18)
    # Clavicle and neck tendon transitions improve the exposed anatomy silhouette.
    for side in [-1.0, 1.0]:
        _ellipsoid(skin_tool, Vector3(side*0.105,1.69,0.005), Vector3(0.105,0.035,0.045), 4, 3, 0.24)
        _ellipsoid(skin_tool, Vector3(side*0.035,1.72,-0.045), Vector3(0.026,0.075,0.03), 4, 3, 0.2)
    for side in [-1.0, 1.0]:
        var left: bool = side < 0.0
        var upper := 6 if left else 9
        var fore := 7 if left else 10
        var hand := 8 if left else 11
        var thigh := 12 if left else 15
        var shin := 13 if left else 16
        var boot := 14 if left else 17
        _ellipsoid(fabric_tool, Vector3(side*0.36,1.49,0), Vector3(0.16,0.18,0.15), upper, 3, 0.18)
        _ellipsoid(fabric_tool, Vector3(side*0.39,1.39,0), Vector3(0.125,0.20,0.13), upper, 3, 0.18)
        _ellipsoid(fabric_tool, Vector3(side*0.44,1.12,-0.015), Vector3(0.105,0.22,0.11), fore, upper, 0.24)
        _ellipsoid(armor_tool, Vector3(side*0.46,0.91,-0.04), Vector3(0.105,0.1,0.12), hand, fore, 0.2)
        _ellipsoid(fabric_tool, Vector3(side*0.17,0.63,0), Vector3(0.145,0.3,0.15), thigh, 1, 0.2)
        _ellipsoid(fabric_tool, Vector3(side*0.17,0.27,0.015), Vector3(0.105,0.27,0.11), shin, thigh, 0.26)
        _ellipsoid(armor_tool, Vector3(side*0.17,0.08,-0.07), Vector3(0.13,0.1,0.22), boot, shin, 0.18)
        _ellipsoid(armor_tool, Vector3(side*0.46,0.89,-0.14), Vector3(0.035,0.045,0.035), hand, fore, 0.32)
    fabric_tool.set_material(fabric)
    armor_tool.set_material(armor)
    skin_tool.set_material(skin)
    var skin_resource := Skin.new()
    for bone in range(skeleton.get_bone_count()):
        skin_resource.add_bind(bone, skeleton.get_bone_global_rest(bone).affine_inverse())
    _add_skinned_surface(root, "OperatorFabricMesh", fabric_tool.commit(), skin_resource)
    _add_skinned_surface(root, "OperatorArmorMesh", armor_tool.commit(), skin_resource)
    _add_skinned_surface(root, "OperatorAnatomyMesh", skin_tool.commit(), skin_resource)
    _detail(root, skeleton, armor, style.accent, str(style.name))
    _attach_authored_face(root, skeleton, str(style.name))
    _apply_mobile_operator_material_contract(root)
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



static func _apply_mobile_operator_material_contract(node: Node) -> void:
    if node is MeshInstance3D:
        var mesh_node := node as MeshInstance3D
        if mesh_node.material_override is StandardMaterial3D:
            (mesh_node.material_override as StandardMaterial3D).cull_mode = BaseMaterial3D.CULL_DISABLED
        if mesh_node.mesh is ArrayMesh:
            var mesh := mesh_node.mesh as ArrayMesh
            for surface_index in range(mesh.get_surface_count()):
                var surface_material := mesh_node.get_surface_override_material(surface_index)
                if surface_material == null:
                    surface_material = mesh.surface_get_material(surface_index)
                if surface_material is StandardMaterial3D:
                    (surface_material as StandardMaterial3D).cull_mode = BaseMaterial3D.CULL_DISABLED
    for child in node.get_children():
        _apply_mobile_operator_material_contract(child)

static func _attach_gear(skeleton: Skeleton3D, bone_name: String, mesh_node: MeshInstance3D, local_position: Vector3) -> void:
    var attachment := BoneAttachment3D.new()
    attachment.name = mesh_node.name + "Attachment"
    attachment.bone_name = bone_name
    skeleton.add_child(attachment)
    mesh_node.position = local_position
    attachment.add_child(mesh_node)

static func _add_skinned_surface(root: Node3D, mesh_name: String, mesh: ArrayMesh, skin_resource: Skin) -> void:
    var instance := MeshInstance3D.new()
    instance.name = mesh_name
    instance.mesh = mesh
    instance.skeleton = NodePath("../OperatorSkeleton")
    instance.skin = skin_resource
    root.add_child(instance)

static func _ellipsoid(st: SurfaceTool, center: Vector3, radius: Vector3, primary: int, secondary: int, blend: float) -> void:
    var rings := 18
    var segments := 32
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
            _vertex(st,p00,center,radius,primary,secondary,blend)
            _vertex(st,p11,center,radius,primary,secondary,blend)
            _vertex(st,p10,center,radius,primary,secondary,blend)
            _vertex(st,p00,center,radius,primary,secondary,blend)
            _vertex(st,p01,center,radius,primary,secondary,blend)
            _vertex(st,p11,center,radius,primary,secondary,blend)

static func _vertex(st: SurfaceTool, p: Vector3, center: Vector3, radius: Vector3, a: int, b: int, blend: float) -> void:
    var normal := Vector3((p.x-center.x)/(radius.x*radius.x),(p.y-center.y)/(radius.y*radius.y),(p.z-center.z)/(radius.z*radius.z)).normalized()
    st.set_normal(normal)
    st.set_bones(PackedInt32Array([a,b,0,0]))
    st.set_weights(PackedFloat32Array([1.0-blend,blend,0.0,0.0]))
    st.set_uv(Vector2(p.x*2.0,p.y*2.0))
    st.add_vertex(p)

static func _detail(root: Node3D, skeleton: Skeleton3D, armor: Material, accent: Color, archetype_name: String) -> void:
    var chest_anchor := BoneAttachment3D.new()
    chest_anchor.name = "WeightedChestGear"
    chest_anchor.bone_name = "chest"
    skeleton.add_child(chest_anchor)
    var carrier := MeshGen.beveled_block(Vector3(0.48,0.4,0.13), armor, 0.04)
    carrier.name = "IntegratedPlateCarrier"
    carrier.position = Vector3(0,-0.21,-0.19)
    chest_anchor.add_child(carrier)
    # Segmented ceramic strike-face inserts and floating edge rails.
    var plate_face := MeshGen.material_for("skin_ceramic_strike_face",Color("#26343A"),0.78,0.31)
    var plate_edge := MeshGen.material_for("skin_plate_edge",Color("#111A20"),0.82,0.39)
    for plate_index in range(3):
        var plate_x := -0.145 + float(plate_index) * 0.145
        var strike_plate := MeshGen.beveled_block(Vector3(0.132,0.245,0.035),plate_face,0.022)
        strike_plate.name = "SegmentedStrikePlate_%02d" % plate_index
        strike_plate.position = Vector3(plate_x,-0.205,-0.265)
        chest_anchor.add_child(strike_plate)
        var edge_rail := MeshGen.beveled_block(Vector3(0.012,0.225,0.012),plate_edge,0.003)
        edge_rail.name = "StrikePlateEdgeRail_%02d" % plate_index
        edge_rail.position = Vector3(plate_x+0.061,-0.205,-0.287)
        chest_anchor.add_child(edge_rail)
    var trauma_pad := MeshGen.beveled_block(Vector3(0.115,0.075,0.025),armor,0.012)
    trauma_pad.name = "LowerCarrierTraumaPad"
    trauma_pad.position = Vector3(0,-0.405,-0.24)
    chest_anchor.add_child(trauma_pad)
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
    var visor_material := MeshGen.material_for("skin_tactical_visor", Color("#2EC4B6"), 0.48, 0.16)
    visor_material.emission_enabled = true
    visor_material.emission = Color("#2EC4B6")
    visor_material.emission_energy_multiplier = 0.38
    visor_material.cull_mode = BaseMaterial3D.CULL_DISABLED
    var visor := MeshGen.beveled_block(Vector3(0.26,0.055,0.025), visor_material, 0.012)
    visor.name = "TacticalVisor"
    visor.position = Vector3(0,0.02,-0.13)
    head_anchor.add_child(visor)
    var stripe_material := MeshGen.material_for("skin_carrier_accent_" + archetype_name, accent, 0.55, 0.32)
    stripe_material.emission_enabled = true
    stripe_material.emission = accent
    stripe_material.emission_energy_multiplier = 0.22
    stripe_material.cull_mode = BaseMaterial3D.CULL_DISABLED
    var stripe := MeshGen.beveled_block(Vector3(0.34,0.025,0.02), stripe_material, 0.004)
    stripe.position = Vector3(0,-0.01,-0.21)
    chest_anchor.add_child(stripe)

    var webbing := MeshGen.material_for("skin_webbing",Color("#101b20"),0.16,0.86)
    var polymer := MeshGen.material_for("skin_hard_polymer",Color("#080f14"),0.42,0.44)
    var fabric_edge := MeshGen.material_for("skin_fabric_edge",Color("#344039"),0.05,0.92)
    var steel := MeshGen.material_for("skin_operator_steel",Color("#303c43"),0.88,0.28)
    # Front carrier: individually modelled magazine pouches, buckles and radio.
    for index in range(4):
        var pouch := MeshGen.beveled_block(Vector3(0.095,0.13,0.075),polymer,0.014)
        pouch.name = "MagazinePouch_%02d" % index
        pouch.position = Vector3(-0.17+float(index)*0.113,-0.29,-0.205)
        chest_anchor.add_child(pouch)
        var flap := MeshGen.beveled_block(Vector3(0.083,0.032,0.012),fabric_edge,0.005)
        flap.position = pouch.position + Vector3(0,0.061,-0.043)
        chest_anchor.add_child(flap)
        var buckle := MeshGen.beveled_block(Vector3(0.024,0.018,0.012),steel,0.003)
        buckle.position = pouch.position + Vector3(0,0.065,-0.052)
        chest_anchor.add_child(buckle)
    var radio := MeshGen.beveled_block(Vector3(0.09,0.18,0.065),polymer,0.012)
    radio.name = "ShoulderRadio"
    radio.position = Vector3(-0.28,-0.06,-0.08)
    chest_anchor.add_child(radio)
    var antenna := MeshGen.beveled_block(Vector3(0.012,0.16,0.012),steel,0.003)
    antenna.position = Vector3(-0.29,0.12,-0.08)
    chest_anchor.add_child(antenna)
    var utility_backpack := MeshGen.beveled_block(Vector3(0.38,0.52,0.19),fabric_edge,0.045)
    utility_backpack.name = "FieldBackpack"
    utility_backpack.position = Vector3(0,-0.12,0.17)
    chest_anchor.add_child(utility_backpack)
    for side in [-1.0,1.0]:
        var harness := MeshGen.beveled_block(Vector3(0.055,0.38,0.025),webbing,0.01)
        harness.position = Vector3(side*0.19,-0.08,-0.17)
        harness.rotation.z = side*deg_to_rad(-8)
        chest_anchor.add_child(harness)
        var shoulder := MeshGen.beveled_block(Vector3(0.22,0.17,0.24),polymer,0.035)
        shoulder.name = "BallisticShoulder_%s" % str(side)
        _attach_gear(skeleton,"left_upper_arm" if side < 0 else "right_upper_arm",shoulder,Vector3(side*0.01,0.13,-0.005))
        var elbow := MeshGen.beveled_block(Vector3(0.15,0.14,0.17),polymer,0.025)
        _attach_gear(skeleton,"left_forearm" if side < 0 else "right_forearm",elbow,Vector3(0,-0.12,-0.01))
        var knee := MeshGen.beveled_block(Vector3(0.19,0.18,0.09),polymer,0.03)
        knee.name = "ArticulatedKneePad"
        _attach_gear(skeleton,"left_shin" if side < 0 else "right_shin",knee,Vector3(0,0.14,-0.085))
        var boot_guard := MeshGen.beveled_block(Vector3(0.17,0.07,0.23),steel,0.018)
        _attach_gear(skeleton,"left_boot" if side < 0 else "right_boot",boot_guard,Vector3(0,0.015,-0.02))
        var thigh_pouch := MeshGen.beveled_block(Vector3(0.13,0.18,0.075),fabric_edge,0.018)
        _attach_gear(skeleton,"left_thigh" if side < 0 else "right_thigh",thigh_pouch,Vector3(0.07,-0.02,-0.095))
        var headset := MeshGen.beveled_block(Vector3(0.075,0.11,0.12),polymer,0.018)
        headset.name = "CommsEarCup_%s" % str(side)
        _attach_gear(skeleton,"head",headset,Vector3(side*0.15,-0.015,0.005))
    # Authored garment construction details: reinforced seams, fabric panels and articulated closures.
    var seam := MeshGen.material_for("skin_garment_seam",Color("#182522"),0.02,0.94)
    var stitch := MeshGen.material_for("skin_garment_stitch",Color("#697064"),0.0,0.98)
    var rubber := MeshGen.material_for("skin_boot_rubber",Color("#090d10"),0.02,0.88)
    var ceramic := MeshGen.material_for("skin_helmet_ceramic",Color("#27343a"),0.48,0.42)
    # Double-stitched carrier perimeter and segmented MOLLE channels.
    for side in [-1.0, 1.0]:
        var carrier_edge := MeshGen.beveled_block(Vector3(0.018,0.36,0.018),seam,0.003)
        carrier_edge.position = Vector3(side*0.225,-0.205,-0.274)
        chest_anchor.add_child(carrier_edge)
        for stitch_index in range(6):
            var stitch_mark := MeshGen.beveled_block(Vector3(0.008,0.008,0.006),stitch,0.001)
            stitch_mark.position = Vector3(side*0.225,-0.34+float(stitch_index)*0.055,-0.286)
            chest_anchor.add_child(stitch_mark)
        for row in range(3):
            var molle := MeshGen.beveled_block(Vector3(0.19,0.018,0.012),webbing,0.003)
            molle.position = Vector3(side*0.105,-0.105-float(row)*0.065,-0.268)
            chest_anchor.add_child(molle)
        var shoulder_patch := MeshGen.beveled_block(Vector3(0.105,0.075,0.012),fabric_edge,0.012)
        shoulder_patch.name = "UnitPatch_%d" % int(side)
        _attach_gear(skeleton,"left_upper_arm" if side < 0 else "right_upper_arm",shoulder_patch,Vector3(side*0.015,0.19,-0.092))
        var sleeve_reinforcement := MeshGen.beveled_block(Vector3(0.145,0.11,0.018),seam,0.012)
        sleeve_reinforcement.name = "SleeveElbowReinforcement_%d" % int(side)
        _attach_gear(skeleton,"left_forearm" if side < 0 else "right_forearm",sleeve_reinforcement,Vector3(0,-0.12,-0.102))
        var forearm_band := MeshGen.beveled_block(Vector3(0.22,0.025,0.018),webbing,0.004)
        _attach_gear(skeleton,"left_forearm" if side < 0 else "right_forearm",forearm_band,Vector3(0,-0.205,-0.005))
        var boot_outsole := MeshGen.beveled_block(Vector3(0.205,0.035,0.29),rubber,0.012)
        boot_outsole.name = "TreadedBootOutsole_%d" % int(side)
        _attach_gear(skeleton,"left_boot" if side < 0 else "right_boot",boot_outsole,Vector3(0,-0.045,-0.015))
        var boot_toe := MeshGen.beveled_block(Vector3(0.17,0.105,0.13),ceramic,0.022)
        boot_toe.name = "ReinforcedBootToe_%s" % str(side)
        _attach_gear(skeleton,"left_boot" if side < 0 else "right_boot",boot_toe,Vector3(0,0.035,-0.14))
        # Individual lace bridges and eyelets add readable boot construction at close range.
        for lace in range(4):
            var lace_bridge := MeshGen.beveled_block(Vector3(0.095,0.012,0.014),steel,0.003)
            lace_bridge.name = "BootLaceBridge_%s_%02d" % [str(side),lace]
            _attach_gear(skeleton,"left_boot" if side < 0 else "right_boot",lace_bridge,Vector3(0,0.085-float(lace)*0.027,-0.115))
        var glove_knuckle := MeshGen.beveled_block(Vector3(0.105,0.055,0.055),ceramic,0.012)
        glove_knuckle.name = "GloveKnuckleGuard_%d" % int(side)
        _attach_gear(skeleton,"left_hand" if side < 0 else "right_hand",glove_knuckle,Vector3(0,-0.025,-0.035))
    # Helmet accessory rail, front mount and rear retention hardware.
    var helmet_mount := MeshGen.beveled_block(Vector3(0.11,0.065,0.08),steel,0.012)
    helmet_mount.name = "HelmetNightVisionMount"
    _attach_gear(skeleton,"head",helmet_mount,Vector3(0,0.105,-0.145))
    for side in [-1.0,1.0]:
        var helmet_rail := MeshGen.beveled_block(Vector3(0.025,0.11,0.19),ceramic,0.006)
        helmet_rail.name = "HelmetAccessoryRail_%s" % str(side)
        _attach_gear(skeleton,"head",helmet_rail,Vector3(side*0.17,0.12,-0.005))
        var retention := MeshGen.beveled_block(Vector3(0.018,0.14,0.018),webbing,0.004)
        _attach_gear(skeleton,"head",retention,Vector3(side*0.11,-0.025,-0.105))
    # Backpack compression straps and external utility loops.
    for row in range(3):
        var pack_strap := MeshGen.beveled_block(Vector3(0.34,0.022,0.018),webbing,0.004)
        pack_strap.name = "BackpackCompressionStrap_%02d" % row
        pack_strap.position = Vector3(0,-0.30+float(row)*0.15,0.275)
        chest_anchor.add_child(pack_strap)
        var pack_buckle := MeshGen.beveled_block(Vector3(0.045,0.035,0.018),steel,0.005)
        pack_buckle.position = Vector3(0.12,-0.30+float(row)*0.15,0.29)
        chest_anchor.add_child(pack_buckle)
    for side in [-1.0,1.0]:
        var thigh_seam := MeshGen.beveled_block(Vector3(0.018,0.25,0.018),seam,0.003)
        _attach_gear(skeleton,"left_thigh" if side < 0 else "right_thigh",thigh_seam,Vector3(side*0.095,0,-0.085))
        var cargo_flap := MeshGen.beveled_block(Vector3(0.12,0.045,0.018),fabric_edge,0.006)
        _attach_gear(skeleton,"left_thigh" if side < 0 else "right_thigh",cargo_flap,Vector3(0.07,0.055,-0.14))
    var belt_buckle := MeshGen.beveled_block(Vector3(0.12,0.065,0.035),steel,0.01)
    belt_buckle.name = "BeltBuckle"
    _attach_gear(skeleton,"pelvis",belt_buckle,Vector3(0,-0.02,-0.17))
    for side in [-1.0,1.0]:
        var belt_cell := MeshGen.beveled_block(Vector3(0.12,0.13,0.1),polymer,0.015)
        belt_cell.name = "UtilityCell_%s" % str(side)
        _attach_gear(skeleton,"pelvis",belt_cell,Vector3(side*0.28,0.08,-0.02))

static func _attach_authored_face(root: Node3D, skeleton: Skeleton3D, operator_name: String) -> void:
    var file_code: String = str({
        "Вектор": "Vector",
        "Призрак": "Ghost",
        "Сокол": "Falcon",
        "Бастион": "Bastion"
    }.get(operator_name, "Vector"))
    var scene_path := "res://assets/models/generated/characters/" + str(file_code) + ".glb"
    if not ResourceLoader.exists(scene_path):
        root.set_meta("facial_asset_missing", true)
        return
    var packed := load(scene_path) as PackedScene
    if packed == null:
        root.set_meta("facial_asset_missing", true)
        return
    var attachment := BoneAttachment3D.new()
    attachment.name = "AuthoredFaceAttachment"
    attachment.bone_name = "head"
    skeleton.add_child(attachment)
    var face := packed.instantiate() as Node3D
    if face == null:
        attachment.queue_free()
        root.set_meta("facial_asset_missing", true)
        return
    face.name = "AuthoredFacialAnatomy_" + str(file_code)
    face.position = Vector3(0.0, -0.16, 0.0)
    attachment.add_child(face)
    var controller_script := load("res://scripts/player/FacialExpressionController.gd") as Script
    if controller_script != null:
        var controller := Node.new()
        controller.name = "FacialExpressionController"
        controller.set_script(controller_script)
        face.add_child(controller)
    root.set_meta("facial_asset_missing", false)
    root.set_meta("facial_blend_shapes", 12)
    root.set_meta("facial_asset", scene_path)
