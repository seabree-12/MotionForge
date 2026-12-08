"""Hand-cut plaster, stone, glass and overlapping shingles for the near bank."""

import math
import random

import bmesh
import bpy


TOWER_CENTER = (6.94, 16.07, .16)
TOWER_SIZE = (2.95, 3.70, 4.18, 6.37)
TOWER_ANGLE = 1
RECEIVING_WIDTH = 1.48
RECEIVING_HEIGHT = 1.19


def material(name, tint, grain, roughness=.82, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*tint, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness
    if emission:
        shader.inputs["Base Color"].default_value = (*tint, 1)
        shader.inputs["Emission Color"].default_value = (*tint, 1)
        shader.inputs["Emission Strength"].default_value = emission
        return mat

    coordinates = nodes.new("ShaderNodeTexCoord").outputs["Object"]
    stains = nodes.new("ShaderNodeTexNoise")
    stains.inputs["Scale"].default_value = 5.2
    stains.inputs["Detail"].default_value = 4
    links.new(coordinates, stains.inputs["Vector"])
    tones = nodes.new("ShaderNodeValToRGB")
    tones.color_ramp.elements[0].position = .15
    tones.color_ramp.elements[0].color = (*(v * .61 for v in tint), 1)
    tones.color_ramp.elements[1].position = .89
    tones.color_ramp.elements[1].color = (*(min(1, v * 1.27) for v in tint), 1)
    links.new(stains.outputs["Fac"], tones.inputs[0])
    links.new(tones.outputs[0], shader.inputs["Base Color"])

    fibres = nodes.new("ShaderNodeTexNoise")
    fibres.inputs["Scale"].default_value = 54
    fibres.inputs["Detail"].default_value = 3
    links.new(coordinates, fibres.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .26
    bump.inputs["Distance"].default_value = grain
    links.new(fibres.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


class Building:
    """Batch each building's meshes by material in its own local coordinates."""

    def __init__(self, scene, name, center, angle, palette):
        self.scene = scene
        self.name = name
        self.center = center
        self.angle = angle
        self.palette = palette
        self.meshes = {}

    def polygon(self, surface, points, faces):
        vertices, polygons = self.meshes.setdefault(surface, ([], []))
        start = len(vertices)
        vertices.extend(points)
        polygons.extend(tuple(start + i for i in face) for face in faces)

    def prism(self, surface, front, back):
        n = len(front)
        self.polygon(
            surface,
            list(front) + list(back),
            [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
            + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)],
        )

    def box(self, surface, x, y, z, width, depth, height):
        x1, x2 = x - width / 2, x + width / 2
        y1, y2 = y - depth / 2, y + depth / 2
        z1, z2 = z - height / 2, z + height / 2
        self.prism(
            surface,
            [(x1, y1, z1), (x2, y1, z1), (x2, y1, z2), (x1, y1, z2)],
            [(x1, y2, z1), (x2, y2, z1), (x2, y2, z2), (x1, y2, z2)],
        )

    def face_prism(self, plane, surface, outline, start, thickness):
        if plane[0] == "front":
            position = lambda u, z, d: (u, plane[1] - d, z)
        else:
            position = lambda u, z, d: (plane[1] - d, -u, z)
        self.prism(surface, [position(u, z, start) for u, z in outline],
                   [position(u, z, start + thickness) for u, z in outline])

    def face_box(self, plane, surface, u, z, w, h, start, thickness):
        self.face_prism(plane, surface, [
            (u - w / 2, z - h / 2), (u + w / 2, z - h / 2),
            (u + w / 2, z + h / 2), (u - w / 2, z + h / 2),
        ], start, thickness)

    def arch(self, plane, u, base, w, h, variant, door=False):
        # A polygonal stone surround, recessed inner shadow and a smaller warm pane.
        rim_width = .104 if not door else .14
        radius = w / 2
        rise = max(radius * .65, h * .27)
        spring = base + h - rise
        arc = []
        for i in range(17):
            a = math.pi * i / 16
            arc.append((u + radius * math.cos(a), spring + rise * math.sin(a)))
        outline = [(u - radius, base), (u + radius, base), *arc]
        self.face_prism(plane, "reveal", outline, .012, .039)

        iw = radius - .056
        pane = [(u - iw, base + .045), (u + iw, base + .045)]
        for i in range(17):
            a = math.pi * i / 16
            pane.append((u + iw * math.cos(a), spring + (rise - .059) * math.sin(a)))
        self.face_prism(plane, "wood" if door else variant, pane, .054, .014)

        for i in range(8):
            a = math.pi * i / 8 + .009
            b = math.pi * (i + 1) / 8 - .009
            inner = [(u + radius * math.cos(t), spring + rise * math.sin(t))
                     for t in (a, (a+b)/2, b)]
            outer = [(u + (radius+rim_width) * math.cos(t), spring + (rise+rim_width) * math.sin(t))
                     for t in (b, (a+b)/2, a)]
            self.face_prism(plane, "mortar" if i % 3 == 2 else "trim",
                            [*inner, *outer], .019, .097)
        for s in (-1, 1):
            for j in range(3):
                length = (spring-base) / 3
                self.face_box(plane, "trim" if j % 2 else "mortar",
                              u + s * (radius + rim_width / 2), base + (j+.5) * length,
                              rim_width, length - .018, .025, .079)
        self.face_box(plane, "trim", u, base, w + .26, .088, .027, .16)
        if door:
            for f in (-.34, -.17, 0, .17, .34):
                self.face_box(plane, "wood_dark", u + w * f, base + h * .36,
                              .014, h * .66, .068, .011)
            self.face_box(plane, "roof1", u + radius * .48, base + h * .43,
                          .049, .065, .073, .033)
            return

        self.face_box(plane, "wood_dark", u, base + h * .50, .041, h - .06, .066, .022)
        for fraction in (.31, .63):
            self.face_box(plane, "wood_dark", u, base + h * fraction, w - .12, .043, .066, .024)
        jitter = -.095 if variant == "window_amber" else .12
        self.face_box(plane, "window_glow", u + iw * jitter, base + h * .20,
                      max(.046, iw * .83), .079, .07, .002)

    def open_river_window(self, plane, center, base, span, eave, plaster):
        radius = RECEIVING_WIDTH / 2
        rise = radius * .65
        spring = base + RECEIVING_HEIGHT - rise
        left_edge, right_edge = center - radius, center + radius
        wall_top = (eave + base) / 2
        wall_depth = .28
        self.face_box(plane, plaster, 0, base / 2, span, base, -wall_depth, wall_depth)
        for a, b in ((-span / 2, left_edge), (right_edge, span / 2)):
            self.face_box(plane, plaster, (a + b) / 2, wall_top, b - a,
                          eave - base, -wall_depth, wall_depth)

        def point(angle, outset=0):
            return (center + (radius + outset) * math.cos(angle),
                    spring + (rise + outset) * math.sin(angle))

        for i in range(12):
            a, b = math.pi * i / 12, math.pi * (i + 1) / 12
            p, q = point(a), point(b)
            self.face_prism(plane, plaster, [p, q, (q[0], eave), (p[0], eave)],
                            -wall_depth, wall_depth)
            # Shallow joints between distinct stone voussoirs.
            a, b = a + .009, b - .009
            mid = (a + b) / 2
            rim = [point(t) for t in (a, mid, b)] + [point(t, .105) for t in (b, mid, a)]
            self.face_prism(plane, "mortar" if i % 3 == 2 else "trim", rim, .012, .10)

        for edge, side in ((left_edge, -1), (right_edge, 1)):
            for row in range(3):
                length = (spring - base) / 3
                self.face_box(plane, "trim" if row % 2 else "mortar", edge + side * .052,
                              base + (row + .5) * length, .104, length - .013, .012, .09)
            self.face_box(plane, "wood", edge + side * .023, (spring + base) / 2,
                          .046, spring - base, -.31, .33)
        self.face_box(plane, "trim", center, base - .034, RECEIVING_WIDTH + .27,
                      .112, -.045, .24)
        outline = [(left_edge, base), (right_edge, base)] + [
            point(math.pi * i / 16) for i in range(17)
        ]
        self.face_prism(plane, "room_umber", outline, -.89, .024)

    def roof(self, rng, width, depth, eave, peak, asymmetry):
        half = width / 2 + .22
        fore, aft = -depth / 2 - .30, depth / 2 + .23
        ridge = width * asymmetry
        for side in (-1, 1):
            lip = side * half

            def position(s, y, lift=0):
                x = lip + (ridge - lip) * s
                sag = .063 * math.sin(y * 2.2 + side * .4) * (1.0 - s) + .055 * math.sin(math.pi * s)
                return (x, y, eave + s * (peak - eave) - sag + lift)

            base = [position(0, fore, -.095), position(1, fore, -.095),
                    position(1, aft, -.095), position(0, aft, -.095)]
            self.prism("wood_dark", base, [(x, y, z - .11) for x, y, z in base])
            rows = max(6, round((peak-eave) * 4.2))
            pitch = (aft-fore) / round((aft-fore) / .33)
            for row in range(rows):
                low = row / rows
                high = min(1, low + 1.30 / rows)
                y = fore - (pitch * .45 if row % 2 else 0)
                while y < aft:
                    y1, y2 = max(fore, y), min(aft, y + pitch * rng.uniform(.90, .99))
                    y += pitch
                    if y2 - y1 < .024:
                        continue
                    lift = .031 + row * .0085 + rng.uniform(-.002, .002)
                    shift = rng.uniform(-.044, .044) / rows
                    tile = [
                        position(max(0, low + shift), y1, lift + rng.uniform(-.002, .002)),
                        position(max(0, low - shift), y2, lift),
                        position(high, y2 - .004, lift + .003),
                        position(high, y1 + .003, lift + .002),
                    ]
                    self.prism(f"roof{rng.randrange(4)}", tile,
                               [(x, yy, z - .023) for x, yy, z in tile])
            for y in (fore, aft):
                rake = [position(0, y, -.056), position(1, y, -.061),
                        position(1, y, -.15), position(0, y, -.17)]
                self.prism("wood", rake, [(x, yy + .065, z) for x, yy, z in rake])
        for i in range(round((aft - fore) / .25)):
            y = fore + i * .25
            # The rounded caps overlap as a row of short folded strips.
            front = [(ridge - .14, y, peak - .070), (ridge - .083, y, peak + .069),
                     (ridge, y, peak + .135), (ridge + .094, y, peak + .061),
                     (ridge + .14, y, peak - .07)]
            back = [(x, yy + .28, z + rng.uniform(-.01, .013)) for x, yy, z in front]
            self.prism(f"roof{rng.randrange(4)}", front, back)

    def join(self):
        for surface, (vertices, polygons) in self.meshes.items():
            name = f"{self.name} · {surface}"
            data = bpy.data.meshes.new(name)
            data.from_pydata(vertices, [], polygons)
            geometry = bmesh.new()
            geometry.from_mesh(data)
            bmesh.ops.recalc_face_normals(geometry, faces=list(geometry.faces))
            geometry.to_mesh(data)
            geometry.free()
            data.update()
            obj = bpy.data.objects.new(name, data)
            obj.location = self.center
            obj.rotation_euler.z = self.angle
            data.materials.append(self.palette[surface])
            self.scene.collection.objects.link(obj)


def house(scene, palette, seed, center, size, turn, asymmetric, variant):
    rng = random.Random(seed)
    width, depth, eave, peak = size
    b = Building(scene, ("Riverside bookbinder", "Crooked guild house", "Window tower")[variant],
                 center, math.radians(turn), palette)
    xf = width / 2
    yf = depth / 2
    porch = ("front", -yf)
    river = ("river", -xf)
    plaster = "pale_plaster" if variant == 1 else "plaster"
    if variant == 2:
        wall = .22
        b.box(plaster, xf - wall / 2, 0, eave / 2, wall, depth, eave)
        for end in (-1, 1):
            b.box(plaster, 0, end * (yf - wall / 2), eave / 2, width, wall, eave)
        b.open_river_window(river, depth * .249, eave - 1.26, depth, eave, plaster)
    else:
        b.box(plaster, 0, 0, eave / 2, width, depth, eave)
    gable = [(-xf, -yf, eave-.07), (xf, -yf, eave-.07),
             (width*asymmetric, -yf, peak-.07)]
    b.prism(plaster, gable, [(x, yf, z) for x, _, z in gable])

    for plane, span in ((porch, width), (river, depth)):
        b.face_box(plane, "stone", 0, .34, span + .095, .69, -.02, .08)
        for j in range(2):
            count = max(6, round(span / .42))
            pitch = span / count
            for i in range(count):
                u = -span / 2 + pitch * (i + .5) + rng.uniform(-.018, .018)
                b.face_box(plane, "mortar" if i % 3 else "trim", u, .20 + j * .29,
                           pitch * rng.uniform(.90, .987), .256, .055,
                           rng.uniform(.022, .064))
        b.face_box(plane, "trim", 0, .72, span + .038, .115, .018, .147)

    front_gap = width * .225
    b.arch(porch, -front_gap, .78, .77, 1.48, "window_amber", door=True)
    b.arch(porch, front_gap, 1.11, .76, 1.03, "window_amber")
    for i in (-1, 1):
        b.arch(porch, i * front_gap, eave - 1.23, width * .208, 1.00,
               "window_gold" if i == 1 else "window_amber")
    if variant != 1:
        b.arch(porch, width * asymmetric, eave + .19, .56, min(.95, (peak-eave)*.56),
               "window_gold")
    for i in (-1, 1):
        b.arch(river, i * depth * .249, .99, .72, 1.13, "window_amber")
        if variant != 2 or i < 0:
            b.arch(river, i * depth * .249, eave - 1.26, .74, 1.04, "window_gold")

    if variant == 0:
        # Thin balcony deck on the river face, with tapered balusters and a landing.
        left, right = -depth*.37, depth*.10
        midpoint, span = (left+right)/2, right-left
        b.face_box(river, "wood", midpoint, eave - 1.32, span+.19, .112, .07, .64)
        for i in range(10):
            u = left + span * i / 9
            h = .50 if i in (0, 9) else .39
            b.face_box(river, "wood_dark", u, eave - 1.30 + h/2, .046, h, .66, .050)
            if i not in (0, 9):
                b.face_box(river, "wood", u, eave - 1.20, .077, .139, .66, .070)
        for z in (eave - 1.17, eave - .90):
            b.face_box(river, "wood_dark", midpoint, z, span + .15, .064, .64, .095)
        for u in (left, right):
            b.face_box(river, "wood", u, eave - 1.53, .124, .32, .10, .36)

    for i in range(3):
        ext = .23 + .18 * i
        b.face_box(porch, "trim", -front_gap, .65 - .20 * i, .98 + .08 * i,
                   .163, ext - .22, .25)
    for u in (-width*.45, width*.45):
        for j in range(7):
            b.face_box(porch, "mortar" if j % 3 else "trim", u + (j%2)*.025,
                       .91 + j * .29, .15 + (j%2)*.05, .163, .018, .042)
    b.roof(rng, width, depth, eave, peak, asymmetric)

    cx, cy = width * -.34, depth * .21
    cz = eave + (peak-eave)*.3
    b.box("mortar", cx, cy, cz + .64, .40, .48, 1.49)
    for j in range(6):
        b.box("stone" if j % 2 else "trim", cx + (j%2)*.018, cy,
              cz+.22+j*.211, .434-(j%3)*.02, .51, .177)
    b.box("wood_dark", cx, cy, cz + 1.43, .49, .57, .122)
    b.join()


def paper_palette():
    palette = {
        "plaster": material("Ochre plaster paper", (.53, .367, .215), .018),
        "pale_plaster": material("Cream plaster paper", (.64, .489, .337), .020),
        "trim": material("Dry limestone paper", (.395, .278, .192), .015),
        "mortar": material("Sandstone raised edge", (.303, .201, .131), .017),
        "stone": material("Smoked sandstone base", (.251, .181, .133), .025),
        "wood": material("Pressed walnut paper", (.125, .066, .039), .013),
        "wood_dark": material("Dark walnut paper", (.059, .030, .018), .009),
        "reveal": material("Recess at cut openings", (.073, .040, .023), .009),
        "window_gold": material("Honey lit window paper", (.86, .39, .117), 0, .54, 2.2),
        "window_amber": material("Amber lit window paper", (.75, .27, .055), 0, .56, 1.45),
        "window_glow": material("Lamp behind window paper", (1, .61, .21), 0, .55, 2.45),
        "room_umber": material("Warm interior behind the open arch", (.43, .188, .071), 0, .9, .54),
    }
    for i, tint in enumerate(((.195, .065, .036), (.258, .094, .051),
                              (.205, .081, .053), (.275, .119, .072))):
        palette[f"roof{i}"] = material(f"Weathered terracotta paper {i+1}", tint, .015)
    return palette


def build_window_tower(scene, palette=None):
    if palette is None:
        palette = paper_palette()
    house(scene, palette, 501, TOWER_CENTER, TOWER_SIZE, TOWER_ANGLE, -.03, 2)


def build_houses(scene):
    palette = paper_palette()
    house(scene, palette, 317, (6.45, 4.78, .16), (3.30, 3.72, 3.32, 5.39), 12, -.11, 0)
    house(scene, palette, 41, (6.82, 10.32, .16), (2.82, 3.28, 3.22, 4.82), -11, .11, 1)
    build_window_tower(scene, palette)
