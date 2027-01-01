import bpy
import bmesh
import math
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "models" / "generated" / "characters"
OUT.mkdir(parents=True, exist_ok=True)
OPS = [
    ("Vector", "Вектор", (0.32,0.19,0.13,1), (0.12,0.08,0.05,1), "short_hair", False),
    ("Ghost", "Призрак", (0.48,0.50,0.52,1), (0.18,0.16,0.14,1), "close_crop", True),
    ("Falcon", "Сокол", (0.22,0.34,0.48,1), (0.08,0.05,0.03,1), "textured_crop", False),
    ("Bastion", "Бастион", (0.18,0.42,0.25,1), (0.25,0.20,0.16,1), "beard", True),
]

def material(name, color, rough=0.55, metallic=0.0, sss=0.0):
    m=bpy.data.materials.new(name); m.diffuse_color=color; m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=color
    p.inputs["Roughness"].default_value=rough
    p.inputs["Metallic"].default_value=metallic
    if "Subsurface Weight" in p.inputs: p.inputs["Subsurface Weight"].default_value=sss
    if "Subsurface Radius" in p.inputs: p.inputs["Subsurface Radius"].default_value=(1.0,0.42,0.22)
    return m

def apply_skin_pbr(mat, tint):
    root = Path(__file__).resolve().parents[1] / "assets" / "models" / "generated" / "characters" / "textures"
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    for filename, socket in [("skin_pore_albedo_2k.png", "Base Color"), ("skin_roughness_2k.png", "Roughness")]:
        image = bpy.data.images.load(str(root / filename), check_existing=True)
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        tex.label = filename
        if socket == "Base Color":
            multiply = nodes.new("ShaderNodeMixRGB")
            multiply.blend_type = "MULTIPLY"
            multiply.inputs[0].default_value = 1.0
            multiply.inputs[2].default_value = tint
            links.new(tex.outputs["Color"], multiply.inputs[1])
            links.new(multiply.outputs["Color"], bsdf.inputs[socket])
        else:
            links.new(tex.outputs["Color"], bsdf.inputs[socket])
    normal_image = bpy.data.images.load(str(root / "skin_pore_normal_2k.png"), check_existing=True)
    normal_image.colorspace_settings.name = "Non-Color"
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = normal_image
    tex.label = "2K skin pore normal"
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = 1.55
    links.new(tex.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])

def uv_sphere(name, loc, scale, mat, seg=32, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth=True
    return o

def bevel_cube(name, loc, scale, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    mod=o.modifiers.new("Machined soft edge","BEVEL"); mod.width=bevel; mod.segments=3
    o.modifiers.new("Weighted corner normals","WEIGHTED_NORMAL")
    return o

def build(code, display, iris_color, skin_color, hair_style, beard):
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    skin=material(code+"_Skin_Pores",skin_color,0.48,0.0,0.22)
    apply_skin_pbr(skin, skin_color)
    lip=material(code+"_Lips",(0.32,0.12,0.10,1),0.38,0,0.18)
    dark=material(code+"_Cavities",(0.045,0.025,0.022,1),0.8)
    hair=material(code+"_Hair",(0.035,0.028,0.024,1),0.72)
    white=material(code+"_Sclera",(0.82,0.86,0.84,1),0.18)
    iris=material(code+"_Iris",iris_color,0.24,0.08)
    pupil=material(code+"_Pupil",(0.006,0.008,0.01,1),0.1)
    cornea=material(code+"_Cornea",(0.72,0.88,0.96,1),0.04,0.0)
    cornea_bsdf = cornea.node_tree.nodes.get("Principled BSDF")
    if "IOR" in cornea_bsdf.inputs: cornea_bsdf.inputs["IOR"].default_value = 1.376
    if "Coat Weight" in cornea_bsdf.inputs: cornea_bsdf.inputs["Coat Weight"].default_value = 1.0
    if "Coat Roughness" in cornea_bsdf.inputs: cornea_bsdf.inputs["Coat Roughness"].default_value = 0.04
    # Sculpted base skull and facial planes, facing -Y.
    head=uv_sphere(code+"_Face_MorphMesh",(0,0,0.08),(0.155,0.125,0.205),skin,48,32)
    sculpt = bmesh.new()
    sculpt.from_mesh(head.data)
    bmesh.ops.recalc_face_normals(sculpt, faces=list(sculpt.faces))
    bmesh.ops.smooth_vert(sculpt, verts=list(sculpt.verts), factor=0.18, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    sculpt.to_mesh(head.data)
    sculpt.free()
    # Parametric sculpt pass: eye sockets, brow shelf, cheekbones, nose bridge,
    # nasal tip, philtrum, muzzle and chin are formed directly into the skull surface.
    for vertex in head.data.vertices:
        x, y, z = vertex.co
        front = max(0.0, min(1.0, -y / 0.125))
        def gaussian(cx, cz, sx, sz):
            return math.exp(-(((x-cx)/sx)**2 + ((z-cz)/sz)**2) * 1.7)
        displacement = 0.0
        for side in (-1.0, 1.0):
            displacement += 0.014 * gaussian(side*0.058, 0.003, 0.047, 0.030)  # orbital recess
            displacement -= 0.012 * gaussian(side*0.058, 0.072, 0.055, 0.020) # brow ridge
            displacement -= 0.010 * gaussian(side*0.092, -0.065, 0.052, 0.040) # cheek plane
            displacement += 0.004 * gaussian(side*0.075, -0.125, 0.018, 0.045) # nasolabial fold
        displacement -= 0.020 * gaussian(0.0, -0.055, 0.022, 0.085) # nose bridge
        displacement -= 0.026 * gaussian(0.0, -0.115, 0.034, 0.030) # nasal tip
        displacement -= 0.010 * gaussian(0.0, -0.165, 0.050, 0.020) # upper lip support
        displacement -= 0.008 * gaussian(0.0, -0.215, 0.060, 0.025) # chin plane
        vertex.co.y += displacement * front
    head.data.update()
    bpy.context.view_layer.objects.active = head
    head.select_set(True)
    subdivision = head.modifiers.new("Applied sculpt subdivision", "SUBSURF")
    subdivision.levels = 2
    subdivision.render_levels = 2
    bpy.ops.object.modifier_apply(modifier=subdivision.name)
    # Shape-key targets are authored after subdivision so every morph retains matching high-density topology.
    head.shape_key_add(name="Basis")
    # Shape-key targets with localized vertex displacement; exported as glTF morph targets.
    for key, fn in [
        ("Blink_L",lambda x,y,z: abs(x+0.058)<0.045 and -0.025<z<0.035),
        ("Blink_R",lambda x,y,z: abs(x-0.058)<0.045 and -0.025<z<0.035),
        ("Brow_Frown",lambda x,y,z: abs(x)<0.105 and 0.05<z<0.10),
        ("Brow_Raise",lambda x,y,z: abs(x)<0.11 and 0.07<z<0.13),
        ("Eye_Squint",lambda x,y,z: abs(abs(x)-0.058)<0.05 and -0.035<z<0.045),
        ("Mouth_Open",lambda x,y,z: abs(x)<0.06 and -0.18<z<-0.12),
        ("Jaw_Drop",lambda x,y,z: abs(x)<0.075 and -0.205<z<-0.10),
        ("Viseme_A",lambda x,y,z: abs(x)<0.055 and -0.19<z<-0.13),
        ("Viseme_O",lambda x,y,z: abs(x)<0.045 and -0.195<z<-0.12),
        ("Viseme_E",lambda x,y,z: abs(x)<0.065 and -0.19<z<-0.13),
        ("Snarl_Combat",lambda x,y,z: abs(x)<0.14 and -0.19<z<-0.05),
        ("Smirk_Lobby",lambda x,y,z: -0.14<x<-0.035 and -0.195<z<-0.12),
    ]:
        k=head.shape_key_add(name=key)
        for i,v in enumerate(head.data.vertices):
            x,y,z=v.co
            if fn(x,y,z):
                if key.startswith("Blink") or key=="Eye_Squint": k.data[i].co.z-=0.018
                elif key=="Brow_Frown": k.data[i].co.x*=0.94; k.data[i].co.z-=0.009
                elif key=="Brow_Raise": k.data[i].co.z+=0.012
                elif key in ("Mouth_Open","Jaw_Drop","Viseme_A","Viseme_O"): k.data[i].co.z-=0.012
                elif key=="Viseme_E": k.data[i].co.x*=1.08
                elif key=="Snarl_Combat": k.data[i].co.z-=0.009
                elif key=="Smirk_Lobby": k.data[i].co.z+=0.008
    # Brow ridges, nose bridge/tip, cheek pads, jaw/chin, ears and neck tendons.
    for side in (-1,1):
        side_label = "L" if side < 0 else "R"
        uv_sphere(code+"_Brow_"+side_label,(side*.058,-.105,.151),(.060,.026,.023),skin,32,16)
        uv_sphere(code+"_Cheek_"+side_label,(side*.095,-.080,-.005),(.058,.045,.055),skin)
        uv_sphere(code+"_Ear_"+side_label,(side*.151,0,.045),(.026,.045,.065),skin)
        uv_sphere(code+"_EyeWhite_"+side_label,(side*.058,-.111,.083),(.039,.022,.027),white)
        uv_sphere(code+"_Iris_"+side_label,(side*.058,-.132,.083),(.018,.009,.019),iris)
        uv_sphere(code+"_Pupil_"+side_label,(side*.058,-.139,.083),(.008,.005,.011),pupil)
        uv_sphere(code+"_Cornea_"+side_label,(side*.058,-.144,.083),(.020,.006,.022),cornea)
        uv_sphere(code+"_Tearline_"+side_label,(side*.058,-.133,.057),(.032,.006,.004),lip,24,12)
        # Brow/eyelid accents and sternocleidomastoid tendons.
        uv_sphere(code+"_UpperLid_"+side_label,(side*.058,-.132,.109),(.039,.008,.009),skin)
        uv_sphere(code+"_NeckTendon_"+side_label,(side*.055,-.035,-.205),(.018,.025,.105),skin)
        uv_sphere(code+"_Clavicle_"+side_label,(side*.085,-.055,-.205),(.09,.025,.022),skin)
    uv_sphere(code+"_NoseBridge",(0,-.116,.025),(.027,.043,.075),skin)
    uv_sphere(code+"_NoseTip",(0,-.139,-.026),(.035,.035,.026),skin)
    for side in (-1,1): uv_sphere(code+"_Nostril_"+str(side),(side*.022,-.137,-.043),(.012,.008,.008),dark,20,12)
    uv_sphere(code+"_UpperLip",(0,-.115,-.078),(.057,.018,.014),lip)
    uv_sphere(code+"_LowerLip",(0,-.114,-.099),(.052,.018,.012),lip)
    uv_sphere(code+"_Chin",(0,-.070,-.145),(.078,.06,.045),skin)
    if hair_style:
        uv_sphere(code+"_HairCap",(0,.005,.205),(.16,.13,.075),hair,40,20)
        for n in range(7):
            x=(n-3)*.035
            uv_sphere(code+"_HairLock_"+str(n),(x,-.08,.205+0.012*math.sin(n)),(.022,.055,.027),hair,20,12)
    if beard:
        uv_sphere(code+"_BeardJaw",(0,-.025,-.105),(.13,.105,.075),hair,36,20)
        for n in range(9):
            x=(n-4)*.025
            uv_sphere(code+"_BeardTexture_"+str(n),(x,-.115,-.125),(.009,.008,.025),hair,12,8)
    # Scar identity marks.
    if code in ("Ghost","Bastion"):
        scar=material(code+"_Scar",(0.42,0.23,0.18,1),0.8)
        bevel_cube(code+"_FacialScar",(0.105,-.121,.015),(.006,.008,.075),scar,.002)
    # Export face as mesh plus independent optical layers, keeping morph target data.
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.context.scene.objects: o.select_set(True)
    bpy.context.view_layer.objects.active=head
    bpy.ops.export_scene.gltf(filepath=str(OUT/(code+".glb")),export_format="GLB",use_selection=True,export_apply=False,export_morph=True,export_materials="EXPORT")
    print("BLACK TIDE AAA CHARACTER HEAD EXPORTED",display,code,len(head.data.shape_keys.key_blocks))

for args in OPS: build(*args)
