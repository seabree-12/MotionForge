"""Folded cut-paper tree framing the left side of the riverside shot."""

import math
import random

import bpy
from mathutils import Vector


def paper_material(name, color, translucent=0.0, bark=False):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    surface = nodes.get("Principled BSDF")
    surface.inputs["Roughness"].default_value = .86
    texture = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (2.8, 2.8, .45) if bark else (1.0, 1.0, 1.0)
    links.new(texture.outputs["Object"], stretch.inputs[0])

    tone = nodes.new("ShaderNodeTexNoise")
    tone.inputs["Scale"].default_value = 12 if bark else 22
    tone.inputs["Detail"].default_value = 3
    links.new(stretch.outputs["Vector"], tone.inputs["Vector"])
    tint = nodes.new("ShaderNodeValToRGB")
    tint.color_ramp.elements[0].color = (*(channel * .66 for channel in color), 1)
    tint.color_ramp.elements[1].color = (*(channel * 1.31 for channel in color), 1)
    links.new(tone.outputs["Fac"], tint.inputs[0])
    links.new(tint.outputs["Color"], surface.inputs["Base Color"])

    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 70 if bark else 140
    grain.inputs["Detail"].default_value = 2.3
    links.new(stretch.outputs["Vector"], grain.inputs["Vector"])
    relief = nodes.new("ShaderNodeBump")
    relief.inputs["Distance"].default_value = .016 if bark else .006
    relief.inputs["Strength"].default_value = .29 if bark else .30
    links.new(grain.outputs["Fac"], relief.inputs["Height"])
    links.new(relief.outputs["Normal"], surface.inputs["Normal"])

    if translucent:
        transmission = nodes.new("ShaderNodeBsdfTranslucent")
        links.new(tint.outputs["Color"], transmission.inputs["Color"])
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = translucent
        links.new(surface.outputs["BSDF"], mix.inputs[1])
        links.new(transmission.outputs["BSDF"], mix.inputs[2])
        links.new(mix.outputs[0], nodes.get("Material Output").inputs["Surface"])
    return material


class MeshBatch:
    def __init__(self):
        self.points = []
        self.faces = []
        self.materials = []
        self.smooth = []

    def add(self, points, faces, material=0, smooth=False):
        offset = len(self.points)
        self.points.extend(points)
        self.faces.extend(tuple(index + offset for index in face) for face in faces)
        self.materials.extend([material] * len(faces))
        self.smooth.extend([smooth] * len(faces))

    def link(self, collection, name, palette):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        data.update()
        for material in palette:
            data.materials.append(material)
        data.polygons.foreach_set("material_index", self.materials)
        data.polygons.foreach_set("use_smooth", self.smooth)
        obj = bpy.data.objects.new(name, data)
        collection.objects.link(obj)
        return obj


def sample_branch(knots, steps=5):
    path = [(Vector(position), radius) for position, radius in knots]
    result = []
    for index in range(len(path) - 1):
        a, radius_a = path[index]
        b, radius_b = path[index + 1]
        before = path[max(index - 1, 0)][0]
        after = path[min(index + 2, len(path) - 1)][0]
        for step in range(steps):
            t = step / steps
            center = .5 * (
                2 * a + (b - before) * t
                + (2 * before - 5 * a + 4 * b - after) * t ** 2
                + (3 * a - before - 3 * b + after) * t ** 3
            )
            result.append((center, (1 - t) * radius_a + t * radius_b))
    return result + [path[-1]]


def branch_rings(knots, sides, phase, steps):
    path = sample_branch(knots, steps)
    rings = []
    for row, (center, radius) in enumerate(path):
        tangent = (path[min(row + 1, len(path) - 1)][0] - path[max(row - 1, 0)][0]).normalized()
        sideways = tangent.cross(Vector((0, 1, 0))).normalized()
        outward = sideways.cross(tangent).normalized()
        ring = []
        for index in range(sides):
            theta = math.tau * index / sides
            tilt = theta + .12 * math.sin(.34 * row + phase) + phase
            ridge = 1.0 + .10 * math.cos(theta * 5 + row * .30) + .06 * math.sin(theta * 3 + phase)
            ring.append(center + radius * ridge * (sideways * math.cos(tilt) + outward * math.sin(tilt)))
        rings.append((center, ring))
    return rings


def add_branch(batch, knots, sides, material, phase=0.0, steps=5):
    rings = branch_rings(knots, sides, phase, steps)
    vertices = [point for _, ring in rings for point in ring]
    faces = []
    for row in range(len(rings) - 1):
        for index in range(sides):
            following = (index + 1) % sides
            faces.append((row * sides + index, (row + 1) * sides + index,
                          (row + 1) * sides + following, row * sides + following))
    faces.append(tuple(range(sides)))
    faces.append(tuple(range(len(vertices) - 1, len(vertices) - sides - 1, -1)))
    batch.add(vertices, faces, material, True)
    return rings


def add_bark_layers(batch, rings, rng):
    sides = len(rings[0][1])
    for strip in range(27):
        side = rng.randrange(sides)
        first = rng.randrange(max(1, len(rings) - 7))
        last = min(len(rings) - 1, first + rng.randrange(5, 15))
        vertices = []
        for row in range(first, last + 1):
            center, ring = rings[row]
            left, right = ring[side], ring[(side + 1) % sides]
            t = (row - first) / (last - first)
            bulge = math.sin(math.pi * t) ** .6
            start = rng.uniform(.10, .37)
            end = min(.96, start + .75 * (bulge + .05))
            for ratio in (start, (start + end) * .5, end):
                point = left.lerp(right, ratio)
                normal = (point - center).normalized()
                relief = (.014 + (.041 if ratio == end else 0)) * bulge
                vertices.append(point + normal * relief)
        faces = []
        for i in range(len(vertices) // 3 - 1):
            for k in range(2):
                start = 3 * i + k
                faces.append((start, start + 3, start + 4, start + 1))
        batch.add(vertices, faces, 1 + strip % 4)


def add_stroke(batch, path, radius, material, rng):
    knots = [(point, max(.0005, radius * (1 - .82 * index / (len(path) - 1))))
             for index, point in enumerate(path)]
    add_branch(batch, knots, 4, material, rng.uniform(0, 1), steps=2)


def make_leaf(sheet, veins, twig, tip, rng, color, size, detailed):
    twig, tip = Vector(twig), Vector(tip)
    stem_end = twig.lerp(tip, .13)
    axis = (tip - stem_end).normalized()
    normal = Vector((rng.uniform(-.95, .95), -1, rng.uniform(-.40, 1.25)))
    across = axis.cross(normal).normalized()
    normal = across.cross(axis).normalized()
    width = size * rng.uniform(.19, .29)
    twist = rng.uniform(-.24, .28)
    curl = rng.uniform(-.05, .13)
    lobes = rng.randrange(5, 9)
    phase = rng.uniform(0, math.tau)

    def position(t, side):
        silhouette = math.sin(math.pi * t) ** .70 if t not in (0, 1) else .004
        serration = 1 + .095 * math.sin(t * math.tau * lobes + phase + side * .62)
        contour = silhouette * serration
        undercut = -abs(side) ** 1.7 * contour * .15
        raised = size * (undercut + curl * t ** 2 + .065 * math.sin(math.pi * t))
        return (stem_end.lerp(tip, t) + across * (side * width * contour + size * .045 * math.sin(math.pi * t))
                + normal * (raised + size * twist * side * contour * (t - .32)))

    count = 14
    vertices = [position(t / count, width_at)
                for t in range(count + 1) for width_at in (-1, -.55, 0, .55, 1)]
    faces = []
    for row in range(count):
        for column in range(4):
            a = row * 5 + column
            if (row + column) % 2:
                faces.extend(((a, a + 1, a + 5), (a + 5, a + 1, a + 6)))
            else:
                faces.extend(((a, a + 1, a + 6), (a, a + 6, a + 5)))
    sheet.add(vertices, faces, color, True)
    if detailed:
        offset = normal * .0022
        rib = [twig] + [position(t, 0) + offset for t in (0, .21, .49, .79, .96)]
        add_stroke(veins, rib, size * .010, 0, rng)
        for t in (.21, .32, .44, .56, .67):
            for side in (-1, 1):
                end = t + rng.uniform(.12, .19)
                rib = [position(t, 0) + offset, position((t + end) * .5, side * .43) + offset,
                       position(end, side * .89) + offset]
                add_stroke(veins, rib, size * .0043, 0, rng)


def add_bank_tree(bark, leaves, veins, rng):
    trunk = [
        ((-6.22, 13.30, .14), .183), ((-6.13, 13.35, 1.45), .134),
        ((-6.34, 13.24, 2.60), .095), ((-6.27, 13.29, 3.60), .048),
        ((-6.46, 13.38, 4.30), .009),
    ]
    add_branch(bark, trunk, 9, 0, .9)
    for branch_index in range(9):
        t = branch_index / 8
        height = 2.03 + 1.87 * t
        root = Vector((-6.28, 13.30, height))
        azimuth = branch_index * 2.4
        radius = (1 - .55 * t) * rng.uniform(.87, 1.27)
        sweep = Vector((math.cos(azimuth) * radius, math.sin(azimuth) * radius, .41 + .18 * t))
        elbow = root + sweep * .51 - Vector((0, 0, .04))
        tip = root + sweep
        add_branch(bark, [(root, .055 * (1 - .5 * t)), (elbow, .034), (tip, .006)], 7, 2)
        for subbranch in range(4):
            start = elbow.lerp(tip, subbranch * .22)
            end = start + Vector((rng.uniform(-.45, .48), rng.uniform(-.47, .47), rng.uniform(.11, .39)))
            add_branch(bark, [(start, .015), (end, .004)], 5, 2, steps=2)
            for index in range(13):
                twig_position = start.lerp(end, index / 13)
                spread = Vector((rng.uniform(-.22, .22), rng.uniform(-.23, .23), rng.uniform(-.17, .17)))
                start_at = twig_position + spread
                add_branch(bark, [(twig_position, .0035), (start_at, .001)], 4, 2, steps=1)
                direction = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.55, .72))).normalized()
                size = rng.uniform(.18, .37)
                make_leaf(leaves, veins, start_at, start_at + direction * size, rng,
                          rng.choice((0, 1, 2, 4, 4, 6)), size, False)


def build_tree(scene):
    rng = random.Random(942)
    collection = bpy.data.collections.new("Foreground paper-tree")
    scene.collection.children.link(collection)
    bark_colors = (
        (.086, .045, .023), (.135, .073, .037), (.121, .078, .043),
        (.176, .102, .051), (.100, .062, .036),
    )
    leaf_colors = (
        (.163, .112, .047), (.268, .166, .054), (.118, .090, .038),
        (.204, .094, .031), (.115, .121, .046), (.309, .183, .066),
        (.193, .150, .078), (.284, .105, .036),
    )
    bark_palette = [paper_material(f"Paper bark {i + 1}", color, bark=True)
                    for i, color in enumerate(bark_colors)]
    leaf_palette = [paper_material(f"Autumn paper {i + 1}", color, .19)
                    for i, color in enumerate(leaf_colors)]
    vein = paper_material("Pressed leaf veins", (.269, .174, .069), .10)
    bark, leaf, veins = MeshBatch(), MeshBatch(), MeshBatch()

    trunk = [
        ((-4.40, -5.03, .10), .57), ((-4.35, -4.91, 1.29), .402),
        ((-4.24, -4.77, 2.39), .329), ((-4.00, -4.66, 3.48), .241),
        ((-3.39, -4.56, 4.43), .141), ((-2.99, -4.41, 5.31), .045),
    ]
    rings = add_branch(bark, trunk, 15, 0, .27)
    add_bark_layers(bark, rings, rng)
    add_branch(bark, [
        ((-4.44, -4.94, 1.47), .25), ((-4.78, -4.73, .86), .23),
        ((-5.21, -4.54, .29), .14), ((-5.80, -4.27, .12), .026),
    ], 10, 2)
    add_branch(bark, [
        ((-4.21, -5.00, 1.21), .21), ((-4.04, -5.32, .55), .19),
        ((-3.84, -5.49, .24), .09), ((-3.75, -5.55, .10), .020),
    ], 10, 1)
    branches = [
        [
            ((-4.43, -4.78, 2.13), .229), ((-3.94, -4.58, 2.78), .162),
            ((-3.40, -4.52, 3.34), .11), ((-2.70, -4.60, 3.73), .064),
            ((-2.06, -4.75, 4.10), .026), ((-1.57, -4.68, 4.04), .007),
        ],
        [
            ((-4.19, -4.75, 2.91), .171), ((-4.31, -5.04, 3.46), .133),
            ((-4.50, -5.04, 3.96), .067), ((-4.38, -5.10, 4.61), .009),
        ],
        [
            ((-3.94, -4.64, 3.55), .199), ((-3.37, -4.37, 3.90), .144),
            ((-2.70, -4.15, 4.13), .106), ((-1.92, -3.99, 4.15), .077),
            ((-1.24, -4.08, 4.06), .047), ((-.61, -4.10, 4.12), .010),
        ],
        [
            ((-3.51, -4.58, 4.22), .104), ((-2.95, -4.39, 4.60), .070),
            ((-2.37, -4.42, 4.85), .041), ((-1.87, -4.55, 4.80), .009),
        ],
        [
            ((-2.66, -4.15, 4.12), .080), ((-2.26, -4.41, 3.89), .063),
            ((-1.78, -4.73, 3.80), .037), ((-1.44, -4.79, 3.85), .008),
        ],
        [
            ((-1.86, -4.01, 4.13), .058), ((-1.43, -3.97, 3.87), .038),
            ((-.95, -4.08, 3.70), .025), ((-.54, -4.03, 3.77), .006),
        ],
        [
            ((-3.42, -4.53, 3.32), .060), ((-3.10, -4.86, 3.28), .042),
            ((-2.88, -5.06, 3.17), .021), ((-2.75, -5.08, 3.12), .005),
        ],
    ]
    for index, branch in enumerate(branches):
        add_branch(bark, branch, 11, index % 3, rng.uniform(0, 1.0))
        for first, end in zip(branch[1:], branch[2:]):
            start = Vector(first[0])
            end_position = Vector(end[0])
            forward = (end_position - start).normalized()
            for twig_index in range(3):
                root = start.lerp(end_position, (twig_index + rng.uniform(.13, .72)) / 3)
                reach = Vector((rng.uniform(-.25, .54), rng.uniform(-.49, .39), rng.uniform(-.30, .36)))
                twig_tip = root + reach + forward * .16
                elbow = root.lerp(twig_tip, .52) + Vector((.022, -.035, .047))
                add_branch(bark, [(root, .014), (elbow, .008), (twig_tip, .003)], 6, 2)
                for leaf_index in range(4):
                    anchor = elbow.lerp(twig_tip, leaf_index / 4)
                    size = rng.uniform(.145, .36)
                    heading = Vector((rng.uniform(-.9, .9), rng.uniform(-.31, .33), rng.uniform(-.85, .39)))
                    direction = (heading + reach.normalized() * .39).normalized()
                    make_leaf(leaf, veins, anchor, anchor + direction * size, rng,
                              rng.randrange(len(leaf_palette)), size, size > .22)

    # A few leaves turn into the light in front of the denser canopy.
    for branch_root, stem, tip, color in [
        ((-3.05, -4.38, 4.01), (-3.05, -4.72, 3.91), (-2.83, -4.94, 3.56), 1),
        ((-2.14, -4.01, 4.14), (-2.17, -4.39, 4.13), (-2.37, -4.64, 3.68), 2),
        ((-1.79, -4.70, 3.81), (-1.86, -4.88, 3.79), (-1.69, -5.02, 3.43), 5),
        ((-1.15, -4.06, 4.07), (-1.12, -4.32, 3.98), (-.77, -4.55, 3.73), 3),
        ((-3.50, -4.51, 3.26), (-3.42, -4.76, 3.27), (-3.58, -5.01, 2.91), 4),
    ]:
        add_stroke(bark, [branch_root, stem], .011, 2, rng)
        make_leaf(leaf, veins, stem, tip, rng, color, (Vector(tip) - Vector(stem)).length, True)

    add_bank_tree(bark, leaf, veins, rng)
    bark.link(collection, "Layered bark and branches", bark_palette)
    leaf.link(collection, "Curled individually cut leaves", leaf_palette)
    veins.link(collection, "Pressed veins on foreground leaves", [vein])
    return collection
