extends SceneTree

const Detail = preload("res://scripts/world/DetailedMeshGenerator.gd")
const Weapons = preload("res://scripts/weapons/WeaponCatalog.gd")
const Skinned = preload("res://scripts/player/SkinnedCharacterBuilder.gd")
const Customizer = preload("res://scripts/player/CharacterCustomizer.gd")
const ArtisticWeapons = preload("res://scripts/weapons/ArtisticWeaponBuilder.gd")
const WeaponInspector = preload("res://scripts/weapons/WeaponInspector3D.gd")

var failures := 0

func _initialize() -> void:
    call_deferred("_run")

func _check(condition: bool, message: String) -> void:
    if not condition:
        failures += 1
        push_error("BLACK TIDE OPERATOR VISUAL CHECK FAILED: " + message)

func _count_meshes(node: Node) -> int:
    var count := 1 if node is MeshInstance3D and (node as MeshInstance3D).mesh != null else 0
    for child in node.get_children():
        count += _count_meshes(child)
    return count

func _validate_operator_materials(node: Node, label: String) -> void:
    if node is MeshInstance3D:
        var mesh_node := node as MeshInstance3D
        var material: Material = mesh_node.material_override
        if material == null and mesh_node.mesh != null and mesh_node.mesh.get_surface_count() > 0:
            material = mesh_node.mesh.surface_get_material(0)
        if material != null:
            _check(material is StandardMaterial3D, label + " contains a non-StandardMaterial3D surface")
            if material is StandardMaterial3D:
                _check((material as StandardMaterial3D).cull_mode == BaseMaterial3D.CULL_DISABLED, label + " contains a single-sided operator material")
    for child in node.get_children():
        _validate_operator_materials(child, label)

func _validate_skin_surface(mesh_node: MeshInstance3D, skeleton: Skeleton3D, label: String) -> void:
    _check(mesh_node != null and mesh_node.mesh is ArrayMesh, label + " must be an ArrayMesh")
    if mesh_node == null or not (mesh_node.mesh is ArrayMesh):
        return
    var mesh := mesh_node.mesh as ArrayMesh
    if mesh.get_surface_count() != 1:
        _check(false, label + " must contain exactly one weighted surface")
        return
    var arrays: Array = mesh.surface_get_arrays(0)
    var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
    var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
    var bones: PackedInt32Array = arrays[Mesh.ARRAY_BONES]
    var weights: PackedFloat32Array = arrays[Mesh.ARRAY_WEIGHTS]
    _check(not vertices.is_empty() and normals.size() == vertices.size(), label + " must have matching vertices and normals")
    _check(bones.size() == vertices.size() * 4 and weights.size() == vertices.size() * 4, label + " must have four bone indices and weights per vertex")
    if bones.size() != vertices.size() * 4 or weights.size() != vertices.size() * 4:
        return
    for vertex_index in range(vertices.size()):
        var weight_sum := 0.0
        for influence in range(4):
            var slot := vertex_index * 4 + influence
            var weight := weights[slot]
            weight_sum += weight
            if weight > 0.0001:
                _check(bones[slot] >= 0 and bones[slot] < skeleton.get_bone_count(), label + " contains an out-of-range bone index")
        _check(is_finite(weight_sum) and weight_sum > 0.99 and weight_sum < 1.01, label + " contains invalid vertex weights")
        if vertex_index < normals.size():
            _check(normals[vertex_index].length_squared() > 0.5, label + " contains a zero-length normal")

func _run() -> void:
    var operator := Detail.make_operator()
    root.add_child(operator)
    var mesh_count := _count_meshes(operator)
    _check(mesh_count >= 35, "Operator must have layered silhouette, armor, pouches, backpack, boots and accessories")
    for required in ["operator_fabric", "operator_armor", "operator_helmet", "operator_webbing", "operator_hard_polymer"]:
        _check(Detail.material_cache.has(required), "Missing authored operator PBR material: " + required)
        if Detail.material_cache.has(required):
            var material := Detail.material_cache[required] as StandardMaterial3D
            _check(material != null and material.albedo_texture != null, "Operator material must have an albedo texture: " + required)
            _check(material != null and material.normal_enabled and material.normal_texture != null, "Operator material must have a normal map: " + required)
            _check(material != null and material.roughness_texture != null, "Operator material must have roughness variation: " + required)
            _check(material != null and material.metallic_texture != null, "Operator material must have metallic variation: " + required)
            if material != null:
                _check(material.albedo_texture != null and material.albedo_texture.get_width() == 2048, "Hero operator albedo must use authored 2K PBR maps")
                _check(material.normal_texture != null and material.normal_texture.get_width() == 2048, "Hero operator normal map must use authored 2K PBR maps")
                _check(material.normal_scale >= 1.4 and material.normal_scale <= 1.8, "Hero operator normal map strength must stay in the 1.4-1.8 detail range")
                _check(material.roughness_texture != null and material.roughness_texture.get_width() == 2048, "Hero operator roughness map must use authored 2K PBR maps")
                _check(material.metallic_texture != null and material.metallic_texture.get_width() == 2048, "Hero operator metallic map must use authored 2K PBR maps")
    var skinned_operator := Skinned.build(0)
    root.add_child(skinned_operator)
    var skeleton := skinned_operator.find_child("OperatorSkeleton",true,false) as Skeleton3D
    _check(skeleton != null and skeleton.get_bone_count() >= 18, "Playable operator must retain its full weighted skeleton")
    _check(_count_meshes(skinned_operator) >= 25, "Playable operator must contain layered articulated gear, not only a low-detail body")
    for detail_name in ["SegmentedStrikePlate_00", "SegmentedStrikePlate_01", "SegmentedStrikePlate_02", "LowerCarrierTraumaPad"]:
        _check(skinned_operator.find_child(detail_name, true, false) != null, "Operator carrier is missing layered ballistic construction: " + detail_name)
    var face_mesh := skinned_operator.find_child("OperatorAnatomyMesh", true, false) as MeshInstance3D
    _check(face_mesh != null and face_mesh.mesh != null, "Operator must retain a separate anatomical skin surface")
    if face_mesh != null and face_mesh.mesh is ArrayMesh:
        _check((face_mesh.mesh as ArrayMesh).get_surface_count() == 1, "Anatomical skin surface must remain a dedicated skinned mesh")
    for surface_name in ["OperatorFabricMesh", "OperatorArmorMesh", "OperatorAnatomyMesh"]:
        var surface_node := skinned_operator.find_child(surface_name, true, false) as MeshInstance3D
        _check(surface_node != null and surface_node.mesh is ArrayMesh, "Operator must have a separate skinned material surface: " + surface_name)
        if surface_node != null and surface_node.mesh is ArrayMesh:
            var surface_mesh := surface_node.mesh as ArrayMesh
            _check(surface_mesh.get_surface_count() == 1 and surface_mesh.surface_get_material(0) != null, "Operator surface must retain its own PBR material: " + surface_name)
            _validate_skin_surface(surface_node, skeleton, surface_name)
            var surface_material := surface_mesh.surface_get_material(0) as StandardMaterial3D
            _check(surface_material != null, "Operator skinned surface must use StandardMaterial3D: " + surface_name)
            if surface_material != null:
                _check(surface_material.cull_mode == BaseMaterial3D.CULL_DISABLED, "Operator skinned surface must render double-sided on mobile: " + surface_name)
    for archetype_index in range(4):
        var archetype: Node3D = skinned_operator if archetype_index == 0 else Skinned.build(archetype_index)
        if archetype_index != 0:
            root.add_child(archetype)
        var archetype_skeleton := archetype.find_child("OperatorSkeleton", true, false) as Skeleton3D
        _check(archetype_skeleton != null, "All four BLACK TIDE operators must expose a valid skeleton")
        if archetype_skeleton != null:
            for surface_name in ["OperatorFabricMesh", "OperatorArmorMesh", "OperatorAnatomyMesh"]:
                var archetype_surface := archetype.find_child(surface_name, true, false) as MeshInstance3D
                _validate_skin_surface(archetype_surface, archetype_skeleton, str(archetype.get_meta("archetype", "operator")) + "/" + surface_name)
        _validate_operator_materials(archetype, str(archetype.get_meta("archetype", "operator")))
        if archetype_index != 0:
            archetype.queue_free()
    var rig_animator := skinned_operator.find_child("OperatorRigAnimator", true, false)
    _check(rig_animator != null and rig_animator.has_method("set_motion_state") and rig_animator.has_method("trigger_reload"), "Playable operator must expose locomotion and reload animation controls")
    if rig_animator != null:
        rig_animator.call("set_motion_state", "run")
        rig_animator.call("trigger_recoil", 0.18)
        rig_animator.call("trigger_reload")
        await process_frame
        _check(str(rig_animator.get("motion_state")) == "reload", "Reload animation must take control after a running state")
        _check(float(rig_animator.get("recoil_amount")) > 0.0, "Firing recoil must be represented by the procedural rig animator")
    if skeleton != null:
        var attachment_count := 0
        for child in skeleton.get_children():
            if child is BoneAttachment3D:
                attachment_count += 1
        _check(attachment_count >= 15, "Armor, headset, backpack and utility gear must attach to articulated bones")
        _check(attachment_count >= 30, "Operator rig must include layered garment reinforcements, boot construction and helmet hardware")
        for gear_name in ["HelmetNightVisionMountAttachment", "GloveKnuckleGuard_-1Attachment", "GloveKnuckleGuard_1Attachment", "TreadedBootOutsole_-1Attachment", "TreadedBootOutsole_1Attachment", "SleeveElbowReinforcement_-1Attachment", "SleeveElbowReinforcement_1Attachment", "UnitPatch_-1Attachment", "UnitPatch_1Attachment"]:
            _check(skeleton.find_child(gear_name, true, false) != null, "Missing authored articulated equipment detail: " + gear_name)
        for finger_name in ["left_index_1", "left_index_2", "left_index_3", "right_thumb_1", "right_pinky_3"]:
            var finger_bone := skeleton.find_bone(finger_name)
            _check(finger_bone >= 0, "Operator glove rig is missing articulated finger bone: " + finger_name)
            var parts: PackedStringArray = finger_name.split("_")
            var finger_attachment_name := "Glove_%s_%s_Phalanx_%sAttachment" % [parts[0], parts[1], parts[2]]
            var finger_attachment := skeleton.find_child(finger_attachment_name, true, false) as BoneAttachment3D
            _check(finger_attachment != null, "Operator glove is missing a weighted phalanx attachment: " + finger_name)
            if finger_attachment != null:
                _check(finger_attachment.bone_name == finger_name, "Glove phalanx must be bound to its exact finger bone: " + finger_name)
                var phalanx_mesh := finger_attachment.get_child(0) as MeshInstance3D if finger_attachment.get_child_count() > 0 else null
                _check(phalanx_mesh != null and phalanx_mesh.mesh != null, "Glove phalanx attachment must contain renderable geometry: " + finger_name)
                if phalanx_mesh != null:
                    var phalanx_material := phalanx_mesh.material_override as StandardMaterial3D
                    _check(phalanx_material != null, "Glove phalanx must use its dedicated polymer PBR material: " + finger_name)
                    if phalanx_material != null:
                        _check(is_equal_approx(phalanx_material.metallic, 0.46) and is_equal_approx(phalanx_material.roughness, 0.48), "Glove phalanx PBR response must retain the specified metallic and roughness values: " + finger_name)
    for required in ["skin_fabric_Вектор", "skin_armor_Вектор", "skin_webbing", "skin_hard_polymer"]:
        _check(Detail.material_cache.has(required), "Playable operator is missing PBR material: " + required)
        if Detail.material_cache.has(required):
            var skin_material := Detail.material_cache[required] as StandardMaterial3D
            _check(skin_material != null and skin_material.normal_enabled and skin_material.normal_texture != null, "Skinned operator must use normal-mapped PBR materials: " + required)
            if skin_material != null:
                _check(skin_material.albedo_texture != null and skin_material.albedo_texture.get_width() == 2048, "Skinned operator albedo must use authored 2K PBR maps")
                _check(skin_material.normal_texture != null and skin_material.normal_texture.get_width() == 2048, "Skinned operator normal map must use authored 2K PBR maps")
                _check(skin_material.normal_scale >= 1.4 and skin_material.normal_scale <= 1.8, "Skinned operator normal map strength must stay in the 1.4-1.8 detail range")
                _check(skin_material.roughness_texture != null and skin_material.roughness_texture.get_width() == 2048, "Skinned operator roughness map must use authored 2K PBR maps")
                _check(skin_material.metallic_texture != null and skin_material.metallic_texture.get_width() == 2048, "Skinned operator metallic map must use authored 2K PBR maps")
    var customizer := Customizer.new()
    root.add_child(customizer)
    await process_frame
    _check(customizer.selected_outfit_id == "tactical_default", "Main menu operator must default to the tactical uniform, not a seasonal costume")
    _check(str(customizer.model.get_meta("equipped_costume", "")) == "tactical_default", "Main menu operator must apply tactical default outfit to the live model")
    var live_skeleton := customizer.model.find_child("OperatorSkeleton", true, false) as Skeleton3D
    if live_skeleton != null:
        var visible_gear := 0
        for attachment in live_skeleton.get_children():
            if attachment is BoneAttachment3D and attachment.visible:
                visible_gear += 1
        _check(visible_gear >= 15, "Tactical default outfit must preserve articulated armor and equipment")
    else:
        _check(false, "Main menu fallback operator must expose its articulated skeleton")

    var weapon_data := Weapons.get_weapon("BT-AR01")
    var weapon := Detail.make_weapon(weapon_data)
    root.add_child(weapon)
    var artistic_weapon := ArtisticWeapons.build(weapon_data)
    root.add_child(artistic_weapon)
    var authored_weapon_path := "res://assets/models/generated/BT-AR01.glb"
    _check(ResourceLoader.exists(authored_weapon_path), "Generated hero weapon GLB must exist before visual tests")
    _check(bool(artistic_weapon.get_meta("authored_pbr", false)), "Weapon preview must load the original generated PBR GLB, not only the primitive fallback")
    _check(str(artistic_weapon.get_meta("authored_glb", "")) == authored_weapon_path, "Weapon preview must expose the exact authored GLB source")
    var laser_beam := artistic_weapon.find_child("LaserSightBeam", true, false) as MeshInstance3D
    _check(laser_beam == null or not laser_beam.visible, "Laser sight beam must stay hidden unless the attachment is equipped")
    _check(artistic_weapon.find_child("WeaponCharm3D", true, false) == null, "Unequipped weapon must not spawn decorative charms")
    _check(artistic_weapon.find_child("StickerSlot_1", true, false) == null, "Unequipped weapon must not spawn decorative stickers")
    _check(_count_meshes(weapon) >= 20, "Hero rifle must contain detailed receiver, barrel, rail, optic, magazine and controls")
    _check(str(weapon.get_meta("weapon_id", "")) == "BT-AR01", "Weapon preview must preserve stable catalog identity")
    var inspector := WeaponInspector.new()
    inspector.name = "WeaponInspectorVisualRegression"
    root.add_child(inspector)
    await process_frame
    _check(inspector.find_child("WeaponRimLight", true, false) != null, "Weapon inspector must provide dedicated cyan rim lighting")
    _check(inspector.find_child("WeaponInspectionStage", true, false) != null, "Weapon inspector must provide a visible studio presentation stage")
    _check(inspector.weapon_model != null and inspector.weapon_model.get_parent() == inspector.pivot, "Weapon inspector must attach the selected model to its live 3D pivot")
    _check(inspector.pivot != null and absf(inspector.pivot.rotation.y) > 1.0, "Weapon inspector must show the weapon broadside instead of pointing down the camera")
    _check(inspector.camera != null and inspector.camera.fov <= 40.0, "Weapon inspector camera must frame a readable hero weapon")
    for slot_name in ["optic", "muzzle", "laser", "magazine", "ammo", "stock", "camouflage", "charm"]:
        _check(inspector.find_child("AttachmentSlot_" + slot_name, true, false) != null, "Weapon inspector is missing the 8-slot attachment studio tab: " + slot_name)
    inspector.call("_choose_attachment", "optic", 4)
    var optic_socket := inspector.weapon_model.get_node_or_null("Socket_Optic") as Node3D
    var mounted_optic: Node3D = inspector.mounted_attachment_nodes.get("optic") as Node3D
    _check(is_instance_valid(optic_socket) and is_instance_valid(mounted_optic) and mounted_optic.get_parent() == optic_socket, "Selecting the 8x optic must mount its real 3D model on the weapon socket")
    inspector.queue_free()
    var skinned_mesh_count := _count_meshes(skinned_operator)
    operator.queue_free()
    skinned_operator.queue_free()
    weapon.queue_free()
    artistic_weapon.queue_free()
    customizer.queue_free()
    if failures > 0:
        quit(1)
        return
    print("BLACK TIDE OPERATOR AND WEAPON VISUAL QUALITY TESTS PASSED: %d procedural and %d skinned meshes" % [mesh_count, skinned_mesh_count])
    quit(0)
