"""Model low, irregular paper swells under the existing riverside lighting."""

from dataclasses import dataclass
from math import cos, exp, pi, sin
from random import Random

import bpy


@dataclass(frozen=True)
class Crest:
    """A short swell following a curved path across the river."""

    x: float
    y: float
    half_width: float
    lean: float
    bow: float
    phase: float
    height: float
    peak_width: float

    def path(self, u):
        return (self.y + self.lean * u + self.bow * u * u
                + 0.035 * sin(5 * u + self.phase))

    def taper(self, u):
        return (1 - u * u) ** 1.3

    def sample(self, x, y):
        u = (x - self.x) / self.half_width
        if abs(u) >= 1:
            return 0.0, 0.0
        distance = (y - self.path(u)) / self.peak_width
        if abs(distance) > 4:
            return 0.0, 0.0
        # Integrate the curl into the water surface so the crest has no detached underside.
        width = 1.54 if distance > 0 else .49
        swell = exp(-((distance / width) ** 2))
        wake = .13 * exp(-(((distance - 1.83) / .89) ** 2))
        taper = self.taper(u)
        exposed = exp(-(((distance + .02) / .16) ** 2))
        wear = .63 + .23 * sin(17 * u + self.phase) + .14 * cos(33 * u)
        return self.height * taper * (swell - wake), exposed * taper * wear


def wave_crests():
    rng = Random(621)
    crests = []
    y = -6.4
    while y < 19:
        x = rng.uniform(-5.5, -4.15)
        while x < 5:
            half_width = rng.uniform(.86, 2.15)
            crests.append(Crest(
                x, y + rng.uniform(-.56, .52), half_width, rng.uniform(-.53, .54),
                rng.uniform(-.26, .34), rng.uniform(0, 2 * pi),
                rng.uniform(.052, .132), rng.uniform(.19, .36),
            ))
            x += half_width + rng.uniform(.52, 1.20)
        y += rng.uniform(.74, 1.18) if y < 6 else rng.uniform(1.25, 2.20)
    return crests


def water_sample(x, y, crests):
    drift = .26 * sin(x * 1.13 + y * .25) + .17 * sin(.67 * x - .71 * y)
    primary = .019 * sin(3.16 * (y + x * .17 + drift) + .37 * sin(y))
    crossing = .018 * sin(4.81 * (y - x * .48) + .82 * sin(y * .62 + x))
    swell = .016 * sin(1.38 * y + 1.49 * x)
    capillary = .005 * sin(y * 12.5 + x * 4.1) * cos(x * 5.7 - y * 3.2)
    height = -.061 + primary + crossing + swell + capillary
    fiber = 0.0
    for crest in crests:
        ridge, edge = crest.sample(x, y)
        height += ridge
        fiber = max(fiber, edge)
    return height, fiber


def river_material():
    material = bpy.data.materials.new("Paper river · deep slate and worn sage")
    material.diffuse_color = (0.037, 0.108, 0.110, 1)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    surface = nodes.get("Principled BSDF")
    surface.inputs["IOR"].default_value = 1.333
    surface.inputs["Coat Weight"].default_value = .025
    surface.inputs["Specular IOR Level"].default_value = .34
    surface.inputs["Coat Roughness"].default_value = 0.25

    coords = nodes.new("ShaderNodeTexCoord")
    current = nodes.new("ShaderNodeTexNoise")
    current.inputs["Scale"].default_value = 1.7
    current.inputs["Detail"].default_value = 2.4
    links.new(coords.outputs["Object"], current.inputs["Vector"])
    color = nodes.new("ShaderNodeValToRGB")
    dark, light = color.color_ramp.elements
    dark.position = 0.17
    dark.color = (.018, .061, .070, 1)
    light.position = 0.81
    light.color = (.069, .153, .155, 1)
    links.new(current.outputs["Fac"], color.inputs["Fac"])
    fibers = nodes.new("ShaderNodeAttribute")
    fibers.attribute_name = "crest_fiber"
    edge_strength = nodes.new("ShaderNodeMath")
    edge_strength.operation = "MULTIPLY"
    edge_strength.inputs[1].default_value = .39
    links.new(fibers.outputs["Fac"], edge_strength.inputs[0])
    edge_tint = nodes.new("ShaderNodeMixRGB")
    links.new(edge_strength.outputs[0], edge_tint.inputs[0])
    links.new(color.outputs["Color"], edge_tint.inputs[1])
    edge_tint.inputs[2].default_value = (.28, .285, .208, 1)
    links.new(edge_tint.outputs[0], surface.inputs["Base Color"])

    roughness = nodes.new("ShaderNodeMapRange")
    roughness.inputs["To Min"].default_value = .15
    roughness.inputs["To Max"].default_value = .32
    links.new(current.outputs["Fac"], roughness.inputs["Value"])
    links.new(roughness.outputs["Result"], surface.inputs["Roughness"])

    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 31
    grain.inputs["Detail"].default_value = 2
    links.new(coords.outputs["Object"], grain.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.24
    bump.inputs["Distance"].default_value = .019
    links.new(grain.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], surface.inputs["Normal"])
    return material



def river_mesh(scene, material, crests):
    xs = [-10 + .1 * i for i in range(201)]
    rows = (
        [-26 + i * .4 for i in range(45)]
        + [-8 + i * .075 for i in range(401)]
        + [22 + i * .23 for i in range(1, 201)]
    )
    vertices = []
    fibers = []
    for y in rows:
        nearby = [crest for crest in crests if abs(crest.y - y) < 2.6]
        for x in xs:
            height, fiber = water_sample(x, y, nearby)
            vertices.append((x, y, height))
            fibers.append(fiber)

    stride = len(xs)
    faces = []
    for j in range(len(rows) - 1):
        for i in range(stride - 1):
            a = j * stride + i
            faces.append((a, a + 1, a + stride + 1, a + stride))
    data = bpy.data.meshes.new("Undulating river surface")
    data.from_pydata(vertices, [], faces)
    data.update()
    data.attributes.new("crest_fiber", "FLOAT", "POINT").data.foreach_set("value", fibers)
    data.polygons.foreach_set("use_smooth", [True] * len(faces))
    obj = bpy.data.objects.new("Undulating paper river", data)
    scene.collection.objects.link(obj)
    data.materials.append(material)
    return obj


def build_water(scene):
    return river_mesh(scene, river_material(), wave_crests())
