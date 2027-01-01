extends RefCounted
class_name BlackTideDetailedMeshGenerator

static var mesh_cache: Dictionary = {}
static var material_cache: Dictionary = {}
static var material_texture_cache: Dictionary = {}
static var pbr_textures_ready: bool = false
static var pbr_albedo: NoiseTexture2D
static var pbr_normal: NoiseTexture2D
static var pbr_roughness: NoiseTexture2D
static var pbr_metallic: NoiseTexture2D

static func _build_pbr_textures() -> void:
    if pbr_textures_ready:
        return
    var albedo_noise := FastNoiseLite.new()
    albedo_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    albedo_noise.frequency = 0.035
    albedo_noise.fractal_octaves = 4
    pbr_albedo = NoiseTexture2D.new()
    pbr_albedo.width = 512
    pbr_albedo.height = 512
    pbr_albedo.seamless = true
    pbr_albedo.noise = albedo_noise
    var ramp := Gradient.new()
    ramp.set_color(0,Color(0.055,0.07,0.065))
    ramp.set_color(1,Color(0.32,0.36,0.31))
    pbr_albedo.color_ramp = ramp
    var normal_noise := FastNoiseLite.new()
    normal_noise.noise_type = FastNoiseLite.TYPE_CELLULAR
    normal_noise.frequency = 0.11
    pbr_normal = NoiseTexture2D.new()
    pbr_normal.width = 512
    pbr_normal.height = 512
    pbr_normal.seamless = true
    pbr_normal.noise = normal_noise
    pbr_normal.as_normal_map = true
    pbr_normal.bump_strength = 0.32
    var rough_noise := FastNoiseLite.new()
    rough_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    rough_noise.frequency = 0.045
    pbr_roughness = NoiseTexture2D.new()
    pbr_roughness.width = 512
    pbr_roughness.height = 512
    pbr_roughness.seamless = true
    pbr_roughness.noise = rough_noise
    var rough_ramp := Gradient.new()
    rough_ramp.set_color(0,Color(0.28,0.28,0.28))
    rough_ramp.set_color(1,Color(0.92,0.92,0.92))
    pbr_roughness.color_ramp = rough_ramp
    var metal_noise := FastNoiseLite.new()
    metal_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    metal_noise.frequency = 0.02
    pbr_metallic = NoiseTexture2D.new()
    pbr_metallic.width = 512
    pbr_metallic.height = 512
    pbr_metallic.seamless = true
    pbr_metallic.noise = metal_noise
    var metal_ramp := Gradient.new()
    metal_ramp.set_color(0,Color(0.55,0.55,0.55))
    metal_ramp.set_color(1,Color(0.9,0.9,0.9))
    pbr_metallic.color_ramp = metal_ramp
    pbr_textures_ready = true

static func material_for(key: String, color: Color, metallic: float = 0.3, roughness: float = 0.65) -> StandardMaterial3D:
    if material_cache.has(key):
        return material_cache[key] as StandardMaterial3D
    var maps := _build_material_texture_set(key, color, metallic, roughness)
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.albedo_texture = maps["albedo"] as Texture2D
    material.normal_enabled = true
    material.normal_texture = maps["normal"] as Texture2D
    material.normal_scale = 1.6
    material.roughness_texture = maps["roughness"] as Texture2D
    material.metallic_texture = maps["metallic"] as Texture2D
    material.metallic = metallic
    material.roughness = roughness
    material.uv1_triplanar = true
    material.uv1_triplanar_sharpness = 4.0
    material_cache[key] = material
    return material

static func _build_material_texture_set(key: String, base_color: Color, metallic: float, roughness: float) -> Dictionary:
    if material_texture_cache.has(key):
        return material_texture_cache[key]
    var authored_pbr_name := ""
    if key == "operator_fabric" or key.begins_with("skin_fabric_"):
        authored_pbr_name = "operator_fabric"
    elif key in ["operator_armor","operator_helmet"] or key.begins_with("skin_armor_"):
        authored_pbr_name = "operator_armor"
    elif key in ["operator_hard_polymer","skin_hard_polymer"]:
        authored_pbr_name = "operator_polymer"
    elif key in ["operator_webbing","skin_webbing"]:
        authored_pbr_name = "operator_webbing"
    if not authored_pbr_name.is_empty():
        var texture_root := "res://assets/models/generated/textures/%s_" % authored_pbr_name
        var authored_albedo := load(texture_root + "albedo.png") as Texture2D
        var authored_normal := load(texture_root + "normal.png") as Texture2D
        var authored_roughness := load(texture_root + "roughness.png") as Texture2D
        var authored_metallic := load(texture_root + "metallic.png") as Texture2D
        if authored_albedo != null and authored_normal != null and authored_roughness != null and authored_metallic != null:
            var authored_maps := {"albedo":authored_albedo,"normal":authored_normal,"roughness":authored_roughness,"metallic":authored_metallic}
            material_texture_cache[key] = authored_maps
            return authored_maps
    var seed_value := absi(hash(key))
    var texture_resolution := 1024 if key.begins_with("skin_fabric_") or key.begins_with("skin_armor_") else (512 if key.begins_with("operator_") or key.begins_with("skin_") or key.begins_with("vehicle_") else 256)
    var albedo_noise := FastNoiseLite.new()
    albedo_noise.seed = seed_value
    albedo_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    albedo_noise.frequency = 0.045
    albedo_noise.fractal_octaves = 4
    var albedo := NoiseTexture2D.new()
    albedo.width = texture_resolution
    albedo.height = texture_resolution
    albedo.seamless = true
    albedo.noise = albedo_noise
    var albedo_ramp := Gradient.new()
    albedo_ramp.set_color(0, base_color.darkened(0.22))
    albedo_ramp.set_color(1, base_color.lightened(0.18))
    albedo.color_ramp = albedo_ramp

    var normal_noise := FastNoiseLite.new()
    normal_noise.seed = seed_value ^ 0x5A17
    normal_noise.noise_type = FastNoiseLite.TYPE_CELLULAR
    normal_noise.frequency = 0.12
    var normal_map := NoiseTexture2D.new()
    normal_map.width = texture_resolution
    normal_map.height = texture_resolution
    normal_map.seamless = true
    normal_map.noise = normal_noise
    normal_map.as_normal_map = true
    normal_map.bump_strength = 0.22

    var rough_noise := FastNoiseLite.new()
    rough_noise.seed = seed_value ^ 0x31C9
    rough_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    rough_noise.frequency = 0.07
    var rough_map := NoiseTexture2D.new()
    rough_map.width = texture_resolution
    rough_map.height = texture_resolution
    rough_map.seamless = true
    rough_map.noise = rough_noise
    var rough_ramp := Gradient.new()
    var rough_low := clampf(roughness - 0.16, 0.04, 0.96)
    var rough_high := clampf(roughness + 0.16, 0.04, 0.96)
    rough_ramp.set_color(0, Color(rough_low, rough_low, rough_low))
    rough_ramp.set_color(1, Color(rough_high, rough_high, rough_high))
    rough_map.color_ramp = rough_ramp

    var metal_noise := FastNoiseLite.new()
    metal_noise.seed = seed_value ^ 0x7B21
    metal_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
    metal_noise.frequency = 0.025
    var metal_map := NoiseTexture2D.new()
    metal_map.width = texture_resolution
    metal_map.height = texture_resolution
    metal_map.seamless = true
    metal_map.noise = metal_noise
    var metal_ramp := Gradient.new()
    var metal_low := clampf(metallic - 0.12, 0.0, 1.0)
    var metal_high := clampf(metallic + 0.12, 0.0, 1.0)
    metal_ramp.set_color(0, Color(metal_low, metal_low, metal_low))
    metal_ramp.set_color(1, Color(metal_high, metal_high, metal_high))
    metal_map.color_ramp = metal_ramp

    var maps := {"albedo": albedo, "normal": normal_map, "roughness": rough_map, "metallic": metal_map}
    material_texture_cache[key] = maps
    return maps

static func beveled_block(size: Vector3, material: Material = null, bevel: float = 0.08) -> MeshInstance3D:
    var key: String = "block_%s_%s" % [str(size),str(bevel)]
    var mesh: ArrayMesh = mesh_cache.get(key) as ArrayMesh
    if mesh == null:
        var half: Vector3 = size * 0.5
        var inset: float = minf(bevel,minf(size.x,minf(size.y,size.z))*0.2)
        var vertices: Array[Vector3] = [
            Vector3(-half.x+inset,-half.y,-half.z+inset),Vector3(half.x-inset,-half.y,-half.z+inset),
            Vector3(half.x-inset,half.y,-half.z+inset),Vector3(-half.x+inset,half.y,-half.z+inset),
            Vector3(-half.x+inset,-half.y,half.z-inset),Vector3(half.x-inset,-half.y,half.z-inset),
            Vector3(half.x-inset,half.y,half.z-inset),Vector3(-half.x+inset,half.y,half.z-inset)
        ]
        var faces: Array = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]
        var surface := SurfaceTool.new()
        surface.begin(Mesh.PRIMITIVE_TRIANGLES)
        for face_variant in faces:
            var face: Array = face_variant
            var face_normal := (vertices[int(face[1])] - vertices[int(face[0])]).cross(vertices[int(face[2])] - vertices[int(face[0])]).normalized()
            for index in [0,1,2,0,2,3]:
                var vertex: Vector3 = vertices[int(face[index])]
                var uv := Vector2.ZERO
                if absf(face_normal.y) > 0.5:
                    uv = Vector2(vertex.x / maxf(size.x, 0.001) + 0.5, vertex.z / maxf(size.z, 0.001) + 0.5)
                elif absf(face_normal.x) > 0.5:
                    uv = Vector2(vertex.z / maxf(size.z, 0.001) + 0.5, vertex.y / maxf(size.y, 0.001) + 0.5)
                else:
                    uv = Vector2(vertex.x / maxf(size.x, 0.001) + 0.5, vertex.y / maxf(size.y, 0.001) + 0.5)
                surface.set_uv(uv)
                surface.add_vertex(vertex)
        surface.generate_normals()
        mesh = surface.commit() as ArrayMesh
        mesh_cache[key] = mesh
    var node := MeshInstance3D.new()
    node.mesh = mesh
    if material != null:
        node.material_override = material
    return node

static func _sphere(parent: Node3D, at: Vector3, radius: float, height: float, material: Material) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    var mesh := SphereMesh.new()
    mesh.radius = radius
    mesh.height = height
    mesh.radial_segments = 24
    mesh.rings = 12
    node.mesh = mesh
    node.position = at
    node.material_override = material
    parent.add_child(node)
    return node

static func _cylinder(parent: Node3D, at: Vector3, radius: float, height: float, material: Material, sides: int = 24) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = height
    mesh.radial_segments = sides
    node.mesh = mesh
    node.position = at
    node.material_override = material
    parent.add_child(node)
    return node

static func make_weapon(data: Dictionary, skin: int = 0) -> Node3D:
    var category := str(data.get("category", "assault"))
    if category == "blade":
        return make_blade(data, skin)
    var root := Node3D.new()
    var weapon_seed := absi(hash(str(data.get("id", "BT"))))
    var compact := category == "smg" or category == "sidearm"
    var long_barrel := category == "sniper" or category == "shotgun"
    var support_weapon := category == "lmg"
    var shotgun := category == "shotgun"
    var pistol := category == "sidearm"

    var palette: Array[Color] = [Color(0.12,0.16,0.15),Color(0.25,0.27,0.2),Color(0.08,0.2,0.24),Color(0.28,0.12,0.09),Color(0.45,0.43,0.34),Color(0.08,0.09,0.11)]
    var color: Color = palette[posmod(skin,palette.size())]
    var body_material := material_for("weapon_body_%d" % posmod(skin,6),color,0.72,0.38)
    var polymer := material_for("weapon_polymer",Color(0.035,0.045,0.043),0.08,0.82)
    var steel := material_for("weapon_steel",Color(0.16,0.18,0.19),0.88,0.26)
    var glass := StandardMaterial3D.new()
    glass.albedo_color = Color(0.05,0.32,0.48,0.72)
    glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    glass.metallic = 0.35
    glass.roughness = 0.08
    var receiver_size := Vector3(0.19,0.18,0.76)
    if compact: receiver_size = Vector3(0.17,0.16,0.57)
    if long_barrel: receiver_size = Vector3(0.21,0.2,0.9)
    if support_weapon: receiver_size = Vector3(0.23,0.2,0.82)
    if pistol: receiver_size = Vector3(0.16,0.15,0.43)
    var receiver := beveled_block(receiver_size,body_material,0.035)
    root.add_child(receiver)
    var handguard := beveled_block(Vector3(0.15,0.145,0.42),body_material,0.025)
    handguard.position.z = -0.34
    root.add_child(handguard)
    var barrel_length := 0.58
    if long_barrel: barrel_length = 0.92
    if compact: barrel_length = 0.36
    if pistol: barrel_length = 0.27
    var barrel := _cylinder(root,Vector3(0,-0.005,-0.66-(barrel_length-0.58)*0.5),0.025,barrel_length,steel,32)
    barrel.rotation.x = PI/2
    var muzzle := _cylinder(root,Vector3(0,-0.005,-0.98),0.04,0.12,steel,32)
    muzzle.rotation.x = PI/2
    for vent in range(8):
        var slot := beveled_block(Vector3(0.012,0.025,0.045),polymer,0.002)
        slot.position = Vector3(0.079,0.0,-0.49+float(vent)*0.045)
        root.add_child(slot)
    for rail_index in range(9):
        var rail := beveled_block(Vector3(0.18,0.014,0.035),steel,0.003)
        rail.position = Vector3(0,0.102,-0.51+float(rail_index)*0.045)
        root.add_child(rail)
    var grip := beveled_block(Vector3(0.115,0.26,0.16),polymer,0.018)
    grip.position = Vector3(0,-0.205,0.16)
    grip.rotation.x = deg_to_rad(-12)
    root.add_child(grip)
    var magazine_size := Vector3(0.115,0.25,0.16)
    if support_weapon: magazine_size = Vector3(0.17,0.31,0.2)
    if shotgun: magazine_size = Vector3(0.11,0.31,0.12)
    if pistol: magazine_size = Vector3(0.1,0.19,0.13)
    var magazine := beveled_block(magazine_size,polymer,0.012)
    magazine.position = Vector3(0,-0.19,-0.02)
    root.add_child(magazine)
    for round_index in range(8):
        var cartridge := _cylinder(root,Vector3(0.0,-0.1-float(round_index)*0.022,-0.02),0.018,0.045,steel,12)
        cartridge.rotation.x = PI/2
    var optic_mount := beveled_block(Vector3(0.11,0.06,0.16),steel,0.008)
    optic_mount.position = Vector3(0,0.15,0.02)
    root.add_child(optic_mount)
    var optic := MeshInstance3D.new()
    var optic_mesh := CylinderMesh.new()
    optic_mesh.top_radius = 0.052
    optic_mesh.bottom_radius = 0.052
    optic_mesh.height = 0.12
    optic.mesh = optic_mesh
    optic.position = Vector3(0,0.22,0.02)
    optic.material_override = glass
    root.add_child(optic)
    for bolt_index in range(8):
        var bolt := _sphere(root,Vector3(0.102,0.035-float(bolt_index%4)*0.025,-0.25+float(bolt_index/4)*0.34),0.012,0.024,steel)
        bolt.scale = Vector3(1,1,0.5)
    if shotgun:
        var pump := beveled_block(Vector3(0.17,0.12,0.27),polymer,0.025)
        pump.position = Vector3(0,-0.11,-0.46)
        root.add_child(pump)
        var tube := _cylinder(root,Vector3(0,-0.13,-0.62),0.035,0.62,steel,20)
        tube.rotation.x = PI/2
    if support_weapon:
        var carry := beveled_block(Vector3(0.12,0.07,0.32),steel,0.012)
        carry.position = Vector3(0,0.19,-0.18)
        root.add_child(carry)
        var bipod := beveled_block(Vector3(0.025,0.23,0.025),steel,0.004)
        bipod.position = Vector3(0,-0.19,-0.67)
        root.add_child(bipod)
    if long_barrel:
        var cheek := beveled_block(Vector3(0.18,0.12,0.35),polymer,0.025)
        cheek.position = Vector3(0,0.05,0.53)
        root.add_child(cheek)
        for leg_side in [-1.0,1.0]:
            var bipod_leg := beveled_block(Vector3(0.025,0.26,0.025),steel,0.004)
            bipod_leg.position = Vector3(leg_side*0.09,-0.16,-0.72)
            root.add_child(bipod_leg)
    if compact:
        var folding_stock := beveled_block(Vector3(0.13,0.13,0.24),polymer,0.018)
        folding_stock.position = Vector3(0,0.015,0.49)
        root.add_child(folding_stock)
    if pistol:
        var slide := beveled_block(Vector3(0.14,0.09,0.31),steel,0.012)
        slide.position = Vector3(0,0.115,-0.08)
        root.add_child(slide)
    for detail_index in range(3):
        var detail := beveled_block(Vector3(0.025,0.025,0.045),steel,0.004)
        detail.position = Vector3(0.1,0.04,-0.1-float(detail_index)*0.12)
        root.add_child(detail)
    if posmod(weapon_seed, 3) == 0:
        var suppressor := _cylinder(root, Vector3(0,-0.005,-0.66-barrel_length*0.68), 0.045, 0.22, polymer, 24)
        suppressor.rotation.x = PI/2
    elif posmod(weapon_seed, 3) == 1:
        var laser_body := beveled_block(Vector3(0.055,0.055,0.12), steel, 0.008)
        laser_body.position = Vector3(0.12,-0.015,-0.48)
        root.add_child(laser_body)
        var laser_lens := _sphere(root, Vector3(0.12,-0.015,-0.55), 0.022, 0.022, glass)
    else:
        var side_rail := beveled_block(Vector3(0.018,0.035,0.36), steel, 0.003)
        side_rail.position = Vector3(-0.09,0.015,-0.4)
        root.add_child(side_rail)
    if posmod(weapon_seed >> 4, 2) == 0 and not pistol:
        var foregrip := beveled_block(Vector3(0.07,0.18,0.09), polymer, 0.012)
        foregrip.position = Vector3(0,-0.18,-0.38)
        root.add_child(foregrip)
    if posmod(weapon_seed >> 7, 2) == 1 and not long_barrel:
        var stock_pad := beveled_block(Vector3(0.16,0.12,0.07), polymer, 0.018)
        stock_pad.position = Vector3(0,0.0,0.68)
        root.add_child(stock_pad)
    root.set_meta("weapon_id",str(data.get("id","")))
    root.set_meta("weapon_category",category)
    root.set_meta("procedural_variant",posmod(weapon_seed,24))
    return root

static func make_operator(mask_material: Material = null, armor_material: Material = null) -> Node3D:
    var root := Node3D.new()
    var fabric := material_for("operator_fabric",Color(0.13,0.18,0.15),0.05,0.92)
    var armor := armor_material if armor_material != null else material_for("operator_armor",Color(0.075,0.1,0.095),0.58,0.52)
    var skin := material_for("operator_skin",Color(0.48,0.32,0.24),0.0,0.8)
    var helmet := mask_material if mask_material != null else material_for("operator_helmet",Color(0.08,0.12,0.11),0.7,0.38)
    var glass := glass_material()
    _sphere(root,Vector3(0,1.72,0),0.19,0.32,skin)
    var torso := beveled_block(Vector3(0.62,0.72,0.32),fabric,0.07)
    torso.position.y = 1.15
    root.add_child(torso)
    var plate := beveled_block(Vector3(0.48,0.48,0.12),armor,0.045)
    plate.position = Vector3(0,1.2,-0.2)
    root.add_child(plate)
    var helmet_shell := _sphere(root,Vector3(0,1.91,0),0.25,0.3,helmet)
    helmet_shell.scale = Vector3(1.0,0.82,1.0)
    var visor := beveled_block(Vector3(0.34,0.13,0.035),glass_material(),0.012)
    visor.position = Vector3(0,1.83,-0.22)
    root.add_child(visor)
    for side in [-1.0,1.0]:
        var arm := _sphere(root,Vector3(side*0.43,1.2,0),0.14,0.58,fabric)
        arm.rotation.z = side*deg_to_rad(12)
        var glove := _sphere(root,Vector3(side*0.48,0.91,-0.02),0.105,0.16,armor)
        for pouch in range(3):
            var pouch_node := beveled_block(Vector3(0.11,0.13,0.07),fabric,0.012)
            pouch_node.position = Vector3((float(pouch)-1.0)*0.14,1.13,-0.28)
            root.add_child(pouch_node)
        var leg := _sphere(root,Vector3(side*0.17,0.48,0),0.15,0.72,fabric)
        leg.rotation.z = side*deg_to_rad(-3)
    # Layered tactical equipment: shoulder protection, carrier webbing, utility pouches and field pack.
    var webbing := material_for("operator_webbing",Color(0.055,0.075,0.065),0.12,0.88)
    var hard_polymer := material_for("operator_hard_polymer",Color(0.035,0.05,0.052),0.28,0.48)
    var fabric_edge := material_for("operator_fabric_edge",Color(0.2,0.23,0.18),0.04,0.94)
    var shoulder_left := beveled_block(Vector3(0.27,0.2,0.3),armor,0.055)
    shoulder_left.position = Vector3(-0.39,1.43,0)
    root.add_child(shoulder_left)
    var shoulder_right := beveled_block(Vector3(0.27,0.2,0.3),armor,0.055)
    shoulder_right.position = Vector3(0.39,1.43,0)
    root.add_child(shoulder_right)
    var chest_rig := beveled_block(Vector3(0.51,0.13,0.035),webbing,0.012)
    chest_rig.position = Vector3(0,1.48,-0.19)
    root.add_child(chest_rig)
    for pouch_index in range(4):
        var pouch := beveled_block(Vector3(0.105,0.14,0.085),hard_polymer,0.014)
        pouch.position = Vector3(-0.19+float(pouch_index)*0.127,1.02,-0.225)
        root.add_child(pouch)
        var flap := beveled_block(Vector3(0.09,0.035,0.092),fabric_edge,0.008)
        flap.position = pouch.position + Vector3(0,0.065,-0.006)
        root.add_child(flap)
    for side in [-1.0,1.0]:
        var knee_pad := beveled_block(Vector3(0.22,0.2,0.12),hard_polymer,0.035)
        knee_pad.position = Vector3(side*0.17,0.48,-0.115)
        root.add_child(knee_pad)
        var boot := beveled_block(Vector3(0.2,0.16,0.31),webbing,0.035)
        boot.position = Vector3(side*0.17,0.12,-0.055)
        root.add_child(boot)
        var elbow_pad := beveled_block(Vector3(0.16,0.15,0.18),hard_polymer,0.025)
        elbow_pad.position = Vector3(side*0.48,1.12,-0.015)
        root.add_child(elbow_pad)
    var backpack := beveled_block(Vector3(0.43,0.62,0.2),fabric,0.06)
    backpack.position = Vector3(0,1.25,0.22)
    root.add_child(backpack)
    for strap_side in [-1.0,1.0]:
        var strap := beveled_block(Vector3(0.055,0.55,0.035),webbing,0.012)
        strap.position = Vector3(strap_side*0.17,1.24,-0.19)
        strap.rotation.z = strap_side*deg_to_rad(-8)
        root.add_child(strap)
        var headset := _sphere(root,Vector3(strap_side*0.235,1.82,-0.015),0.075,0.11,hard_polymer)
        headset.scale = Vector3(0.55,1.0,1.0)
    var radio := beveled_block(Vector3(0.1,0.2,0.08),steel_material(),0.01)
    radio.position = Vector3(-0.3,1.37,-0.12)
    root.add_child(radio)
    var radio_antenna := _cylinder(root,Vector3(-0.32,1.52,-0.12),0.009,0.16,hard_polymer,8)
    return root

static func glass_material() -> StandardMaterial3D:
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.1,0.42,0.55,0.48)
    material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    material.metallic = 0.35
    material.roughness = 0.1
    return material

static func steel_material() -> StandardMaterial3D:
    return material_for("operator_steel",Color(0.2,0.23,0.24),0.9,0.25)

static func decorate_vehicle(vehicle: Node3D, vehicle_type: String) -> void:
    var rubber := material_for("vehicle_rubber",Color(0.025,0.03,0.028),0.02,0.96)
    var steel := steel_material()
    var count: int = 4 if vehicle_type == "suv" else 2
    for index in range(count):
        var wheel_position: Vector3 = Vector3(-0.88 if index%2==0 else 0.88,0.0,-1.35 if index<2 else 1.35) if vehicle_type == "suv" else Vector3(0.0,0.0,-0.72 if index == 0 else 0.78)
        var wheel := _cylinder(vehicle,wheel_position,0.42 if vehicle_type=="suv" else 0.34,0.24,rubber,32)
        if vehicle_type == "suv": wheel.rotation.z = PI/2
        else: wheel.rotation.x = PI/2
        for tread in range(12):
            var block := beveled_block(Vector3(0.08,0.035,0.12),steel,0.004)
            block.position = wheel.position + Vector3(0,0.0,float(tread)*0.02-0.11)
            vehicle.add_child(block)
    var grille := beveled_block(Vector3(1.1,0.32,0.06),steel,0.02)
    grille.position = Vector3(0,0.62,-2.08)
    vehicle.add_child(grille)
    for side in [-1.0,1.0]:
        var lamp := _sphere(vehicle,Vector3(side*0.72,0.68,-2.1),0.13,0.13,glass_material())
        lamp.scale = Vector3(1.2,0.65,0.3)


static func make_blade(data: Dictionary, skin: int = 0) -> Node3D:
    var root := Node3D.new()
    var palette: Array[Color] = [Color(0.18,0.22,0.24), Color(0.42,0.31,0.18), Color(0.12,0.3,0.34), Color(0.34,0.08,0.09), Color(0.62,0.65,0.68)]
    var steel := material_for("blade_steel_%d" % posmod(skin, palette.size()), palette[posmod(skin, palette.size())], 0.92, 0.19)
    var grip_mat := material_for("blade_grip_%d" % posmod(skin, palette.size()), Color(0.045,0.055,0.06), 0.12, 0.76)
    var blade := beveled_block(Vector3(0.075,0.055,0.72), steel, 0.018)
    blade.position.z = -0.39
    root.add_child(blade)
    var point := _sphere(root, Vector3(0,0,-0.77), 0.045, 0.12, steel)
    point.scale = Vector3(0.5,0.6,2.4)
    var grip := beveled_block(Vector3(0.105,0.09,0.28), grip_mat, 0.025)
    grip.position.z = 0.12
    root.add_child(grip)
    var guard := beveled_block(Vector3(0.27,0.07,0.09), steel, 0.012)
    guard.position.z = -0.015
    root.add_child(guard)
    for groove in range(4):
        var ridge := beveled_block(Vector3(0.012,0.058,0.48), grip_mat, 0.002)
        ridge.position = Vector3(-0.027+float(groove)*0.018,0.031,-0.4)
        root.add_child(ridge)
    root.set_meta("weapon_id", str(data.get("id", "")))
    root.set_meta("weapon_category", "blade")
    return root
