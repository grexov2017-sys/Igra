extends Node
class_name BlackTideAssetLoader

const MODEL_DIR = "res://assets/models"
const TEXTURE_DIR = "res://assets/textures"

func available_models() -> Array[String]:
    var result: Array[String] = []
    var dir = DirAccess.open(MODEL_DIR)
    if dir == null:
        return result
    dir.list_dir_begin()
    var file = dir.get_next()
    while file != "":
        if not dir.current_is_dir() and (file.to_lower().ends_with(".glb") or file.to_lower().ends_with(".gltf")):
            result.append(MODEL_DIR + "/" + file)
        file = dir.get_next()
    dir.list_dir_end()
    result.sort()
    return result

func instantiate_model_or_fallback(kind: String) -> Node3D:
    var models = available_models()
    var keywords = {
        "operator": ["soldier", "character", "human", "cesium"],
        "vehicle_suv": ["suv", "car"],
        "motorcycle": ["motorbike", "motorcycle"],
        "assault_rifle": ["assault-rifle", "rifle"],
        "sniper_rifle": ["marksman-rifle", "sniper"],
        "tree": ["tree"],
        "environment": ["tree", "building", "crate", "rock", "bottle"]
    }
    for path in models:
        var name = path.get_file().to_lower()
        for keyword in keywords.get(kind, []):
            if name.contains(keyword):
                var packed = load(path) as PackedScene
                if packed:
                    var instance = packed.instantiate() as Node3D
                    if instance:
                        instance.set_meta("external_asset", true)
                        instance.set_meta("asset_source", path)
                        return instance
    return _composite_fallback(kind)

func load_pbr_material(texture_prefix: String, base_color: Color = Color.WHITE, roughness_value: float = 0.82, normal_strength: float = 1.0) -> StandardMaterial3D:
    var material := StandardMaterial3D.new()
    material.albedo_color = base_color
    material.roughness = roughness_value
    material.normal_scale = normal_strength
    material.uv1_triplanar = true
    material.uv1_world_triplanar = true
    material.uv1_scale = Vector3(0.35, 0.35, 0.35)
    var dir := DirAccess.open(TEXTURE_DIR)
    var found_albedo := false
    if dir != null:
        dir.list_dir_begin()
        var file := dir.get_next()
        while file != "":
            if not dir.current_is_dir() and not file.to_lower().ends_with(".import") and file.to_lower().contains(texture_prefix.to_lower()):
                var texture_path := TEXTURE_DIR + "/" + file
                var texture := ResourceLoader.load(texture_path) as Texture2D
                if texture != null:
                    var lower := file.to_lower()
                    if "_diffuse" in lower or "_color" in lower or "_albedo" in lower:
                        material.albedo_texture = texture
                        found_albedo = true
                    elif "_nor_gl" in lower or "_normal" in lower:
                        material.normal_enabled = true
                        material.normal_texture = texture
                    elif "_rough" in lower:
                        material.roughness_texture = texture
                    elif "_metal" in lower:
                        material.metallic_texture = texture
            file = dir.get_next()
        dir.list_dir_end()
    if not found_albedo:
        var noise := FastNoiseLite.new()
        noise.seed = abs(hash(texture_prefix))
        noise.frequency = 0.055
        noise.fractal_octaves = 4
        noise.fractal_gain = 0.48
        var noise_texture := NoiseTexture2D.new()
        noise_texture.width = 1024
        noise_texture.height = 1024
        noise_texture.seamless = true
        noise_texture.noise = noise
        material.albedo_texture = noise_texture
    return material

func _composite_fallback(kind: String) -> Node3D:
    var root = Node3D.new()
    root.name = "DetailedFallback_" + kind
    var pieces = []
    if kind == "operator":
        pieces = [[Vector3(0, 1.05, 0), Vector3(0.52, 0.72, 0.3), Color(0.19, 0.24, 0.20)], [Vector3(0, 1.62, 0), Vector3(0.38, 0.42, 0.36), Color(0.64, 0.48, 0.35)], [Vector3(0, 1.78, 0), Vector3(0.42, 0.2, 0.4), Color(0.12, 0.15, 0.15)], [Vector3(-0.34, 1.1, 0), Vector3(0.18, 0.68, 0.2), Color(0.17, 0.21, 0.18)], [Vector3(0.34, 1.1, 0), Vector3(0.18, 0.68, 0.2), Color(0.17, 0.21, 0.18)], [Vector3(-0.15, 0.38, 0), Vector3(0.2, 0.7, 0.22), Color(0.15, 0.18, 0.16)], [Vector3(0.15, 0.38, 0), Vector3(0.2, 0.7, 0.22), Color(0.15, 0.18, 0.16)]]
    elif kind == "vehicle":
        pieces = [[Vector3(0, 0.65, 0), Vector3(2.2, 0.65, 4.0), Color(0.19, 0.25, 0.19)], [Vector3(0, 1.25, -0.3), Vector3(1.7, 0.72, 1.9), Color(0.13, 0.18, 0.17)]]
    elif kind == "weapon":
        pieces = [[Vector3(0, 0, 0), Vector3(0.16, 0.16, 1.15), Color(0.12, 0.14, 0.14)], [Vector3(0, -0.14, 0.16), Vector3(0.13, 0.3, 0.22), Color(0.18, 0.2, 0.18)]]
    elif kind == "tree":
        var trunk = MeshInstance3D.new()
        var trunk_mesh = CylinderMesh.new()
        trunk_mesh.top_radius = 0.14
        trunk_mesh.bottom_radius = 0.24
        trunk_mesh.height = 2.8
        trunk.mesh = trunk_mesh
        var bark = StandardMaterial3D.new()
        bark.albedo_color = Color(0.24, 0.16, 0.10)
        trunk.material_override = bark
        trunk.position.y = 1.4
        root.add_child(trunk)
        for i in range(3):
            var crown = MeshInstance3D.new()
            var crown_mesh = SphereMesh.new()
            crown_mesh.radius = 1.05 - i * 0.12
            crown_mesh.height = 1.6 - i * 0.12
            crown.mesh = crown_mesh
            var leaves = StandardMaterial3D.new()
            leaves.albedo_color = [Color(0.12,0.25,0.16),Color(0.17,0.32,0.18),Color(0.21,0.36,0.20)][i]
            crown.material_override = leaves
            crown.position = Vector3(0, 2.8 + i * 0.48, 0)
            root.add_child(crown)
        return root
    else:
        pieces = [[Vector3(0, 1, 0), Vector3(1.2, 2.0, 1.2), Color(0.26, 0.32, 0.27)]]
    for piece in pieces:
        var mesh = MeshInstance3D.new()
        var box = BoxMesh.new()
        box.size = piece[1]
        var mat = StandardMaterial3D.new()
        mat.albedo_color = piece[2]
        mat.roughness = 0.76
        mesh.mesh = box
        mesh.material_override = mat
        mesh.position = piece[0]
        root.add_child(mesh)
    return root
