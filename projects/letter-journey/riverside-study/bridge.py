"""Build limestone arch bridges for the fixed riverside shot."""
from math import cos, pi, sin, sqrt
from random import Random

import bpy
from mathutils import Vector


def stone_material(name, color):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    tree = material.node_tree
    surface = tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (*color, 1)
    surface.inputs['Roughness'].default_value = 0.86
    position = tree.nodes.new('ShaderNodeTexCoord')
    color_noise = tree.nodes.new('ShaderNodeTexNoise')
    color_noise.inputs['Scale'].default_value = 8
    color_noise.inputs['Detail'].default_value = 4
    tree.links.new(position.outputs['Object'], color_noise.inputs['Vector'])
    tint = tree.nodes.new('ShaderNodeValToRGB')
    tint.color_ramp.elements[0].color = (*(c * .57 for c in color), 1)
    tint.color_ramp.elements[1].color = (*(c * 1.31 for c in color), 1)
    tree.links.new(color_noise.outputs['Fac'], tint.inputs['Fac'])
    tree.links.new(tint.outputs['Color'], surface.inputs['Base Color'])
    grain = tree.nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 53
    grain.inputs['Detail'].default_value = 3
    tree.links.new(position.outputs['Object'], grain.inputs['Vector'])
    bump = tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .38
    bump.inputs['Distance'].default_value = .037
    tree.links.new(grain.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], surface.inputs['Normal'])
    return material


class Masonry:
    def __init__(self, scene, materials):
        self.scene = scene
        self.materials = materials
        self.vertices = []
        self.faces = []
        self.colors = []

    def prism(self, outline, y0, y1, color):
        """Extrude a counterclockwise polygon in the X/Z plane."""
        first = len(self.vertices)
        count = len(outline)
        self.vertices.extend((x, y, z) for y in (y0, y1) for x, z in outline)
        near = [first + i for i in range(count)]
        far = [i + count for i in near]
        self.faces.extend((near, far[::-1]))
        for i in range(count):
            j = (i + 1) % count
            self.faces.append((near[j], near[i], far[i], far[j]))
        self.colors.extend([color] * (count + 2))

    def slab(self, x0, x1, y0, y1, z0, z1, height, color):
        self.prism([(x0, z0), (x1, z1), (x1, z1 + height), (x0, z0 + height)], y0, y1, color)

    def finish(self, name, bevel):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        self.scene.collection.objects.link(obj)
        for mat in self.materials:
            mesh.materials.append(mat)
        for face, color in zip(mesh.polygons, self.colors):
            face.material_index = color
        edges = obj.modifiers.new('Soft hand-cut stone edges', 'BEVEL')
        edges.width = bevel
        edges.segments = 2
        normals = obj.modifiers.new('Flat limestone faces', 'WEIGHTED_NORMAL')
        normals.keep_sharp = True


def make_bridge(scene, materials, name, center, y, span, height, depth, seed):
    rng = Random(seed)
    masonry = Masonry(scene, materials)
    spring = -.10
    outer_x = span + .40
    outer_z = height + .36
    left = center - span - 1.25
    right = 5.65
    deck_y0, deck_y1 = y - depth / 2, y + depth / 2

    def deck(x):
        return spring + outer_z + .40 - .56 * (min(1, abs(x - center) / (span + 1.25))) ** 2

    def arch_top(x):
        width = (x - center) / outer_x
        return spring + outer_z * sqrt(max(0, 1 - width * width))

    def arch_contour(rx, rz, angles):
        return [(center + rx * cos(a), spring + rz * sin(a)) for a in angles]

    count = 27 if span > 3 else 21
    for i in range(count):
        a, b = (i * pi / count + .004, (i + 1) * pi / count - .004)
        angles = [a + (b - a) * j / 4 for j in range(5)]
        inner = arch_contour(span, height, angles)
        outer = arch_contour(outer_x, outer_z, reversed(angles))
        masonry.prism((inner + outer)[::-1], deck_y0 - .055, deck_y1 + .055, rng.randrange(5))

    for x0, x1 in [(left, center - span), (center + span, right)]:
        for row in range(3):
            z = -.68 + .24 * row
            pieces = max(1, round((x1 - x0) / .49))
            for i in range(pieces):
                a = x0 + (x1 - x0) * i / pieces
                b = x0 + (x1 - x0) * (i + 1) / pieces
                masonry.slab(a, b - .008, deck_y0 - .044, deck_y1 + .044, z, z, .228, row + 1)

    # A recessed core closes tiny gaps between the face stones.
    core_x = [left + (right - left) * i / 120 for i in range(121)]
    core = [(x, arch_top(x) - .08) for x in core_x]
    core += [(x, deck(x)) for x in reversed(core_x)]
    masonry.prism(core, deck_y0 + .055, deck_y1 - .055, 0)

    # Staggered courses fill the space between arch stones and the road deck.
    row_height = .218
    for row in range(round((height + .9) / row_height) + 1):
        floor = spring + row * row_height
        x = left - (.24 if row % 2 else 0)
        while x < right:
            next_x = x + rng.uniform(.34, .61)
            xa, xb = max(left, x + .011), min(right, next_x - .011)
            if xb <= xa:
                x = next_x
                continue
            cuts = [xa + (xb - xa) * j / 6 for j in range(7)]
            base = [max(floor, arch_top(v) - .045) for v in cuts]
            top = [min(floor + row_height - .012, deck(v) + .027) for v in cuts]
            # Keep only contiguous spans that have material above the arch.
            piece = []
            for v, low, high in zip(cuts, base, top):
                if high > low + .034:
                    piece.append((v, low, high))
                elif len(piece) < 2:
                    piece.clear()
                else:
                    break
            if len(piece) >= 2:
                contour = [(v, low) for v, low, _ in piece]
                contour += [(v, high) for v, _, high in reversed(piece)]
                masonry.prism(contour, deck_y0, deck_y1, rng.randrange(5))
            x = next_x

    decks = 28
    for i in range(decks):
        xa = left + (right - left) * i / decks
        xb = left + (right - left) * (i + 1) / decks
        masonry.slab(xa, xb - .008, deck_y0 - .12, deck_y1 + .12, deck(xa), deck(xb), .108, 4)

    # Leave air between stone posts so the bridge reads as a lived-in crossing.
    for side in (-1, 1):
        rail_y = y + side * (depth / 2 - .06)
        posts = 19 if span > 3 else 13
        for i in range(posts + 1):
            x = left + .09 + (right - left - .18) * i / posts
            z = deck(x)
            heavy = i % 4 == 0 or i in (0, posts)
            width = .17 if heavy else .093
            masonry.slab(x - width, x + width, rail_y - .125, rail_y + .125, z + .08, z + .08, .53, 3)
            if heavy:
                masonry.slab(x - .206, x + .206, rail_y - .166, rail_y + .166, z + .592, z + .592, .083, 4)
            if i:
                prev_x = left + .09 + (right - left - .18) * (i - 1) / posts
                masonry.slab(prev_x, x, rail_y - .14, rail_y + .14, deck(prev_x) + .492, z + .492, .096, 4)
    masonry.finish(name, .019 if span > 3 else .013)


def bridge_lanterns(scene):
    iron = stone_material('Bridge lantern patinated iron', (.04, .026, .017))
    glow = bpy.data.materials.new('Muted amber lamp glass')
    glow.use_nodes = True
    glass = glow.node_tree.nodes.get('Principled BSDF')
    glass.inputs['Base Color'].default_value = (.69, .24, .049, 1)
    glass.inputs['Emission Color'].default_value = (1, .34, .072, 1)
    glass.inputs['Emission Strength'].default_value = 3.4
    posts = Masonry(scene, [iron, glow])
    for x, z in [(-4.80, 3.17), (-2.43, 3.34), (.48, 3.09)]:
        y = 17.45
        posts.slab(x - .034, x + .034, y - .036, y + .036, z, z, 1.28, 0)
        posts.slab(x - .108, x + .108, y - .10, y + .10, z + 1.26, z + 1.26, .216, 1)
        for offset in (-.087, .087):
            posts.slab(x + offset - .016, x + offset + .016, y - .103, y + .103, z + 1.24, z + 1.24, .26, 0)
        for dz in (1.235, 1.476):
            posts.slab(x - .132, x + .132, y - .13, y + .13, z + dz, z + dz, .054, 0)
        data = bpy.data.lights.new('Warm bridge lamp', 'POINT')
        data.color = (1, .42, .14)
        data.energy = 19
        data.shadow_soft_size = .18
        light = bpy.data.objects.new(data.name, data)
        light.location = Vector((x, y - .14, z + 1.37))
        scene.collection.objects.link(light)
    posts.finish('Bridge lanterns', .009)


def build_bridges(scene):
    materials = [stone_material(f'Bridge limestone {i}', color) for i, color in enumerate([
        (.30, .23, .17), (.40, .33, .25), (.33, .27, .21),
        (.37, .30, .23), (.43, .36, .29),
    ])]
    make_bridge(scene, materials, 'Near stone crossing', -2.55, 18.5, 3.36, 2.70, 2.04, 75)
    make_bridge(scene, materials, 'Distant stone crossing', -3.08, 33, 2.92, 1.72, 1.62, 99)
    bridge_lanterns(scene)
