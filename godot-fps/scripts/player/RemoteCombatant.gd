extends CharacterBody3D
class_name BlackTideRemoteCombatant

var player_id := ""
var health := 100.0
var armor := 100.0
var weapon_id := "BT-AR01"
var animation_state := "idle"
var hit_flash_until := 0.0
var body_mesh: MeshInstance3D
var weapon_mesh: MeshInstance3D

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

func apply_snapshot(data: Dictionary) -> void:
    var p: Array = data.get("position",[])
    if p.size() >= 3:
        var target := Vector3(float(p[0]),float(p[1]),float(p[2]))
        global_position = global_position.lerp(target,0.55)
    var r: Array = data.get("rotation",[])
    if r.size() >= 3:
        rotation = Vector3(float(r[0]),float(r[1]),float(r[2]))
    animation_state = str(data.get("animation","idle"))
    weapon_id = str(data.get("weapon_id",weapon_id))

func apply_server_result(result: Dictionary) -> void:
    if str(result.get("kind","")) != "hit":
        return
    var damage := float(result.get("damage",0.0))
    armor = maxf(0.0,armor-float(result.get("armor_damage",0.0)))
    health = maxf(0.0,health-damage)
    hit_flash_until = Time.get_ticks_msec()+180
    if health <= 0.0:
        visible = false

func _process(_delta: float) -> void:
    if body_mesh and Time.get_ticks_msec() < hit_flash_until:
        var material := body_mesh.material_override as StandardMaterial3D
        if material:
            material.albedo_color = Color(0.85,0.16,0.12)
    elif body_mesh:
        var material := body_mesh.material_override as StandardMaterial3D
        if material:
            material.albedo_color = Color(0.18,0.34,0.52)
