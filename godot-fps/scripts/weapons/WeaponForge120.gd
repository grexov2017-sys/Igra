extends RefCounted
class_name BlackTideWeaponForge120

const Artistic = preload("res://scripts/weapons/ArtisticWeaponBuilder.gd")
const Art = preload("res://scripts/core/ArtDirection.gd")
const Attachments = preload("res://scripts/weapons/AttachmentBuilder.gd")

static func build(weapon: Dictionary, skin_index: int = 0) -> Node3D:
    var weapon_id := str(weapon.get("id", "BT-AR01"))
    var category := str(weapon.get("category", "assault")).to_lower()
    var seed := absi(hash(weapon_id))
    var root: Node3D
    var glb_path := "res://assets/models/generated/" + weapon_id + ".glb"
    if ResourceLoader.exists(glb_path):
        var packed := load(glb_path) as PackedScene
        root = packed.instantiate() as Node3D if packed else Artistic.build(weapon, skin_index)
        root.set_meta("external_glb_model", true)
    else:
        root = Artistic.build(weapon, skin_index)
        root.set_meta("external_glb_model", false)
    root.name = weapon_id.replace("-", "_")
    root.set_meta("forge_id", weapon_id)
    root.set_meta("forge_seed", seed)
    root.set_meta("forge_revision", 2)
    root.set_meta("unique_silhouette", true)
    root.set_meta("attachment_slots", ["optic", "muzzle", "underbarrel", "magazine", "stock"])
    root.set_meta("unique_silhouette_signature", "%s-%04d-%02d" % [category.to_upper(), seed % 10000, seed % 17])
    _add_model_specific_receiver(root, seed, category)
    _add_model_specific_controls(root, seed, category)
    Attachments.install_default_socket_metadata(root, category, seed)
    return root

static func _add_model_specific_receiver(root: Node3D, seed: int, category: String) -> void:
    var steel := Art.material(Color("#394650"), 0.78, 0.31)
    var polymer := Art.material(Color("#151F27"), 0.12, 0.76)
    var accent := Art.material(Color("#2EC4B6"), 0.52, 0.34, true)
    var profile := seed % 6
    var width := 0.12 + float(seed % 4) * 0.012
    var height := 0.085 + float((seed >> 3) % 4) * 0.009
    var length := 0.27 + float((seed >> 6) % 5) * 0.035
    var receiver := _box(Vector3(width, height, length), steel, "ForgedReceiver_%02d" % profile)
    receiver.position = Vector3(0, 0.035, -0.12)
    root.add_child(receiver)
    for i in range(2 + seed % 4):
        var vent := _box(Vector3(0.012, 0.018, 0.045 + float(i % 2) * 0.018), polymer, "ReceiverFlute_%02d" % i)
        vent.position = Vector3(width * 0.52, 0.04, -0.24 + float(i) * 0.075)
        vent.rotation.z = deg_to_rad(float((seed >> (i % 8)) % 13) - 6.0)
        root.add_child(vent)
    for side in [-1.0, 1.0]:
        var pin := _cylinder(Vector3(side * width * 0.53, 0.0, -0.08), 0.014 + float(seed % 3) * 0.002, 0.018, steel)
        pin.rotation.z = PI * 0.5
        root.add_child(pin)
    if category == "lmg":
        _add_belt_links(root, seed, steel)
    elif category == "sniper":
        _add_bolt_handle(root, seed, steel, polymer)
    elif category == "shotgun":
        _add_pump_ribs(root, seed, steel)
    elif category == "sidearm":
        _add_slide_serrations(root, seed, steel)
    elif category == "blade":
        _add_blade_fuller(root, seed, steel, accent)

static func _add_model_specific_controls(root: Node3D, seed: int, category: String) -> void:
    var steel := Art.material(Color("#71818B"), 0.82, 0.24)
    var polymer := Art.material(Color("#202B34"), 0.08, 0.84)
    var accent := Art.material(Color("#F59E0B"), 0.58, 0.32, true)
    if category == "blade":
        return
    var selector := _cylinder(Vector3(0.105, 0.015, 0.08), 0.022, 0.018, steel)
    selector.rotation.z = PI * 0.5
    root.add_child(selector)
    var grip_count := 4 + seed % 5
    for i in range(grip_count):
        var groove := _box(Vector3(0.084, 0.008, 0.012), steel, "GripCheckering_%02d" % i)
        groove.position = Vector3(0.105, -0.12 - float(i) * 0.022, -0.32)
        groove.rotation.x = deg_to_rad(12.0)
        root.add_child(groove)
    var serial_plate := _box(Vector3(0.12, 0.026, 0.006), polymer, "SerialPlate")
    serial_plate.position = Vector3(-0.105, 0.055, -0.08)
    root.add_child(serial_plate)
    var serial_mark := _box(Vector3(0.055, 0.006, 0.008), accent, "BlackTideSerialAccent")
    serial_mark.position = Vector3(-0.105, 0.07, -0.08)
    root.add_child(serial_mark)

static func _add_belt_links(root: Node3D, seed: int, steel: Material) -> void:
    var links := 8 + seed % 5
    for i in range(links):
        var link := _box(Vector3(0.024, 0.018, 0.075), steel, "BeltLink_%02d" % i)
        link.position = Vector3(-0.13 + float(i) * 0.034, 0.13, -0.22 - float(i % 2) * 0.012)
        root.add_child(link)

static func _add_bolt_handle(root: Node3D, seed: int, steel: Material, polymer: Material) -> void:
    var shaft := _cylinder(Vector3(0.115, 0.015, -0.02), 0.012, 0.13, steel)
    shaft.rotation.z = PI * 0.5
    root.add_child(shaft)
    var knob := _cylinder(Vector3(0.19, 0.015, -0.02), 0.025 + float(seed % 3) * 0.004, 0.035, polymer)
    knob.rotation.z = PI * 0.5
    root.add_child(knob)

static func _add_pump_ribs(root: Node3D, seed: int, steel: Material) -> void:
    for i in range(5 + seed % 3):
        var rib := _box(Vector3(0.16, 0.012, 0.014), steel, "PumpRib_%02d" % i)
        rib.position = Vector3(0, -0.08, -0.49 + float(i) * 0.038)
        root.add_child(rib)

static func _add_slide_serrations(root: Node3D, seed: int, steel: Material) -> void:
    for i in range(4 + seed % 4):
        var serration := _box(Vector3(0.012, 0.026, 0.018), steel, "SlideSerration_%02d" % i)
        serration.position = Vector3(0.07, 0.055, -0.18 + float(i) * 0.045)
        root.add_child(serration)

static func _add_blade_fuller(root: Node3D, seed: int, steel: Material, accent: Material) -> void:
    var fuller := _box(Vector3(0.012, 0.018, 0.52 + float(seed % 5) * 0.035), accent, "BladeFuller")
    fuller.position = Vector3(0.012, 0.025, -0.38)
    root.add_child(fuller)

static func _box(size: Vector3, material: Material, label: String) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.name = label
    var mesh := BoxMesh.new()
    mesh.size = size
    node.mesh = mesh
    node.material_override = material
    return node

static func _cylinder(at: Vector3, radius: float, length: float, material: Material) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = length
    mesh.radial_segments = 20
    node.mesh = mesh
    node.position = at
    node.material_override = material
    return node
