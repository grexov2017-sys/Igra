extends RefCounted
class_name BlackTideWeaponArtShader

const Art = preload("res://scripts/core/ArtDirection.gd")

static func create_material(base: Color, metal: float = 0.72, roughness: float = 0.34, collection: String = "standard") -> ShaderMaterial:
    var material := Art.shader_material(base, metal, roughness)
    material.set_shader_parameter("edge_wear", 0.42 if collection != "standard" else 0.24)
    material.set_shader_parameter("dirt_strength", 0.24)
    material.set_shader_parameter("micro_strength", 0.18)
    material.set_shader_parameter("visor_reflectivity", 0.72 if collection == "optic" else 0.0)
    material.set_shader_parameter("wear_color", Color("#8C9AA2"))
    material.set_shader_parameter("dirt_color", Color("#101820"))
    return material
