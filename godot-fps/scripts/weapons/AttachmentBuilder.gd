extends RefCounted
class_name BlackTideAttachmentBuilder

const Art = preload("res://scripts/core/ArtDirection.gd")

const OPTICS := ["open_reflex", "tube_red_dot", "holographic", "prism_2x", "tactical_4x", "variable_1_6x", "sniper_8x", "thermal"]
const MUZZLES := ["suppressor_wrap", "flash_hider_slots", "recoil_brake", "booster", "monolithic_suppressor", "crown_flash_hider"]
const RAILS := ["vertical_grip", "angled_stop", "laser_module", "tactical_light", "anpeq_module", "bipod"]
const MAGAZINES := ["steel_standard", "polymer_window", "coupled_pair", "extended_45_60", "double_drum"]

static func install_default_socket_metadata(root: Node3D, category: String, seed: int) -> void:
    var sockets := {
        "optic": Transform3D(Basis.IDENTITY, Vector3(0, 0.22, -0.12)),
        "muzzle": Transform3D(Basis.IDENTITY, Vector3(0, 0.02, -0.92)),
        "underbarrel": Transform3D(Basis.IDENTITY, Vector3(0, -0.13, -0.43)),
        "magazine": Transform3D(Basis.IDENTITY, Vector3(0, -0.23, -0.02)),
        "stock": Transform3D(Basis.IDENTITY, Vector3(0, -0.01, 0.38))
    }
    root.set_meta("attachment_socket_transforms", sockets)
    root.set_meta("attachment_rail_standard", ["Picatinny", "M-LOK", "KeyMod"][seed % 3])
    root.set_meta("attachment_catalog", {
        "optics": OPTICS.duplicate(),
        "muzzles": MUZZLES.duplicate(),
        "underbarrel": RAILS.duplicate(),
        "magazines": MAGAZINES.duplicate()
    })
    root.set_meta("attachment_fit_profile", "%s_%02d" % [category, seed % 12])

static func build_attachment(kind: String, model_index: int = 0) -> Node3D:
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
        _:
            var rail := _box(Vector3(0.12, 0.035, 0.2), steel)
            root.add_child(rail)
    root.set_meta("attachment_kind", kind)
    root.set_meta("attachment_model", model_index)
    return root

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
