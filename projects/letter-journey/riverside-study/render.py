"""Assemble and render the rebuilt paper riverside from the established camera."""
import importlib.util
import os
import sys
from pathlib import Path

import bpy


ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from bridge import build_bridges


BASE = ROOT.parent / 'asset-study' / 'dusk-study' / 'dusk.blend'
ENVELOPE = ROOT.parent / 'envelope-study' / 'shot-comparison' / 'render.py'

REPLACED = {
    'bridge': ('Bridge cut masonry', 'Bridge abutment'),
    'houses': ('CC0 Mint house / Mesh', 'Town silhouette 1', 'Town silhouette 2'),
    'tree': ('CC0 Mint tree / Mesh', 'Bank tree 1'),
    'water': ('River waves',),
}


def load_source(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def remove_previous_objects(scene, part):
    for obj in tuple(scene.objects):
        if any(obj.name == name or obj.name.startswith(name + '.') for name in REPLACED[part]):
            bpy.data.objects.remove(obj, do_unlink=True)


def main():
    bpy.ops.wm.open_mainfile(filepath=str(BASE))
    scene = bpy.context.scene
    load_source('envelope_comparison', ENVELOPE).replace_envelope(scene)
    draft = bool(os.getenv('RIVERSIDE_DRAFT'))
    parts = os.getenv('RIVERSIDE_PARTS', 'bridge,houses,tree,water').split(',')
    for part in parts:
        remove_previous_objects(scene, part)
        if part == 'bridge':
            build_bridges(scene)
        else:
            module = load_source(part, ROOT / f'{part}.py')
            getattr(module, 'build_houses' if part == 'houses' else f'build_{part}')(scene)

    haze = bpy.data.materials['Thin cool river haze']
    scatter = next(node for node in haze.node_tree.nodes if node.type == 'VOLUME_SCATTER')
    scatter.inputs['Density'].default_value = .0039

    if draft:
        scene.cycles.samples = 20
        scene.render.resolution_percentage = 60
        scene.render.filepath = str(ROOT / 'draft.png')
    else:
        scene.render.filepath = '//riverside.png'
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'riverside.blend'), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
