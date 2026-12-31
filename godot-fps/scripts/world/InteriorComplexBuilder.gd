extends Node3D
class_name BlackTideInteriorComplexBuilder

const Props = preload("res://scripts/world/TacticalPropKit.gd")
const Art = preload("res://scripts/core/ArtDirection.gd")

func build_sector(origin: Vector3, sector: String = "A") -> void:
    name = "InteriorSector_" + sector
    var concrete := Art.material(Color("#394650"),0.18,0.82)
    var floor_mat := Art.material(Color("#202D35"),0.28,0.72)
    var trim := Art.material(Color("#2EC4B6"),0.42,0.38,true)
    _box("InteriorFloor",origin+Vector3(0,0.05,0),Vector3(18,0.25,14),floor_mat)
    _box("InteriorCeiling",origin+Vector3(0,4.12,0),Vector3(18,0.2,14),concrete)
    _box("BackWallLeft",origin+Vector3(-5.4,2.0,-7),Vector3(7.2,4,0.3),concrete)
    _box("BackWallRight",origin+Vector3(5.4,2.0,-7),Vector3(7.2,4,0.3),concrete)
    _box("BackWallHeader",origin+Vector3(-2,3.4,-7),Vector3(2.4,1.2,0.3),concrete)
    _box("LeftWall",origin+Vector3(-9,2,0),Vector3(0.3,4,14),concrete)
    _box("RightWall",origin+Vector3(9,2,0),Vector3(0.3,4,14),concrete)
    _box("FrontWallLeft",origin+Vector3(-5.4,2,7),Vector3(7.2,4,0.3),concrete)
    _box("FrontWallRight",origin+Vector3(5.4,2,7),Vector3(7.2,4,0.3),concrete)
    _box("RoomPartitionLeft",origin+Vector3(2.8,2,-2.8),Vector3(0.25,4,8.4),concrete)
    _box("RoomPartitionRight",origin+Vector3(2.8,2,5.6),Vector3(0.25,4,2.4),concrete)
    var inner_door := Props.build_doorway(2.2,3.0)
    inner_door.position = origin+Vector3(2.8,0,3.1)
    add_child(inner_door)
    var doorway := Props.build_doorway(3.0,3.2)
    doorway.position = origin+Vector3(0,0,6.8)
    add_child(doorway)
    _destructible_door(origin+Vector3(0,1.45,6.55), sector)
    for x in [-7.0,7.0]:
        var column := Props.build_pipe_run(5.5,0.11)
        column.rotation.z = PI/2
        column.position = origin+Vector3(x,3.7,-3.0)
        add_child(column)
    _stairs(origin+Vector3(-6,0,-1))
    _desk(origin+Vector3(3,0,-4),concrete,trim)
    _server_rack(origin+Vector3(6,0,2),concrete,trim)
    _server_rack(origin+Vector3(5.8,0,-3.5),concrete,trim)
    _crate(origin+Vector3(-3,0,2),concrete)
    _window(origin+Vector3(-2,2.2,-6.82))
    var lamp := OmniLight3D.new()
    lamp.position = origin+Vector3(0,3.5,0)
    lamp.light_color = Color("#BBD8DE")
    lamp.light_energy = 1.15
    lamp.omni_range = 11
    add_child(lamp)

func _box(label: String, at: Vector3, size: Vector3, material: Material) -> void:
    var body := StaticBody3D.new()
    body.name = label
    body.position = at
    var mesh := MeshInstance3D.new()
    var shape_mesh := BoxMesh.new()
    shape_mesh.size = size
    mesh.mesh = shape_mesh
    mesh.material_override = material
    body.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = size
    collision.shape = shape
    body.add_child(collision)
    add_child(body)

func _stairs(at: Vector3) -> void:
    var mat := Art.material(Color("#56636A"),0.35,0.7)
    for i in range(8):
        var step := BoxMesh.new()
        step.size = Vector3(2.5,0.18,0.58)
        var body := StaticBody3D.new()
        body.name = "WalkableStairStep_%02d" % i
        body.position = at+Vector3(0,float(i)*0.22,-float(i)*0.48)
        var node := MeshInstance3D.new()
        node.mesh = step
        node.material_override = mat
        body.add_child(node)
        var collision := CollisionShape3D.new()
        var shape := BoxShape3D.new()
        shape.size = step.size
        collision.shape = shape
        body.add_child(collision)
        add_child(body)

func _desk(at: Vector3, metal: Material, accent: Material) -> void:
    var table := Props.build_interior_console()
    table.position = at
    add_child(table)
    for side in [-1.0,1.0]:
        var leg := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(0.08,0.72,0.08)
        leg.mesh = mesh
        leg.material_override = metal
        leg.position = at+Vector3(side*0.85,-0.36,0.2)
        add_child(leg)

func _server_rack(at: Vector3, metal: Material, accent: Material) -> void:
    var rack := MeshInstance3D.new()
    var body := BoxMesh.new()
    body.size = Vector3(0.9,2.4,0.8)
    rack.mesh = body
    rack.material_override = metal
    rack.position = at+Vector3(0,1.2,0)
    add_child(rack)
    for i in range(5):
        var panel := MeshInstance3D.new()
        var panel_mesh := BoxMesh.new()
        panel_mesh.size = Vector3(0.72,0.08,0.025)
        panel.mesh = panel_mesh
        panel.material_override = accent
        panel.position = at+Vector3(0,0.38+float(i)*0.38,-0.415)
        add_child(panel)

func _crate(at: Vector3, material: Material) -> void:
    var crate := StaticBody3D.new()
    crate.name = "DestructibleCrate"
    crate.position = at
    crate.add_to_group("destructible")
    crate.set_meta("destructible_kind","cover")
    crate.set_meta("destructible_hp",48.0)
    var mesh := MeshInstance3D.new()
    var box := BoxMesh.new()
    box.size = Vector3(1.2,1.0,1.0)
    mesh.mesh = box
    mesh.material_override = material
    crate.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = box.size
    collision.shape = shape
    crate.add_child(collision)
    add_child(crate)

func _window(at: Vector3) -> void:
    var glass := Area3D.new()
    glass.name = "BreakableWindow"
    glass.position = at
    glass.add_to_group("destructible")
    glass.set_meta("destructible_kind","glass")
    glass.set_meta("destructible_hp",1.0)
    var mesh := MeshInstance3D.new()
    var pane := BoxMesh.new()
    pane.size = Vector3(2.4,1.6,0.06)
    mesh.mesh = pane
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.3,0.76,0.82,0.28)
    material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    material.roughness = 0.1
    mesh.material_override = material
    glass.add_child(mesh)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = pane.size
    collision.shape = shape
    glass.add_child(collision)
    glass.body_entered.connect(func(body: Node3D):
        if body is CharacterBody3D and (body as CharacterBody3D).velocity.length() > 4.5:
            var destructibles := get_node_or_null("/root/BlackTide/DestructibleSystem")
            if destructibles and destructibles.has_method("hit_at"):
                destructibles.hit_at(glass.global_position, 999.0, "impact")
    )
    add_child(glass)


func _destructible_door(at: Vector3, sector: String) -> void:
    var door := StaticBody3D.new()
    door.name = "BreakableDoor_" + sector
    door.position = at
    door.add_to_group("destructible")
    door.set_meta("destructible_kind", "door")
    door.set_meta("destructible_hp", 90.0)
    door.set_meta("destructible_max_hp", 90.0)
    var visual := MeshInstance3D.new()
    var mesh := BoxMesh.new()
    mesh.size = Vector3(1.7, 2.8, 0.12)
    visual.mesh = mesh
    visual.material_override = Art.material(Color("#263640"), 0.38, 0.56)
    door.add_child(visual)
    var collision := CollisionShape3D.new()
    var shape := BoxShape3D.new()
    shape.size = mesh.size
    collision.shape = shape
    door.add_child(collision)
    add_child(door)
