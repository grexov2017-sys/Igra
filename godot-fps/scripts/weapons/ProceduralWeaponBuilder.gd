extends RefCounted
const Detailed=preload("res://scripts/world/DetailedMeshGenerator.gd")
static func build(weapon: Dictionary, skin_index: int=0) -> Node3D:
    return Detailed.make_weapon(weapon,skin_index)
