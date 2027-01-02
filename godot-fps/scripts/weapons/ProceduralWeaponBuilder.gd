extends RefCounted
const Detailed = preload("res://scripts/world/DetailedMeshGenerator.gd")
const Attachments = preload("res://scripts/weapons/AttachmentBuilder.gd")

static func build(weapon: Dictionary, skin_index: int = 0) -> Node3D:
    var root: Node3D = Detailed.make_weapon(weapon, skin_index)
    if str(weapon.get("category", "assault")) != "blade":
        Attachments.install_default_socket_metadata(root, str(weapon.get("category", "assault")), absi(hash(str(weapon.get("id", "BT")))))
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
    root.set_meta("equipped_cosmetics", [])
    root.set_meta("skin_variant", skin_index)

static func _add_cosmetic_slots(root: Node3D, weapon: Dictionary, skin_index: int) -> void:
    # Cosmetic geometry is deliberately not spawned by default: empty slots keep
    # the receiver silhouette clean until the player equips a decal or charm.
    root.set_meta("cosmetic_slots", ["sticker_1","sticker_2","sticker_3","charm"])
    root.set_meta("weapon_id",str(weapon.get("id","")))

static func set_cosmetic_visible(root: Node3D, slot_name: String, visible: bool) -> void:
    if not is_instance_valid(root):
        return
    var slot := str(slot_name).to_lower()
    if slot not in ["sticker_1","sticker_2","sticker_3","charm"]:
        return
    var node := root.find_child("Cosmetic_" + slot, true, false)
    if is_instance_valid(node):
        node.visible = visible
