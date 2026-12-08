import bpy, math, random
from mathutils import Vector
from math import sin, cos, pi
random.seed(42)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.samples=48
scene.cycles.use_denoising=True
scene.render.resolution_x=1200; scene.render.resolution_y=675; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.world.color=(.22,.14,.12)
scene.view_settings.view_transform='AgX'; scene.view_settings.look='AgX - Medium High Contrast'

def material(name,color,roughness=.8, texture=0.0, metallic=0):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 n=m.node_tree.nodes; links=m.node_tree.links; p=n.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=roughness; p.inputs['Metallic'].default_value=metallic
 if texture:
  noise=n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value=65; noise.inputs['Detail'].default_value=3
  bump=n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=texture; bump.inputs['Distance'].default_value=.035
  links.new(noise.outputs['Fac'],bump.inputs['Height']); links.new(bump.outputs['Normal'],p.inputs['Normal'])
  mix=n.new('ShaderNodeMixRGB'); mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.14;mix.inputs[1].default_value=(*color,1)
  links.new(noise.outputs['Fac'],mix.inputs[2]);links.new(mix.outputs[0],p.inputs['Base Color'])
 return m
plaster=[material('warm plaster '+str(i),c,texture=.22) for i,c in enumerate([(0.59,.37,.23),(.69,.47,.30),(.78,.59,.40),(.55,.32,.22),(.71,.51,.34)])]
roofm=[material('terracotta '+str(i),c,texture=.18) for i,c in enumerate([(.24,.095,.065),(.37,.13,.08),(.32,.16,.11),(.43,.20,.12)])]
paper=material('fibrous ivory paper',(.78,.63,.43),texture=.38); edge=material('envelope folded edges',(.55,.36,.20),texture=.30)
stone=material('limestone warm',(.45,.37,.29),texture=.32); dark=material('aged dark wood',(.14,.075,.041),texture=.15); leafm=[material('leaf '+str(i),c,texture=.18) for i,c in enumerate([(.24,.23,.09),(.32,.29,.10),(.18,.22,.12),(.46,.34,.14)])]
water=material('river',(.14,.25,.25),.34, .19, .10)
gold=material('warm glints',(.82,.46,.19),.3,0,.35)
emission=bpy.data.materials.new('golden window glow'); emission.use_nodes=True
p=emission.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(.8,.39,.12,1); p.inputs['Emission Color'].default_value=(1,.38,.08,1); p.inputs['Emission Strength'].default_value=1.7

def mat(obj,m): obj.data.materials.append(m); return obj

def cube(name,loc,scale,m,bevel=.0):
 x,y,z=[v/2 for v in scale]
 data=bpy.data.meshes.new(name);data.from_pydata([(-x,-y,-z),(-x,-y,z),(-x,y,-z),(-x,y,z),(x,-y,-z),(x,-y,z),(x,y,-z),(x,y,z)],[],[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)]);data.update()
 o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.location=loc;mat(o,m)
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

def arch_window(axis,face,center,z,side):
 # A cut-paper arched pane with a separate dark sculpted frame and slender mullions.
 rad=.31; bottom=z-.5; shoulder=z+.18
 def xyz(t,h,offset=0): return (face+offset,center+t,h) if axis=='X' else (center+t,face+offset,h)
 offset=-side*.015
 outline=[xyz(-rad,bottom,offset),xyz(-rad,shoulder,offset)]
 for k in range(1,13):
  a=math.pi-k*math.pi/12; outline.append(xyz(rad*math.cos(a),shoulder+rad*math.sin(a),offset))
 outline.append(xyz(rad,bottom,offset))
 mesh('arched golden pane',outline,[tuple(range(len(outline)))],emission)
 pipe('carved arched window',outline+[outline[0]],.045,dark)
 pipe('arched window mullion',[xyz(0,bottom,offset-.018),xyz(0,shoulder+rad,offset-.018)],.018,dark)
 pipe('arched window crossbar',[xyz(-rad,z-.03,offset-.018),xyz(rad,z-.03,offset-.018)],.018,dark)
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
# Light on the water is produced by the warm area light and water material.
# buildings have 3D walls and tiled pitched roof; face river at x side
for side in (-1,1):
 for i in range(8):
  if side == -1 and i < 4: continue
  y=1+i*3.3+random.uniform(-.8,.8); width=random.uniform(2.0,3.6); depth=random.uniform(2.3,4.6); h=random.uniform(2.7,7.0); x=side*(6.1+depth/2+random.uniform(0,1.7)); wall=random.choice(plaster); rm=random.choice(roofm)
  cube('house plaster', (x,y,h/2+.35),(depth,width,h),wall,.05)
  z=h+.35; roofrise=1.0+random.random()*.65; x0=x-depth/2-.18;x1=x+depth/2+.18;y0=y-width/2-.2;y1=y+width/2+.2
  mesh('pitched paper roof',[(x0,y0,z),(x1,y0,z),((x0+x1)/2,y0,z+roofrise),(x0,y1,z),(x1,y1,z),((x0+x1)/2,y1,z+roofrise)],[(0,1,2),(3,5,4),(0,2,5,3),(1,4,5,2)],rm)
  # tile seams running across pitched roof
  # Individually overlapping, weathered clay-paper shingles with small edge variations.
  for band in range(2):
   for row in range(7):
    q=.045+(row+.5)*.065
    xx=(x0+(x1-x0)*q) if band==0 else (x1-(x1-x0)*q)
    zz=z+roofrise*(1-abs((xx-x)*2/(x1-x0)))
    for col in range(11):
     yy=y0+(col+.5+(row%2)*.35)*(y1-y0)/11
     if yy>y1: continue
     tile=cube('hand cut roof shingle',(xx,yy,zz+.025),((x1-x0)*.075,(y1-y0)*.095,.035),random.choice(roofm),.008)
     tile.rotation_euler.y=(-1 if band==0 else 1)*math.atan(roofrise/((x1-x0)/2))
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
    if (i+floor)%3 != 0: arch_window('X',xf-side*.09,wy,wz,side)
    else:
     cube('window dark frame',(xf,wy,wz),(.10,.76,1.04),dark,.025)
     cube('illuminated glass',(xf-side*.06,wy,wz),(.03,.60,.88),emission,.015)
     cube('window mullion',(xf-side*.09,wy,wz),(.035,.035,.90),dark)
     cube('window crossbar',(xf-side*.09,wy,wz),(.035,.62,.035),dark)
    cube('window sill',(xf-side*.08,wy,wz-.56),(.17,.92,.11),stone,.02)
  # timber facade and little chimney
  for wy in (y-width*.48,y+width*.48): cube('corner beam',(xf-side*.09,wy,h/2+.35),(.15,.13,h),dark)
  cube('chimney',(x+depth*.22,y+.35,z+roofrise+.35),(.38,.38,.9),stone,.025)
  # The near end of every building faces the camera; dress it as a usable facade.
  yf=y-width/2-.045
  for level in range(1,int(h/1.45)+1):
   wz=.45+level*1.35
   if wz>h-.3: continue
   for wx in (x-depth*.23,x+depth*.20):
    if (i+level)%3 != 1: arch_window('Y',yf-.10,wx,wz,1)
    else:
     cube('front window surround',(wx,yf,wz),(.72,.11,1.05),dark,.035)
     cube('front window warm pane',(wx,yf-.07,wz),(.58,.035,.89),emission,.02)
     cube('front window crossbar',(wx,yf-.10,wz),(.60,.03,.035),dark)
     cube('front window mullion',(wx,yf-.10,wz),(.035,.03,.9),dark)
    cube('front window stone sill',(wx,yf-.08,wz-.55),(.83,.18,.09),stone,.02)
  # Warped vertical trim and smaller protruding paper porch keep wall silhouettes varied.
  for wx in (x-depth*.47,x+depth*.47):cube('front corner timber',(wx,yf-.03,h/2+.35),(.13,.13,h),dark,.018)
  if i%3==0:
   cube('projecting porch',(x,yf-.14,.75),(depth*.53,.32,1.5),random.choice(plaster),.035)
   cube('porch roof ledge',(x,yf-.19,1.55),(depth*.62,.4,.13),rm,.03)
  if i%2==0:
   for floor in range(1,min(3,int(h/1.45)+1)):
    wz=.45+floor*1.35
    for wx in (x-depth*.23,x+depth*.20):
     cube('flower box',(wx,yf-.20,wz-.59),(.7,.22,.14),dark,.02)
     for f in range(6):
      fx=wx-.27+f*.11; fz=wz-.46+random.uniform(0,.09)
      cube('small flower',(fx,yf-.22,fz),(.1,.08,.1),random.choice(leafm+[roofm[1]]),.025)
  if i%2==0:
   wy=y+random.uniform(-.4,.4); wz=min(h-.5,2.8); bx=xf-side*.28
   cube('balcony base',(bx,wy,wz-.68),(.66,1.6,.16),dark,.025)
   cube('balcony rail',(bx-side*.25,wy,wz-.12),(.07,1.55,.08),dark,.012)
   for n in range(7): cube('balcony spindle',(bx-side*.25,wy-.68+n*.225,wz-.35),(.05,.05,.55),dark,.01)
  # Warm layered doors, stone quoins, and foliage crawling around the facades.
  door_y=y+width*.15; door_z=1.12
  arch_window('X',xf-side*.16,door_y,door_z,side)
  for corner in (-1,1):
   for j in range(7):
    zz=.45+j*.41
    if zz>h-.3: break
    cube('irregular limestone quoin',(xf-side*.12,y+corner*(width*.47),zz),(.17,.16+random.random()*.14,.17),stone,.025)
  if i%2==0:
   vine=[(xf-side*.17,y-width*.36+.13*sin(j*.65),.4+j*.17) for j in range(int(h/.17))]
   pipe('wandering vine',vine,.022,leafm[2])
   for j in range(2,len(vine),3):
    vx,vy,vz=vine[j]; leaf=mesh('vine leaf',[(vx,vy,vz),(vx-side*.08,vy+.12,vz+.07),(vx,vy+.19,vz+.15),(vx-side*.05,vy+.06,vz+.12)],[(0,1,2,3)],random.choice(leafm))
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
# Small working waterfront lanterns, with a warm translucent paper body.
for side in (-1,1):
 for i in range(3):
  x=side*5.2; y=4+i*4.5
  cone_between((x,y,.2),(x,y,2.8),.07,.045,dark,'lamppost')
  cube('lantern paper',(x,y,3),(.38,.38,.48),emission,.035)
  for z in (2.76,3.25):cube('lantern cap',(x,y,z),(.48,.48,.08),dark,.02)
  for dx,dy in ((-.19,-.19),(.19,-.19),(-.19,.19),(.19,.19)):cube('lantern frame',(x+dx,y+dy,3),(.035,.035,.48),dark)
  bpy.ops.object.light_add(type='POINT',location=(x,y,3)); bpy.context.object.data.energy=35; bpy.context.object.data.color=(1,.48,.15); bpy.context.object.data.shadow_soft_size=.5
# foreground stylised tree with layered, individually curved leaves
trunk_base=Vector((-6.0,-5,0)); trunk_top=Vector((-6,-3.8,8.8)); cone_between(trunk_base,trunk_top,.8,.26,dark,'foreground trunk')
for i in range(20):
 t=random.uniform(.45,.85); start=trunk_base.lerp(trunk_top,t); end=start+Vector((random.uniform(-1.8,4.4),random.uniform(-1,3),random.uniform(.6,2.5)))
 cone_between(start,end,.12,.025,dark,'branch')
 for j in range(24):
  u=random.uniform(.25,1.15); loc=start.lerp(end,u)+Vector((random.uniform(-.65,.65),random.uniform(-.55,.55),random.uniform(-.35,.55)))
  o=mesh('cut paper leaf',[(-1,0,0),(-.5,-.6,0),(0,-.8,0),(.65,-.5,0),(1,0,0),(.65,.5,0),(0,.8,0),(-.5,.6,0),(0,0,.12)],[(0,1,8),(1,2,8),(2,3,8),(3,4,8),(4,5,8),(5,6,8),(6,7,8),(7,0,8)],random.choice(leafm));o.location=loc;o.scale=(random.uniform(.16,.35),random.uniform(.08,.17),random.uniform(.015,.035));o.rotation_euler=(random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,1))
  for poly in o.data.polygons: poly.use_smooth=True
# Sweep a broad canopy across the upper-left like overlapping hand-cut leaves.
for i in range(12):
 start=Vector((-6,-4,random.uniform(5.1,7.6)));end=Vector((random.uniform(-1.1,3.0),random.uniform(-2,3),random.uniform(6.8,9.8)))
 bend=start.lerp(end,.48)+Vector((random.uniform(-.35,.35),random.uniform(-.25,.25),random.uniform(-.3,.45)))
 cone_between(start,bend,.10,.045,dark,'overhead branch');cone_between(bend,end,.045,.014,dark,'overhead branch')
 for j in range(38):
  loc=start.lerp(end,random.uniform(.12,1.05))+Vector((random.uniform(-.7,.7),random.uniform(-.7,.7),random.uniform(-.38,.38)))
  o=mesh('overhead paper leaf',[(-1,0,0),(-.45,-.55,0),(.15,-.7,0),(.75,-.4,0),(1,0,0),(.6,.45,0),(0,.7,0),(-.55,.5,0),(0,0,.08)],[(0,1,8),(1,2,8),(2,3,8),(3,4,8),(4,5,8),(5,6,8),(6,7,8),(7,0,8)],random.choice(leafm))
  o.location=loc;o.scale=(random.uniform(.23,.43),random.uniform(.14,.24),.04);o.rotation_euler=(random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1.2,1.2))
  if j%7==0:
   vein=pipe('pressed leaf vein',[(-.80,0,.11),(0,0,.14),(.85,0,.11)],.012,edge);vein.parent=o
# sky and sun
sky=material('sky backdrop',(.74,.49,.45),.9)
nodes=sky.node_tree.nodes; links=sky.node_tree.links
coord=nodes.new('ShaderNodeTexCoord'); sep=nodes.new('ShaderNodeSeparateXYZ'); ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.32;ramp.color_ramp.elements[0].color=(.90,.47,.32,1)
ramp.color_ramp.elements[1].position=.70;ramp.color_ramp.elements[1].color=(.57,.45,.65,1)
links.new(coord.outputs['Generated'],sep.inputs[0]);links.new(sep.outputs['Z'],ramp.inputs[0])
noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=11;noise.inputs['Detail'].default_value=4;noise.inputs['Roughness'].default_value=.67
links.new(coord.outputs['Generated'],noise.inputs['Vector']);mul=nodes.new('ShaderNodeMath');mul.operation='MULTIPLY';mul.inputs[1].default_value=.18;links.new(noise.outputs['Fac'],mul.inputs[0])
mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MIX';links.new(mul.outputs[0],mix.inputs[0]);links.new(ramp.outputs[0],mix.inputs[1]);mix.inputs[2].default_value=(.93,.63,.58,1)
links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color']);links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Emission Color']);nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.55
cube('painted sky',(0,26,10),(110,.2,30),sky)
mountain=material('distant paper mountains',(.36,.28,.28),texture=.12)
mountain2=material('near paper mountains',(.40,.30,.27),texture=.12)
for name,yy,base,amp,m in [('far mountain silhouette',24,5.4,1.3,mountain),('near mountain silhouette',23,3.6,.85,mountain2)]:
 points=[(-45,yy,0)];points += [(x,yy,base+amp*sin(x*.18)+.25*sin(x*.56)) for x in range(-45,46,2)];points += [(45,yy,0)]
 mesh(name,points,[tuple(range(len(points)))],m)
sunmat=bpy.data.materials.new('sun');sunmat.diffuse_color=(1,.65,.28,1);sunmat.use_nodes=True
p=sunmat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(1,.55,.20,1);p.inputs['Emission Color'].default_value=(1,.35,.08,1);p.inputs['Emission Strength'].default_value=1.2
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1.55,location=(-3,25,4.1)); mat(bpy.context.object,sunmat)
# floating envelope, front facing camera, with lifted triangular folded flap
# plane is in X/Z plane, facing camera (-Y)
def envelope():
 pivot=bpy.data.objects.new('floating letter',None); bpy.context.collection.objects.link(pivot);pivot.location=(.2,-2.5,2.1);pivot.rotation_euler=(math.radians(8),math.radians(-12),math.radians(-5))
 def panel(name,coords,material):
  o=mesh(name,coords,[tuple(range(len(coords)))],material);o.parent=pivot;return o
 panel('deckle edged envelope', [(-1.45,0,-.76),(-1.27,0,-.80),(-.61,0,-.82),(.26,0,-.81),(1.37,0,-.84),(1.43,0,-.63),(1.44,0,.55),(1.41,0,.79),(.72,0,.82),(-.24,0,.80),(-1.28,0,.84),(-1.42,0,.78)],paper)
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
 for i in range(9):
  for x,z in [(.815+i*.046,.30),(.815+i*.046,.72)]:
   o=cube('stamp perforation',(0,0,0),(.022,.012,.025),paper,.005);o.parent=pivot;o.location=(x,-.092,z)
 return pivot
letter=envelope();letter.location.x=.65;letter.scale=(1.18,1.18,1.18)
# lighting
world=bpy.data.worlds.new('dusk ambience') if not bpy.data.worlds else bpy.data.worlds[0]; scene.world=world;world.use_nodes=True; world.node_tree.nodes['Background'].inputs[0].default_value=(.34,.24,.19,1); world.node_tree.nodes['Background'].inputs[1].default_value=.5
bpy.ops.object.light_add(type='AREA', location=(-5,-3,12)); light=bpy.context.object; light.name='large warm sunset'; light.data.energy=1600;light.data.color=(1,.58,.30);light.data.shape='DISK';light.data.size=8;light.rotation_euler=(Vector((0,3,1))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA',location=(3,-8,8)); light=bpy.context.object;light.data.energy=950;light.data.color=(1,.76,.56);light.data.size=8;light.rotation_euler=(Vector((0,2,2))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA',location=(-3,12,6)); light=bpy.context.object;light.name='sunset reflection softbox';light.data.energy=900;light.data.color=(1,.48,.18);light.data.size=7;light.rotation_euler=(Vector((0,0,0))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='SUN',location=(-7,10,10));light=bpy.context.object;light.data.energy=1.1;light.data.color=(1,.69,.46);light.rotation_euler=(math.radians(25),math.radians(-22),math.radians(-150))
# fixed cinematic frame
bpy.ops.object.camera_add(location=(-4.6,-16.5,3.1)); cam=bpy.context.object; cam.rotation_euler=(Vector((2.0,3.8,2.4))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=38;cam.data.dof.use_dof=True;cam.data.dof.focus_object=letter;cam.data.dof.aperture_fstop=6.3;scene.camera=cam
scene.render.filepath=str(bpy.path.abspath('//frame-v4.png'))
bpy.ops.wm.save_as_mainfile(filepath=str(bpy.path.abspath('//scene-v4.blend')))
bpy.ops.render.render(write_still=True)
