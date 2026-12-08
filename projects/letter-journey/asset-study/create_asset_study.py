import bpy, os, math
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root.parent/'blender-study/rebuild/sample-v2.blend'))
keep=['Camera','cool violet fill','soft gold backlight','warm skylight','dimensional water','distant dusky sky','curved handmade paper envelope','lifted flap','subtle fold crease','aged rectangular perforated stamp','stamp border','stamp emblem']
for obj in list(bpy.data.objects):
 if not any(obj.name.startswith(x) for x in keep): bpy.data.objects.remove(obj,do_unlink=True)

def import_asset(name,path,target,height):
 bpy.ops.object.select_all(action='DESELECT'); bpy.ops.import_scene.gltf(filepath=str(path)); objs=list(bpy.context.selected_objects)
 for o in objs: o.name=name+' / '+o.name
 bpy.context.view_layer.update()
 meshes=[o for o in objs if o.type=='MESH']; mins=[min((o.matrix_world @ Vector(c))[i] for o in meshes for c in o.bound_box) for i in range(3)]; maxs=[max((o.matrix_world @ Vector(c))[i] for o in meshes for c in o.bound_box) for i in range(3)]
 f=height/(maxs[2]-mins[2]); center=((mins[0]+maxs[0])/2,(mins[1]+maxs[1])/2,mins[2])
 for o in objs:
  o.scale*=f; o.location=(o.location-Vector(center))*f+Vector(target)
 bpy.context.view_layer.update()
 print('IMPORTED',name,'meshes',len(meshes),'scale',f)
 return objs
import_asset('CC0 Mint house',root/'assets/house.glb',(3.45,3.5,0),5.6)
import_asset('CC0 Mint tree',root/'assets/tree.glb',(-5.2,1.2,0),5.5)
bpy.ops.mesh.primitive_cube_add(size=1, location=(3.45,3.5,-.14))
quay=bpy.context.object; quay.name='Simple display quay'; quay.dimensions=(6,5,.28); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
quay.data.materials.append(bpy.data.materials.get('cut stone'))
# Actual downloaded ambientCG material used for the letter, with image packed into blend.
paper=bpy.data.materials.new('ambientCG Paper006 CC0');paper.use_nodes=True;n=paper.node_tree.nodes;l=paper.node_tree.links;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=.88
coord=n.new('ShaderNodeTexCoord'); tex=n.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(root/'assets/paper/Paper006_1K-JPG_Color.jpg')); tex.image.pack();l.new(coord.outputs['Generated'],tex.inputs['Vector']);l.new(tex.outputs['Color'],p.inputs['Base Color'])
normal=n.new('ShaderNodeTexImage');normal.image=bpy.data.images.load(str(root/'assets/paper/Paper006_1K-JPG_NormalGL.jpg'));normal.image.colorspace_settings.name='Non-Color';normal.image.pack();l.new(coord.outputs['Generated'],normal.inputs['Vector']);bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.2;bump.inputs['Distance'].default_value=.02;l.new(normal.outputs['Color'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
for o in bpy.data.objects:
 if o.type=='MESH' and (o.name.startswith('curved handmade paper envelope') or o.name.startswith('lifted flap')):
  o.data.materials.clear();o.data.materials.append(paper);print('PAPER_APPLIED',o.name)
for image in bpy.data.images:
 if image.source=='FILE' and not image.packed_file:
  try:image.pack()
  except RuntimeError:pass
scene=bpy.context.scene;scene.render.resolution_x=1200;scene.render.resolution_y=675;scene.cycles.samples=32;scene.cycles.use_denoising=True;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(root/'asset-study.png')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'asset-study.blend'))
bpy.ops.render.render(write_still=True)
