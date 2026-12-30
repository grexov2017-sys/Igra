extends Node
class_name BlackTideBlueprints
signal blueprint_unlocked(id: String)
var fragments: Dictionary = {}
var unlocked: Array[String] = []
var sticker_slots: Array[String] = ["","",""]
func add_fragment(id: String, amount: int = 1) -> bool:
    fragments[id] = int(fragments.get(id,0))+maxi(1,amount)
    if int(fragments[id]) >= 10 and not unlocked.has(id):
        unlocked.append(id)
        blueprint_unlocked.emit(id)
        return true
    return false
func set_sticker(slot: int, sticker_id: String) -> bool:
    if slot < 0 or slot >= 3: return false
    sticker_slots[slot] = sticker_id
    return true
func attach_weapon_charm(weapon: Node3D) -> Node3D:
    var pivot := Node3D.new()
    pivot.name = "WeaponCharmPivot"
    var charm := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = 0.055
    mesh.height = 0.11
    charm.mesh = mesh
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color(0.82,0.56,0.18)
    mat.metallic = 0.8
    charm.material_override = mat
    pivot.add_child(charm)
    pivot.position = Vector3(0.16,-0.08,-0.24)
    weapon.add_child(pivot)
    var tw := pivot.create_tween().set_loops()
    tw.tween_property(pivot,"rotation:z",0.22,0.35)
    tw.tween_property(pivot,"rotation:z",-0.22,0.35)
    return pivot

func attach_stickers(weapon: Node3D) -> Array[Node3D]:
    var slots: Array[Node3D] = []
    var palette := [Color("#e6b24e"),Color("#3fc4d8"),Color("#c65b4c")]
    for index in range(3):
        var sticker := MeshInstance3D.new()
        sticker.name = "VisibleStickerSlot_%d" % (index+1)
        var mesh := BoxMesh.new()
        mesh.size = Vector3(0.065,0.012,0.045)
        sticker.mesh = mesh
        var mat := StandardMaterial3D.new()
        mat.albedo_color = palette[index]
        mat.metallic = 0.18
        mat.roughness = 0.52
        sticker.material_override = mat
        sticker.position = Vector3(-0.13+float(index)*0.12,-0.035,-0.16)
        sticker.rotation.x = deg_to_rad(90)
        sticker.set_meta("sticker_slot",index)
        weapon.add_child(sticker)
        slots.append(sticker)
    return slots
func inspect_weapon(weapon: Node3D) -> void:
    if weapon == null: return
    var home_position := weapon.position
    var home_rotation := weapon.rotation
    var tw := weapon.create_tween()
    tw.tween_property(weapon,"position",home_position+Vector3(-0.12,0.08,0.12),0.22).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
    tw.parallel().tween_property(weapon,"rotation",home_rotation+Vector3(deg_to_rad(-12),deg_to_rad(38),deg_to_rad(18)),0.22)
    tw.tween_interval(0.8)
    tw.tween_property(weapon,"position",home_position,0.24).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
    tw.parallel().tween_property(weapon,"rotation",home_rotation,0.24)
