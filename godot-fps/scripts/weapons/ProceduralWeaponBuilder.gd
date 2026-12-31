extends RefCounted
const Detailed = preload("res://scripts/world/DetailedMeshGenerator.gd")

static func build(weapon: Dictionary, skin_index: int = 0) -> Node3D:
    var root: Node3D = Detailed.make_weapon(weapon, skin_index)
    _add_default_attachments(root, weapon, skin_index)
    _add_cosmetic_slots(root, weapon, skin_index)
    return root

static func _add_default_attachments(root: Node3D, weapon: Dictionary, skin_index: int) -> void:
    var category := str(weapon.get("category", "assault"))
    var metal := Detailed.steel_material()
    var polymer := Detailed.material_for("attachment_polymer", Color(0.035,0.045,0.05), 0.12, 0.82)
    var glass := Detailed.glass_material()
    if category != "blade":
        var optic_mount := Detailed.beveled_block(Vector3(0.12,0.035,0.16), metal, 0.006)
        optic_mount.position = Vector3(0,0.14,0.0)
        root.add_child(optic_mount)
        var optic_body := Detailed._cylinder(root, Vector3(0,0.23,0.0), 0.055, 0.15, polymer, 24)
        var optic_lens := Detailed._sphere(root, Vector3(0,0.23,-0.078), 0.044, 0.018, glass)
        var optic_back := Detailed._sphere(root, Vector3(0,0.23,0.078), 0.044, 0.018, glass)
        if category == "sniper":
            optic_body.scale = Vector3(1.0,1.0,2.1)
            optic_lens.scale = Vector3.ONE*1.1
            optic_back.scale = Vector3.ONE*1.1
        var muzzle := Detailed._cylinder(root, Vector3(0,-0.005,-1.03 if category == "sniper" else -0.91), 0.041, 0.16, metal, 24)
        muzzle.rotation.x = PI/2
        if category == "shotgun":
            var tube := Detailed._cylinder(root, Vector3(0,-0.12,-0.55), 0.032, 0.5, metal, 20)
            tube.rotation.x = PI/2
        if category == "lmg":
            var feed_cover := Detailed.beveled_block(Vector3(0.18,0.055,0.28),metal,0.012)
            feed_cover.position = Vector3(0,0.14,-0.2)
            root.add_child(feed_cover)
        var grip := Detailed.beveled_block(Vector3(0.075,0.16,0.1),polymer,0.012)
        grip.position = Vector3(0,-0.17,-0.36)
        root.add_child(grip)
    root.set_meta("attachment_slots", ["optic","muzzle","magazine","grip","sticker_1","sticker_2","sticker_3","charm"])
    root.set_meta("skin_variant", skin_index)

static func _add_cosmetic_slots(root: Node3D, weapon: Dictionary, skin_index: int) -> void:
    var decal_colors: Array[Color] = [Color(0.95,0.56,0.16),Color(0.12,0.68,0.82),Color(0.68,0.78,0.24),Color(0.72,0.24,0.3),Color(0.72,0.76,0.82),Color(0.45,0.34,0.78)]
    var decal_material := StandardMaterial3D.new()
    decal_material.albedo_color = decal_colors[posmod(skin_index,decal_colors.size())]
    decal_material.metallic = 0.3
    decal_material.roughness = 0.42
    for index in range(3):
        var sticker := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(0.045,0.052,0.008)
        sticker.mesh = mesh
        sticker.material_override = decal_material
        sticker.position = Vector3(0.101,0.045-float(index)*0.065,-0.17-float(index)*0.1)
        sticker.name = "StickerSlot_%d" % (index+1)
        root.add_child(sticker)
    var charm_mount := Detailed._cylinder(root,Vector3(0.12,-0.12,0.18),0.018,0.07,Detailed.steel_material(),12)
    var charm := MeshInstance3D.new()
    var charm_mesh := SphereMesh.new()
    charm_mesh.radius = 0.045
    charm_mesh.height = 0.09
    charm.mesh = charm_mesh
    charm.position = Vector3(0.12,-0.2,0.18)
    charm.material_override = decal_material
    charm.name = "WeaponCharm3D"
    root.add_child(charm)
    root.set_meta("weapon_id",str(weapon.get("id","")))
