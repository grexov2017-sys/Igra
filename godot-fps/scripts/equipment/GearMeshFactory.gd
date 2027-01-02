extends RefCounted
class_name BlackTideGearMeshFactory

const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")

static func create_mask(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var seed := absi(hash(str(item.get("id", item.get("name", "mask")))))
    var palette: Array[Color] = [
        Color(0.09,0.13,0.16), Color(0.22,0.25,0.25), Color(0.28,0.19,0.12),
        Color(0.06,0.1,0.12), Color(0.25,0.29,0.31), Color(0.19,0.1,0.12),
        Color(0.12,0.2,0.16), Color(0.32,0.27,0.18)
    ]
    var shell_mat := MeshGen.material_for("gear_mask_shell_%d" % posmod(seed, palette.size()), palette[posmod(seed, palette.size())], 0.62, 0.38)
    var polymer := MeshGen.material_for("gear_mask_polymer", Color(0.025,0.035,0.04), 0.08, 0.82)
    var metal := MeshGen.steel_material()
    var lens := MeshGen.glass_material()
    var shell := MeshInstance3D.new()
    var shell_mesh := SphereMesh.new()
    shell_mesh.radius = 0.19
    shell_mesh.height = 0.36
    shell_mesh.radial_segments = 32
    shell_mesh.rings = 16
    shell.mesh = shell_mesh
    shell.scale = Vector3(1.0, 0.88, 0.82)
    shell.material_override = shell_mat
    root.add_child(shell)
    var face_plate := MeshGen.beveled_block(Vector3(0.3,0.18,0.075), shell_mat, 0.035)
    face_plate.position = Vector3(0,-0.055,-0.14)
    root.add_child(face_plate)
    var visor := MeshGen.beveled_block(Vector3(0.29,0.085,0.035), lens, 0.018)
    visor.position = Vector3(0,0.055,-0.17)
    root.add_child(visor)
    for side in [-1.0, 1.0]:
        var filter := MeshGen._cylinder(root, Vector3(side*0.145,-0.095,-0.145), 0.052, 0.07, metal, 20)
        filter.rotation.x = PI/2
        var strap := MeshGen.beveled_block(Vector3(0.045,0.07,0.22), polymer, 0.008)
        strap.position = Vector3(side*0.18,0.0,0.04)
        root.add_child(strap)
        var fastener := MeshGen._sphere(root, Vector3(side*0.19,0.04,-0.06), 0.025, 0.025, metal)
    if posmod(seed, 3) == 0:
        var optic := MeshGen._cylinder(root, Vector3(0.0,0.19,0.0), 0.045, 0.16, metal, 20)
        var optic_lens := MeshGen._sphere(root, Vector3(0.0,0.275,0.0), 0.04, 0.025, lens)
    elif posmod(seed, 3) == 1:
        var respirator := MeshGen.beveled_block(Vector3(0.18,0.14,0.1), polymer, 0.025)
        respirator.position = Vector3(0,-0.18,-0.13)
        root.add_child(respirator)
        for vent in range(5):
            var vent_line := MeshGen.beveled_block(Vector3(0.012,0.055,0.008), metal, 0.002)
            vent_line.position = Vector3(-0.05+float(vent)*0.025,-0.18,-0.19)
            root.add_child(vent_line)
    root.set_meta("gear_id", str(item.get("id", "")))
    root.set_meta("gear_name", str(item.get("name", "")))
    return root

static func create_gloves(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var seed := absi(hash(str(item.get("id", item.get("name", "glove")))))
    var palette: Array[Color] = [Color(0.09,0.12,0.13),Color(0.25,0.19,0.13),Color(0.14,0.2,0.17),Color(0.08,0.1,0.14),Color(0.3,0.28,0.22),Color(0.2,0.08,0.08)]
    var fabric := MeshGen.material_for("gear_glove_fabric_%d" % posmod(seed,palette.size()),palette[posmod(seed,palette.size())],0.12,0.88)
    var armor := MeshGen.material_for("gear_glove_armor",Color(0.045,0.06,0.07),0.68,0.42)
    var metal := MeshGen.steel_material()
    for side in [-1.0,1.0]:
        var hand := MeshGen.beveled_block(Vector3(0.15,0.075,0.22),fabric,0.025)
        hand.position = Vector3(side*0.12,0,0)
        root.add_child(hand)
        var cuff := MeshGen.beveled_block(Vector3(0.17,0.09,0.1),armor,0.018)
        cuff.position = Vector3(side*0.12,-0.005,0.14)
        root.add_child(cuff)
        for finger in range(4):
            var digit := MeshGen.beveled_block(Vector3(0.027,0.055,0.12),fabric,0.009)
            digit.position = Vector3(side*0.12-0.052+float(finger)*0.035,-0.005,-0.155)
            root.add_child(digit)
            var knuckle := MeshGen._sphere(root,Vector3(side*0.12-0.052+float(finger)*0.035,0.039,-0.11),0.018,0.022,metal if posmod(seed,2)==0 else armor)
        var thumb := MeshGen.beveled_block(Vector3(0.045,0.055,0.1),fabric,0.012)
        thumb.position = Vector3(side*0.205,-0.005,-0.055)
        thumb.rotation.y = side*deg_to_rad(-22)
        root.add_child(thumb)
        var knuckle_guard := MeshGen.beveled_block(Vector3(0.13,0.025,0.07),armor,0.012)
        knuckle_guard.position = Vector3(side*0.12,0.045,-0.07)
        root.add_child(knuckle_guard)
        for seam in range(3):
            var stitch := MeshGen.beveled_block(Vector3(0.11,0.008,0.008),metal,0.002)
            stitch.position = Vector3(side*0.12,-0.043,-0.03+float(seam)*0.045)
            root.add_child(stitch)
    root.set_meta("gear_id",str(item.get("id","")))
    root.set_meta("gear_name",str(item.get("name","")))
    return root

static func create_vest(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var seed := absi(hash(str(item.get("id", item.get("name", "vest")))))
    var palettes: Array[Color] = [Color(0.055,0.09,0.085),Color(0.12,0.15,0.17),Color(0.19,0.16,0.11),Color(0.075,0.11,0.14),Color(0.22,0.22,0.19),Color(0.11,0.07,0.065)]
    var fabric := MeshGen.material_for("gear_vest_fabric_%d" % posmod(seed, palettes.size()), palettes[posmod(seed, palettes.size())], 0.18, 0.84)
    var plate := MeshGen.material_for("gear_vest_plate", Color(0.035,0.05,0.06), 0.78, 0.36)
    var polymer := MeshGen.material_for("gear_vest_polymer", Color(0.055,0.075,0.08), 0.12, 0.76)
    var metal := MeshGen.steel_material()
    var torso := MeshGen.beveled_block(Vector3(0.62,0.72,0.24), fabric, 0.075)
    root.add_child(torso)
    var front_plate := MeshGen.beveled_block(Vector3(0.46,0.43,0.095), plate, 0.045)
    front_plate.position = Vector3(0,0.04,-0.16)
    root.add_child(front_plate)
    var rear_plate := MeshGen.beveled_block(Vector3(0.43,0.4,0.075), plate, 0.04)
    rear_plate.position = Vector3(0,0.035,0.145)
    root.add_child(rear_plate)
    for side in [-1.0,1.0]:
        var shoulder := MeshGen.beveled_block(Vector3(0.22,0.17,0.29), polymer, 0.035)
        shoulder.position = Vector3(side*0.39,0.31,0)
        shoulder.rotation.z = side*deg_to_rad(-12)
        root.add_child(shoulder)
        var side_panel := MeshGen.beveled_block(Vector3(0.14,0.43,0.2), fabric, 0.025)
        side_panel.position = Vector3(side*0.34,-0.02,0)
        root.add_child(side_panel)
        for pouch_index in range(3):
            var pouch := MeshGen.beveled_block(Vector3(0.115,0.15,0.105), polymer, 0.018)
            pouch.position = Vector3(side*0.17,-0.12+float(pouch_index)*0.16,-0.22)
            root.add_child(pouch)
            var flap := MeshGen.beveled_block(Vector3(0.1,0.035,0.018), fabric, 0.006)
            flap.position = Vector3(side*0.17,-0.045+float(pouch_index)*0.16,-0.28)
            root.add_child(flap)
    for webbing_row in range(4):
        var webbing := MeshGen.beveled_block(Vector3(0.47,0.012,0.012), metal, 0.002)
        webbing.position = Vector3(0,-0.16+float(webbing_row)*0.075,-0.214)
        root.add_child(webbing)
    var belt := MeshGen.beveled_block(Vector3(0.72,0.095,0.25), polymer, 0.025)
    belt.position = Vector3(0,-0.39,0)
    root.add_child(belt)
    var buckle := MeshGen.beveled_block(Vector3(0.105,0.07,0.025), metal, 0.012)
    buckle.position = Vector3(0,-0.39,-0.14)
    root.add_child(buckle)
    root.set_meta("gear_id", str(item.get("id","")))
    root.set_meta("gear_name", str(item.get("name","")))
    root.set_meta("armor_class", str(item.get("class","assault")))
    return root
