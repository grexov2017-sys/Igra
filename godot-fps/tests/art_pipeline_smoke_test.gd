extends SceneTree

const PropKit = preload("res://scripts/world/TacticalPropKit.gd")
const CombatFX = preload("res://scripts/fx/CombatFX.gd")
const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const WeaponBuilder = preload("res://scripts/weapons/WeaponForge120.gd")
const AttachmentBuilder = preload("res://scripts/weapons/AttachmentBuilder.gd")
const Destructible = preload("res://scripts/world/DestructibleSystem.gd")
const Interiors = preload("res://scripts/world/InteriorComplexBuilder.gd")
const ArtDirection = preload("res://scripts/core/ArtDirection.gd")
const PerformanceGuard = preload("res://scripts/core/MobilePerformanceGuard.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const PerformanceMonitor = preload("res://scripts/core/MobilePerformanceMonitor.gd")
const Ragdoll = preload("res://scripts/player/RagdollController.gd")

var _test_failed := false

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    await _run_checks()
    # _run_checks has returned, so all of its local Resource and Node references
    # have left scope. Free every remaining scene-tree fixture synchronously.
    for child in root.get_children():
        child.free()
    await process_frame
    await process_frame
    quit(1 if _test_failed else 0)

func _run_checks() -> void:
    var cover := PropKit.build_cover_wall()
    var doorway := PropKit.build_doorway()
    var console := PropKit.build_interior_console()
    var pipe := PropKit.build_pipe_run()
    if cover.get_child_count() < 5 or doorway.get_child_count() < 4 or console.get_child_count() < 5 or pipe.get_child_count() < 3:
        push_error("Tactical architectural kit is incomplete")
        _test_failed = true
        return
    var pbr_material := MeshGen.material_for("art_pipeline_validation", Color("#35505a"), 0.68, 0.42)
    if pbr_material.albedo_texture == null or pbr_material.normal_texture == null or pbr_material.roughness_texture == null or pbr_material.metallic_texture == null:
        push_error("Material-specific PBR map set is incomplete")
        _test_failed = true
        return
    var cover_mesh := cover.get_child(0) as MeshInstance3D
    if cover_mesh == null or cover_mesh.mesh == null or cover_mesh.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV].size() == 0:
        push_error("Modular cover mesh has no usable UV coordinates")
        _test_failed = true
        return
    if PerformanceMonitor.classify_viewport(Vector2(1080, 1500)) != "portrait_or_compact" or PerformanceMonitor.classify_viewport(Vector2(2400, 1080)) != "ultra_wide":
        push_error("Mobile viewport classification is incorrect")
        _test_failed = true
        return
    var operator := RigBuilder.build_operator(2)
    root.add_child(operator)
    var skeleton := operator.find_child("OperatorSkeleton", true, false) as Skeleton3D
    var skinned_mesh := operator.find_child("DeformingOperatorMesh", true, false) as MeshInstance3D
    var mesh_arrays: Array = skinned_mesh.mesh.surface_get_arrays(0) if skinned_mesh and skinned_mesh.mesh else []
    if skeleton == null or skeleton.get_bone_count() < 18 or skinned_mesh == null or mesh_arrays.is_empty() or mesh_arrays[Mesh.ARRAY_BONES].is_empty() or mesh_arrays[Mesh.ARRAY_WEIGHTS].is_empty():
        push_error("Operator weighted skin mesh / skeleton data is incomplete")
        _test_failed = true
        return
    var animator := operator.find_child("OperatorRigAnimator", true, false) as BlackTideCharacterRigAnimator
    if animator == null:
        push_error("Operator rig animator is missing from the skinned operator")
        _test_failed = true
        return
    animator.set_motion_state("walk")
    animator._process(0.25)
    var left_arm := skeleton.find_bone("left_upper_arm")
    if left_arm < 0 or skeleton.get_bone_pose_rotation(left_arm).angle_to(Quaternion.IDENTITY) < 0.001:
        push_error("Operator walk animation did not pose the upper arm")
        _test_failed = true
        return
    animator.trigger_recoil(0.22)
    animator.set_motion_state("fire")
    animator._process(0.016)
    var chest_bone := skeleton.find_bone("chest")
    if chest_bone < 0 or skeleton.get_bone_pose_rotation(chest_bone).angle_to(Quaternion.IDENTITY) < 0.001:
        push_error("Operator firing recoil did not affect the chest pose")
        _test_failed = true
        return
    animator.trigger_reload()
    animator._process(0.2)
    var left_forearm := skeleton.find_bone("left_forearm")
    if left_forearm < 0 or skeleton.get_bone_pose_rotation(left_forearm).angle_to(Quaternion.IDENTITY) < 0.001:
        push_error("Operator reload animation did not pose the forearm")
        _test_failed = true
        return
    var ragdoll := Ragdoll.new()
    root.add_child(ragdoll)
    if not ragdoll.setup(skeleton) or ragdoll.physical_bones.size() < 17:
        push_error("Physical ragdoll did not build from the operator skeleton")
        _test_failed = true
        return
    var impulse_cases := [
        {"name":"pistol","magnitude":12.0},
        {"name":"sniper","magnitude":65.0},
        {"name":"c4","magnitude":180.0},
        {"name":"vehicle_ram","magnitude":260.0}
    ]
    for impulse_case in impulse_cases:
        var impulse_operator: Node3D = RigBuilder.build_operator(2)
        root.add_child(impulse_operator)
        var impulse_skeleton := impulse_operator.find_child("OperatorSkeleton", true, false) as Skeleton3D
        var impulse_ragdoll := Ragdoll.new()
        impulse_operator.add_child(impulse_ragdoll)
        if not impulse_ragdoll.setup(impulse_skeleton):
            push_error("Ragdoll physics fixture failed to initialize for " + str(impulse_case.name))
        _test_failed = true
            return
        var requested_impulse := float(impulse_case.magnitude)
        await impulse_ragdoll.activate(Vector3(requested_impulse, 0.0, 0.0), impulse_skeleton.global_position)
        for physics_tick in range(60):
            await physics_frame
            impulse_ragdoll.enforce_safety_envelope()
        for physical in impulse_ragdoll.physical_bones:
            var distance := physical.global_position.distance_to(impulse_skeleton.global_position)
            var linear_speed := physical.linear_velocity.length()
            var angular_speed := physical.angular_velocity.length()
            if not physical.global_position.is_finite() or not physical.linear_velocity.is_finite() or not physical.angular_velocity.is_finite():
                push_error("Ragdoll produced non-finite state for " + str(impulse_case.name))
        _test_failed = true
                return
            if distance > 80.0 or linear_speed > 25.0 or angular_speed > 15.0:
                push_error("Ragdoll impulse escaped safety envelope for %s (distance %.2f, linear %.2f, angular %.2f)" % [str(impulse_case.name), distance, linear_speed, angular_speed])
        _test_failed = true
                return
        impulse_ragdoll.reset_simulation()
        impulse_operator.queue_free()
        await physics_frame
    for physical in ragdoll.physical_bones:
        var profile: Dictionary = physical.get_meta("anatomical_joint_profile",{})
        var upper: Vector3 = physical.get_meta("angular_limit_upper",Vector3.ZERO)
        var lower: Vector3 = physical.get_meta("angular_limit_lower",Vector3.ZERO)
        if profile.is_empty() or upper == Vector3.ZERO or lower == Vector3.ZERO or not is_equal_approx(physical.angular_damp,8.0) or physical.get_node_or_null("AnatomicalCapsule") == null:
            push_error("Ragdoll anatomical limits/damping are missing for " + physical.bone_name)
        _test_failed = true
            return
    if ragdoll.anatomical_joints.size() < 15:
        push_error("Anatomical Generic6DOF joints were not connected to the skeleton")
        _test_failed = true
        return
    for joint in ragdoll.anatomical_joints:
        if not bool(joint.get("angular_limit_x/enabled")) or not bool(joint.get("angular_limit_y/enabled")) or not bool(joint.get("angular_limit_z/enabled")):
            push_error("Anatomical angular limits are not active on " + joint.name)
        _test_failed = true
            return
        if not is_equal_approx(float(joint.get("angular_limit_x/damping")), 0.15) or not is_equal_approx(float(joint.get("angular_limit_y/damping")), 0.15) or not is_equal_approx(float(joint.get("angular_limit_z/damping")), 0.15):
            push_error("Anatomical joint damping is outside the stable range on " + joint.name)
        _test_failed = true
            return
    for archetype in range(4):
        var variant_operator := RigBuilder.build_operator(archetype)
        if not bool(variant_operator.get_meta("skinned_mesh", false)):
            push_error("A playable operator archetype is missing weighted skinning")
        _test_failed = true
            return
        variant_operator.free()
    var all_weapons: Array[Dictionary] = WeaponCatalog.all()
    if all_weapons.size() != 120 or WeaponCatalog.count_by_category("assault") != 20 or WeaponCatalog.count_by_category("smg") != 20 or WeaponCatalog.count_by_category("lmg") != 20 or WeaponCatalog.count_by_category("shotgun") != 20 or WeaponCatalog.count_by_category("sniper") != 20 or WeaponCatalog.count_by_category("sidearm") != 10 or WeaponCatalog.count_by_category("blade") != 10:
        push_error("Weapon catalog class distribution must be 20/20/20/20/20/10/10")
        _test_failed = true
        return
    var signatures: Dictionary = {}
    for weapon_data in all_weapons:
        var forged := WeaponBuilder.build(weapon_data, 3)
        var signature := str(forged.get_meta("unique_silhouette_signature", ""))
        if signature.is_empty() or signatures.has(signature) or not forged.has_meta("attachment_socket_transforms"):
            push_error("Weapon forge produced a duplicate or incomplete model: " + str(weapon_data.get("id", "")))
        _test_failed = true
            return
        signatures[signature] = true
        forged.free()
    var weapon := WeaponBuilder.build(all_weapons[0], 3)
    var attachment_families := {"optic": 8, "muzzle": 6, "underbarrel": 6, "magazine": 5}
    for family in attachment_families:
        for model_index in range(attachment_families[family]):
            var attachment := AttachmentBuilder.build_attachment(str(family), model_index)
            if str(attachment.get_meta("attachment_variant_name", "")).is_empty() or attachment.find_children("*", "MeshInstance3D", true, false).is_empty():
                push_error("Attachment model variant is incomplete: " + str(family) + "/" + str(model_index))
        _test_failed = true
                return
            attachment.free()
    var optic := AttachmentBuilder.build_attachment("optic", 7)
    var muzzle := AttachmentBuilder.build_attachment("muzzle", 4)
    if weapon.get_child_count() < 12 or not weapon.has_meta("attachment_slots") or not weapon.has_meta("unique_silhouette") or optic.get_child_count() < 3 or muzzle.get_child_count() < 2:
        push_error("Weapon class-specific art and modular attachment pipeline is incomplete")
        _test_failed = true
        return
    optic.free()
    muzzle.free()
    var fx := CombatFX.new()
    root.add_child(fx)
    fx.spawn_impact(Vector3.ZERO, Vector3.UP, "metal")
    fx.spawn_dust(Vector3.ONE)
    fx.spawn_muzzle(Vector3(0, 1, 0))
    fx.spawn_destruction(Vector3(1, 0, 0), Vector3.ONE)
    await process_frame
    if fx.get_child_count() < 6 or fx.find_child("PersistentBulletMark", true, false) == null or fx.find_child("SpentBrassCasing", true, false) == null:
        push_error("Combat FX pipeline did not create persistent impact and casing effects")
        _test_failed = true
        return
    var interior := Interiors.new()
    root.add_child(interior)
    interior.build_sector(Vector3.ZERO, "TEST")
    if interior.find_child("BreakableWindow", true, false) == null or interior.find_child("DestructibleCrate", true, false) == null:
        push_error("Interior glass / cover props are missing")
        _test_failed = true
        return
    var destruction := Destructible.new()
    root.add_child(destruction)
    var target := Node3D.new()
    root.add_child(target)
    target.position = Vector3(3,0,0)
    destruction.register_object(target, "cover", 10.0)
    if not destruction.hit_at(target.global_position, 20.0) or not bool(target.get_meta("destroyed", false)):
        push_error("Destructible damage and break pipeline did not resolve")
        _test_failed = true
        return
    var guard := PerformanceGuard.new()
    root.add_child(guard)
    guard._adapt(30.0)
    if guard.render_scale > 0.8 or guard.particle_budget > 0.5:
        push_error("Mobile performance guard did not enter performance profile")
        _test_failed = true
        return
    guard.report_thermal_state(true)
    if guard.render_scale > 0.75 or guard.particle_budget > 0.4:
        push_error("Thermal protection did not apply the emergency performance profile")
        _test_failed = true
        return
    var shader := load("res://shaders/black_tide_pbr.gdshader") as Shader
    if shader == null or ArtDirection.shader_material(Color("#2EC4B6")) == null:
        push_error("BLACK TIDE master PBR shader is unavailable")
        _test_failed = true
        return
    interior.queue_free()
    cover.free()
    doorway.free()
    console.free()
    pipe.free()
    operator.free()
    weapon.free()
    fx.queue_free()
    ragdoll.queue_free()
    print("BLACK TIDE ORIGINAL ART PIPELINE TESTS PASSED")
