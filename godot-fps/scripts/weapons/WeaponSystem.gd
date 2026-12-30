extends Node3D
class_name BlackTideWeapon
signal ammo_changed(current: int,reserve: int)
var ammo=30
var reserve=120
var cooldown=0.0
var reloading=false
var camera: Camera3D
var flash: OmniLight3D
func _ready() -> void:
    camera=get_parent() as Camera3D
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var imported=loader.instantiate_model_or_fallback("assault_rifle")
        if imported.has_meta("external_asset"):
            imported.scale=Vector3.ONE*0.55
            imported.rotation.y=PI
            imported.position=Vector3(0,-0.05,-0.35)
            add_child(imported)
            ammo_changed.emit(ammo,reserve)
            return
    var mat=StandardMaterial3D.new()
    mat.albedo_color=Color(0.12,0.17,0.16)
    mat.metallic=0.72
    var body=MeshInstance3D.new()
    var mesh=BoxMesh.new()
    mesh.size=Vector3(0.16,0.19,0.72)
    body.mesh=mesh
    body.material_override=mat
    add_child(body)
    var barrel=MeshInstance3D.new()
    var tube=CylinderMesh.new()
    tube.height=0.42
    tube.top_radius=0.025
    tube.bottom_radius=0.025
    barrel.mesh=tube
    barrel.rotation.x=PI/2
    barrel.position.z=-0.52
    barrel.material_override=mat
    add_child(barrel)
    flash=OmniLight3D.new()
    flash.light_color=Color(1,0.62,0.18)
    flash.light_energy=0
    flash.omni_range=4
    flash.position.z=-0.78
    add_child(flash)
    ammo_changed.emit(ammo,reserve)
func _process(delta: float) -> void:
    cooldown=maxf(0,cooldown-delta)
    flash.light_energy=move_toward(flash.light_energy,0,delta*80)
func fire() -> void:
    if cooldown>0 or ammo<=0 or reloading:
        if ammo<=0: reload()
        return
    cooldown=0.11
    ammo-=1
    ammo_changed.emit(ammo,reserve)
    flash.light_energy=4
    var recoil=create_tween()
    recoil.tween_property(self,"position:y",-0.035,0.035)
    recoil.tween_property(self,"position:y",-0.28,0.11)
    var start=camera.global_position
    var query=PhysicsRayQueryParameters3D.create(start,start-camera.global_transform.basis.z*150)
    query.exclude=[camera.get_parent()]
    var hit=camera.get_world_3d().direct_space_state.intersect_ray(query)
    if hit and hit.collider is Node and hit.collider.has_method("apply_damage"): hit.collider.apply_damage(26)
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_weapon_shot(start,false)
func reload() -> void:
    if reloading or ammo==30 or reserve<=0: return
    reloading=true
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_reload_stage(0)
    await get_tree().create_timer(0.6).timeout
    if audio: audio.play_reload_stage(1)
    await get_tree().create_timer(0.55).timeout
    var loaded=mini(30-ammo,reserve)
    ammo+=loaded
    reserve-=loaded
    if audio: audio.play_reload_stage(2)
    reloading=false
    ammo_changed.emit(ammo,reserve)
