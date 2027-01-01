import bpy
import math
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2] / "assets" / "models" / "environment" / "modular"
ROOT.mkdir(parents=True, exist_ok=True)

def material(name, color, metallic=0.0, roughness=0.72, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1.0)
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = roughness
    if emission > 0:
        bs.inputs["Emission Color"].default_value = (*color, 1.0)
        bs.inputs["Emission Strength"].default_value = emission
    return mat

CONCRETE = material("BT_Modular_Concrete", (0.25,0.29,0.30), 0.08, 0.88)
PLASTER = material("BT_Modular_Painted_Plaster", (0.54,0.56,0.52), 0.0, 0.92)
STEEL = material("BT_Modular_Blackened_Steel", (0.075,0.10,0.12), 0.82, 0.32)
ALUMINUM = material("BT_Modular_Brushed_Aluminum", (0.42,0.48,0.49), 0.88, 0.28)
WOOD = material("BT_Modular_Walnut", (0.22,0.12,0.065), 0.0, 0.52)
FABRIC = material("BT_Modular_Fabric", (0.12,0.17,0.18), 0.0, 0.95)
GLASS = material("BT_Modular_Glass", (0.07,0.27,0.32), 0.35, 0.16)
AMBER = material("BT_Modular_Hazard_Amber", (0.95,0.48,0.055), 0.25, 0.4, 0.15)
CYAN = material("BT_Modular_Cyan_Emission", (0.05,0.65,0.78), 0.2, 0.25, 2.2)
WHITE = material("BT_Modular_Enamel", (0.72,0.76,0.74), 0.12, 0.3)

def cube(collection, name, loc, scale, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(mat)
    if bevel:
        mod = ob.modifiers.new("Machined_Edge_Radius", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod = ob.modifiers.new("Weighted_Corner_Normals", "WEIGHTED_NORMAL")
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    collection.objects.link(ob)
    return ob

def cylinder(collection, name, loc, radius, depth, mat, axis="Z"):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth, location=loc)
    ob=bpy.context.object
    ob.name=name
    if axis=="X": ob.rotation_euler[1]=math.pi/2
    if axis=="Y": ob.rotation_euler[0]=math.pi/2
    ob.data.materials.append(mat)
    bevel=ob.modifiers.new("Edge_Radius","BEVEL"); bevel.width=0.025; bevel.segments=2
    ob.modifiers.new("Weighted_Normals","WEIGHTED_NORMAL")
    for c in list(ob.users_collection): c.objects.unlink(ob)
    collection.objects.link(ob)
    return ob

def label(collection, name, body, loc, size, mat):
    curve=bpy.data.curves.new(name,"FONT"); curve.body=body; curve.size=size; curve.extrude=0.001
    ob=bpy.data.objects.new(name,curve); collection.objects.link(ob); ob.location=loc
    ob.data.materials.append(mat)
    return ob

def room_shell(c, prefix, width, depth, height, wall):
    cube(c,prefix+"_Floor",(0,0,0),(width,0.24,depth),CONCRETE,0.08)
    cube(c,prefix+"_Ceiling",(0,height,0),(width,0.22,depth),wall,0.06)
    cube(c,prefix+"_Wall_North",(0,height/2,-depth/2),(width,height,0.22),wall,0.05)
    # A full-height south-wall doorway keeps each interior physically enterable.
    cube(c,prefix+"_Wall_South_Left",(-width/4-0.78,height/2,depth/2),(width/2-1.56,height,0.22),wall,0.05)
    cube(c,prefix+"_Wall_South_Right",(width/4+0.78,height/2,depth/2),(width/2-1.56,height,0.22),wall,0.05)
    cube(c,prefix+"_Wall_South_Header",(0,height-0.48,depth/2),(3.12,0.96,0.22),wall,0.05)
    cube(c,prefix+"_Door_Jamb_Left",(-1.56,1.15,depth/2),(0.14,2.3,0.28),ALUMINUM,0.025)
    cube(c,prefix+"_Door_Jamb_Right",(1.56,1.15,depth/2),(0.14,2.3,0.28),ALUMINUM,0.025)
    cube(c,prefix+"_Wall_West",(-width/2,height/2,0),(0.22,height,depth),wall,0.05)
    cube(c,prefix+"_Wall_East",(width/2,height/2,0),(0.22,height,depth),wall,0.05)
    for x in (-width/2+0.35,width/2-0.35):
        for z in (-depth/2+0.35,depth/2-0.35):
            cube(c,prefix+"_Corner_Trim",(x,height/2,z),(0.12,height,0.12),ALUMINUM,0.025)

def build_apartment(c):
    room_shell(c,"Shlyuz_Apartment",18,13,3.35,PLASTER)
    # Interior doorway portals and trim, offset partitions leave navigable openings.
    cube(c,"Living_Kitchen_Partition_L",(-3.2,1.55,-0.5),(0.16,3.1,5.2),PLASTER)
    cube(c,"Living_Kitchen_Partition_R",(2.8,1.55,-0.5),(0.16,3.1,5.2),PLASTER)
    cube(c,"Kitchen_Counter",(5.4,0.92,-3.6),(4.1,0.18,1.05),WOOD,0.06)
    cube(c,"Kitchen_Cabinet_Base",(5.4,0.48,-3.6),(4.1,0.82,0.88),PLASTER,0.05)
    cube(c,"Kitchen_Upper_Cabinets",(5.4,2.38,-5.7),(4.1,1.0,0.58),WHITE,0.05)
    cube(c,"Kitchen_Sink",(4.2,1.04,-3.6),(0.8,0.06,0.58),ALUMINUM,0.07)
    cylinder(c,"Kitchen_Faucet",(4.2,1.32,-3.82),0.045,0.42,ALUMINUM)
    cube(c,"Refrigerator",(7.7,1.25,-5.4),(1.05,2.5,1.0),WHITE,0.08)
    cube(c,"Dining_Table",(3.8,0.83,1.2),(2.3,0.14,1.2),WOOD,0.08)
    for x in (2.9,4.7):
        for z in (0.85,1.55): cube(c,"Dining_Chair",(x,0.48,z),(0.48,0.85,0.48),WOOD,0.06)
    cube(c,"Sofa_Base",(-5.3,0.48,2.8),(3.8,0.55,1.15),FABRIC,0.18)
    cube(c,"Sofa_Back",(-5.3,1.15,3.28),(3.8,1.15,0.25),FABRIC,0.16)
    cube(c,"Coffee_Table",(-5.2,0.78,0.9),(2.1,0.12,1.0),WOOD,0.08)
    cube(c,"Television_Cabinet",(-7.6,0.6,-2.8),(0.55,1.2,2.5),WOOD,0.06)
    cube(c,"Television_Screen",(-7.25,1.65,-2.8),(0.10,1.1,2.0),STEEL,0.04)
    cube(c,"Bedroom_Bed_Frame",(5.0,0.38,3.9),(3.8,0.48,2.8),WOOD,0.10)
    cube(c,"Bedroom_Mattress",(5.0,0.72,3.9),(3.7,0.28,2.7),WHITE,0.14)
    cube(c,"Bedroom_Headboard",(5.0,1.35,5.1),(3.8,1.25,0.18),WOOD,0.06)
    for x in (3.5,6.5):
        cube(c,"Bedroom_Pillow",(x,0.94,4.8),(1.0,0.22,0.7),WHITE,0.16)
    cube(c,"Wardrobe",(8.0,1.45,0.0),(1.45,2.9,2.2),WOOD,0.08)
    for z in (-0.55,0.55): cylinder(c,"Wardrobe_Handle",(7.24,1.45,z),0.035,0.25,ALUMINUM,"X")
    cube(c,"Bathroom_Tile_Zone",(-5.6,0.16,-4.7),(4.0,0.04,2.4),WHITE,0.01)
    cube(c,"Bathroom_Vanity",(-7.1,0.65,-5.3),(0.85,1.3,1.5),WHITE,0.05)
    cube(c,"Bathroom_Mirror",(-7.0,2.0,-5.25),(0.06,1.0,1.2),GLASS,0.02)
    cylinder(c,"Bathroom_Water_Heater",(-4.4,2.35,-5.3),0.45,1.15,WHITE)
    # Radiators, sockets, switches, exposed heating risers and electrical panel.
    for x in (-7.0,-1.0,6.8):
        cube(c,"Apartment_Radiator",(x,0.78,-6.25),(1.45,0.82,0.22),WHITE,0.05)
        for k in range(9): cube(c,"Radiator_Fin",(x-0.62+k*0.155,0.78,-6.40),(0.045,0.7,0.07),ALUMINUM,0.01)
    cube(c,"Apartment_Electrical_Cabinet",(-8.72,1.55,0.0),(0.12,1.5,1.05),STEEL,0.04)
    label(c,"Apartment_Electrical_Label","ЭЛЕКТРОЩИТ",( -8.64,1.62,0.5),0.14,AMBER)
    for z in (-5.2,-2.0,1.4,5.0):
        cylinder(c,"Heating_Riser",(-8.5,1.7,z),0.055,2.9,ALUMINUM)
    for x in (-6.5,0,6.5):
        cube(c,"Ceiling_Light_Housing",(x,3.19,0),(1.1,0.09,0.25),STEEL,0.05)
        cube(c,"Ceiling_Light_Diffuser",(x,3.13,0),(0.9,0.025,0.16),WHITE,0.03)
    label(c,"Shlyuz_Apartment_Number","КОРПУС 07  /  КВАРТИРА 42",(-4.8,2.7,-6.37),0.23,AMBER)

def build_warehouse(c):
    room_shell(c,"Harbor_Warehouse",24,18,6.0,CONCRETE)
    for x in (-10,-5,0,5,10):
        for z in (-7,7):
            cube(c,"Warehouse_Rack_Frame",(x,2.7,z),(0.18,5.4,0.18),AMBER,0.025)
            for y in (1.0,2.8,4.6):
                cube(c,"Warehouse_Rack_Shelf",(x, y,z),(4.3,0.14,1.4),STEEL,0.03)
                cube(c,"Warehouse_Cargo_Crate",(x,y+0.5,z),(1.8,0.9,1.0),WOOD,0.05)
    for x in (-8,0,8):
        cube(c,"Warehouse_Floor_Safety_Marking",(x,0.14,0),(0.16,0.025,14),AMBER,0.0)
    cube(c,"Warehouse_Overhead_Crane_Beam",(0,5.5,0),(22,0.35,0.45),AMBER,0.04)
    cube(c,"Warehouse_Crane_Trolley",(2,5.1,0),(1.6,0.65,1.1),STEEL,0.08)
    cylinder(c,"Warehouse_Hoist_Cable",(2,3.8,0),0.045,2.6,STEEL)
    cube(c,"Warehouse_Pallet_Stack",(-9,0.65,2),(3,1.3,2),WOOD,0.06)
    for x in (-8,8):
        cube(c,"Warehouse_Industrial_Lamp",(x,5.7,0),(2.2,0.18,0.7),WHITE,0.05)

def build_bunker(c):
    room_shell(c,"Bunker_Command",22,16,5.0,STEEL)
    cube(c,"Bunker_Tactical_Table",(0,1.1,0),(7.2,1.1,3.5),STEEL,0.1)
    cube(c,"Bunker_Holographic_Map",(0,1.72,0),(6.0,0.07,2.8),CYAN,0.03)
    for x in (-8,-5,5,8):
        cube(c,"Bunker_Server_Rack",(x,2.0,-5.7),(1.7,4.0,1.0),STEEL,0.08)
        for y in (0.7,1.6,2.5,3.4):
            cube(c,"Bunker_Server_Status",(x,y,-5.15),(0.55,0.09,0.04),CYAN,0.01)
    for x in (-7,7):
        cube(c,"Bunker_Monitor_Console",(x,1.3,5.7),(3.0,2.6,0.6),STEEL,0.06)
        for k in range(3): cube(c,"Bunker_Display",(x-0.7+k*0.7,2.0,5.36),(0.55,0.65,0.04),CYAN,0.015)
    cube(c,"Bunker_Blast_Door",(0,2.5,-7.8),(5.5,4.7,0.35),ALUMINUM,0.12)
    for x in (-2.2,2.2):
        cylinder(c,"Bunker_Door_Locking_Wheel",(x,2.5,-7.55),0.35,0.16,AMBER,"Y")
    label(c,"Bunker_Operations_Sign","COMMAND / OPERATIONS",( -5.0,4.4,-7.65),0.28,AMBER)

def build_cyber_lab(c):
    room_shell(c,"CyberLab_Atrium",22,18,6.0,WHITE)
    for x in (-8,-4,4,8):
        cube(c,"CyberLab_Server_Rack",(x,2.2,-6.7),(2.0,4.4,1.1),STEEL,0.07)
        for y in (0.8,1.7,2.6,3.5):
            cube(c,"CyberLab_Server_LED",(x,y,-6.12),(0.65,0.10,0.035),CYAN,0.01)
    cube(c,"CyberLab_Research_Island",(0,1.0,1.0),(8.0,1.0,3.0),ALUMINUM,0.12)
    cube(c,"CyberLab_Glass_Containment",(0,3.0,1.0),(6.0,3.8,0.18),GLASS,0.05)
    for x in (-9,9):
        cube(c,"CyberLab_Equipment_Pillar",(x,2.6,2),(1.2,5.2,1.2),STEEL,0.08)
        cube(c,"CyberLab_Column_Light",(x,4.9,2),(0.12,2.4,0.12),CYAN,0.03)
    cube(c,"CyberLab_Control_Console",(0,1.2,7.2),(9.0,2.4,0.65),STEEL,0.08)
    for x in (-3,-1,1,3):
        cube(c,"CyberLab_Console_Display",(x,2.0,6.82),(1.2,0.8,0.05),CYAN,0.02)

MODULES = [
    ("shlyuz_apartment_07", build_apartment),
    ("harbor_warehouse_interior", build_warehouse),
    ("bunker_command_interior", build_bunker),
    ("cyber_lab_interior", build_cyber_lab),
]

for module_name, builder in MODULES:
    bpy.ops.object.select_all(action="DESELECT")
    collection = bpy.data.collections.new("BLACK_TIDE_" + module_name)
    bpy.context.scene.collection.children.link(collection)
    builder(collection)
    for obj in collection.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = collection.objects[0]
    output = ROOT / (module_name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    print("BLACK TIDE MODULAR INTERIOR:", output, len(collection.objects), "objects")
    bpy.ops.object.select_all(action="DESELECT")
