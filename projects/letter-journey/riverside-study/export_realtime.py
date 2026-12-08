"""Export the static riverside geometry for the realtime Three.js shot."""

from pathlib import Path
import sys

import bpy


STUDY = Path(__file__).resolve().parent
SOURCE = STUDY / "riverside.blend"
OUTPUT = STUDY.parent / "app" / "src" / "assets" / "riverside.glb"
SHARED_MESH_GROUPS = {"Further town", "Further foliage"}

# Split by subject to preserve the option to tune shadows by group while
# batching the hundreds of small masonry and window objects.
GROUPS = {
    "River banks": ("Riverbank", "Quay masonry", "Quay cap", "Towpath flag"),
    "Stone crossings": ("Near stone crossing", "Distant stone crossing"),
    "River lamps": ("Bridge lanterns", "Lantern post", "Lantern glazing", "Lantern frame", "Lantern caps"),
    "Riverside houses": ("Riverside bookbinder", "Crooked guild house", "Window tower"),
    "Further town": ("Town silhouette ",),
    "Cut paper foliage": ("Layered bark and branches", "Curled individually cut leaves", "Pressed veins on foreground leaves"),
    "Further foliage": ("Bank tree ",),
    "Horizon layers": ("Layered horizon",),
}


def set_selection(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def flatten_material(material):
    """Keep existing texture maps, replacing unsupported procedural inputs."""
    if material is None or material.node_tree is None:
        return
    tree = material.node_tree
    surface = next((node for node in tree.nodes if node.type == "BSDF_PRINCIPLED"), None)
    if surface is None:
        return
    for name in ("Base Color", "Roughness", "Metallic", "Normal"):
        socket = surface.inputs[name]
        if not socket.is_linked:
            continue
        node = socket.links[0].from_node
        if node.type == "TEX_IMAGE" or node.type == "NORMAL_MAP":
            continue
        for connection in tuple(socket.links):
            tree.links.remove(connection)
        if name == "Base Color":
            socket.default_value = material.diffuse_color
        elif name == "Roughness":
            socket.default_value = 0.84


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
    scene = bpy.context.scene
    # Rebuild the receiving tower in memory, keeping the saved still independent.
    sys.path.insert(0, str(STUDY))
    from houses import build_window_tower

    for obj in list(scene.objects):
        if obj.name.startswith("Window tower ·"):
            bpy.data.objects.remove(obj, do_unlink=True)
    build_window_tower(scene)
    groups = {
        name: [obj for obj in scene.objects if obj.type == "MESH" and obj.name.startswith(prefixes)]
        for name, prefixes in GROUPS.items()
    }
    materials = {slot.material for objects in groups.values() for obj in objects for slot in obj.material_slots}
    for material in materials:
        flatten_material(material)

    batches = []
    for name, objects in groups.items():
        if not objects:
            raise RuntimeError(f"Expected at least one object in {name!r}")
        if name in SHARED_MESH_GROUPS:
            # These are copies of linked meshes. Their geometry can be shared in
            # the GLB even though each copy must remain a separate node.
            batches.extend(objects)
            continue
        if name in {"Stone crossings", "River banks"}:
            for obj in objects:
                for modifier in tuple(obj.modifiers):
                    if modifier.type == "BEVEL":
                        if obj.name == "Distant stone crossing":
                            obj.modifiers.remove(modifier)
                        else:
                            modifier.segments = 1
        set_selection(objects)
        bpy.ops.object.convert(target="MESH")
        if len(bpy.context.selected_objects) > 1:
            bpy.ops.object.join()
        batch = bpy.context.object
        batch.name = name
        batches.append(batch)

    set_selection(batches)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT), export_format="GLB", use_selection=True,
        export_yup=True, export_materials="EXPORT", export_animations=False,
    )
    print(f"Exported {len(batches)} selected nodes to {OUTPUT}")


if __name__ == "__main__":
    main()
