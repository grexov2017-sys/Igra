extends RefCounted
class_name BlackTideHangarSetDressing

const CYAN := Color("#25c7d9")
const AMBER := Color("#e8a34b")

static func build(parent: Node3D) -> void:
    _gateway(parent)
    _floor_detail(parent)
    _supply_bay(parent)
    _recon_drone(parent)
    _tactical_displays(parent)
    _overhead_rig(parent)

static func _mat(color: Color, metallic: float = 0.35, roughness: float = 0.62, emission: float = 0.0) -> StandardMaterial3D:
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = metallic
    material.roughness = roughness
    if emission > 0.0:
        material.emission_enabled = true
        material.emission = color
        material.emission_energy_multiplier = emission
    return material

static func _box(parent: Node3D, name: String, position: Vector3, size: Vector3, material: Material) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.name = name
    var mesh := BoxMesh.new()
    mesh.size = size
    node.mesh = mesh
    node.material_override = material
    node.position = position
    parent.add_child(node)
    return node

static func _cylinder(parent: Node3D, name: String, position: Vector3, radius: float, height: float, material: Material) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    node.name = name
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = height
    mesh.radial_segments = 24
    node.mesh = mesh
    node.material_override = material
    node.position = position
    parent.add_child(node)
    return node

static func _gateway(parent: Node3D) -> void:
    var structure := _mat(Color("#172832"), 0.78, 0.42)
    var edge := _mat(Color("#344a53"), 0.82, 0.34)
    var glass := _mat(Color("#173b4b"), 0.38, 0.2, 0.35)
    var warning := _mat(AMBER, 0.28, 0.36, 1.15)
    # A wide open service gate gives the hangar a readable exterior depth.
    _box(parent, "HangarRearWall", Vector3(-8.1, 4.0, -10.0), Vector3(6.8, 8.0, 0.42), structure)
    _box(parent, "HangarRearWallRight", Vector3(8.1, 4.0, -10.0), Vector3(6.8, 8.0, 0.42), structure)
    _box(parent, "HangarGateLintel", Vector3(0, 7.72, -9.95), Vector3(9.6, 0.52, 0.72), edge)
    _box(parent, "HangarGateSill", Vector3(0, 0.16, -9.92), Vector3(9.6, 0.3, 0.72), edge)
    for side in [-1, 1]:
        var x := float(side) * 4.8
        _box(parent, "HangarGateColumn_%d" % side, Vector3(x, 3.95, -9.9), Vector3(0.42, 7.6, 0.75), edge)
        _box(parent, "HangarGateTrack_%d" % side, Vector3(x * 0.5, 7.25, -9.52), Vector3(4.5, 0.08, 0.12), warning)
        _box(parent, "HangarSlidingDoor_%d" % side, Vector3(float(side) * 4.15, 3.85, -9.68), Vector3(1.05, 7.1, 0.16), structure)
        for rib in range(8):
            _box(parent, "GateDoorRib_%d_%02d" % [side, rib], Vector3(float(side) * 4.15, 0.65 + float(rib) * 0.88, -9.56), Vector3(0.94, 0.035, 0.035), edge)
    # Fog-lit fjord and industrial port silhouette beyond the threshold.
    _box(parent, "ExteriorNightSky", Vector3(0, 4.3, -18.5), Vector3(34, 12.0, 0.12), _mat(Color("#102b3b"), 0.0, 1.0))
    _box(parent, "ExteriorFjordWater", Vector3(0, 0.35, -17.8), Vector3(34, 0.16, 15.0), _mat(Color("#173b4b"), 0.48, 0.22))
    for ridge in range(7):
        var x := -13.0 + float(ridge) * 4.3
        var mountain := _cylinder(parent, "FjordRidge_%02d" % ridge, Vector3(x, 2.6 + float(ridge % 3) * 0.38, -20.0), 2.1 + float(ridge % 2) * 0.5, 5.2, _mat(Color("#1b3542"), 0.08, 0.94))
        mountain.scale = Vector3(1.9, 0.72, 0.32)
    for tower in range(4):
        var x := -6.6 + float(tower) * 4.4
        _box(parent, "PortCraneTower_%02d" % tower, Vector3(x, 2.8, -16.3), Vector3(0.16, 5.2, 0.16), edge)
        _box(parent, "PortCraneBoom_%02d" % tower, Vector3(x + 1.2, 5.25, -16.3), Vector3(2.6, 0.14, 0.14), edge)
        _box(parent, "PortBeacon_%02d" % tower, Vector3(x, 5.5, -16.3), Vector3(0.12, 0.12, 0.12), _mat(CYAN, 0.1, 0.25, 2.0))
    _box(parent, "GateThresholdLight", Vector3(0, 0.34, -9.42), Vector3(8.4, 0.035, 0.05), _mat(CYAN, 0.1, 0.3, 1.8))

static func _floor_detail(parent: Node3D) -> void:
    var deck := _mat(Color("#46545a"), 0.72, 0.34)
    var dark := _mat(Color("#101a20"), 0.62, 0.52)
    var paint := _mat(Color("#d49a45"), 0.16, 0.72, 0.22)
    var glow := _mat(CYAN, 0.2, 0.34, 1.1)
    for row in range(7):
        var z := -7.0 + float(row) * 2.0
        _box(parent, "DeckExpansionJoint_%02d" % row, Vector3(0, 0.012, z), Vector3(31.0, 0.018, 0.025), dark)
    for side in [-1, 1]:
        _box(parent, "LandingLane_%d" % side, Vector3(float(side) * 5.8, 0.025, 1.0), Vector3(0.11, 0.025, 12.0), paint)
        for mark in range(9):
            _box(parent, "LandingLaneMark_%d_%02d" % [side, mark], Vector3(float(side) * 5.8, 0.045, -4.0 + float(mark) * 1.25), Vector3(0.32, 0.025, 0.12), paint)
    for index in range(12):
        var x := -5.5 + float(index) * 1.0
        _box(parent, "TurntableRadialMark_%02d" % index, Vector3(x, 0.04, 2.85), Vector3(0.55, 0.025, 0.045), glow)
    for hatch in range(4):
        var x := -10.0 + float(hatch) * 6.7
        _box(parent, "ServiceHatch_%02d" % hatch, Vector3(x, 0.025, 6.2), Vector3(1.1, 0.04, 0.82), dark)
        for edge in [-1, 1]:
            _box(parent, "HatchBoltRail_%02d_%d" % [hatch, edge], Vector3(x, 0.052, 6.2 + float(edge) * 0.32), Vector3(0.94, 0.025, 0.025), deck)

static func _supply_bay(parent: Node3D) -> void:
    var rack := _mat(Color("#263942"), 0.68, 0.46)
    var crate := _mat(Color("#38443f"), 0.28, 0.86)
    var label := _mat(AMBER, 0.15, 0.48, 0.7)
    for side in [-1, 1]:
        var base_x := float(side) * 9.0
        for level in range(3):
            var y := 0.75 + float(level) * 1.25
            _box(parent, "SupplyRackShelf_%d_%d" % [side, level], Vector3(base_x, y, -4.4), Vector3(3.0, 0.12, 1.25), rack)
            for slot in range(3):
                var x := base_x - 0.9 + float(slot) * 0.9
                var box := _box(parent, "SupplyCrate_%d_%d_%d" % [side, level, slot], Vector3(x, y + 0.48, -4.4), Vector3(0.72, 0.82, 0.86), crate)
                box.rotation.y = float((slot + level) % 2) * 0.04
                _box(parent, "SupplyCrateSeal_%d_%d_%d" % [side, level, slot], Vector3(x, y + 0.49, -3.955), Vector3(0.48, 0.045, 0.025), label)
        for upright in [-1, 1]:
            _box(parent, "SupplyRackUpright_%d_%d" % [side, upright], Vector3(base_x + float(upright) * 1.45, 2.55, -4.4), Vector3(0.12, 4.2, 1.2), rack)

static func _recon_drone(parent: Node3D) -> void:
    var frame := _mat(Color("#1b2b32"), 0.82, 0.3)
    var carbon := _mat(Color("#080f14"), 0.42, 0.48)
    var lens := _mat(CYAN, 0.5, 0.16, 1.4)
    _cylinder(parent, "ReconDroneServiceStand", Vector3(-7.0, 0.7, -1.7), 1.15, 1.25, frame)
    _box(parent, "ReconDroneStandTop", Vector3(-7.0, 1.35, -1.7), Vector3(2.8, 0.14, 2.2), frame)
    var body := _box(parent, "BLACK_TIDE_ReconDroneCore", Vector3(-7.0, 1.78, -1.7), Vector3(1.25, 0.3, 0.85), frame)
    body.rotation.y = deg_to_rad(18.0)
    _box(parent, "ReconDroneOptic", Vector3(-7.0, 1.75, -2.16), Vector3(0.32, 0.16, 0.08), lens)
    for side in [-1, 1]:
        for axis in [-1, 1]:
            var arm := _box(parent, "ReconDroneArm_%d_%d" % [side, axis], Vector3(-7.0 + float(side) * 0.92, 1.8, -1.7 + float(axis) * 0.56), Vector3(1.0, 0.09, 0.09), carbon)
            arm.rotation.y = deg_to_rad(float(axis * side) * 24.0)
            var rotor := _cylinder(parent, "ReconDroneRotor_%d_%d" % [side, axis], Vector3(-7.0 + float(side) * 1.35, 1.94, -1.7 + float(axis) * 0.82), 0.34, 0.045, carbon)
            rotor.rotation.x = deg_to_rad(90.0)

static func _tactical_displays(parent: Node3D) -> void:
    var frame := _mat(Color("#101c24"), 0.76, 0.32)
    var screen := _mat(Color("#073140"), 0.22, 0.2, 1.0)
    var data := _mat(CYAN, 0.1, 0.35, 1.7)
    for index in range(3):
        var x := -2.8 + float(index) * 2.8
        _box(parent, "OperationsDisplayFrame_%02d" % index, Vector3(x, 4.35, -8.95), Vector3(2.35, 1.55, 0.16), frame)
        _box(parent, "OperationsDisplayGlass_%02d" % index, Vector3(x, 4.35, -8.84), Vector3(2.12, 1.32, 0.035), screen)
        for line in range(4):
            _box(parent, "OperationsDisplayTrace_%02d_%02d" % [index, line], Vector3(x - 0.62 + float(line) * 0.34, 4.1 + float(line % 2) * 0.22, -8.80), Vector3(0.24, 0.025, 0.018), data)
        _box(parent, "OperationsDisplayHeader_%02d" % index, Vector3(x, 4.91, -8.79), Vector3(1.7, 0.035, 0.018), _mat(AMBER, 0.15, 0.42))

static func _overhead_rig(parent: Node3D) -> void:
    var steel := _mat(Color("#263a43"), 0.82, 0.38)
    var lamp := _mat(Color("#d6edf0"), 0.12, 0.28, 1.0)
    for bay in range(5):
        var x := -8.0 + float(bay) * 4.0
        _box(parent, "OverheadCableTray_%02d" % bay, Vector3(x, 6.2, 1.4), Vector3(0.12, 0.16, 15.0), steel)
        var fixture := _box(parent, "HangarSuspendedLight_%02d" % bay, Vector3(x, 6.35, -1.0), Vector3(1.25, 0.07, 0.32), lamp)
        fixture.rotation.y = deg_to_rad(90.0)
        _box(parent, "SuspensionDrop_%02d" % bay, Vector3(x, 6.68, -1.0), Vector3(0.035, 0.6, 0.035), steel)
