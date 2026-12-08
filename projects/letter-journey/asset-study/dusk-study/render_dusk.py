"""Rebuild the riverside shot around the house and envelope in asset-study.blend."""

import math
import os
import random
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(ROOT.parent / "asset-study.blend"))
scene = bpy.context.scene
rng = random.Random(78)
house = next(obj for obj in scene.objects if obj.name.startswith("CC0 Mint house"))
tree = next(obj for obj in scene.objects if obj.name.startswith("CC0 Mint tree"))
letter_prefixes = (
    "curved handmade", "lifted flap", "subtle fold", "aged rectangular",
    "stamp border", "stamp emblem",
)
for obj in tuple(scene.objects):
    if obj not in (house, tree) and not obj.name.startswith(letter_prefixes):
        bpy.data.objects.remove(obj, do_unlink=True)


def mesh(name, vertices, faces, material):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(material)
    return obj


def material(name, color, roughness, bump=0, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if bump:
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 11
        detail = nt.nodes.new("ShaderNodeBump")
        detail.inputs["Strength"].default_value = .27
        detail.inputs["Distance"].default_value = bump
        nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], detail.inputs["Height"])
        nt.links.new(detail.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def box(name, location, dimensions, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Rounded stone corners", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def copy_asset(source, name, position, scale, yaw, base_scale):
    obj = source.copy()
    obj.name = name
    obj.location = position
    obj.scale = base_scale * scale
    obj.rotation_euler.z += yaw
    scene.collection.objects.link(obj)
    return obj


base_house_scale = house.scale.copy()
base_tree_scale = tree.scale.copy()
house.location = (6.1, 4.7, 2.97)
house.rotation_euler.z += math.radians(-25)
for i, (x, y, s, yaw) in enumerate([
    (7.1, 11.4, .78, -10), (7.2, 17.8, 1.06, 14), (8.2, 24.5, .83, 6),
    (7.6, 30.2, 1.13, -12), (-6.9, 20, .72, -4), (-7.3, 27.5, .85, 12),
    (-8.3, 34, .85, 0), (9.5, 39, 1.0, 9),
]):
    copy_asset(house, f"Town silhouette {i + 1}", (x, y, 2.8 * s + .18), s,
               math.radians(yaw), base_house_scale)

tree.location = (-6.9, 6.2, 2.9)
tree.scale *= .96
for i, (x, y, s) in enumerate([(-6.3, 12, .68), (9.1, 14.5, .48), (-6.8, 25, .76), (9.5, 32, .58)]):
    copy_asset(tree, f"Bank tree {i + 1}", (x, y, 2.77 * s + .18), s, i * .9, base_tree_scale)

stone = [material(f"Quay limestone {i}", tuple(c * f for c in (.32, .25, .19)), .79, .035)
         for i, f in enumerate((.76, .91, 1.02, 1.17, 1.29))]
walk = material("Weathered flagstone", (.24, .18, .145), .86, .028)
soil = material("Cool riverbank earth", (.105, .12, .11), .91, .045)
water = material("Slate teal river", (.032, .100, .116), .27)
nt = water.node_tree
bsdf = nt.nodes.get("Principled BSDF")
bsdf.inputs["IOR"].default_value = 1.333
bsdf.inputs["Coat Weight"].default_value = .28
bsdf.inputs["Coat Roughness"].default_value = .19
texco = nt.nodes.new("ShaderNodeTexCoord")
stretch = nt.nodes.new("ShaderNodeVectorMath")
stretch.operation = "MULTIPLY"
stretch.inputs[1].default_value = (.60, 3.6, 1)
nt.links.new(texco.outputs["Object"], stretch.inputs[0])
noise = nt.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 1.9
noise.inputs["Detail"].default_value = 2.2
nt.links.new(stretch.outputs["Vector"], noise.inputs["Vector"])
bump = nt.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = .28
bump.inputs["Distance"].default_value = .034
nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def height(x, y):
    return (.018 * math.sin(y * 3.7 + x * .55 + .5 * math.sin(x * .63)) +
            .012 * math.sin(y * 7.8 - x * .93) + .012 * math.sin(y * 1.32 + x * 1.4))


nx, ny = 96, 368
vertices = []
for j in range(ny + 1):
    y = -26 + j * 94 / ny
    for i in range(nx + 1):
        x = -10 + 20 * i / nx
        vertices.append((x, y, height(x, y)))
faces = [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i)
         for j in range(ny) for i in range(nx)]
river = mesh("River waves", vertices, faces, water)
river.data.polygons.foreach_set("use_smooth", [True] * len(faces))


def shore(y, side):
    return side * (4.65 + .28 * math.sin(y * .19 + side) + .012 * y)


for side in (-1, 1):
    verts = []
    for j in range(72):
        y = -21 + j * 1.17
        verts.extend([(shore(y, side), y, .14), (side * 27, y, .14)])
    ground_faces = [(i*2, i*2+1, i*2+3, i*2+2) for i in range(71)]
    if side < 0:
        ground_faces = [face[::-1] for face in ground_faces]
    mesh("Riverbank", verts, ground_faces, soil)
    for j in range(52):
        y = -14 + j * 1.04
        x = shore(y, side)
        block = box("Quay masonry", (x + .10 * side, y, -.035),
                    (.48, 1.02, .57), rng.choice(stone), .037)
        block.rotation_euler.z = -math.atan((shore(y+.15, side) - shore(y-.15, side)) / .3)
        box("Quay cap", (x + .10 * side, y, .268), (.59, 1.024, .13),
            rng.choice(stone), .026)
        x_path = x + side * .87
        box("Towpath flag", (x_path, y, .162), (1.22, 1.02, .08), walk, .025)


def bridge_course(y, inner_x, inner_z, outer_x, outer_z, mat, width, start, end):
    verts = []
    for depth in (-width / 2, width / 2):
        for rx, rz in ((inner_x, inner_z), (outer_x, outer_z)):
            for i in range(5):
                a = start + (end - start) * i / 4
                verts.append((rx * math.cos(a), y + depth, -.26 + rz * math.sin(a)))
    faces = []
    for k in range(4):
        faces.extend([(k,k+1,k+6,k+5), (k+10,k+15,k+16,k+11),
                      (k,k+10,k+11,k+1), (k+5,k+6,k+16,k+15)])
    faces.extend([(0,5,15,10),(4,14,19,9)])
    obj = mesh("Bridge cut masonry", verts, faces, mat)
    mod = obj.modifiers.new("Rounded joints", "BEVEL")
    mod.width = .023
    mod.segments = 2
    return obj


for i in range(27):
    a = math.pi * i / 27
    b = math.pi * (i + 1) / 27
    for args in [(3.86, 2.25, 4.23, 2.64, 2.1), (4.23, 2.64, 4.43, 2.88, 2.24)]:
        ix, iz, ox, oz, width = args
        bridge_course(18.5, ix, iz, ox, oz, rng.choice(stone), width, a + .003, b - .003)
    bridge_course(17.47, 4.43, 2.88, 4.63, 3.29, rng.choice(stone), .30, a, b)
    bridge_course(19.53, 4.43, 2.88, 4.63, 3.29, rng.choice(stone), .30, a, b)
for side in (-1, 1):
    for i in range(8):
        x = side * (3.75 + i * .24)
        box("Bridge abutment", (x, 18.5, -.17 + .31 * (8-i)/8),
            (.25, 2.17, .55), rng.choice(stone), .028)

# Background landforms have different silhouettes and receive the same sky as the town.
for index, (y, center, peak, col) in enumerate([
    (58, -29, 7.4, (.29, .26, .33)), (52, 20, 9.3, (.21, .21, .31)),
    (44, -21, 4.1, (.17, .19, .22)),
]):
    mat = material(f"Hills {index + 1}", col, 1)
    ridge = []
    for j in range(58):
        x = -72 + j * 2.55
        z = .6 + peak * math.exp(-((x-center)/22)**2) + math.sin(x*.26+index)*.43 + math.sin(x*.69)*.24
        z += .67 * math.sin(x*.13 + index) + .22 * math.sin(x*.45)
        ridge.extend([(x, y, -.20), (x, y + .4*math.sin(j), z)])
    hill = mesh("Layered horizon", ridge, [(i*2,i*2+2,i*2+3,i*2+1) for i in range(57)], mat)
    hill.visible_shadow = False

# Low warm sun and cool sky share one direction with the disk and its reflection.
sun_dir = Vector((-.105, .967, .16)).normalized()
world = bpy.data.worlds.new("Riverside sky and fill")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()


def node(kind):
    return nt.nodes.new(kind)


def connect(out, inp):
    nt.links.new(out, inp)


def calc(op, a, b):
    n = node("ShaderNodeMath")
    n.operation = op
    for i, value in enumerate((a, b)):
        if isinstance(value, (float, int)):
            n.inputs[i].default_value = value
        else:
            connect(value, n.inputs[i])
    return n.outputs[0]


def ramp(source, stops):
    n = node("ShaderNodeValToRGB")
    elements = n.color_ramp.elements
    for i, (pos, color) in enumerate(stops):
        e = elements[i] if i < 2 else elements.new(pos)
        e.position = pos
        e.color = (*color, 1)
    n.color_ramp.interpolation = "EASE"
    connect(source, n.inputs[0])
    return n.outputs[0]


# Blender's incoming World normal points along the incident ray.
world_direction = node("ShaderNodeVectorMath")
world_direction.operation = "SCALE"
world_direction.inputs["Scale"].default_value = -1
connect(node("ShaderNodeTexCoord").outputs["Normal"], world_direction.inputs[0])
ray = world_direction.outputs[0]
direction = node("ShaderNodeSeparateXYZ")
connect(ray, direction.inputs[0])
elev = direction.outputs["Z"]
dot = node("ShaderNodeVectorMath")
dot.operation = "DOT_PRODUCT"
connect(ray, dot.inputs[0])
dot.inputs[1].default_value = sun_dir
towards_sun = dot.outputs["Value"]
altitude = calc("ADD", calc("MULTIPLY", elev, 2.35), .26)
gradient = ramp(altitude, [(0, (.16,.22,.32)), (.26, (.67,.39,.32)),
                           (.56, (.31,.31,.49)), (1, (.115,.18,.35))])
horizon_heat = calc("POWER", calc("MAXIMUM", towards_sun, 0), 20)
halo = node("ShaderNodeMixRGB")
halo.blend_type = "ADD"
connect(horizon_heat, halo.inputs[0])
connect(gradient, halo.inputs[1])
halo.inputs[2].default_value = (1.12,.34,.075,1)
disk = calc("GREATER_THAN", towards_sun, .99993)
sky = node("ShaderNodeMixRGB")
sky.blend_type = "ADD"
connect(disk, sky.inputs[0])
connect(halo.outputs[0], sky.inputs[1])
sky.inputs[2].default_value = (8.0, 3.8, 1.45, 1)
# Keep the bright sky visible to the lens and water. A cooler, weaker sky fills diffuse shadows.
fill = node("ShaderNodeBackground")
fill.inputs[0].default_value = (.21,.30,.48,1)
fill.inputs[1].default_value = .46
vista = node("ShaderNodeBackground")
connect(sky.outputs[0], vista.inputs[0])
lightpath = node("ShaderNodeLightPath")
which = calc("MAXIMUM", lightpath.outputs["Is Camera Ray"], lightpath.outputs["Is Glossy Ray"])
mix = node("ShaderNodeMixShader")
connect(which, mix.inputs[0])
connect(fill.outputs[0], mix.inputs[1])
connect(vista.outputs[0], mix.inputs[2])
connect(mix.outputs[0], node("ShaderNodeOutputWorld").inputs[0])


def lamp(name, kind, location, color, energy, target=None, size=1):
    light = bpy.data.lights.new(name, kind)
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = location
    light.color = color
    light.energy = energy
    if kind == "AREA":
        light.shape = "DISK"
        light.size = size
    if kind == "POINT":
        light.shadow_soft_size = size
    if target is not None:
        obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


key = lamp("Low golden sun", "SUN", sun_dir * 30, (1,.57,.30), 3.1, (0,0,0))
key.data.angle = math.radians(2.6)
lamp("Cool water and sky bounce", "AREA", (1.7,-4.4,5.5), (.59,.74,1), 220, (0,-.5,1.2), 7.5)
lamp("Letter edge bounce", "AREA", (-4.6,.9,4.15), (1,.58,.27), 850, (-.4,-1.2,1.7), 2.8)
lamp("Soft reflected light on the letter", "AREA", (-3,-5.5,1.9), (1,.82,.62), 74, (-.25,-1.3,2), 3)

iron = material("Quay lantern iron", (.061,.041,.030), .58)
glass = material("Lantern warm glass", (.87,.43,.15), .27)
g = glass.node_tree.nodes.get("Principled BSDF")
g.inputs["Emission Color"].default_value = (1,.39,.085,1)
g.inputs["Emission Strength"].default_value = 4.7
for y in (2.8, 9.0, 14.6, 22.5, 29.2):
    x = shore(y, 1) + .45
    box("Lantern post", (x,y,.97), (.073,.073,1.63), iron, .015)
    box("Lantern glazing", (x,y,1.96), (.24,.22,.32), glass, .015)
    for z in (1.78, 2.14):
        box("Lantern caps", (x,y,z), (.31,.29,.065), iron, .019)
    for dx in (-.114,.114):
        for dy in (-.103,.103):
            box("Lantern frame", (x+dx,y+dy,1.96), (.024,.024,.39), iron, .008)
    lamp("Warm lamplight on the quay", "POINT", (x-.11,y,1.94), (1,.46,.16), 43, size=.17)

haze = bpy.data.materials.new("Thin cool river haze")
haze.use_nodes = True
nt = haze.node_tree
nt.nodes.remove(nt.nodes.get("Principled BSDF"))
volume = nt.nodes.new("ShaderNodeVolumeScatter")
volume.inputs["Color"].default_value = (.69,.78,.91,1)
volume.inputs["Density"].default_value = .0052
volume.inputs["Anisotropy"].default_value = .32
nt.links.new(volume.outputs[0], nt.nodes.get("Material Output").inputs["Volume"])
box("River atmosphere", (0, 24, 8), (92, 83, 26), haze)

camera_data = bpy.data.cameras.new("Riverside shot")
camera = bpy.data.objects.new("Riverside shot", camera_data)
scene.collection.objects.link(camera)
camera.location = (-2.0,-11.4,2.36)
camera.rotation_euler = (Vector((.95,9.3,2.23)) - camera.location).to_track_quat("-Z", "Y").to_euler()
camera_data.lens = 38
camera_data.dof.use_dof = True
camera_data.dof.focus_distance = (Vector((-.25,-1.3,2.0)) - camera.location).length
camera_data.dof.aperture_fstop = 5.6
scene.camera = camera

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 20 if os.getenv("DUSK_DRAFT") else 64
scene.cycles.use_denoising = True
scene.cycles.volume_bounces = 1
scene.render.resolution_x = 1440
scene.render.resolution_y = 810
scene.render.resolution_percentage = 60 if os.getenv("DUSK_DRAFT") else 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = .45
scene.render.filepath = str(ROOT / ("draft.png" if os.getenv("DUSK_DRAFT") else "dusk.png"))
if not os.getenv("DUSK_DRAFT"):
    bpy.ops.file.pack_all()
    scene.render.filepath = "//dusk.png"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "dusk.blend"))
bpy.ops.render.render(write_still=True)
