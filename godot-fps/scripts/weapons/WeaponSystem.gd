extends Node3D
class_name BlackTideWeapon
const CombatMath = preload("res://scripts/core/CombatMath.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
signal ammo_changed(current: int,reserve: int)
signal kill_confirmed(target: Node3D, hitbox: String)
var ammo=30
var reserve=120
var cooldown=0.0
var reloading=false
var camera: Camera3D
var flash: OmniLight3D
var imported_model: Node3D
var procedural_model: Node3D
var weapon_type="assault"
var magazine_size=30
var mastery: Node
func _ready() -> void:
    camera=get_parent() as Camera3D
    mastery=get_node_or_null("/root/BlackTide/MasterySystem")
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var imported=loader.instantiate_model_or_fallback("assault_rifle")
        if imported.has_meta("external_asset"):
            imported_model=imported
            imported.scale=Vector3.ONE*0.2
            imported.rotation.y=PI
            imported.position=Vector3(0,-0.05,-0.35)
            add_child(imported)
            ammo_changed.emit(ammo,reserve)
            return
    procedural_model = WeaponBuilder.build({"id":"BT-AR01","category":"assault"},0)
    procedural_model.name = "DetailedProceduralWeapon"
    add_child(procedural_model)
    flash=OmniLight3D.new()
    flash.light_color=Color(1,0.62,0.18)
    flash.light_energy=0
    flash.omni_range=4
    flash.position.z=-0.78
    add_child(flash)
    ammo_changed.emit(ammo,reserve)
func _process(delta: float) -> void:
    cooldown=maxf(0,cooldown-delta)
    if is_instance_valid(flash): flash.light_energy=move_toward(flash.light_energy,0,delta*80)
func fire() -> void:
    if cooldown>0 or ammo<=0 or reloading:
        if ammo<=0: reload()
        return
    cooldown=0.82 if weapon_type=="sniper" else (0.065 if weapon_type=="minigun" else 0.11)
    ammo-=1
    ammo_changed.emit(ammo,reserve)
    if is_instance_valid(flash): flash.light_energy=4
    var recoil=create_tween()
    recoil.tween_property(self,"position:y",-0.035,0.035)
    recoil.tween_property(self,"position:y",-0.28,0.11)
    var start=camera.global_position
    var query=PhysicsRayQueryParameters3D.create(start,start-camera.global_transform.basis.z*150)
    query.exclude=[camera.get_parent()]
    var hit=camera.get_world_3d().direct_space_state.intersect_ray(query)
    if hit and hit.collider is Node and hit.collider.has_method("apply_damage"):
        var target := hit.collider as Node3D
        var was_alive := bool(target.get("alive"))
        var base_damage: float = 88.0 if weapon_type=="sniper" else (42.0 if weapon_type=="minigun" else 26.0)
        var hitbox: String = str(target.get_meta("hitbox","chest"))
        var mastery_bonus: float = float(mastery.get_modifier("assault_damage")) if mastery and weapon_type=="assault" else 0.0
        var distance_m: float = start.distance_to(hit.position)
        var armor_mitigation: float = float(target.get_meta("armor_mitigation",0.0))
        var damage: float = CombatMath.calculate_damage(base_damage,hitbox,distance_m,35.0,150.0,1.0,mastery_bonus,armor_mitigation)
        target.call("apply_damage",damage)
        if was_alive and not bool(target.get("alive")):
            kill_confirmed.emit(target, hitbox)
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_weapon_shot(start,false)
func reload() -> void:
    if reloading or ammo==magazine_size or reserve<=0: return
    reloading=true
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_reload_stage(0)
    var reload_bonus: float = 0.0
    if mastery: reload_bonus = float(mastery.get_modifier("sniper_reload")) if weapon_type=="sniper" else float(mastery.get_modifier("rifle_reload"))
    await get_tree().create_timer(0.6 * (1.0-reload_bonus)).timeout
    if audio: audio.play_reload_stage(1)
    await get_tree().create_timer(0.55 * (1.0-reload_bonus)).timeout
    var loaded=mini(magazine_size-ammo,reserve)
    ammo+=loaded
    reserve-=loaded
    if audio: audio.play_reload_stage(2)
    reloading=false
    ammo_changed.emit(ammo,reserve)

func toggle_weapon() -> void:
    weapon_type="sniper" if weapon_type=="assault" else "assault"
    if is_instance_valid(imported_model):
        imported_model.queue_free()
        imported_model=null
    if is_instance_valid(procedural_model):
        procedural_model.queue_free()
        procedural_model=null
    var loader=get_node_or_null("/root/BlackTide/AssetLoader") as BlackTideAssetLoader
    if loader:
        var kind="sniper_rifle" if weapon_type=="sniper" else "assault_rifle"
        var model=loader.instantiate_model_or_fallback(kind)
        if model.has_meta("external_asset"):
            imported_model=model
            model.scale=Vector3.ONE*(0.07 if weapon_type=="sniper" else 0.2)
            model.rotation.y=PI
            model.position=Vector3(0,-0.05,-0.35)
            add_child(model)
        else:
            procedural_model = WeaponBuilder.build({"id":"BT-SR01" if weapon_type=="sniper" else "BT-AR01","category":"sniper" if weapon_type=="sniper" else "assault"},1 if weapon_type=="sniper" else 0)
            procedural_model.name = "DetailedProceduralWeapon"
            add_child(procedural_model)
    else:
        procedural_model = MeshGen.make_weapon({"id":"BT-SR01" if weapon_type=="sniper" else "BT-AR01"},1 if weapon_type=="sniper" else 0)
        procedural_model.name = "DetailedProceduralWeapon"
        add_child(procedural_model)
    magazine_size=5 if weapon_type=="sniper" else 30
    if mastery: magazine_size = int(round(float(magazine_size) * (1.0 + float(mastery.get_modifier("ammo_capacity")))))
    ammo=magazine_size
    reserve=25 if weapon_type=="sniper" else 120
    cooldown=0.0
    ammo_changed.emit(ammo,reserve)

func enable_minigun(duration: float) -> void:
    weapon_type = "minigun"
    magazine_size = 999999
    ammo = magazine_size
    reserve = 0
    cooldown = 0.0
    ammo_changed.emit(ammo,reserve)
    await get_tree().create_timer(maxf(1.0,duration)).timeout
    if is_instance_valid(self) and weapon_type == "minigun":
        weapon_type = "assault"
        magazine_size = 30
        ammo = mini(ammo,magazine_size)
        reserve = 120
        ammo_changed.emit(ammo,reserve)
