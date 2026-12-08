"""Build the reusable envelope mesh and export self-contained glTF Binary."""
import math
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

ROOT = Path(__file__).resolve().parent
TEXTURES = ROOT / 'textures'
OUTPUT = ROOT.parent / 'app' / 'src' / 'assets' / 'envelope.glb'


def image_node(tree, filename, color_space):
    image = bpy.data.images.load(str(TEXTURES / (filename + '.png')), check_existing=True)
    image.colorspace_settings.name = color_space
    image.pack()
    node = tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    node.location = (-580, 0)
    return node


def surface(name, color_texture, use_grain):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .84
    color = image_node(tree, color_texture, 'sRGB')
    color.location.y = 320
    tree.links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
    if use_grain:
        roughness = image_node(tree, 'paper-roughness', 'Non-Color')
        tree.links.new(roughness.outputs['Color'], bsdf.inputs['Roughness'])
        normal_map = image_node(tree, 'paper-normal', 'Non-Color')
        normal_map.location.y = -280
        normal = tree.nodes.new('ShaderNodeNormalMap')
        normal.location = (-280, -220)
        normal.inputs['Strength'].default_value = 0.92
        tree.links.new(normal_map.outputs['Color'], normal.inputs['Color'])
        tree.links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def pigment(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = .9
    mat.diffuse_color = (*rgb, 1)
    return mat


def curve(start, ctrl_a, ctrl_b, end):
    start, ctrl_a, ctrl_b, end = (Vector(pair) for pair in (start, ctrl_a, ctrl_b, end))
    steps = max(5, math.ceil((end - start).length / .010))
    for index in range(steps):
        t = index / steps
        q = 1 - t
        point = start * q ** 3 + ctrl_a * (3 * q * q * t) + ctrl_b * (3 * q * t * t) + end * t ** 3
        delta = (ctrl_a - start) * q ** 2 + (ctrl_b - ctrl_a) * (2 * q * t) + (end - ctrl_b) * t ** 2
        yield point, Vector((delta.y, -delta.x)).normalized()


def edge_path(segments, seed, roughness=.0027):
    rng = Random(seed)
    border = []
    for segment in segments:
        for point, normal in curve(*segment):
            wobble = rng.uniform(-1, 1) + .65 * math.sin(point.x * 93 + point.y * 111)
            if rng.random() < .038:
                wobble -= rng.uniform(.7, 2.8)
            border.append(point + normal * (wobble * roughness))
    return border


def line(start, end):
    l, r = Vector(start), Vector(end)
    return start, tuple(l.lerp(r, 1 / 3)), tuple(l.lerp(r, 2 / 3)), end


def to_world(point, layer):
    return (point.x, -layer, point.y)


def create_object(name, vertices, faces, materials):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for material in materials:
        mesh.materials.append(material)
    return obj


def grain_uv(point):
    return (point.x / 2.06 + .5, point.y / 1.29 + .5)


def row_sections(border, y):
    intersections = []
    for a, b in zip(border, border[1:] + border[:1]):
        if (a.y > y) != (b.y > y):
            intersections.append(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))
    intersections.sort()
    return list(zip(intersections[::2], intersections[1::2]))


def sheet(name, border, height, thickness, paper, edge, uv=grain_uv, grid=.026):
    points = list(border)
    limits_x = sorted(point.x for point in border)
    limits_y = sorted(point.y for point in border)
    for iy in range(1, math.ceil((limits_y[-1] - limits_y[0]) / grid)):
        y = limits_y[0] + iy * grid
        sections = row_sections(border, y)
        for ix in range(1, math.ceil((limits_x[-1] - limits_x[0]) / grid)):
            x = limits_x[0] + (ix + (iy % 2) * .35) * grid
            if any(left < x < right for left, right in sections):
                points.append(Vector((x, y)))
    points, _, faces, _, _, _ = delaunay_2d_cdt(points, [], [list(range(len(border)))], 1, 1e-6)
    n = len(points)
    relief = [height(point.x, point.y) for point in points]
    vertices = [to_world(point, h) for point, h in zip(points, relief)]
    vertices += [to_world(point, h - thickness) for point, h in zip(points, relief)]
    # Boundary walls include any vertices the tessellator introduced on the edge.
    sides = {}
    for face in faces:
        for i, a in enumerate(face):
            b = face[(i + 1) % len(face)]
            key = tuple(sorted((a, b)))
            if key in sides:
                del sides[key]
            else:
                sides[key] = (a, b)
    reverse = [tuple(index + n for index in reversed(face)) for face in faces]
    walls = [(b, a, a + n, b + n) for a, b in sides.values()]
    obj = create_object(name, vertices, list(faces) + reverse + walls, [paper, edge])
    layer = obj.data.uv_layers.new(name='Paper UV')
    for poly in obj.data.polygons:
        poly.use_smooth = poly.index < 2 * len(faces)
        poly.material_index = int(poly.index >= 2 * len(faces))
        for index in poly.loop_indices:
            vid = obj.data.loops[index].vertex_index % n
            layer.data[index].uv = uv(points[vid])
    return obj


def ruffled_surface(x, y):
    bow = .027 * (1 - x * x) - .019 * y * x + .016 * y * y
    grain = .0037 * math.sin(29 * x + 9 * y) * math.sin(20 * y - 6 * x)
    settling = .007 * math.sin(12 * x + 7 * y) * math.cos(8 * y + 2 * x)
    upper_left = .029 * math.exp(-((x + .95) / .25) ** 2 - ((y - .60) / .20) ** 2)
    lower_left = .050 * math.exp(-((x + .94) / .20) ** 2 - ((y + .52) / .18) ** 2)
    return bow + grain + settling + upper_left + lower_left


def side_sheet(x, y):
    return ruffled_surface(x, y) + .010 + .012 * math.exp(-((x + .9) / .39) ** 2)


def bottom_sheet(x, y):
    hem = .006 * math.exp(-((y + .47 + .08 * math.sin(8 * x)) / .043) ** 2)
    seam_y = .072 - .65 * abs(x - .03)
    folded_edge = .009 * math.exp(-((y - seam_y + .012) / .027) ** 2)
    tucked_corner = -.022 * math.exp(-((x + .91) / .13) ** 2 - ((y + .53) / .14) ** 2)
    return ruffled_surface(x, y) + .024 + hem + folded_edge + tucked_corner


def flap_sheet(x, y):
    corner = .096 * math.exp(-((x + .92) / .35) ** 2 - ((y - .50) / .22) ** 2)
    bend = .018 * math.exp(-((y - (.51 - .76 * (x + .92))) / .092) ** 2)
    rolled_rim = -.013 / (1 + math.exp((.598 - y) / .006))
    return ruffled_surface(x, y) + .040 + corner + bend + rolled_rim + .005 * math.sin(8 * x - 4 * y)


def fiber_mesh(outline, height, material, seed, top_bias):
    rng = Random(seed)
    vertices, faces = [], []
    for index, point in enumerate(outline):
        if rng.random() > (.64 if point.y > .43 and top_bias else .18):
            continue
        d = (outline[(index + 1) % len(outline)] - outline[index - 1]).normalized()
        outward = Vector((d.y, -d.x))
        z = height(point.x, point.y) - .0005
        length = rng.uniform(.002, .012)
        width = rng.uniform(.0005, .0014)
        tip = point + outward * length + d * rng.uniform(-.006, .006)
        i = len(vertices)
        vertices.extend((to_world(point + d * width, z), to_world(point - d * width, z),
                         to_world(tip, z + rng.uniform(-.0035, .0035))))
        faces.append((i, i + 1, i + 2))
    return create_object('Torn pulp fibers', vertices, faces, [material])


def stamp_object(paper, rim):
    width, height = .333, .418
    angle = math.radians(4.5)
    cs, sn = math.cos(angle), math.sin(angle)
    center = Vector((.695, .375))

    def to_scene(x, y):
        return center + Vector((x * cs - y * sn, x * sn + y * cs))

    def to_texture(point):
        x, y = point - center
        return ((x * cs + y * sn) / width + .5, (-x * sn + y * cs) / height + .5)

    border = []
    corners = [(-width / 2, height / 2), (-width / 2, -height / 2),
               (width / 2, -height / 2), (width / 2, height / 2)]
    for edge_index, (a, b) in enumerate(zip(corners, corners[1:] + corners[:1])):
        start, end = Vector(a), Vector(b)
        direction = (end - start).normalized()
        inward = Vector((-direction.y, direction.x))
        teeth = 10 if edge_index % 2 == 0 else 8
        for j in range(teeth * 10):
            t = j / (teeth * 10)
            phase = (t * teeth) % 1 - .5
            cut = .008 * math.sqrt(max(0, 1 - (phase / .31) ** 2))
            v = start.lerp(end, t) + inward * cut
            border.append(to_scene(*v))
    # The stamp remains a separate piece of paper above the seam.
    def z_func(x, y):
        hanging = .018 / (1 + math.exp((y - .59 * x + .044) / .025))
        return flap_sheet(x, y) + .0055 - hanging + .005 * math.exp(-((x - .88) / .16) ** 2)
    return sheet('Perforated River Post stamp', border, z_func, .0033, paper, rim, to_texture, .020)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paper = surface('Warm laid paper', 'paper-color', True)
    postage = surface('Sepia letterpress postage', 'stamp-color', False)
    thickness = pigment('Rough cross section', (.56, .365, .212))
    fibers = pigment('Pale pulp fibers', (.83, .62, .39))
    rim = pigment('Stamp paper edges', (.63, .41, .22))

    a, b, c, d = (-1, .60), (-.976, -.58), (.956, -.578), (1.011, .604)
    foundation = edge_path([
        (a, (-1.025, .25), (-.941, -.32), b),
        (b, (-.60, -.637), (.63, -.58), c),
        (c, (1.019, -.39), (.979, .39), d),
        (d, (.63, .646), (-.65, .617), a),
    ], 8, .0035)
    sheet('Folded envelope base', foundation, ruffled_surface, .020, paper, thickness)

    tip_left, tip_right = (.226, -.056), (-.241, -.092)
    left = edge_path([
        ((-.996, .583), (-1.017, .161), (-.956, -.15), (-.972, -.575)),
        ((-.972, -.575), (-.76, -.535), (-.61, -.36), (-.36, -.28)),
        ((-.36, -.28), (-.10, -.16), (.076, -.025), tip_left),
        (tip_left, (-.067, .103), (-.58, .452), (-.996, .583)),
    ], 31)
    right = edge_path([
        ((.999, .583), (.62, .45), (.125, .267), tip_right),
        (tip_right, (.133, -.251), (.54, -.44), (.954, -.565)),
        ((.954, -.565), (.998, -.26), (.971, .287), (.999, .583)),
    ], 56)
    sheet('Left folded wing', left, side_sheet, .0034, paper, thickness)
    sheet('Right folded wing', right, side_sheet, .0034, paper, thickness)

    base_l, base_r = (-.942, -.569), (.950, -.568)
    pocket = edge_path([
        (base_l, (-.68, -.62), (-.46, -.571), (-.22, -.610)),
        ((-.22, -.610), (-.06, -.60), (.01, -.57), (.30, -.59)),
        ((.30, -.59), (.47, -.584), (.62, -.562), base_r),
        (base_r, (.70, -.37), (.340, -.102), (.101, .069)),
        ((.101, .069), (.051, .132), (-.050, .114), (-.105, .067)),
        ((-.105, .067), (-.283, -.102), (-.714, -.332), base_l),
    ], 36)
    sheet('Bottom folded pocket', pocket, bottom_sheet, .0047, paper, thickness, grid=.020)

    hinge_l, hinge_r = (-1.047, .607), (1.018, .608)
    flap = edge_path([
        (hinge_l, (-.822, .455), (-.370, .225), (-.054, .081)),
        ((-.054, .081), (.018, .045), (.107, .023), (.171, .094)),
        ((.171, .094), (.367, .277), (.769, .477), hinge_r),
        (hinge_r, (.327, .619), (-.462, .652), hinge_l),
    ], 47, .0039)
    sheet('Lifted envelope flap', flap, flap_sheet, .0052, paper, thickness)
    fiber_mesh(flap, flap_sheet, fibers, 28, True)
    fiber_mesh(foundation, ruffled_surface, fibers, 45, False)
    stamp_object(postage, rim)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format='GLB', export_tangents=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'envelope.blend'), compress=True)
    print(f'Envelope GLB: {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
