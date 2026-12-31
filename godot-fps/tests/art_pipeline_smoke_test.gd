extends SceneTree

const PropKit = preload("res://scripts/world/TacticalPropKit.gd")
const CombatFX = preload("res://scripts/fx/CombatFX.gd")
const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const PerformanceMonitor = preload("res://scripts/core/MobilePerformanceMonitor.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var cover := PropKit.build_cover_wall()
    var doorway := PropKit.build_doorway()
    var console := PropKit.build_interior_console()
    var pipe := PropKit.build_pipe_run()
    if cover.get_child_count() < 5 or doorway.get_child_count() < 4 or console.get_child_count() < 5 or pipe.get_child_count() < 3:
        push_error("Tactical architectural kit is incomplete")
        quit(1)
        return
    var pbr_material := MeshGen.material_for("art_pipeline_validation", Color("#35505a"), 0.68, 0.42)
    if pbr_material.albedo_texture == null or pbr_material.normal_texture == null or pbr_material.roughness_texture == null or pbr_material.metallic_texture == null:
        push_error("Material-specific PBR map set is incomplete")
        quit(1)
        return
    var cover_mesh := cover.get_child(0) as MeshInstance3D
    if cover_mesh == null or cover_mesh.mesh == null or cover_mesh.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV].size() == 0:
        push_error("Modular cover mesh has no usable UV coordinates")
        quit(1)
        return
    if PerformanceMonitor.classify_viewport(Vector2(1080, 1500)) != "portrait_or_compact" or PerformanceMonitor.classify_viewport(Vector2(2400, 1080)) != "ultra_wide":
        push_error("Mobile viewport classification is incorrect")
        quit(1)
        return
    var operator := RigBuilder.build_operator(2)
    var skeleton := operator.find_child("OperatorSkeleton", true, false) as Skeleton3D
    if skeleton == null or skeleton.get_bone_count() < 16:
        push_error("Operator deformation skeleton is incomplete")
        quit(1)
        return
    var weapon_data: Dictionary = WeaponCatalog.all()[0]
    var weapon := WeaponBuilder.build(weapon_data, 3)
    if weapon.get_child_count() < 8 or not weapon.has_meta("attachment_slots"):
        push_error("Weapon attachment and cosmetic pipeline is incomplete")
        quit(1)
        return
    var fx := CombatFX.new()
    root.add_child(fx)
    fx.spawn_impact(Vector3.ZERO, Vector3.UP, "metal")
    fx.spawn_dust(Vector3.ONE)
    fx.spawn_muzzle(Vector3(0, 1, 0))
    fx.spawn_destruction(Vector3(1, 0, 0), Vector3.ONE)
    await process_frame
    if fx.get_child_count() < 4:
        push_error("Combat FX pipeline did not create effect nodes")
        quit(1)
        return
    cover.free()
    doorway.free()
    console.free()
    pipe.free()
    operator.free()
    weapon.free()
    fx.queue_free()
    print("BLACK TIDE ORIGINAL ART PIPELINE TESTS PASSED")
    quit(0)
