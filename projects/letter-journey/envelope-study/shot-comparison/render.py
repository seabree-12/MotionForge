"""Render the new envelope in the established riverside shot."""
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent
DUSK = ROOT.parents[1] / "asset-study" / "dusk-study" / "dusk.blend"
MODEL = ROOT.parent / "app" / "src" / "assets" / "envelope.glb"
OLD_PARTS = (
    "curved handmade paper envelope",
    "lifted flap",
    "subtle fold crease",
    "aged rectangular perforated stamp",
    "stamp border",
    "stamp emblem",
)


def local_width(obj):
    x_coordinates = [corner[0] for corner in obj.bound_box]
    return max(x_coordinates) - min(x_coordinates)


def replace_envelope(scene):
    old_body = scene.objects[OLD_PARTS[0]]
    pose = old_body.matrix_world.copy()
    width = local_width(old_body)

    existing = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(MODEL))
    imported = set(scene.objects) - existing
    body = next(obj for obj in imported if obj.name == "Folded envelope base")
    scale = width / local_width(body)
    holder = bpy.data.objects.new("Riverside envelope", None)
    scene.collection.objects.link(holder)
    holder.matrix_world = pose
    holder.scale = Vector((scale, scale, scale))
    for obj in imported:
        if obj.parent not in imported:
            obj.parent = holder

    for obj in existing:
        if obj.name.startswith(OLD_PARTS):
            bpy.data.objects.remove(obj, do_unlink=True)

    return width, scale


def main():
    bpy.ops.wm.open_mainfile(filepath=str(DUSK))
    scene = bpy.context.scene
    width, scale = replace_envelope(scene)

    # The camera, render settings and lights remain from the saved dusk shot.
    scene.render.filepath = str(ROOT / "riverside-envelope.png")
    print(f"Envelope width {width:.3f}, asset scale {scale:.3f}, camera {scene.camera.name}")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
