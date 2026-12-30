extends RefCounted
class_name BlackTideProceduralWeaponBuilder
static func build(weapon: Dictionary, skin_index: int = 0) -> Node3D:
    var root := Node3D.new()
    var seed: int = abs(hash(str(weapon.get("id","weapon"))))
    var material := _material(skin_index)
    var body := MeshInstance3D.new()
    var receiver := BoxMesh.new()
    receiver.size = Vector3(0.16 + float(seed%5)*0.008,0.15,0.72 + float(seed%7)*0.035)
    body.mesh = receiver
    body.material_override = material
    root.add_child(body)
    var barrel := MeshInstance3D.new()
    var tube := CylinderMesh.new()
    tube.top_radius = 0.018 + float(seed%4)*0.002
    tube.bottom_radius = tube.top_radius*1.12
    tube.height = 0.35 + float(seed%8)*0.055
    barrel.mesh = tube
    barrel.rotation.x = PI/2
    barrel.position.z = -0.55
    barrel.material_override = material
    root.add_child(barrel)
    var stock := MeshInstance3D.new()
    var stock_mesh := BoxMesh.new()
    stock_mesh.size = Vector3(0.14,0.17,0.22+float(seed%6)*0.04)
    stock.mesh = stock_mesh
    stock.position.z = 0.48
    stock.material_override = material
    root.add_child(stock)
    var optic := MeshInstance3D.new()
    var sight := BoxMesh.new()
    sight.size = Vector3(0.09,0.07,0.14)
    optic.mesh = sight
    optic.position.y = 0.115
    optic.material_override = _accent_material()
    root.add_child(optic)
    var magazine := MeshInstance3D.new()
    var mag := BoxMesh.new()
    mag.size = Vector3(0.1,0.22,0.13)
    magazine.mesh = mag
    magazine.position = Vector3(0,-0.17,0.08)
    magazine.material_override = material
    root.add_child(magazine)
    root.set_meta("weapon_id",str(weapon.get("id","")))
    root.set_meta("skin_index",skin_index)
    return root
static func _material(index: int) -> StandardMaterial3D:
    var colors := [Color(0.16,0.19,0.16),Color(0.22,0.28,0.13),Color(0.10,0.24,0.28),Color(0.36,0.12,0.10),Color(0.72,0.68,0.52),Color(0.07,0.09,0.12),Color(0.18,0.34,0.19),Color(0.34,0.28,0.18),Color(0.45,0.48,0.52),Color(0.12,0.22,0.24)]
    var mat := StandardMaterial3D.new()
    mat.albedo_color = colors[posmod(index,colors.size())]
    mat.metallic = 0.55
    mat.roughness = 0.48
    mat.uv1_triplanar = true
    return mat
static func _accent_material() -> StandardMaterial3D:
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color(0.06,0.25,0.31)
    mat.metallic = 0.8
    mat.roughness = 0.2
    mat.emission_enabled = true
    mat.emission = Color(0.02,0.18,0.24)
    return mat
