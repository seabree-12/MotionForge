import bpy, math, random
from mathutils import Vector
from math import sin, cos, pi
random.seed(42)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1200; scene.render.resolution_y=675; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.world.color=(.22,.14,.12)
scene.view_settings.view_transform='AgX'

def material(name,color,roughness=.8, texture=0.0, metallic=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 n=m.node_tree.nodes; links=m.node_tree.links; p=n.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=roughness; p.inputs['Metallic'].default_value=metallic
 if texture:
  noise=n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value=65; noise.inputs['Detail'].default_value=3
  bump=n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=texture; bump.inputs['Distance'].default_value=.035
  links.new(noise.outputs['Fac'],bump.inputs['Height']); links.new(bump.outputs['Normal'],p.inputs['Normal'])
 return m
plaster=[material('warm plaster '+str(i),c,texture=.22) for i,c in enumerate([(0.59,.37,.23),(.69,.47,.30),(.78,.59,.40),(.55,.32,.22),(.71,.51,.34)])]
roofm=[material('terracotta '+str(i),c,texture=.18) for i,c in enumerate([(.24,.095,.065),(.37,.13,.08),(.32,.16,.11),(.43,.20,.12)])]
paper=material('fibrous ivory paper',(.78,.63,.43),texture=.38); edge=material('envelope folded edges',(.55,.36,.20),texture=.30)
stone=material('limestone warm',(.45,.37,.29),texture=.32); dark=material('aged dark wood',(.14,.075,.041),texture=.15); leafm=[material('leaf '+str(i),c,texture=.18) for i,c in enumerate([(.24,.23,.09),(.32,.29,.10),(.18,.22,.12),(.46,.34,.14)])]
water=material('river',(.12,.25,.24),.12, .15, .38)
gold=material('warm glints',(.82,.46,.19),.3,0,.35)
emission=bpy.data.materials.new('golden window glow'); emission.use_nodes=True
p=emission.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(.8,.39,.12,1); p.inputs['Emission Color'].default_value=(1,.38,.08,1); p.inputs['Emission Strength'].default_value=1.7

def mat(obj,m): obj.data.materials.append(m); return obj

def cube(name,loc,scale,m,bevel=.0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); mat(o,m)
 if bevel:
  mod=o.modifiers.new('soft paper edges','BEVEL'); mod.width=bevel; mod.segments=2
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o

def mesh(name,verts,faces,m):
 data=bpy.data.meshes.new(name); data.from_pydata(verts,[],faces); data.update(); obj=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(obj); return mat(obj,m)

def pipe(name,points,r,m):
 curve=bpy.data.curves.new(name,'CURVE'); curve.dimensions='3D'; curve.resolution_u=2; curve.bevel_depth=r; curve.bevel_resolution=2
 spline=curve.splines.new('POLY'); spline.points.add(len(points)-1)
 for p,co in zip(spline.points,points): p.co=(*co,1)
 o=bpy.data.objects.new(name,curve); bpy.context.collection.objects.link(o); return mat(o,m)

def cone_between(a,b,r1,r2,m,name):
 a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=r1,radius2=r2,depth=d.length,location=(a+b)/2); o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return mat(o,m)
# river grid with actual rolling geometry
verts=[]; faces=[]; nx=64; ny=88
for j in range(ny+1):
 y=-12+j*34/ny
 for i in range(nx+1):
  x=-5.1+i*10.2/nx; z=.08+0.045*sin(y*1.8+x*1.15)+.028*sin(y*4.1-x*1.9)
  verts.append((x,y,z))
for j in range(ny):
 for i in range(nx):
  k=j*(nx+1)+i; faces.append((k,k+1,k+nx+2,k+nx+1))
o=mesh('sculpted river',verts,faces,water)
for p in o.data.polygons:p.use_smooth=True
# layered riverbanks
for side in (-1,1):
 cube('stone quay',(side*5.5,5,-.5),(1.4,36,1),stone,.08)
 cube('quay stone cap',(side*5.05,5,.1),(.25,36,.25),stone,.04)
for i in range(85):
 y=random.uniform(-9,18); x=random.uniform(-4.8,4.8); w=random.uniform(.1,.7); z=.15+0.045*sin(y*1.8+x*1.15)+.028*sin(y*4.1-x*1.9)
 if random.random() < .5: pipe('water glimmer',[(x-w,y,z),(x,y+.04,z+.003),(x+w,y,z)],.008,gold)
# buildings have 3D walls and tiled pitched roof; face river at x side
for side in (-1,1):
 for i in range(8):
  y=1+i*3.3+random.uniform(-.65,.65); width=random.uniform(2.15,3.5); depth=random.uniform(2.4,4.5); h=random.uniform(2.9,6.8); x=side*(6.1+depth/2+random.uniform(0,1.1)); wall=random.choice(plaster); rm=random.choice(roofm)
  cube('house plaster', (x,y,h/2+.35),(depth,width,h),wall,.05)
  z=h+.35; roofrise=1.0+random.random()*.65; x0=x-depth/2-.18;x1=x+depth/2+.18;y0=y-width/2-.2;y1=y+width/2+.2
  mesh('pitched paper roof',[(x0,y0,z),(x1,y0,z),((x0+x1)/2,y0,z+roofrise),(x0,y1,z),(x1,y1,z),((x0+x1)/2,y1,z+roofrise)],[(0,1,2),(3,5,4),(0,2,5,3),(1,4,5,2)],rm)
  # tile seams running across pitched roof
  for k in range(1,7):
   q=k/7; xx=x0+(x1-x0)*q; zz=z+roofrise*(1-abs(2*q-1)); pipe('roof seam',[(xx,y0,zz+.015),(xx,y1,zz+.015)],.012,edge)
  # Independent small gables break the long row of box silhouettes.
  if i % 3 != 1:
   face=x-side*(depth/2+.06); gw=width*.56; gz=z-.05; gh=random.uniform(.55,1.05)
   mesh('river-facing gable',[(face,y-gw/2,gz),(face,y+gw/2,gz),(face,y,gz+gh)],[(0,1,2)],wall)
   for yj in (-1,1): pipe('gable dark trim',[(face-side*.02,y+gw*.5*yj,gz),(face-side*.02,y,gz+gh)],.05,dark)
   cube('attic window dark', (face-side*.06,y,gz+.30),(.07,.32,.38),dark,.03)
   cube('attic window warm', (face-side*.11,y,gz+.30),(.03,.23,.29),emission,.02)
  # windows on facade toward river: small recessed warm insets and slim mullions
  xf=x-side*(depth/2+.025)
  for floor in range(1,int(h/1.7)+1):
   wz=.9+floor*1.4
   if wz>h-.45: continue
   for wy in (y-.73,y+.65):
    cube('window dark frame',(xf,wy,wz),(.10,.76,1.04),dark,.025)
    cube('illuminated glass',(xf-side*.06,wy,wz),(.03,.60,.88),emission,.015)
    cube('window mullion',(xf-side*.09,wy,wz),(.035,.035,.90),dark)
    cube('window crossbar',(xf-side*.09,wy,wz),(.035,.62,.035),dark)
    cube('window sill',(xf-side*.08,wy,wz-.56),(.17,.92,.11),stone,.02)
  # timber facade and little chimney
  for wy in (y-width*.48,y+width*.48): cube('corner beam',(xf-side*.09,wy,h/2+.35),(.15,.13,h),dark)
  cube('chimney',(x+depth*.22,y+.35,z+roofrise+.35),(.38,.38,.9),stone,.025)
  if i%2==0:
   wy=y+random.uniform(-.4,.4); wz=min(h-.5,2.8); bx=xf-side*.28
   cube('balcony base',(bx,wy,wz-.68),(.66,1.6,.16),dark,.025)
   cube('balcony rail',(bx-side*.25,wy,wz-.12),(.07,1.55,.08),dark,.012)
   for n in range(7): cube('balcony spindle',(bx-side*.25,wy-.68+n*.225,wz-.35),(.05,.05,.55),dark,.01)
# stone bridge: paired curved profiles and masonry rail posts
by=11.0
for side in (-1,1):
 y=by+side*.65
 points=[]
 for k in range(33):
  x=-5.05+10.1*k/32; z=.8+2.2*math.sqrt(max(0,1-(x/5.05)**2)); points.append((x,y,z))
 pipe('stone bridge arch',points,.25,stone)
 # Paper stone faces fill the area above the arch, with visible masonry joints.
 for k in range(32):
  x1=-5.05+10.1*k/32; x2=-5.05+10.1*(k+1)/32
  z1=.8+2.2*math.sqrt(max(0,1-(x1/5.05)**2)); z2=.8+2.2*math.sqrt(max(0,1-(x2/5.05)**2))
  mesh('bridge stone spandrel',[(x1,y,z1),(x2,y,z2),(x2,y,3.38),(x1,y,3.38)],[(0,1,2,3)],stone)
  if k%2==0: pipe('bridge masonry seam',[(x1,y-.02,z1+.12),(x1,y-.02,3.35)],.009,dark)
 cube('bridge rail',(0,y,3.75),(10.6,.18,.18),stone,.04)
 for j in range(16):cube('balustrade',(-5+j*(10/15),y,3.44),(.12,.16,.62),stone,.03)
cube('bridge deck',(0,by,3.05),(10.5,1.65,.3),stone,.07)
# foreground stylised tree with layered, individually curved leaves
trunk_base=Vector((-6.0,-5,0)); trunk_top=Vector((-6,-3.8,8.8)); cone_between(trunk_base,trunk_top,.8,.26,dark,'foreground trunk')
for i in range(20):
 t=random.uniform(.28,.95); start=trunk_base.lerp(trunk_top,t); end=start+Vector((random.uniform(-1.8,4.4),random.uniform(-1,3),random.uniform(.6,2.5)))
 cone_between(start,end,.12,.025,dark,'branch')
 for j in range(12):
  u=random.uniform(.25,1.15); loc=start.lerp(end,u)+Vector((random.uniform(-.65,.65),random.uniform(-.55,.55),random.uniform(-.35,.55)))
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=1,location=loc); o=bpy.context.object; o.name='cut paper leaf'; o.scale=(random.uniform(.16,.35),random.uniform(.08,.17),random.uniform(.015,.035));o.rotation_euler=(random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,1)); mat(o,random.choice(leafm))
  for poly in o.data.polygons: poly.use_smooth=True
# sky and sun
sky=material('sky backdrop',(.66,.43,.38),.9)
cube('painted sky',(0,26,10),(60,.2,30),sky)
mountain=material('distant paper mountains',(.36,.28,.28),texture=.12)
mountain2=material('near paper mountains',(.40,.30,.27),texture=.12)
mesh('far mountain silhouette',[(-30,24,0),(-30,24,6),(-19,24,9),(-12,24,5),(-8,24,8),(-3,24,4),(3,24,7),(10,24,4),(16,24,8),(30,24,5),(30,24,0)],[(0,1,2,3,4,5,6,7,8,9,10)],mountain)
mesh('near mountain silhouette',[(-30,23,0),(-30,23,4),(-18,23,6),(-10,23,3),(-6,23,5),(0,23,2),(7,23,4),(14,23,3),(21,23,6),(30,23,3),(30,23,0)],[(0,1,2,3,4,5,6,7,8,9,10)],mountain2)
sunmat=bpy.data.materials.new('sun');sunmat.diffuse_color=(1,.65,.28,1);sunmat.use_nodes=True
p=sunmat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(1,.55,.20,1);p.inputs['Emission Color'].default_value=(1,.35,.08,1);p.inputs['Emission Strength'].default_value=1.2
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1.3,location=(-3,25,7)); mat(bpy.context.object,sunmat)
# floating envelope, front facing camera, with lifted triangular folded flap
# plane is in X/Z plane, facing camera (-Y)
def envelope():
 pivot=bpy.data.objects.new('floating letter',None); bpy.context.collection.objects.link(pivot);pivot.location=(.2,-2.5,2.1);pivot.rotation_euler=(math.radians(8),math.radians(-12),math.radians(-5))
 def panel(name,coords,material):
  o=mesh(name,coords,[(0,1,2)] if len(coords)==3 else [(0,1,2,3)],material);o.parent=pivot;return o
 panel('envelope main', [(-1.45,0,-.79),(1.41,0,-.83),(1.45,0,.79),(-1.42,0,.83)],paper)
 panel('lower left fold',[(-1.43,-.014,-.78),(0,-.014,.10),(-1.42,-.014,.80)],edge)
 panel('lower right fold',[(1.41,-.018,-.8),(1.44,-.018,.77),(0,-.018,.10)],paper)
 panel('envelope flap',[(-1.42,-.025,.8),(1.44,-.025,.77),(.04,-.08,-.13)],paper)
 for y,z in [(-.055,.7),(-.075,-.77)]:
  for j in range(4):
   o=pipe('uneven paper edge', [(-1.41+j*.69,y,z),(-1.2+j*.69,y,z+.008),( -1.05+j*.69,y,z-.004)],.008,edge);o.parent=pivot
 # crease lines
 for coords in [[(-1.4,-.071,-.8),(0,-.071,.05),(1.4,-.071,-.8)],[(-1.42,-.071,.8),(0,-.071,-.13),(1.42,-.071,.8)]]:
  o=pipe('fold seam',coords,.007,edge);o.parent=pivot
 stamp=cube('old stamp',(0,0,0),(.37,.025,.42),roofm[1],.008);stamp.parent=pivot;stamp.location=(1,-.075,.51)
 return pivot
letter=envelope()
# lighting
world=bpy.data.worlds.new('dusk ambience') if not bpy.data.worlds else bpy.data.worlds[0]; scene.world=world;world.use_nodes=True; world.node_tree.nodes['Background'].inputs[0].default_value=(.34,.24,.19,1); world.node_tree.nodes['Background'].inputs[1].default_value=.5
bpy.ops.object.light_add(type='AREA', location=(-5,-3,12)); light=bpy.context.object; light.name='large warm sunset'; light.data.energy=1600;light.data.color=(1,.58,.30);light.data.shape='DISK';light.data.size=8;light.rotation_euler=(Vector((0,3,1))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA',location=(3,-8,8)); light=bpy.context.object;light.data.energy=950;light.data.color=(1,.76,.56);light.data.size=8;light.rotation_euler=(Vector((0,2,2))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='SUN',location=(-7,10,10));light=bpy.context.object;light.data.energy=1.1;light.data.color=(1,.69,.46);light.rotation_euler=(math.radians(25),math.radians(-22),math.radians(-150))
# fixed cinematic frame
bpy.ops.object.camera_add(location=(-2.7,-16.5,4.2)); cam=bpy.context.object; cam.rotation_euler=(Vector((.8,2.8,2.2))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=38;cam.data.dof.use_dof=True;cam.data.dof.focus_object=letter;cam.data.dof.aperture_fstop=6.3;scene.camera=cam
scene.render.filepath=str(bpy.path.abspath('//frame.png'))
bpy.ops.wm.save_as_mainfile(filepath=str(bpy.path.abspath('//scene.blend')))
bpy.ops.render.render(write_still=True)
