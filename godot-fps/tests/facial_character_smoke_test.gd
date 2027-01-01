extends SceneTree

const Builder = preload("res://scripts/player/SkinnedCharacterBuilder.gd")
const Customizer = preload("res://scripts/player/CharacterCustomizer.gd")
const REQUIRED_SHAPES := ["Blink_L","Blink_R","Brow_Frown","Brow_Raise","Eye_Squint","Mouth_Open","Jaw_Drop","Viseme_A","Viseme_O","Viseme_E","Snarl_Combat","Smirk_Lobby"]
var failures := 0

func _initialize() -> void:
    call_deferred("_run")

func _check(ok: bool, message: String) -> void:
    if not ok:
        failures += 1
        push_error("BLACK TIDE FACIAL CHARACTER CHECK FAILED: " + message)

func _run() -> void:
    for archetype in range(4):
        var operator := Builder.build(archetype)
        root.add_child(operator)
        await process_frame
        var name := str(operator.get_meta("archetype", ""))
        _check(not bool(operator.get_meta("facial_asset_missing", true)), name + " must load its authored Blender face")
        _check(int(operator.get_meta("facial_blend_shapes", 0)) == 12, name + " must declare all twelve facial morph targets")
        var skeleton := operator.find_child("OperatorSkeleton", true, false) as Skeleton3D
        _check(skeleton != null and skeleton.find_bone("Eye_L") >= 0 and skeleton.find_bone("Eye_R") >= 0, name + " must have independent left/right eye bones")
        _check(skeleton != null and skeleton.find_bone("left_index_1") >= 0 and skeleton.find_bone("right_pinky_3") >= 0, name + " must expose articulated finger phalanx chains")
        var face := operator.find_child("AuthoredFacialAnatomy_*", true, false)
        if face == null:
            var children := operator.find_children("AuthoredFacialAnatomy_*", "Node3D", true, false)
            if not children.is_empty(): face = children[0]
        _check(face != null, name + " facial GLB instance must be attached to the head bone")
        var controller := operator.find_child("FacialExpressionController", true, false)
        _check(controller != null and controller.has_method("set_expression") and controller.has_method("set_viseme"), name + " must have live facial controller")
        var found: Dictionary = {}
        var eye_count := 0
        if face != null:
            var meshes: Array[Node] = []
            _collect_meshes(face, meshes)
            for item in meshes:
                var mesh_instance := item as MeshInstance3D
                var facial_mesh := mesh_instance.mesh as ArrayMesh
                _check(facial_mesh != null, name + " facial and eye meshes must import as ArrayMesh resources")
                if facial_mesh == null:
                    continue
                for shape_index in range(facial_mesh.get_blend_shape_count()):
                    found[facial_mesh.get_blend_shape_name(shape_index)] = true
                if str(mesh_instance.name).contains("EyeWhite_"):
                    eye_count += 1
            for shape_name in REQUIRED_SHAPES:
                _check(found.has(shape_name), name + " missing facial morph target " + shape_name)
            var skin_sss_found := false
            for item in meshes:
                var mesh_instance := item as MeshInstance3D
                var facial_mesh := mesh_instance.mesh as ArrayMesh
                if facial_mesh == null:
                    continue
                for surface in range(facial_mesh.get_surface_count()):
                    var skin_material := mesh_instance.get_active_material(surface) as StandardMaterial3D
                    if skin_material != null and skin_material.subsurf_scatter_enabled:
                        skin_sss_found = skin_material.subsurf_scatter_strength >= 0.44 and skin_material.subsurf_scatter_strength <= 0.46 and skin_material.subsurf_scatter_skin_mode
                        _check(skin_material.albedo_texture != null and skin_material.albedo_texture.get_width() == 2048, name + " skin albedo must be 2K")
                        _check(skin_material.normal_texture != null and skin_material.normal_texture.get_width() == 2048, name + " skin pore normal must be 2K")
                        _check(skin_material.roughness_texture != null and skin_material.roughness_texture.get_width() == 2048, name + " skin roughness must be 2K")
                        _check(skin_material.normal_scale >= 1.4 and skin_material.normal_scale <= 1.8, name + " skin normal strength must be between 1.4 and 1.8")
            _check(skin_sss_found, name + " skin material must enable skin-mode SSS at 0.45 strength")
        _check(eye_count >= 2, name + " must include separate layered eye whites")
        if controller != null:
            controller.call("set_expression", "Brow_Frown", 0.6)
            controller.call("set_viseme", "Viseme_A", 0.7)
            controller.call("set_combat_state", true, true, false)
            await process_frame
        operator.queue_free()
    var customizer := Customizer.new()
    root.add_child(customizer)
    await process_frame
    customizer.call("apply_catalog_loadout", 0, 0, 0)
    var selected_mask := customizer.find_child("SelectedMask", true, false) as Node3D
    _check(selected_mask != null and selected_mask.visible, "lobby inspection must start with the tactical mask visible")
    var removed := bool(customizer.call("toggle_face_mask"))
    _check(removed and selected_mask != null and not selected_mask.visible, "lobby inspection must reveal the authored face when the mask is removed")
    customizer.call("apply_catalog_loadout", 0, 0, 0)
    selected_mask = customizer.find_child("SelectedMask", true, false) as Node3D
    _check(selected_mask != null and not selected_mask.visible, "loadout refresh must preserve the open-face inspection state")
    _check(bool(customizer.call("set_facial_expression", "Brow_Raise", 0.7)), "lobby must expose the facial expression preview")
    customizer.queue_free()
    await process_frame
    if failures > 0:
        quit(1)
        return
    print("BLACK TIDE FOUR AAA FACIAL RIG TESTS PASSED: 4 operators, 12 blend shapes each, eye layers and live expression controller")
    quit(0)

func _collect_meshes(node: Node, output: Array[Node]) -> void:
    if node is MeshInstance3D:
        output.append(node)
    for child in node.get_children():
        _collect_meshes(child, output)
