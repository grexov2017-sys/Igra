extends RefCounted
class_name BlackTideGearMeshFactory
static func create_mask(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var shell := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = 0.19
    mesh.height = 0.36
    shell.mesh = mesh
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color(0.12,0.16,0.19)
    mat.metallic = 0.48
    mat.roughness = 0.62
    shell.material_override = mat
    root.add_child(shell)
    root.set_meta("gear_id",str(item.get("id","")))
    return root
static func create_gloves(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    for side in [-1.0,1.0]:
        var hand := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(0.12,0.07,0.2)
        hand.mesh = mesh
        hand.position = Vector3(side*0.1,0,0)
        var mat := StandardMaterial3D.new()
        mat.albedo_color = Color(0.13,0.17,0.19)
        mat.roughness = 0.78
        hand.material_override = mat
        root.add_child(hand)
    root.set_meta("gear_id",str(item.get("id","")))
    return root
