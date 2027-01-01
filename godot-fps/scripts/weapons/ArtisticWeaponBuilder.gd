extends RefCounted
class_name BlackTideArtisticWeaponBuilder

const Detailed = preload("res://scripts/world/DetailedMeshGenerator.gd")
const BaseBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
const ArtDirection = preload("res://scripts/core/ArtDirection.gd")

static func build(weapon: Dictionary, skin_index: int = 0) -> Node3D:
    var weapon_id := str(weapon.get("id", ""))
    var authored_path := "res://assets/models/generated/" + weapon_id + ".glb"
    var authored_scene := load(authored_path) as PackedScene if not weapon_id.is_empty() and ResourceLoader.exists(authored_path) else null
    var root: Node3D = authored_scene.instantiate() as Node3D if authored_scene != null else BaseBuilder.build(weapon, skin_index)
    if authored_scene != null:
        root.name = "AuthoredWeapon_" + weapon_id
        root.set_meta("weapon_id", weapon_id)
        root.set_meta("authored_glb", authored_path)
        root.set_meta("authored_pbr", true)
        root.set_meta("art_profile", str(weapon.get("category", "assault")).to_lower())
        root.set_meta("unique_silhouette", true)
        return root
    var category := str(weapon.get("category", "assault")).to_lower()
    var steel := Detailed.steel_material()
    var polymer := Detailed.material_for("bt_weapon_polymer", Color("#151F27"), 0.12, 0.78)
    var accent := ArtDirection.shader_material(Color("#2EC4B6"), 0.62, 0.28)
    if category in ["assault", "rifle", "smg"]:
        var serial := str(weapon.get("id", "BT-AR00"))
        var variant := int(serial.right(2)) % 4
        if category == "assault" and variant == 0:
            _bullpup(root, steel, polymer)
        else:
            _rail(root, steel, -0.28, 8)
            _cylinder(root, Vector3(0,0.13,-0.38), 0.027, 0.46, steel)
            _vent_slots(root, polymer, -0.48, 5)
            if category == "smg" or variant == 2:
                _folding_stock(root, polymer)
            else:
                _stock(root, polymer, false)
        _transparent_magazine(root, steel)
        _laser_module(root, accent)
    elif category == "bullpup":
        _bullpup(root, steel, polymer)
    elif category == "lmg":
        _rail(root, steel, -0.3, 10)
        _feed_box(root, steel, polymer)
        _bipod(root, steel)
        _cylinder(root, Vector3(0,0.13,-0.44), 0.025, 0.58, steel)
    elif category == "shotgun":
        _pump(root, polymer, steel)
        _cylinder(root, Vector3(0,-0.13,-0.48), 0.036, 0.52, steel)
        _vent_slots(root, polymer, -0.43, 4)
    elif category == "sniper":
        _sniper(root, steel, polymer, accent)
    elif category == "blade":
        _blade_guard(root, steel)
    else:
        _rail(root, steel, -0.25, 6)
        _stock(root, polymer, true)
    root.set_meta("art_profile", category)
    root.set_meta("unique_silhouette", true)
    return root

static func _rail(root: Node3D, mat: Material, z: float, count: int) -> void:
    var rail := Detailed.beveled_block(Vector3(0.075,0.035,0.54),mat,0.006)
    rail.position = Vector3(0,0.155,z)
    root.add_child(rail)
    for i in range(count):
        var tooth := Detailed.beveled_block(Vector3(0.082,0.026,0.026),mat,0.003)
        tooth.position = Vector3(0,0.18,z-0.25+float(i)*0.055)
        root.add_child(tooth)

static func _cylinder(root: Node3D, at: Vector3, radius: float, length: float, mat: Material) -> void:
    var item := Detailed._cylinder(root,at,radius,length,mat,20)
    item.rotation.x = PI/2

static func _vent_slots(root: Node3D, mat: Material, z: float, count: int) -> void:
    for i in range(count):
        var slot := Detailed.beveled_block(Vector3(0.012,0.025,0.075),mat,0.002)
        slot.position = Vector3(0.102,0.025,z+float(i)*0.105)
        root.add_child(slot)

static func _stock(root: Node3D, mat: Material, skeleton: bool) -> void:
    var body := Detailed.beveled_block(Vector3(0.15,0.18,0.34),mat,0.025)
    body.position = Vector3(0,-0.015,0.37)
    root.add_child(body)
    var cheek := Detailed.beveled_block(Vector3(0.13,0.055,0.17),mat,0.012)
    cheek.position = Vector3(0,0.12,0.31)
    root.add_child(cheek)

static func _folding_stock(root: Node3D, mat: Material) -> void:
    _stock(root,mat,true)
    var hinge := Detailed._cylinder(root,Vector3(0,0.02,0.2),0.025,0.18,mat,16)
    hinge.rotation.z = PI/2

static func _bullpup(root: Node3D, steel: Material, polymer: Material) -> void:
    var rear := Detailed.beveled_block(Vector3(0.22,0.24,0.43),polymer,0.045)
    rear.position = Vector3(0,-0.02,0.34)
    root.add_child(rear)
    _rail(root,steel,-0.35,9)
    _cylinder(root,Vector3(0,0.1,-0.42),0.027,0.62,steel)
    var mag := Detailed.beveled_block(Vector3(0.13,0.22,0.17),polymer,0.02)
    mag.position = Vector3(0,-0.23,0.18)
    root.add_child(mag)

static func _feed_box(root: Node3D, steel: Material, polymer: Material) -> void:
    var box := Detailed.beveled_block(Vector3(0.2,0.17,0.28),polymer,0.025)
    box.position = Vector3(0,-0.01,-0.12)
    root.add_child(box)
    for i in range(5):
        var link := Detailed.beveled_block(Vector3(0.025,0.02,0.11),steel,0.002)
        link.position = Vector3(-0.08+float(i)*0.04,0.095,-0.24)
        root.add_child(link)

static func _bipod(root: Node3D, steel: Material) -> void:
    for side in [-1.0,1.0]:
        var leg := Detailed.beveled_block(Vector3(0.025,0.28,0.035),steel,0.006)
        leg.position = Vector3(side*0.1,-0.2,-0.64)
        leg.rotation.z = side*deg_to_rad(13)
        root.add_child(leg)

static func _pump(root: Node3D, polymer: Material, steel: Material) -> void:
    var forend := Detailed.beveled_block(Vector3(0.16,0.13,0.24),polymer,0.025)
    forend.position = Vector3(0,-0.08,-0.39)
    root.add_child(forend)
    var grip := Detailed.beveled_block(Vector3(0.09,0.19,0.12),polymer,0.015)
    grip.position = Vector3(0,-0.17,0.13)
    root.add_child(grip)
    for i in range(4):
        var rib := Detailed.beveled_block(Vector3(0.17,0.012,0.018),steel,0.002)
        rib.position = Vector3(0,-0.08,-0.48+float(i)*0.055)
        root.add_child(rib)

static func _sniper(root: Node3D, steel: Material, polymer: Material, accent: Material) -> void:
    var stock := Detailed.beveled_block(Vector3(0.17,0.2,0.62),polymer,0.035)
    stock.position = Vector3(0,-0.03,0.34)
    root.add_child(stock)
    var cheek := Detailed.beveled_block(Vector3(0.14,0.075,0.22),polymer,0.018)
    cheek.position = Vector3(0,0.12,0.34)
    root.add_child(cheek)
    var brake := Detailed._cylinder(root,Vector3(0,-0.005,-1.12),0.07,0.22,steel,28)
    brake.rotation.x = PI/2
    for side in [-1.0,1.0]:
        var cut := Detailed.beveled_block(Vector3(0.13,0.025,0.04),polymer,0.004)
        cut.position = Vector3(side*0.075,0.01,-1.12)
        root.add_child(cut)
    for i in range(3):
        var ring := Detailed._cylinder(root,Vector3(0,0.235,-0.1+float(i)*0.14),0.075,0.025,steel,24)
        ring.rotation.x = PI/2
    var reticle := Detailed.beveled_block(Vector3(0.006,0.006,0.08),accent,0.001)
    reticle.position = Vector3(0,0.235,-0.22)
    root.add_child(reticle)

static func _blade_guard(root: Node3D, steel: Material) -> void:
    var guard := Detailed.beveled_block(Vector3(0.28,0.035,0.055),steel,0.01)
    guard.position = Vector3(0,-0.06,-0.12)
    root.add_child(guard)

static func _transparent_magazine(root: Node3D, steel: Material) -> void:
    # Standard opaque polymer magazine; exposed cartridges are reserved for
    # weapon variants that explicitly request a translucent magazine.
    var polymer := Detailed.material_for("bt_magazine_polymer", Color("#11191d"), 0.08, 0.86)
    var magazine := Detailed.beveled_block(Vector3(0.13,0.22,0.16), polymer, 0.014)
    magazine.position = Vector3(0,-0.23,-0.02)
    magazine.name = "StandardPolymerMagazine"
    root.add_child(magazine)
    for i in range(3):
        var rib := Detailed.beveled_block(Vector3(0.006,0.13,0.012), steel, 0.002)
        rib.position = Vector3(0.068,-0.23,-0.065+float(i)*0.045)
        root.add_child(rib)
    var floorplate := Detailed.beveled_block(Vector3(0.145,0.025,0.17), steel, 0.004)
    floorplate.position = Vector3(0,-0.345,-0.02)
    root.add_child(floorplate)

static func _laser_module(root: Node3D, accent: Material) -> void:
    var housing := Detailed.beveled_block(Vector3(0.075,0.065,0.13),accent,0.01)
    housing.position = Vector3(0.105,-0.1,-0.45)
    root.add_child(housing)
    var beam := MeshInstance3D.new()
    var line := BoxMesh.new()
    line.size = Vector3(0.008,0.008,0.82)
    beam.mesh = line
    beam.material_override = accent
    beam.position = Vector3(0.105,-0.1,-0.94)
    beam.name = "LaserSightBeam"
    beam.visible = false
    root.add_child(beam)
    root.set_meta("laser_sight_equipped", false)

static func set_laser_sight_enabled(root: Node3D, enabled: bool) -> void:
    if not is_instance_valid(root):
        return
    var beam := root.find_child("LaserSightBeam", true, false) as MeshInstance3D
    if is_instance_valid(beam):
        beam.visible = enabled
        root.set_meta("laser_sight_equipped", enabled)
