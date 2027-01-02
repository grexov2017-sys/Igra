extends RefCounted
class_name BlackTideAttachmentBuilder

const Art = preload("res://scripts/core/ArtDirection.gd")

const OPTICS := ["open_reflex", "tube_red_dot", "holographic", "prism_2x", "tactical_4x", "variable_1_6x", "sniper_8x", "thermal"]
const MUZZLES := ["suppressor_wrap", "flash_hider_slots", "recoil_brake", "booster", "monolithic_suppressor", "crown_flash_hider"]
const RAILS := ["vertical_grip", "angled_stop", "laser_module", "tactical_light", "anpeq_module", "bipod"]
const MAGAZINES := ["steel_standard", "polymer_window", "coupled_pair", "extended_45_60", "double_drum"]
const STOCKS := ["fixed_stock", "adjustable_stock", "precision_stock", "folding_stock"]
const AMMO_TYPES := ["standard", "hollow_point", "armor_piercing", "subsonic"]

static func install_default_socket_metadata(root: Node3D, category: String, seed: int) -> void:
    var sockets := {
        "optic": Transform3D(Basis.IDENTITY, Vector3(0, 0.22, -0.12)),
        "muzzle": Transform3D(Basis.IDENTITY, Vector3(0, 0.02, -0.92)),
        "underbarrel": Transform3D(Basis.IDENTITY, Vector3(0, -0.13, -0.43)),
        "magazine": Transform3D(Basis.IDENTITY, Vector3(0, -0.23, -0.02)),
        "stock": Transform3D(Basis.IDENTITY, Vector3(0, -0.01, 0.38)),
        "ammo": Transform3D(Basis.IDENTITY, Vector3(0.19, -0.12, -0.04))
    }
    root.set_meta("attachment_socket_transforms", sockets)
    for socket_key in sockets:
        var socket := Node3D.new()
        socket.name = "Socket_" + str(socket_key).capitalize()
        socket.transform = sockets[socket_key]
        root.add_child(socket)
    root.set_meta("attachment_rail_standard", ["Picatinny", "M-LOK", "KeyMod"][seed % 3])
    root.set_meta("attachment_catalog", {
        "optics": OPTICS.duplicate(),
        "muzzles": MUZZLES.duplicate(),
        "underbarrel": RAILS.duplicate(),
        "magazines": MAGAZINES.duplicate(),
        "stocks": STOCKS.duplicate(),
        "ammo": AMMO_TYPES.duplicate()
    })
    root.set_meta("attachment_fit_profile", "%s_%02d" % [category, seed % 12])

static func build_attachment(kind: String, model_index: int = 0) -> Node3D:
    var variant_name := _variant_name(kind, model_index)
    var glb_path := "res://assets/models/generated/attachments/" + kind + "_" + variant_name + ".glb"
    if ResourceLoader.exists(glb_path):
        var packed := load(glb_path) as PackedScene
        if packed:
            var imported := packed.instantiate() as Node3D
            imported.set_meta("attachment_kind", kind)
            imported.set_meta("attachment_model", model_index)
            imported.set_meta("attachment_variant_name", variant_name)
            imported.set_meta("external_glb_model", true)
            return imported
    var root := Node3D.new()
    root.name = "BT_Attachment_" + kind
    var steel := Art.material(Color("#657681"), 0.82, 0.28)
    var polymer := Art.material(Color("#18232C"), 0.12, 0.72)
    var lens := Art.material(Color("#38B9C1"), 0.7, 0.16, true)
    var index := absi(hash(kind + str(model_index)))
    match kind:
        "optic":
            var tube := _cylinder(Vector3.ZERO, 0.045 + float(index % 3) * 0.008, 0.22 + float(index % 4) * 0.035, polymer)
            tube.rotation.x = PI * 0.5
            root.add_child(tube)
            var front := _cylinder(Vector3(0, 0, -0.12), 0.039, 0.012, lens)
            front.rotation.x = PI * 0.5
            root.add_child(front)
            var hood := _box(Vector3(0.13, 0.12, 0.18), steel)
            hood.position.y = 0.015
            root.add_child(hood)
            var reticle := _box(Vector3(0.005, 0.005, 0.06), lens)
            reticle.position = Vector3(0, 0.08, -0.04)
            root.add_child(reticle)
        "muzzle":
            var suppressor := _cylinder(Vector3(0, 0, -0.02), 0.052, 0.28 + float(index % 4) * 0.035, steel)
            suppressor.rotation.x = PI * 0.5
            root.add_child(suppressor)
            for i in range(4 + index % 4):
                var band := _cylinder(Vector3(0, 0, -0.16 + float(i) * 0.055), 0.055, 0.012, polymer)
                band.rotation.x = PI * 0.5
                root.add_child(band)
        "underbarrel":
            var grip := _box(Vector3(0.085, 0.18, 0.11), polymer)
            grip.position.y = -0.09
            root.add_child(grip)
            var mount := _box(Vector3(0.11, 0.035, 0.2), steel)
            mount.position.y = 0.08
            root.add_child(mount)
            if model_index % 3 == 0:
                var lens_node := _cylinder(Vector3(0.055, 0.015, -0.06), 0.025, 0.025, lens)
                lens_node.rotation.z = PI * 0.5
                root.add_child(lens_node)
        "magazine":
            var mag := _box(Vector3(0.13, 0.24 + float(index % 3) * 0.035, 0.17), polymer)
            mag.position.y = -0.11
            root.add_child(mag)
            if model_index % 2 == 0:
                var window := _box(Vector3(0.014, 0.16, 0.12), lens)
                window.position = Vector3(0.071, -0.1, 0)
                root.add_child(window)
        "stock":
            var stock_body := _box(Vector3(0.17, 0.16, 0.42 + float(index % 3) * 0.08), polymer)
            stock_body.position.z = 0.12
            root.add_child(stock_body)
            var buttpad := _box(Vector3(0.19, 0.22, 0.045), steel)
            buttpad.position.z = 0.34 + float(index % 3) * 0.04
            root.add_child(buttpad)
            var cheek_riser := _box(Vector3(0.14, 0.045, 0.2), polymer)
            cheek_riser.position = Vector3(0, 0.1, 0.12)
            root.add_child(cheek_riser)
        "ammo":
            var casing := _cylinder(Vector3.ZERO, 0.024, 0.13, steel)
            casing.rotation.x = PI * 0.5
            root.add_child(casing)
            var tip := _cylinder(Vector3(0, 0, -0.075), 0.012 if model_index == 2 else 0.02, 0.035, lens if model_index == 2 else polymer)
            tip.rotation.x = PI * 0.5
            root.add_child(tip)
        _:
            var rail := _box(Vector3(0.12, 0.035, 0.2), steel)
            root.add_child(rail)
    _add_variant_detail(root, kind, model_index, steel, polymer, lens)
    root.set_meta("attachment_kind", kind)
    root.set_meta("attachment_model", model_index)
    root.set_meta("attachment_variant_name", _variant_name(kind, model_index))
    return root

static func _add_variant_detail(root: Node3D, kind: String, model_index: int, steel: Material, polymer: Material, lens: Material) -> void:
    var variant := posmod(model_index, 8)
    if kind == "optic":
        if variant == 0:
            var frame := _box(Vector3(0.12, 0.1, 0.025), steel)
            frame.position.y = 0.065
            root.add_child(frame)
        elif variant == 1:
            var hood := _cylinder(Vector3(0, 0.01, 0.12), 0.06, 0.035, steel)
            hood.rotation.x = PI * 0.5
            root.add_child(hood)
        elif variant == 2:
            var holo := _box(Vector3(0.15, 0.14, 0.12), polymer)
            holo.position.y = 0.045
            root.add_child(holo)
        elif variant == 3:
            var prism := _box(Vector3(0.12, 0.13, 0.24), steel)
            prism.position.y = 0.02
            root.add_child(prism)
        elif variant == 6:
            var shade := _cylinder(Vector3(0, 0, -0.17), 0.07, 0.065, polymer)
            shade.rotation.x = PI * 0.5
            root.add_child(shade)
        elif variant == 7:
            var thermal_ring := _cylinder(Vector3(0, 0, 0.14), 0.066, 0.045, lens)
            thermal_ring.rotation.x = PI * 0.5
            root.add_child(thermal_ring)
    elif kind == "muzzle":
        for side in [-1.0, 1.0]:
            var port := _box(Vector3(0.018, 0.026, 0.075), polymer)
            port.position = Vector3(side * 0.045, 0, -0.02)
            root.add_child(port)
        if variant == 0:
            var wrap := _box(Vector3(0.12, 0.08, 0.18), polymer)
            wrap.position.z = 0.02
            root.add_child(wrap)
        elif variant == 2:
            for i in range(3):
                var brake_port := _box(Vector3(0.12, 0.018, 0.025), steel)
                brake_port.position = Vector3(0, 0.025, -0.08 + float(i) * 0.06)
                root.add_child(brake_port)
        elif variant == 5:
            for i in range(6):
                var tooth := _box(Vector3(0.018, 0.06, 0.025), steel)
                tooth.position = Vector3(cos(float(i) * TAU / 6.0) * 0.05, sin(float(i) * TAU / 6.0) * 0.05, -0.03)
                root.add_child(tooth)
    elif kind == "underbarrel":
        if variant == 2 or variant == 4:
            var laser := _box(Vector3(0.035, 0.035, 0.1), lens)
            laser.position = Vector3(0.065, 0.02, -0.02)
            root.add_child(laser)
            var beam := _box(Vector3(0.006, 0.006, 0.65), lens)
            beam.position = Vector3(0.065, 0.02, -0.36)
            root.add_child(beam)
        elif variant == 3:
            var lamp := _cylinder(Vector3(0.055, 0, -0.04), 0.035, 0.035, lens)
            lamp.rotation.z = PI * 0.5
            root.add_child(lamp)
        elif variant == 5:
            for side in [-1.0, 1.0]:
                var leg := _box(Vector3(0.025, 0.2, 0.025), steel)
                leg.position = Vector3(side * 0.08, -0.18, -0.04)
                leg.rotation.z = side * deg_to_rad(12.0)
                root.add_child(leg)
    elif kind == "magazine":
        if variant == 2:
            var second := _box(Vector3(0.13, 0.23, 0.17), polymer)
            second.position = Vector3(0.14, -0.11, 0)
            root.add_child(second)
            var tape := _box(Vector3(0.29, 0.025, 0.19), lens)
            tape.position = Vector3(0.07, -0.08, 0)
            root.add_child(tape)
        elif variant == 3:
            var extension := _box(Vector3(0.13, 0.09, 0.17), polymer)
            extension.position.y = -0.26
            root.add_child(extension)
        elif variant == 4:
            for side in [-1.0, 1.0]:
                var drum := _cylinder(Vector3(side * 0.08, -0.11, 0), 0.11, 0.1, polymer)
                drum.rotation.z = PI * 0.5
                root.add_child(drum)

static func _variant_name(kind: String, index: int) -> String:
    var names := {"optic": OPTICS, "muzzle": MUZZLES, "underbarrel": RAILS, "magazine": MAGAZINES, "stock": STOCKS, "ammo": AMMO_TYPES}
    if names.has(kind):
        var options: Array = names[kind]
        return str(options[posmod(index, options.size())])
    return kind

static func _box(size: Vector3, material: Material) -> MeshInstance3D:
    var node := MeshInstance3D.new()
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
    mesh.radial_segments = 24
    node.mesh = mesh
    node.position = at
    node.material_override = material
    return node


static func mount_attachment(weapon: Node3D, kind: String, model_index: int = 0) -> Node3D:
    if not is_instance_valid(weapon):
        return null
    var socket_names := {"optic":"Socket_Optic","muzzle":"Socket_Muzzle","underbarrel":"Socket_Underbarrel","magazine":"Socket_Magazine","stock":"Socket_Stock","ammo":"Socket_Ammo"}
    var socket_name := str(socket_names.get(kind, ""))
    if socket_name.is_empty():
        return null
    var socket := weapon.get_node_or_null(socket_name) as Node3D
    if socket == null:
        return null
    for child in socket.get_children():
        child.queue_free()
    var attachment := build_attachment(kind, model_index)
    attachment.name = "Mounted_" + kind + "_" + str(model_index)
    socket.add_child(attachment)
    attachment.position = Vector3.ZERO
    attachment.rotation = Vector3.ZERO
    attachment.scale = Vector3.ONE
    var bounds := _attachment_local_aabb(attachment)
    if bounds.size.length_squared() > 0.000001:
        var center := bounds.get_center()
        match kind:
            "optic":
                attachment.position.y = -bounds.position.y
                attachment.position.x = -center.x
            "underbarrel", "magazine":
                attachment.position.y = -bounds.end.y
                attachment.position.x = -center.x
            "muzzle":
                attachment.position.y = -center.y
                attachment.position.x = -center.x
        attachment.set_meta("fit_aabb_min", bounds.position)
        attachment.set_meta("fit_aabb_max", bounds.end)
        attachment.set_meta("fit_contact_plane_y", 0.0)
        attachment.set_meta("fit_valid", true)
    else:
        attachment.set_meta("fit_valid", false)
    return attachment

static func _attachment_local_aabb(root: Node3D) -> AABB:
    var result := AABB()
    var has_bounds := false
    var meshes := root.find_children("*", "MeshInstance3D", true, false)
    for value in meshes:
        var mesh_node := value as MeshInstance3D
        if mesh_node.mesh == null:
            continue
        var local_transform := Transform3D.IDENTITY
        var current: Node3D = mesh_node
        while is_instance_valid(current) and current != root:
            local_transform = current.transform * local_transform
            current = current.get_parent() as Node3D
        if current != root:
            continue
        var source := mesh_node.mesh.get_aabb()
        for x in [source.position.x, source.end.x]:
            for y in [source.position.y, source.end.y]:
                for z in [source.position.z, source.end.z]:
                    var point := local_transform * Vector3(x, y, z)
                    if not has_bounds:
                        result = AABB(point, Vector3.ZERO)
                        has_bounds = true
                    else:
                        result = result.expand(point)
    return result
