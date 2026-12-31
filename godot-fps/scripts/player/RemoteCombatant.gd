extends CharacterBody3D
class_name BlackTideRemoteCombatant

var player_id := ""
var health := 100.0
var armor := 100.0
var weapon_id := "BT-AR01"
var animation_state := "idle"
var hit_flash_until := 0.0
var body_mesh: MeshInstance3D
var weapon_model: Node3D
var elapsed := 0.0
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")

func configure_remote(uid: String) -> void:
    player_id = uid
    set_meta("multiplayer_user_id",uid)
    var capsule := CapsuleShape3D.new()
    capsule.radius = 0.42
    capsule.height = 1.8
    var collision := CollisionShape3D.new()
    collision.shape = capsule
    collision.position.y = 0.9
    add_child(collision)
    body_mesh = MeshInstance3D.new()
    var mesh := CapsuleMesh.new()
    mesh.radius = 0.42
    mesh.height = 1.8
    body_mesh.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.18,0.34,0.52)
    material.roughness = 0.72
    body_mesh.material_override = material
    body_mesh.position.y = 0.9
    add_child(body_mesh)
    var marker := MeshInstance3D.new()
    var head := SphereMesh.new()
    head.radius = 0.22
    head.height = 0.44
    marker.mesh = head
    marker.position = Vector3(0,1.92,0)
    marker.material_override = material
    add_child(marker)
    var label := Label3D.new()
    label.text = uid.left(8)
    label.position = Vector3(0,2.25,0)
    label.font_size = 24
    add_child(label)
    _build_weapon_model()

func _build_weapon_model() -> void:
    if is_instance_valid(weapon_model):
        weapon_model.queue_free()
    weapon_model = WeaponBuilder.build({"id":weapon_id,"category":_weapon_category()},0)
    weapon_model.name = "RemoteWeapon"
    weapon_model.scale = Vector3.ONE*0.52
    weapon_model.position = Vector3(0.3,1.28,-0.28)
    add_child(weapon_model)

func _weapon_category() -> String:
    if weapon_id.begins_with("BT-SR"):
        return "sniper"
    if weapon_id.begins_with("BT-SMG"):
        return "smg"
    if weapon_id.begins_with("BT-MG"):
        return "lmg"
    if weapon_id.begins_with("BT-SG"):
        return "shotgun"
    if weapon_id.begins_with("BT-PT"):
        return "sidearm"
    if weapon_id.begins_with("BT-BL"):
        return "blade"
    return "assault"

func apply_snapshot(data: Dictionary) -> void:
    var p: Array = data.get("position",[])
    if p.size() >= 3:
        var target := Vector3(float(p[0]),float(p[1]),float(p[2]))
        global_position = global_position.lerp(target,0.55)
    var r: Array = data.get("rotation",[])
    if r.size() >= 3:
        rotation = Vector3(float(r[0]),float(r[1]),float(r[2]))
    animation_state = str(data.get("animation","idle"))
    var next_weapon := str(data.get("weapon_id",weapon_id))
    if next_weapon != weapon_id:
        weapon_id = next_weapon
        _build_weapon_model()

func trigger_remote_recoil() -> void:
    if is_instance_valid(weapon_model):
        var tween := create_tween()
        tween.tween_property(weapon_model,"position:z",-0.43,0.04)
        tween.tween_property(weapon_model,"position:z",-0.28,0.12)

func apply_respawn(snapshot: Dictionary) -> void:
    health = 100.0
    armor = 100.0
    visible = true
    apply_snapshot(snapshot)

func apply_server_result(result: Dictionary) -> void:
    if str(result.get("kind","")) != "hit":
        return
    var damage := float(result.get("damage",0.0))
    armor = maxf(0.0,armor-float(result.get("armor_damage",0.0)))
    health = maxf(0.0,health-damage)
    hit_flash_until = Time.get_ticks_msec()+180
    if health <= 0.0:
        visible = false

func _process(delta: float) -> void:
    elapsed += delta
    if body_mesh:
        var movement := 1.0 if animation_state in ["walk","run","move"] else 0.0
        body_mesh.position.y = 0.9+sin(elapsed*(10.0 if animation_state=="run" else 6.0))*0.035*movement
        body_mesh.rotation.x = sin(elapsed*8.0)*0.025*movement
    if body_mesh and Time.get_ticks_msec() < hit_flash_until:
        var material := body_mesh.material_override as StandardMaterial3D
        if material:
            material.albedo_color = Color(0.85,0.16,0.12)
    elif body_mesh:
        var material := body_mesh.material_override as StandardMaterial3D
        if material:
            material.albedo_color = Color(0.18,0.34,0.52)
