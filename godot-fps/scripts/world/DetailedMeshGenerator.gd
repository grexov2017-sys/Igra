extends RefCounted
class_name BlackTideDetailedMeshGenerator
static var mesh_cache: Dictionary={}
static var material_cache: Dictionary={}
static func beveled_block(size: Vector3, material: Material=null, bevel: float=0.08) -> MeshInstance3D:
    var key="block_%s_%s"%[str(size),str(bevel)]
    var mesh: ArrayMesh=mesh_cache.get(key)
    if mesh==null:
        var h=size*0.5
        var b=minf(bevel,minf(size.x,minf(size.y,size.z))*0.2)
        var v=[Vector3(-h.x+b,-h.y,-h.z+b),Vector3(h.x-b,-h.y,-h.z+b),Vector3(h.x-b,h.y,-h.z+b),Vector3(-h.x+b,h.y,-h.z+b),Vector3(-h.x+b,-h.y,h.z-b),Vector3(h.x-b,-h.y,h.z-b),Vector3(h.x-b,h.y,h.z-b),Vector3(-h.x+b,h.y,h.z-b)]
        var st=SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
        var faces=[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]
        for f in faces:
            for ix in [0,1,2,0,2,3]: st.add_vertex(v[f[ix]])
        st.generate_normals()
        mesh=st.commit()
        mesh_cache[key]=mesh
    var node=MeshInstance3D.new(); node.mesh=mesh
    if material: node.material_override=material
    return node
static func material_for(key: String, color: Color, metallic: float=0.3, roughness: float=0.65) -> StandardMaterial3D:
    if material_cache.has(key): return material_cache[key]
    var mat=StandardMaterial3D.new(); mat.albedo_color=color; mat.metallic=metallic; mat.roughness=roughness; mat.uv1_triplanar=true
    material_cache[key]=mat
    return mat
static func make_weapon(data: Dictionary, skin: int=0) -> Node3D:
    var root=Node3D.new()
    var body_mat=material_for("weapon_%d"%posmod(skin,6),[Color(0.12,0.16,0.15),Color(0.25,0.27,0.2),Color(0.08,0.2,0.24),Color(0.28,0.12,0.09),Color(0.45,0.43,0.34),Color(0.08,0.09,0.11)][posmod(skin,6)],0.72,0.38)
    var receiver=beveled_block(Vector3(0.18,0.17,0.72),body_mat,0.035); root.add_child(receiver)
    var barrel=MeshInstance3D.new(); var tube=CylinderMesh.new(); tube.top_radius=0.018; tube.bottom_radius=0.023; tube.height=0.48; barrel.mesh=tube; barrel.rotation.x=PI/2; barrel.position.z=-0.57; barrel.material_override=body_mat; root.add_child(barrel)
    var handguard=beveled_block(Vector3(0.14,0.13,0.38),body_mat,0.025); handguard.position.z=-0.28; root.add_child(handguard)
    for i in range(7):
        var rail=beveled_block(Vector3(0.16,0.012,0.035),body_mat,0.003); rail.position=Vector3(0,0.085,-0.42+i*0.045); root.add_child(rail)
    var mag=beveled_block(Vector3(0.11,0.23,0.15),body_mat,0.018); mag.position=Vector3(0,-0.18,0.08); root.add_child(mag)
    var optic=MeshInstance3D.new(); var lens=CylinderMesh.new(); lens.top_radius=0.043; lens.bottom_radius=0.043; lens.height=0.11; optic.mesh=lens; optic.position=Vector3(0,0.16,0.02); optic.material_override=material_for("optic",Color(0.05,0.38,0.48,0.8),0.8,0.12); root.add_child(optic)
    root.set_meta("weapon_id",str(data.get("id","")))
    return root
