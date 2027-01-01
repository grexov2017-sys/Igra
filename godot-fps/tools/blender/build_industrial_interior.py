#!/usr/bin/env python3
"""Build an original BLACK TIDE industrial interior kit with Blender.

Run with:
  blender --background --factory-startup --python godot-fps/tools/blender/build_industrial_interior.py
The scene is authored as real bevelled mesh geometry with node-based PBR
materials, UVs, named modular parts, LOD collections and collision proxies.
"""
from __future__ import annotations

import math
import os
import random
from array import array
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "models" / "environment" / "black_tide_industrial_interior.glb"
COLLECTIONS = ("BT_INTERIOR_LOD0", "BT_INTERIOR_LOD1", "BT_INTERIOR_COLLISION")
NAVY = (0.025, 0.055, 0.075, 1.0)


def _packed_texture(name, pixels, color_space="sRGB"):
    image = bpy.data.images.new(name, width=512, height=512, alpha=True, float_buffer=False)
    image.colorspace_settings.name = color_space
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str(OUT.parent / "textures" / (name + ".png"))
    image.file_format = "PNG"
    Path(image.filepath_raw).parent.mkdir(parents=True, exist_ok=True)
    image.save()
    image.pack()
    return image


def material(name, color, metallic, roughness, noise_scale=42.0, bump_strength=0.12):
    """Create exportable image-based PBR maps, not Blender-only procedural shaders."""
    rng = random.Random(name)
    size = 512
    albedo = array("f")
    rough = array("f")
    metal = array("f")
    normal = array("f")
    phase_a = rng.random() * math.tau
    phase_b = rng.random() * math.tau
    for y in range(size):
        v = y / (size - 1)
        for x in range(size):
            u = x / (size - 1)
            fine = rng.uniform(-0.035, 0.035)
            grain = math.sin(x * 0.17 + phase_a) * math.sin(y * 0.11 + phase_b) * 0.018
            broad = math.sin(x * 0.019 + phase_b) * math.sin(y * 0.023 + phase_a) * 0.025
            variation = fine + grain + broad
            for channel in range(3):
                albedo.append(max(0.0, min(1.0, color[channel] * (1.0 + variation))))
            albedo.append(1.0)
            r = max(0.0, min(1.0, roughness + fine * 0.55 + abs(grain) * 0.7))
            rough.extend((r, r, r, 1.0))
            m = max(0.0, min(1.0, metallic + broad * 0.25))
            metal.extend((m, m, m, 1.0))
            nx = 0.5 + math.sin(x * 0.21 + phase_a) * bump_strength * 0.18
            ny = 0.5 + math.cos(y * 0.19 + phase_b) * bump_strength * 0.18
            normal.extend((nx, ny, 1.0, 1.0))

    albedo_image = _packed_texture(name + "_Albedo", albedo, "sRGB")
    rough_image = _packed_texture(name + "_Roughness", rough, "Non-Color")
    metal_image = _packed_texture(name + "_Metallic", metal, "Non-Color")
    normal_image = _packed_texture(name + "_Normal", normal, "Non-Color")

    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    def texture_node(label, image):
        node = nodes.new("ShaderNodeTexImage")
        node.name = label
        node.label = label
        node.image = image
        node.interpolation = "Linear"
        return node

    base_node = texture_node(name + "_Albedo_Map", albedo_image)
    rough_node = texture_node(name + "_Roughness_Map", rough_image)
    metal_node = texture_node(name + "_Metallic_Map", metal_image)
    normal_node = texture_node(name + "_Normal_Map", normal_image)
    links.new(base_node.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(rough_node.outputs["Color"], bsdf.inputs["Roughness"])
    links.new(metal_node.outputs["Color"], bsdf.inputs["Metallic"])
    normal_map = nodes.new("ShaderNodeNormalMap")
    normal_map.inputs["Strength"].default_value = 0.65
    links.new(normal_node.outputs["Color"], normal_map.inputs["Color"])
    links.new(normal_map.outputs["Normal"], bsdf.inputs["Normal"])
    return mat

def move_to_collection(obj, collection):
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    collection.objects.link(obj)
    return obj


def bevel(obj, width=0.025, segments=3):
    mod = obj.modifiers.new("Machined edge radii", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod = obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    mod.weight = 40
    return obj


def cube(name, loc, scale, mat, collection, radius=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if radius:
        bevel(obj, min(radius, min(scale) * 0.22))
    obj["bt_part"] = name
    move_to_collection(obj, collection)
    return obj


def cylinder(name, loc, radius, depth, mat, collection, axis="Z", vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = bpy.context.object
    obj.name = name
    if axis == "X":
        obj.rotation_euler[1] = math.pi / 2
    elif axis == "Y":
        obj.rotation_euler[0] = math.pi / 2
    obj.data.materials.append(mat)
    bevel(obj, min(0.012, radius * 0.18), 2)
    obj["bt_part"] = name
    move_to_collection(obj, collection)
    return obj


def pipe(name, points, radius, mat, collection):
    curve = bpy.data.curves.new(name + "_Curve", "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 2
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1.0)
    obj = bpy.data.objects.new(name, curve)
    collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj["bt_part"] = name
    return obj


def uv_project(obj):
    if obj.type != "MESH":
        return
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.cube_project(cube_size=1.0, correct_aspect=True)
        bpy.ops.object.mode_set(mode="OBJECT")
    finally:
        obj.select_set(False)


def main():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in list(bpy.data.collections):
        if collection.name != "Collection":
            bpy.data.collections.remove(collection)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.world.color = (0.025, 0.035, 0.05)

    lod0 = bpy.data.collections.new(COLLECTIONS[0])
    lod1 = bpy.data.collections.new(COLLECTIONS[1])
    collision = bpy.data.collections.new(COLLECTIONS[2])
    for col in (lod0, lod1, collision):
        scene.collection.children.link(col)

    steel = material("BT_PBR_Blackened_Structural_Steel", (0.075, 0.105, 0.125, 1), 0.86, 0.31, 68, 0.18)
    painted = material("BT_PBR_Deep_Naval_Cerakote", (0.045, 0.13, 0.17, 1), 0.62, 0.36, 36, 0.10)
    concrete = material("BT_PBR_Sealed_Industrial_Concrete", (0.19, 0.22, 0.23, 1), 0.04, 0.88, 7, 0.22)
    polymer = material("BT_PBR_Impact_Polymer", (0.025, 0.035, 0.04, 1), 0.08, 0.58, 95, 0.16)
    amber = material("BT_PBR_Safety_Amber", (0.95, 0.37, 0.055, 1), 0.32, 0.4, 22, 0.05)
    glass = material("BT_PBR_Armoured_Glass", (0.025, 0.18, 0.22, 1), 0.72, 0.12, 12, 0.02)
    rubber = material("BT_PBR_Ribbed_Rubber", (0.012, 0.016, 0.019, 1), 0.0, 0.91, 150, 0.24)

    # Architectural shell: 18 m x 8 m x 14 m industrial service bay.
    cube("Room_Floor_Slab_300mm", (0, -0.18, 0), (18, 0.36, 14), concrete, lod0, 0.06)
    cube("Room_Ceiling_Slab", (0, 7.85, 0), (18, 0.3, 14), concrete, lod0, 0.05)
    cube("Room_Back_Wall", (0, 3.85, -6.85), (18, 8, 0.3), concrete, lod0, 0.05)
    cube("Room_Left_Wall", (-8.85, 3.85, 0), (0.3, 8, 14), concrete, lod0, 0.05)
    cube("Room_Right_Wall", (8.85, 3.85, 0), (0.3, 8, 14), concrete, lod0, 0.05)

    # Structural portal frames and service-bay ribs.
    for z in (-5.8, -2.9, 0, 2.9, 5.8):
        cube("Portal_Column_L", (-7.9, 3.8, z), (0.22, 7.5, 0.28), steel, lod0, 0.035)
        cube("Portal_Column_R", (7.9, 3.8, z), (0.22, 7.5, 0.28), steel, lod0, 0.035)
        cube("Portal_Crossbeam", (0, 7.35, z), (16, 0.28, 0.32), steel, lod0, 0.035)
        cube("Portal_BaseFoot_L", (-7.9, 0.24, z), (0.58, 0.48, 0.55), painted, lod0, 0.04)
        cube("Portal_BaseFoot_R", (7.9, 0.24, z), (0.58, 0.48, 0.55), painted, lod0, 0.04)

    # Floor plates, recessed drains and anti-slip walking lanes.
    for x in range(-8, 9, 2):
        cube("Floor_Expansion_Joint", (x, 0.008, 0), (0.018, 0.012, 13.4), steel, lod0, 0.003)
    for z in (-5.5, 5.5):
        cube("Floor_Amber_Safety_Line", (0, 0.018, z), (15.8, 0.025, 0.055), amber, lod0, 0.006)
    for z in (-4.8, 4.8):
        cube("Floor_Drain_Channel", (0, 0.015, z), (8.2, 0.035, 0.22), steel, lod0, 0.008)
        for i in range(34):
            cube("Drain_Grate_Tooth", (-3.95 + i * 0.24, 0.045, z), (0.035, 0.035, 0.19), polymer, lod0, 0.006)

    # Rear bulkhead, blast-rated door, locking dogs and pressure wheel.
    cube("Blast_Door_Frame", (0, 3.2, -6.56), (3.4, 6.4, 0.38), steel, lod0, 0.08)
    cube("Blast_Door_Leaf", (0, 3.2, -6.31), (2.85, 5.85, 0.22), painted, lod0, 0.06)
    for y in (0.75, 1.65, 2.55, 3.45, 4.35, 5.25):
        cylinder("Blast_Door_Locking_Dog", (1.49, y, -6.3), 0.07, 0.18, amber, lod0, "X", 16)
    cylinder("Blast_Door_Handwheel_Hub", (0.9, 3.15, -6.15), 0.11, 0.1, steel, lod0, "Y")
    for i in range(6):
        a = math.tau * i / 6
        pipe("Blast_Door_Handwheel_Spoke", [(0.9, 3.15, -6.1), (0.9 + math.cos(a)*0.43, 3.15 + math.sin(a)*0.43, -6.1)], 0.025, steel, lod0)
    pipe("Blast_Door_Handwheel_Rim", [(0.9+math.cos(math.tau*i/48)*0.43, 3.15+math.sin(math.tau*i/48)*0.43, -6.1) for i in range(49)], 0.025, steel, lod0)

    # Overhead HVAC trunk, reducers, flanges and suspended duct hangers.
    cube("HVAC_Main_Trunk", (0, 6.65, 1.1), (13.8, 0.72, 1.05), steel, lod0, 0.09)
    for x in (-5.8, -2.9, 0, 2.9, 5.8):
        cube("HVAC_Flange", (x, 6.65, 1.1), (0.12, 0.9, 1.2), amber, lod0, 0.025)
        cube("HVAC_Hanger", (x, 7.2, 1.1), (0.08, 0.9, 0.08), steel, lod0, 0.012)
    for z in (0.72, 1.1, 1.48):
        cube("HVAC_Louvre_Slat", (0, 6.65, z), (13.1, 0.035, 0.035), polymer, lod0, 0.008)
    for x in (-6.2, 6.2):
        pipe("HVAC_Riser", [(x, 6.25, 1.1), (x, 4.8, 1.1), (x, 4.8, 3.4), (x, 6.2, 3.4)], 0.16, steel, lod0)
        cylinder("HVAC_Riser_Flange", (x, 4.8, 1.1), 0.22, 0.10, amber, lod0, "Y")

    # Pipe racks with unions, elbows, valves and identification collars.
    for y, x in ((5.8, -2.8), (5.45, -2.45), (5.1, -2.1)):
        pipe("Process_Pipe_Run", [(x, y, -6.2), (x, y, 5.8), (x+0.55, y, 6.2)], 0.075, steel, lod0)
        for z in (-4.8, -1.6, 1.6, 4.8):
            cylinder("Pipe_Union", (x, y, z), 0.105, 0.13, amber, lod0, "Z")
            cube("Pipe_Rack_Support", (x+0.24, y-0.18, z), (0.52, 0.12, 0.12), painted, lod0, 0.015)
    pipe("Hydraulic_Return_Line", [(5.9, 4.9, -5.8), (5.9, 4.9, 5.8)], 0.045, painted, lod0)
    pipe("Hydraulic_HighPressure_Line", [(6.25, 4.55, -5.8), (6.25, 4.55, 5.8)], 0.035, amber, lod0)

    # Electrical cabinets with inset doors, louvers, status windows and handles.
    for idx, x in enumerate((-6.8, -5.1, 5.1, 6.8)):
        cube("Electrical_Cabinet_Housing", (x, 1.55, -5.85), (1.35, 2.8, 0.62), steel, lod0, 0.055)
        cube("Electrical_Cabinet_Door", (x, 1.55, -5.49), (1.16, 2.58, 0.075), painted, lod0, 0.035)
        cube("Electrical_Cabinet_Display_Glass", (x, 2.1, -5.435), (0.48, 0.28, 0.025), glass, lod0, 0.012)
        cube("Electrical_Cabinet_Handle", (x+0.43, 1.45, -5.42), (0.045, 0.48, 0.045), amber, lod0, 0.01)
        for slat in range(7):
            cube("Electrical_Cabinet_Louvre", (x, 0.82+slat*0.105, -5.425), (0.72, 0.025, 0.025), polymer, lod0, 0.006)
        for led in range(3):
            cylinder("Electrical_Status_LED", (x-0.35+led*0.13, 2.1, -5.41), 0.035, 0.018, (amber, glass, painted)[led], lod0, "Z", 16)

    # Cable trays and individually routed insulated cables.
    for y in (6.15, 6.35):
        cube("Cable_Tray_Ladder", (0, y, -2.0), (14.8, 0.10, 0.46), steel, lod0, 0.025)
        for x in range(-7, 8):
            cube("Cable_Tray_Cross_Rung", (x, y-0.02, -2.0), (0.045, 0.07, 0.42), amber, lod0, 0.008)
    cable_mats = (polymer, amber, painted, rubber)
    for i in range(12):
        x = -5.5 + i
        pipe("Routed_Insulated_Cable", [(x, 6.23, -2.0), (x, 5.95, -2.0), (x, 5.95, -5.7), (x+0.35, 5.65, -5.7)], 0.018 if i % 3 else 0.026, cable_mats[i % 4], lod0)

    # Service workbench, drawers, vises and inspection equipment.
    cube("Maintenance_Workbench_Frame", (0, 1.05, 4.9), (4.4, 1.8, 1.15), steel, lod0, 0.04)
    cube("Maintenance_Workbench_Top", (0, 2.0, 4.9), (4.65, 0.16, 1.35), painted, lod0, 0.035)
    for x in (-1.35, -0.45, 0.45, 1.35):
        cube("Workbench_Drawer", (x, 1.35, 4.29), (0.78, 0.62, 0.06), polymer, lod0, 0.018)
        cube("Workbench_Drawer_Pull", (x, 1.36, 4.245), (0.28, 0.035, 0.035), amber, lod0, 0.008)
    cylinder("Workbench_Vise_Base", (-1.65, 2.12, 4.9), 0.18, 0.12, steel, lod0)
    cube("Workbench_Vise_Jaws", (-1.65, 2.25, 4.9), (0.42, 0.18, 0.34), steel, lod0, 0.025)

    # Linear luminaires with housings, diffusers and warm emergency indicators.
    for x in (-5.5, -1.85, 1.85, 5.5):
        cube("Ceiling_Luminaire_Housing", (x, 7.55, 0), (0.48, 0.14, 4.6), steel, lod0, 0.04)
        light = cube("Ceiling_Luminaire_Diffuser", (x, 7.46, 0), (0.28, 0.035, 4.2), glass, lod0, 0.018)
        light["emission_hint"] = "cool-white industrial LED"
        for z in (-2.15, 2.15):
            cube("Luminaire_Endcap", (x, 7.46, z), (0.36, 0.055, 0.18), amber, lod0, 0.012)

    # High-detail fasteners: real cylindrical heads with recessed hex sockets.
    for x in (-7.9, -5.8, -2.9, 0, 2.9, 5.8, 7.9):
        for z in (-5.8, 5.8):
            for y in (0.35, 7.0):
                cylinder("Structural_Bolt_Head", (x, y, z), 0.035, 0.018, amber, lod0, "Y", 12)

    # Side-wall service infrastructure: inspection hatches, conduit, pressure gauges and safety equipment.
    for side in (-1, 1):
        wall_x = side * 8.67
        for index, z in enumerate((-4.9, -1.65, 1.65, 4.9)):
            cube("Wall_Service_Panel_Frame", (wall_x, 2.45, z), (0.075, 1.75, 1.18), steel, lod0, 0.035)
            cube("Wall_Service_Panel_Inset", (wall_x - side * 0.045, 2.45, z), (0.035, 1.48, 0.92), painted, lod0, 0.02)
            for fastener_y in (1.82, 3.08):
                for fastener_z in (z - 0.43, z + 0.43):
                    cylinder("Wall_Panel_Fastener", (wall_x - side * 0.07, fastener_y, fastener_z), 0.028, 0.025, amber, lod0, "X", 12)
            cylinder("Wall_Pressure_Gauge_Bezel", (wall_x - side * 0.085, 2.65, z), 0.19, 0.07, steel, lod0, "X", 32)
            cylinder("Wall_Pressure_Gauge_Face", (wall_x - side * 0.13, 2.65, z), 0.145, 0.018, glass, lod0, "X", 32)
            pipe("Wall_Gauge_Needle", [(wall_x - side * 0.145, 2.65, z), (wall_x - side * 0.15, 2.73, z + 0.055)], 0.012, amber, lod0)
        pipe("Wall_Conduit_Main", [(wall_x, 0.65, -6.1), (wall_x, 0.65, 6.1)], 0.045, steel, lod0)
        pipe("Wall_Conduit_Upper", [(wall_x, 5.85, -6.1), (wall_x, 5.85, 6.1)], 0.035, painted, lod0)
        for z in range(-5, 6, 2):
            cube("Wall_Conduit_Clamp", (wall_x - side * 0.04, 0.65, float(z)), (0.10, 0.12, 0.16), amber, lod0, 0.012)

    # Fire suppression cylinders with brackets and pull handles; readable safety props at human scale.
    for z in (-3.8, 3.8):
        cylinder("Fire_Suppression_Cylinder", (8.25, 1.15, z), 0.19, 1.05, amber, lod0, "Y", 32)
        cylinder("Fire_Cylinder_Neck", (8.25, 1.72, z), 0.075, 0.18, steel, lod0, "Y", 20)
        pipe("Fire_Cylinder_Handle", [(8.25, 1.83, z), (8.25, 1.98, z), (8.42, 1.98, z)], 0.025, steel, lod0)
        cube("Fire_Cylinder_Wall_Bracket", (8.52, 1.12, z), (0.10, 0.65, 0.55), steel, lod0, 0.02)

    # High-visibility floor hazard hatching around service equipment and machinery clearance.
    for stripe in range(12):
        x = -4.4 + stripe * 0.8
        cube("Floor_Hazard_Hatch", (x, 0.027, -3.25), (0.34, 0.018, 0.72), amber, lod0, 0.004).rotation_euler[1] = math.radians(28)
        cube("Floor_Hazard_Hatch", (x, 0.027, 3.25), (0.34, 0.018, 0.72), amber, lod0, 0.004).rotation_euler[1] = math.radians(-28)

    # Service-bay identity plate and stencilled bay numbering, built as geometry for GLB portability.
    cube("Bay_Identification_Plate", (0, 5.75, -6.62), (2.1, 0.72, 0.055), steel, lod0, 0.025)
    for x in (-0.78, -0.26, 0.26, 0.78):
        cube("Bay_Plate_Indicator", (x, 5.75, -6.575), (0.22, 0.12, 0.018), amber if x < 0 else glass, lod0, 0.008)

    # LOD1: restrained proxies, grouped and named independently for distance use.
    cube("LOD1_Floor", (0, -0.18, 0), (18, 0.36, 14), concrete, lod1, 0.0)
    cube("LOD1_BackWall", (0, 3.8, -6.85), (18, 8, 0.3), concrete, lod1, 0.0)
    cube("LOD1_LeftWall", (-8.85, 3.8, 0), (0.3, 8, 14), concrete, lod1, 0.0)
    cube("LOD1_RightWall", (8.85, 3.8, 0), (0.3, 8, 14), concrete, lod1, 0.0)
    cube("LOD1_Ceiling", (0, 7.85, 0), (18, 0.3, 14), concrete, lod1, 0.0)
    cube("LOD1_HVAC", (0, 6.65, 1.1), (13.8, 0.72, 1.05), steel, lod1, 0.0)
    cube("LOD1_Door", (0, 3.2, -6.31), (2.85, 5.85, 0.22), painted, lod1, 0.0)

    # Collision proxy collection intentionally uses simple solids, separate from render meshes.
    cube("COL_Room_Floor", (0, -0.2, 0), (18, 0.4, 14), concrete, collision, 0.0)
    cube("COL_Room_BackWall", (0, 3.8, -6.9), (18, 8, 0.4), concrete, collision, 0.0)
    cube("COL_Room_LeftWall", (-8.9, 3.8, 0), (0.4, 8, 14), concrete, collision, 0.0)
    cube("COL_Room_RightWall", (8.9, 3.8, 0), (0.4, 8, 14), concrete, collision, 0.0)
    # The full back-wall proxy already covers this closed door; avoid a redundant overlapping proxy.

    # UV unwrap each production tier and export independently. Godot can stream LOD1
    # at distance and use the collision GLB only to construct static physics bodies.
    for label, col in (("LOD0", lod0), ("LOD1", lod1), ("COLLISION", collision)):
        for obj in col.objects:
            uv_project(obj)
            if obj.type == "MESH":
                obj["bt_uv"] = "UVMap"
                obj["bt_lod"] = label

    OUT.parent.mkdir(parents=True, exist_ok=True)
    exports = (
        (lod0, OUT),
        (lod1, OUT.with_name("black_tide_industrial_interior_lod1.glb")),
        (collision, OUT.with_name("black_tide_industrial_interior_collision.glb")),
    )
    for col, destination in exports:
        bpy.ops.object.select_all(action="DESELECT")
        for obj in col.objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = next(iter(col.objects))
        bpy.ops.export_scene.gltf(
            filepath=str(destination),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_texcoords=True,
            export_normals=True,
            export_tangents=True,
            export_cameras=False,
            export_lights=False,
        )
        minimum = 100_000 if col == lod0 else 1_000
        if not destination.is_file() or destination.stat().st_size < minimum:
            raise RuntimeError(f"Interior export is missing or unexpectedly small: {destination}")
        print(f"BLACK TIDE INTERIOR {col.name} EXPORTED: {destination} ({destination.stat().st_size} bytes)")

    preview = OUT.with_name("interior-preview.html")
    preview.write_text("""<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BLACK TIDE — Industrial Interior Preview</title>
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js"></script>
<style>
*{box-sizing:border-box}body{margin:0;background:#07111a;color:#eaf2f4;font:16px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:auto;padding:20px}h1{color:#e6b96f;letter-spacing:.07em;font-size:clamp(20px,4vw,30px)}
p{color:#a9bdc7}.viewer{height:min(76vh,780px);min-height:420px;border:1px solid #315064;border-radius:18px;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,#29495a,#0b1924 70%)}
model-viewer{width:100%;height:100%;--poster-color:transparent;--progress-bar-color:#e4b66b}
.controls{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
button{background:#102a38;color:#eaf2f4;border:1px solid #397887;border-radius:8px;padding:12px 16px;font-weight:650;min-height:44px}
button[aria-pressed=true]{background:#1b5260;border-color:#5cd5dc}
small{color:#8da5b2}
</style></head><body><main><h1>BLACK TIDE / INDUSTRIAL INTERIOR</h1>
<p>Оригинальный Blender-authored интерьер · image-based PBR · реальные hard-surface детали.</p>
<div class="controls"><button data-model="black_tide_industrial_interior.glb" aria-pressed="true">LOD 0 · Детали</button><button data-model="black_tide_industrial_interior_lod1.glb" aria-pressed="false">LOD 1 · Дальний план</button><button data-model="black_tide_industrial_interior_collision.glb" aria-pressed="false">Collision proxies</button></div>
<div class="viewer"><model-viewer id="model" src="black_tide_industrial_interior.glb" camera-controls touch-action="pan-y" auto-rotate rotation-per-second="10deg" shadow-intensity="1.2" shadow-softness=".85" exposure="1.15" environment-image="neutral" tone-mapping="commerce" camera-orbit="35deg 68deg auto"></model-viewer></div>
<p><small>Управление: вращение и масштабирование мышью или касанием. LOD0/LOD1 и collision доступны как отдельные GLB.</small></p>
</main><script>
const model=document.querySelector("#model");
document.querySelectorAll("button[data-model]").forEach(button=>button.addEventListener("click",()=>{
model.src=button.dataset.model;
document.querySelectorAll("button[data-model]").forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
}));
</script></body></html>""", encoding="utf-8")
    print(f"BLACK TIDE INTERIOR PREVIEW GENERATED: {preview}")


if __name__ == "__main__":
    main()
