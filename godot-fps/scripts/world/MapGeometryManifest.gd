extends RefCounted
class_name BlackTideMapGeometry
const PATH := "res://data/map_geometry_manifest.json"
static var _cache: Dictionary = {}
static func get_map(map_id: String) -> Dictionary:
    if _cache.is_empty():
        if not FileAccess.file_exists(PATH): return {}
        var parsed = JSON.parse_string(FileAccess.get_file_as_string(PATH))
        if not parsed is Dictionary: return {}
        for entry in parsed.get("maps",[]):
            if entry is Dictionary: _cache[str(entry.get("map_id",""))]=entry
    return _cache.get(map_id,{})
static func vector3(value: Array) -> Vector3:
    return Vector3(float(value[0]),float(value[1]),float(value[2])) if value.size()>=3 else Vector3.ZERO
static func add_geometry(root: Node3D, map_id: String, material_color: Color = Color(0.25,0.32,0.36)) -> bool:
    var info := get_map(map_id)
    if info.is_empty(): return false
    for i in range(info.get("spawns",[]).size()):
        var spawn := Marker3D.new(); spawn.name="ManifestSpawn_%02d"%i; spawn.position=vector3(info.spawns[i]); spawn.add_to_group("manifest_spawns"); root.add_child(spawn)
    for key in ["A","B"]:
        var sector := Marker3D.new(); sector.name="ManifestSector_"+key; sector.position=vector3(info.sectors[key]); sector.add_to_group("manifest_sectors"); root.add_child(sector)
    for cover in info.get("covers",[]):
        var lo:=vector3(cover.min); var hi:=vector3(cover.max); var size:=hi-lo
        var body:=StaticBody3D.new(); body.name="ManifestCover_"+str(cover.id); body.position=(lo+hi)*0.5; body.set_meta("penetrable",bool(cover.get("penetrable",false))); body.add_to_group("manifest_covers")
        var mesh:=MeshInstance3D.new(); var box:=BoxMesh.new(); box.size=size; mesh.mesh=box
        var mat:=StandardMaterial3D.new(); mat.albedo_color=material_color; mat.roughness=0.82; mesh.material_override=mat; body.add_child(mesh)
        if not bool(cover.get("penetrable",false)):
            var collision:=CollisionShape3D.new(); var shape:=BoxShape3D.new(); shape.size=size; collision.shape=shape; body.add_child(collision)
        root.add_child(body)
    return true
