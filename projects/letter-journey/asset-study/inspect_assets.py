import bpy
for file in ('house.glb','tree.glb'):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 bpy.ops.import_scene.gltf(filepath='assets/'+file)
 for o in bpy.context.selected_objects:
  print('ASSET',file,o.name,o.type,tuple(round(x,2) for x in o.location),tuple(round(x,2) for x in o.dimensions))
