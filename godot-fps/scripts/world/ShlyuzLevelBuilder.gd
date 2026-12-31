extends "res://scripts/world/ShlyuzOSMBuilder.gd"
const Geometry = preload("res://scripts/world/MapGeometryManifest.gd")
func build_snapshot() -> bool:
    var ok := super.build_snapshot()
    var root := Node3D.new()
    root.name = "CanonicalShlyuzGeometry"
    if Geometry.add_geometry(root,"shlyuz",Color("#53636a")):
        add_child(root)
    return ok
