#!/usr/bin/env python3
"""Generate original REF-01 GLB assets with Blender's glTF 2.0 exporter.

Run: blender --background --factory-startup --python scripts/build-ref01-assets.py
The script creates actual mesh objects, PBR materials, armature skins, weights,
inverse bind matrices (written by Blender's exporter), and animation clips.
"""
import bpy, math, os, hashlib, json, sys
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "models"
OUT.mkdir(parents=True, exist_ok=True)

def clear():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    # Actions outlive deleted objects. Remove them too, otherwise Blender's
    # glTF exporter tries to apply the previous rig's bone tracks to the next rig.
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)

def mat(name, color, metallic=0.0, rough=.45, emission=0.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metallic; p.inputs["Roughness"].default_value=rough
    if emission:
        p.inputs["Emission Color"].default_value=(*color,1); p.inputs["Emission Strength"].default_value=emission
    return m

RED=mat("Lacquered cranberry red",(0.38,.012,.025),.58,.24)
GOLD=mat("Embossed warm gold",(.83,.43,.055),.82,.22)
FUR=mat("Ivory snow fur",(.94,.91,.82),.02,.82)
SKIN=mat("Santa warm skin",(.72,.31,.20),.0,.62)
DARK=mat("Midnight leather",(.035,.025,.02),.12,.4)
BROWN=mat("Carved walnut",(.19,.075,.026),.18,.4)
SNOW=mat("Fresh snow",(.78,.89,1),.0,.8)
GREEN=mat("Fir needles",(.018,.16,.075),.05,.75)
GLASS=mat("Warm window glow",(1,.38,.055),.1,.22,4.0)
PINK=mat("Brain rose",(.88,.25,.38),.08,.38)

def uv(name, loc, scale, material, seg=32, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material); return o

def cube(name, loc, scale, material, bevel=.06):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(material)
    if bevel:
        mod=o.modifiers.new("Hand softened carved edges","BEVEL"); mod.width=bevel; mod.segments=3
        o.modifiers.new("Weighted corner normals","WEIGHTED_NORMAL")
    return o

def cyl(name, a, b, radius, material, vertices=24):
    mid=(Vector(a)+Vector(b))/2; d=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=d.length, location=mid)
    o=bpy.context.object; o.name=name; o.rotation_mode="QUATERNION"; o.rotation_quaternion=d.to_track_quat("Z","Y")
    o.data.materials.append(material); return o

def cone(name, loc, radius, depth, material):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=radius, radius2=0, depth=depth, location=loc)
    o=bpy.context.object; o.name=name; o.data.materials.append(material); return o

def armature(name, bones):
    data=bpy.data.armatures.new(name+" Skeleton"); rig=bpy.data.objects.new(name+" Rig",data); bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig; rig.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
    for bn,head,tail,parent in bones:
        b=data.edit_bones.new(bn); b.head=head; b.tail=tail
        if parent: b.parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT"); rig.select_set(False); return rig

def bind(o, rig, bone):
    o.parent=rig; vg=o.vertex_groups.new(name=bone); vg.add(list(range(len(o.data.vertices))),1.0,"REPLACE")
    mod=o.modifiers.new("Skin deformation","ARMATURE"); mod.object=rig

def create_rig_action(rig, name):
    action = bpy.data.actions.new(name)
    slot = None
    if hasattr(action, "slots"):
        slot = action.slots.new(id_type="OBJECT", name=rig.name)
    anim = rig.animation_data_create()
    anim.action = action
    if slot is not None and hasattr(anim, "action_slot"):
        anim.action_slot = slot
        if anim.action_slot != slot:
            raise RuntimeError(f"Failed to bind action slot to {rig.name}")
        if hasattr(slot, "users") and rig not in slot.users():
            raise RuntimeError(f"Action slot is not bound to armature object {rig.name}")
        print("REF01_ACTION_SLOT_OK", rig.name, slot.identifier, slot.target_id_type)
    return action

def key_pose(rig, bone, frames, rotations):
    bpy.context.scene.frame_start=min(frames); bpy.context.scene.frame_end=max(frames)
    # Pose-bone keyframes must be authored with this armature active in POSE mode.
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    try:
        pb=rig.pose.bones.get(bone)
        if pb is None: raise RuntimeError(f"Pose bone not found: {bone} on {rig.name}")
        pb.rotation_mode="XYZ"
        for f,r in zip(frames,rotations):
            pb.rotation_euler=r; rig.keyframe_insert(data_path=f'pose.bones["{bone}"].rotation_euler',frame=f,group=bone)
    finally:
        bpy.ops.object.mode_set(mode="OBJECT")
        rig.select_set(False)

def export(path):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",use_selection=True,
        export_animations=True,export_skins=True,export_materials="EXPORT",export_apply=True)
    bpy.ops.object.select_all(action="DESELECT")

def sleigh_team():
    clear()
    rig=armature("SantaTeam",[("root",(0,0,0),(0,0,1),None),("santa_body",(0,0,1),(0,0,2),"root"),("santa_wave",(0,-.35,1.8),(.55,-.35,2.1),"santa_body"),("reindeer_L",(-1.5,0,.4),(-1.5,0,1.3),"root"),("reindeer_R",(1.5,0,.4),(1.5,0,1.3),"root")])
    objs=[]
    objs += [cube("Sleigh carved red hull",(0,0,.55),(3.1,1.25,.62),RED,.22),
             cube("Sleigh gold seat",(0,0,1.02),(1.8,.85,.14),GOLD,.08),
             cyl("Left gilded runner",(-1.55,-.5,.1),(1.65,-.5,.1),.09,GOLD),
             cyl("Right gilded runner",(-1.55,.5,.1),(1.65,.5,.1),.09,GOLD)]
    # Raised scrollwork and lantern, gift sack.
    for side in (-1,1):
        for i in range(7):
            x=-1.1+i*.36
            o=uv("Raised gold scroll", (x,side*.64,.82),(.12,.035,.07),GOLD,20,12); objs.append(o)
    objs += [uv("Gift sack",(1.05,0,1.45),(.48,.42,.55),RED), uv("Sack snow tie",(1.05,0,1.92),(.18,.18,.12),GOLD),
             uv("Lantern glass",(-1.48,-.56,.86),(.16,.16,.22),GLASS), cube("Lantern cap",(-1.48,-.56,1.1),(.38,.38,.1),GOLD,.04)]
    # Santa sculptural silhouette, beard lobes, coat and hat.
    objs += [uv("Santa coat",(0,-.02,1.45),(.48,.42,.7),RED),uv("Santa fur hem",(0,-.02,.88),(.5,.43,.12),FUR),
             uv("Santa head",(0,-.02,2.18),(.36,.34,.4),SKIN),uv("Santa beard",(0,-.29,1.98),(.34,.18,.34),FUR),
             uv("Santa hat",(0,-.02,2.55),(.39,.36,.19),RED),uv("Hat pom",(0,-.02,2.77),(.1,.1,.1),FUR)]
    for i in range(9):
        a=i*math.tau/9; objs.append(uv("Beard curl",(math.cos(a)*.22,-.43,1.95+math.sin(a)*.18),(.1,.09,.13),FUR,20,12))
    arm=uv("Wave upper sleeve",(.42,-.02,2.0),(.16,.18,.42),RED); objs.append(arm)
    # Two reindeer bodies with necks, heads, branching antlers, harness and bells.
    for side in (-1,1):
        x=side*1.65
        objs += [uv("Reindeer body",(x,0,.82),(.72,.32,.4),mat("Reindeer chestnut "+str(side),(.31,.12,.045)),36,24),
                 uv("Reindeer neck",(x+.42,0,1.13),(.23,.24,.52),BROWN),
                 uv("Reindeer head",(x+.55,-.02,1.55),(.3,.25,.32),BROWN),
                 uv("Reindeer muzzle",(x+.78,-.04,1.42),(.18,.16,.14),FUR)]
        for leg in (-1,1):
            for fore in (-1,1):
                lx=x+fore*.42; ly=leg*.2
                objs.append(cyl("Articulated reindeer leg",(lx,ly,.65),(lx+.03,ly,.13),.075,BROWN,16))
        for ant in (-1,1):
            objs.append(cyl("Antler branch",(x+.48+ant*.12,0,1.72),(x+.36+ant*.3,0,2.12),.045,GOLD,12))
            objs.append(cyl("Antler tine",(x+.36+ant*.3,0,2.0),(x+.25+ant*.35,0,2.22),.028,GOLD,10))
        objs += [cube("Red harness strap",(x, -.31,1.02),(.9,.06,.12),RED,.03),uv("Golden bell",(x+.1,-.38,.96),(.09,.07,.1),GOLD,20,12)]
    for o in objs: bind(o,rig,"santa_body" if "Santa" in o.name or "Hat" in o.name or "Beard" in o.name or "Sleigh" in o.name or "Gift" in o.name or "Lantern" in o.name or "scroll" in o.name else ("reindeer_L" if o.location.x<0 else "reindeer_R"))
    # Whole-rig motion plus greeting arm wave.
    create_rig_action(rig,"Santa greeting and sleigh glide")
    key_pose(rig,"santa_wave",[1,12,24,36],[ (0,0,-.4),(0,0,.8),(0,0,-.3),(0,0,.8) ])
    key_pose(rig,"santa_body",[1,18,36],[(0,0,0),(.035,0,0),(0,0,0)])
    key_pose(rig,"reindeer_L",[1,9,18,27,36],[(0,0,0),(.3,0,0),(0,0,0),(-.3,0,0),(0,0,0)])
    key_pose(rig,"reindeer_R",[1,9,18,27,36],[(0,0,0),(-.3,0,0),(0,0,0),(.3,0,0),(0,0,0)])
    export(OUT/"santa_sleigh_team.glb")

def village():
    clear(); objs=[]
    objs += [cube("Two storey log cabin",(2.8,0,1.25),(3.2,2.5,2.5),BROWN,.08),
             cone("Snow roof",(2.8,0,3.05),2.2,1.25,SNOW)]
    for z in (.7,1.15,1.6,2.05):
        for y in (-1.28,1.28): objs.append(cyl("Horizontal log",(1.2,y,z),(4.4,y,z),.075,BROWN,20))
    for z in (1.1,2.0):
        for x in (1.85,3.7):
            objs.append(cube("Golden lit window",(x,-1.31,z),(.55,.08,.5),GLASS,.025))
            objs.append(cube("Window crossbar",(x,-1.38,z),(.06,.05,.55),GOLD,.01))
    # Christmas tree with layered branches, ornaments and star.
    for i in range(5):
        z=.45+i*.48; objs.append(cone("Layered fir bough",(0,1.2,z),1.0-i*.14,.95,GREEN))
    objs.append(uv("Snow tree topper",(0,1.2,2.95),(.19,.19,.19),GOLD))
    for i in range(18):
        a=i*2.4; z=.65+(i%6)*.36; r=.78-(i%6)*.12
        objs.append(uv("Coloured tree light",(math.cos(a)*r,1.2+math.sin(a)*r,z),(.065,.065,.065),GLASS,16,10))
    for x in (-4,-3.3,4.7,5.3):
        objs.append(cyl("Snowy spruce trunk",(x,2,.1),(x,2,1.5),.09,BROWN,12))
        for k in range(4): objs.append(cone("Snow covered spruce",(x,2,1.0+k*.45),.8-k*.13,1.15,SNOW if k%2 else GREEN))
    for x in (-2.5,-1.5,-.5,.5,1.5,2.5,3.5,4.5):
        objs.append(cyl("Fence picket",(x,-2,.1),(x,-2,.85),.045,BROWN,12))
    objs += [cyl("Fence rail",(-2.8,-2,.45),(4.9,-2,.45),.06,BROWN),cyl("Fence rail",(-2.8,-2,.7),(4.9,-2,.7),.06,BROWN)]
    for o in objs: o.select_set(True)
    export(OUT/"winter_village_env.glb")

def sign():
    clear(); objs=[]
    objs += [cube("Carved sign board",(0,0,2.8),(6.4,.48,1.35),BROWN,.22),
             cube("Welcome lower plaque",(0,-.02,1.82),(4.2,.35,.72),BROWN,.12),
             cube("Right signpost",(4.1,0,1.5),(.32,.38,3.3),BROWN,.06)]
    for i,label in enumerate(("Games","Records","Settings","Shop")):
        z=2.7-i*.62
        objs.append(cube("Arrow plaque "+label,(4.55,-.04,z),(1.6,.24,.43),BROWN,.07))
        objs.append(uv("Plaque gold pin",(3.82,-.2,z),(.08,.05,.08),GOLD,16,8))
    # Brain lobes and crown, halo rays, evergreen garland.
    for i in range(18):
        a=i*math.tau/18
        objs.append(uv("Sculpted brain lobe",(math.cos(a)*.58,-.38,4.0+math.sin(a)*.32),(.22,.2,.24),PINK,28,18))
    objs.append(cube("Gold crown band",(0,-.42,4.48),(.9,.2,.16),GOLD,.05))
    for i in range(7):
        a=-1.2+i*.4; objs.append(cyl("Golden halo ray",(math.cos(a)*.8,-.4,4.0+math.sin(a)*.55),(math.cos(a)*1.25,-.4,4.0+math.sin(a)*.8),.025,GOLD,10))
    for x in (-2.7,-2.1,-1.5,-.9,-.3,.3,.9,1.5,2.1,2.7):
        objs.append(uv("Garland bulb",(x,-.3,3.45),(.07,.07,.07),GLASS,16,10))
    # Text meshes are genuine 3D extruded text in the GLB.
    for body, size, loc in (("УМНЫЙ МОЗГ",.75,(0,-.31,2.72)),("Добро пожаловать!",.37,(0,-.25,1.73)),("Игры  Рекорды  Настройки  Магазин",.13,(4.5,-.19,1.1))):
        cu=bpy.data.curves.new("3D lettering "+body,"FONT"); cu.body=body; cu.size=size; cu.extrude=.035; cu.bevel_depth=.012; cu.bevel_resolution=3
        ob=bpy.data.objects.new("3D lettering "+body,cu); bpy.context.collection.objects.link(ob); ob.location=loc; cu.materials.append(GOLD); objs.append(ob)
    rig=armature("Crowned brain mascot",[("mascot_root",(0,0,0),(0,0,1),None),("brain_bob",(0,0,3.7),(0,0,4.5),"mascot_root")])
    for o in objs:
        if o.type=="MESH": bind(o,rig,"brain_bob" if "brain" in o.name.lower() else "mascot_root")
        else: o.parent=rig
        o.select_set(True)
    create_rig_action(rig,"Mascot halo pulse")
    key_pose(rig,"brain_bob",[1,18,36],[(0,0,0),(.035,0,0),(0,0,0)])
    export(OUT/"welcome_sign_mascot.glb")

def main():
    if bpy.app.version < (3,6,0): raise RuntimeError("Blender 3.6+ required")
    sleigh_team(); village(); sign()
    entries=[]
    for name in ("santa_sleigh_team.glb","winter_village_env.glb","welcome_sign_mascot.glb"):
        p=OUT/name; data=p.read_bytes()
        entries.append({"path":str(p.relative_to(ROOT)),"format":"glTF 2.0 binary GLB","bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"source":"Original procedural asset generated by scripts/build-ref01-assets.py","license":"CC0-1.0 (original project-generated asset)","rigged":name!="winter_village_env.glb","animations":name=="santa_sleigh_team.glb" or name=="welcome_sign_mascot.glb"})
    manifest_path=ROOT/"assets"/"manifest.json"
    manifest=json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"version":1}
    manifest["ref01Models"]=entries
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("REF01_ASSETS_OK "+json.dumps(entries,ensure_ascii=False))
if __name__=="__main__": main()
