extends RefCounted
class_name BlackTideTacticalPropKit

const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")

static func build_cover_wall(length: float = 4.2, height: float = 1.45, variant: int = 0) -> Node3D:
    var root := Node3D.new()
    root.name = "BT_Modular_Cover_Wall"
    var palette: Array[Color] = [Color("#263943"), Color("#35413d"), Color("#34343a"), Color("#263b4b")]
    var body := MeshGen.material_for("cover_body_%d" % posmod(variant, palette.size()), palette[posmod(variant, palette.size())], 0.48, 0.78)
    var edge := MeshGen.steel_material()
    var panel := MeshGen.beveled_block(Vector3(length, height, 0.32), body, 0.09)
    panel.position.y = height * 0.5
    root.add_child(panel)
    for side in [-1.0, 1.0]:
        var rail := MeshGen.beveled_block(Vector3(length + 0.08, 0.075, 0.39), edge, 0.025)
        rail.position = Vector3(0, height * (0.18 if side < 0 else 0.82), 0)
        root.add_child(rail)
    for index in range(maxi(2, int(length / 0.72))):
        var x := -length * 0.42 + float(index) * (length * 0.84 / float(maxi(1, int(length / 0.72) - 1)))
        var rib := MeshGen.beveled_block(Vector3(0.055, height * 0.68, 0.035), edge, 0.012)
        rib.position = Vector3(x, height * 0.5, -0.18)
        root.add_child(rib)
    _add_bolts(root, length, height)
    return root

static func build_doorway(width: float = 2.2, height: float = 2.8) -> Node3D:
    var root := Node3D.new()
    root.name = "BT_Armoured_Doorway"
    var concrete := MeshGen.material_for("doorway_concrete", Color("#46515a"), 0.18, 0.84)
    var frame := MeshGen.steel_material()
    var trim := MeshGen.material_for("doorway_warning_trim", Color("#d28a35"), 0.42, 0.54)
    var thickness := 0.32
    var side := MeshGen.beveled_block(Vector3(thickness, height, 0.55), concrete, 0.045)
    side.position = Vector3(-width * 0.5 - thickness * 0.5, height * 0.5, 0)
    root.add_child(side)
    var other := side.duplicate() as MeshInstance3D
    other.position.x = width * 0.5 + thickness * 0.5
    root.add_child(other)
    var lintel := MeshGen.beveled_block(Vector3(width + thickness * 2.0, 0.42, 0.55), concrete, 0.05)
    lintel.position = Vector3(0, height - 0.21, 0)
    root.add_child(lintel)
    for x in [-width * 0.5, width * 0.5]:
        var jamb := MeshGen.beveled_block(Vector3(0.055, height - 0.25, 0.6), frame, 0.012)
        jamb.position = Vector3(x, (height - 0.25) * 0.5, 0)
        root.add_child(jamb)
    var header := MeshGen.beveled_block(Vector3(width + 0.18, 0.075, 0.62), trim, 0.018)
    header.position.y = height - 0.48
    root.add_child(header)
    return root

static func build_interior_console() -> Node3D:
    var root := Node3D.new()
    root.name = "BT_Tactical_Console"
    var shell := MeshGen.material_for("console_shell", Color("#152a35"), 0.72, 0.36)
    var screen := StandardMaterial3D.new()
    screen.albedo_color = Color("#164f60")
    screen.emission_enabled = true
    screen.emission = Color("#25c7d9")
    screen.emission_energy_multiplier = 1.1
    var amber := MeshGen.material_for("console_warning", Color("#e49b3f"), 0.35, 0.5)
    var base := MeshGen.beveled_block(Vector3(1.35, 0.92, 0.72), shell, 0.09)
    base.position.y = 0.46
    root.add_child(base)
    var top := MeshGen.beveled_block(Vector3(1.46, 0.12, 0.8), MeshGen.steel_material(), 0.035)
    top.position.y = 0.96
    root.add_child(top)
    var display := MeshGen.beveled_block(Vector3(0.94, 0.48, 0.035), screen, 0.025)
    display.position = Vector3(0, 1.02, -0.37)
    root.add_child(display)
    for index in range(4):
        var key := MeshGen.beveled_block(Vector3(0.13, 0.045, 0.11), amber if index == 0 else screen, 0.012)
        key.position = Vector3(-0.42 + float(index) * 0.28, 0.72, -0.39)
        root.add_child(key)
    return root

static func build_pipe_run(length: float = 5.0, radius: float = 0.12) -> Node3D:
    var root := Node3D.new()
    root.name = "BT_Industrial_Pipe_Run"
    var pipe_mat := MeshGen.material_for("industrial_pipe", Color("#35464b"), 0.82, 0.31)
    var pipe := MeshInstance3D.new()
    var cylinder := CylinderMesh.new()
    cylinder.top_radius = radius
    cylinder.bottom_radius = radius
    cylinder.height = length
    cylinder.radial_segments = 24
    pipe.mesh = cylinder
    pipe.material_override = pipe_mat
    pipe.rotation.z = PI * 0.5
    root.add_child(pipe)
    for index in range(maxi(2, int(length / 1.1))):
        var clamp_node := MeshGen._cylinder(root, Vector3(-length * 0.44 + float(index) * length * 0.88 / float(maxi(1, int(length / 1.1) - 1)), 0, 0), radius * 1.32, 0.09, MeshGen.steel_material(), 24)
        clamp_node.rotation.z = PI * 0.5
    return root

static func _add_bolts(root: Node3D, length: float, height: float) -> void:
    var bolt_mat := MeshGen.steel_material()
    for x in [-length * 0.43, length * 0.43]:
        for y in [height * 0.16, height * 0.84]:
            var bolt := MeshGen._cylinder(root, Vector3(x, y, -0.19), 0.035, 0.025, bolt_mat, 12)
            bolt.rotation.x = PI * 0.5
