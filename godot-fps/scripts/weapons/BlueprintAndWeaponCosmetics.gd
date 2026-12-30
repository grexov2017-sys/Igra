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
