extends RefCounted
class_name BlackTideWeaponArtShader

const Art = preload("res://scripts/core/ArtDirection.gd")

static func create_material(base: Color, metal: float = 0.72, roughness: float = 0.34, collection: String = "standard") -> ShaderMaterial:
    var material := Art.shader_material(base, metal, roughness)
    material.set_shader_parameter("wear_strength", 0.38 if collection != "standard" else 0.2)
    material.set_shader_parameter("dirt_strength", 0.24)
    material.set_shader_parameter("micro_bump_strength", 0.16)
    material.set_shader_parameter("collection_accent", Color("#2EC4B6") if collection == "tide" else Color("#F59E0B"))
    return material
