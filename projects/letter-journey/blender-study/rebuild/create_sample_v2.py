import bpy, math, random, os
from mathutils import Vector
from math import sin,cos,pi
random.seed(27); base=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=True;s.render.resolution_x=1200;s.render.resolution_y=675;s.render.resolution_percentage=100;s.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('cool dusk') if not bpy.data.worlds else bpy.data.worlds[0];s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs['Color'].default_value=(.2,.23,.35,1);w.node_tree.nodes['Background'].inputs['Strength'].default_value=.38

def material(name,c,rough=.8,scale=12,bump=.02,fibre=False,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 coord=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeMapping');mapping.inputs['Scale'].default_value=(1,12 if fibre else 1,1);noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=4;l.new(coord.outputs['Generated'],mapping.inputs['Vector']);l.new(mapping.outputs['Vector'],noise.inputs['Vector'])
 b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.30;b.inputs['Distance'].default_value=bump;l.new(noise.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],p.inputs['Normal'])
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(*[v*.72 for v in c],1);ramp.color_ramp.elements[1].color=(*[min(v*1.12,1) for v in c],1);l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],p.inputs['Base Color']);return m
paper=material('aged fibrous paper',(.72,.52,.32),.92,32,.025,True);plaster=material('pigmented paper plaster',(.57,.37,.24),.94,13,.035);wood=material('aged dark wood',(.20,.095,.055),.9,20,.018,True);stone=material('cut stone',(.42,.34,.27),.92,14,.03);roof=material('terracotta paper',(.32,.13,.08),.9,18,.018,True);water=material('river teal',(.13,.23,.24),.23,3,.09,False,.18);ink=material('old stamp',(.32,.11,.07),.9,25,.01,True)
leaves=[material('leaf'+str(i),c,.9,20,.014,True) for i,c in enumerate([(.43,.30,.14),(.55,.37,.19),(.28,.27,.12),(.37,.31,.15)])]
win=bpy.data.materials.new('golden window');win.use_nodes=True;p=win.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.75,.35,.1,1);p.inputs['Emission Color'].default_value=(1,.36,.08,1);p.inputs['Emission Strength'].default_value=.8

def mesh(name,vs,fs,mat):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update();o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o

def curve(name,points,r,mat):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=12;c.bevel_depth=r;c.bevel_resolution=3;sp=c.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
 for p,co in zip(sp.bezier_points,points):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o

def extrude(name,outline,y,depth,mat):
 n=len(outline);v=[(x,y,z) for x,z in outline]+[(x,y+depth,z) for x,z in outline];return mesh(name,v,[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat)
def beam(name,a,b,r,mat):return curve(name,[a,b],r,mat)
# Handmade building silhouette rather than repeated cube facades.
outline=[(1.1,0),(5.7,0),(5.7,4.35),(5.17,4.4),(5.13,4.94),(4.85,5.18),(4.53,5.01),(4.5,4.54),(4.04,4.58),(3.96,5.15),(3.24,6.0),(2.31,5.34),(2.24,4.6),(1.15,4.45)]
extrude('asymmetric sculpted house',outline,2.8,1.4,plaster)
def arch(x,z,w,h):
 def silhouette(w,h,z):
  R=w/2;spring=z+h-R;return [(-R,z),(R,z),(R,spring)]+[(R*cos(i*pi/20),spring+R*sin(i*pi/20)) for i in range(1,21)]
 for name,width,height,base,y,m in [('stone surround',w,h,z,2.65,stone),('deep recess',w*.8,h*.92,z+.08,2.60,wood),('warm glass',w*.62,h*.80,z+.16,2.56,win)]:extrude(name,[(x+a,b) for a,b in silhouette(width,height,base)],y,.05,m)
 beam('mullion',(x,2.51,z+.2),(x,2.51,z+h-.15),.022,wood);beam('crossbar',(x-w*.3,2.5,z+h*.52),(x+w*.3,2.5,z+h*.52),.02,wood);beam('sill',(x-w*.55,2.45,z),(x+w*.55,2.45,z),.055,stone)
for q in [(1.8,2.2,.72,1.45),(3.0,2.65,.90,1.68),(4.45,2.45,.77,1.5),(1.8,.48,.74,1.25),(3.38,.48,.85,1.45),(4.9,.48,.66,1.25)]:arch(*q)
# Riverbank stone anchors building; filled gable closes the roof.
mesh('stone quay',[(.8,1.6,-.28),(6.6,1.6,-.28),(6.6,5,-.28),(.8,5,-.28),(.8,1.6,.05),(6.6,1.6,.05),(6.6,5,.05),(.8,5,.05)],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],stone)
extrude('enclosed irregular upper gable',[(1.05,4.37),(2.24,5.40),(3.24,6.04),(5.8,4.48)],2.77,1.4,plaster)
# Asymmetric sloping roof as sculpted paper sheets
rv=[(1.0,2.35,4.45),(2.25,2.35,5.47),(3.24,2.35,6.1),(5.85,2.35,4.55),(1.,4.55,4.45),(2.25,4.55,5.47),(3.24,4.55,6.1),(5.85,4.55,4.55)]
mesh('sculpted stepped roof',rv,[(0,1,5,4),(1,2,6,5),(2,3,7,6)],roof)
for a,b in [(rv[0],rv[1]),(rv[1],rv[2]),(rv[2],rv[3])]:beam('rough eaves',a,b,.065,wood)
for i in range(31):
 x=1.10+i*.15;z=4.45+(x-1.)*.74 if x<3.24 else 6.1-(x-3.24)*.59
 for j in range(5):
  y=2.42+j*.36+random.uniform(-.025,.025);d=.10 if x<3.24 else -.09
  mesh('individual weathered tiles',[(x,y,z+.03),(x+.17,y+.01,z+d+.03),(x+.17,y+.30,z+d+.03),(x,y+.30,z+.03)],[(0,1,2,3)],random.choice([roof,roof,wood]))
beam('heavy timber lower', (1.14,2.49,1.83),(5.72,2.49,1.83),.10,wood)
beam('wood corner left',(1.19,2.49,.0),(1.19,2.49,4.4),.085,wood)
beam('wood corner right',(5.63,2.49,.0),(5.63,2.49,4.35),.085,wood)
beam('balcony sill',(2.4,2.14,1.97),(4.24,2.14,1.97),.095,wood)
beam('balcony rail',(2.5,2.17,2.55),(4.1,2.17,2.55),.035,wood)
for x in [2.5,2.75,3.,3.25,3.5,3.75,4.]:beam('balcony upright',(x,2.17,1.98),(x,2.17,2.55),.018,wood)
# Water surface geometry
n=80;vs=[];fs=[]
for i in range(n+1):
 for j in range(n+1):
  x=-9+18*i/n;y=-8+22*j/n;vs.append((x,y,-.25+.055*sin(x*1.5+y*1.1)+.022*sin(x*4-y*1.3)))
for i in range(n):
 for j in range(n):a=i*(n+1)+j;fs.append((a,a+1,a+n+2,a+n+1))
r=mesh('dimensional water',vs,fs,water)
for p in r.data.polygons:p.use_smooth=True
# Curved tree silhouette and branch structure
trunk=curve('sinuous trunk',[(-5,-.3,-.3),(-4.9,-.2,1.5),(-4.5,.1,3.5),(-3.9,.2,5.1),(-3.,.5,6.4)],.26,wood)
for point,radius in zip(trunk.data.splines[0].bezier_points,[1.55,1.3,1.0,.65,.25]):point.radius=radius
branches=[[(-4.5,.1,3.5),(-4.,0,4.4),(-3.,.1,5.1),(-1.9,.2,5.4)],[(-4.,.1,4.8),(-3.45,0,5.5),(-2.6,.1,5.9),(-1.3,.1,6.)],[(-3.5,.2,5.6),(-2.8,0,6.3),(-1.7,.1,6.4),(-.5,.2,6.35)]]
for i,b in enumerate(branches):curve('curving branch '+str(i),b,.09-i*.02,wood)
def leaf(x,y,z,size,angle,mat):
 vs=[];N=8
 for side in (-1,1):
  for j in range(N+1):
   t=j/N;u=(t-.5)*size;v=side*sin(pi*t)*(.20+.03*sin(6*pi*t))*size
   vs.append((x+u*cos(angle)-v*sin(angle),y+.06*sin(pi*t)*size+side*.03*size,z+u*sin(angle)+v*cos(angle)))
 o=mesh('bent paper leaf',vs,[(j,j+1,N+2+j,N+1+j) for j in range(N)],mat);o.modifiers.new('leaf thickness','SOLIDIFY').thickness=.006
for k in range(3):
 b=branches[k]
 for seg in range(1,len(b)-1):
  a=Vector(b[seg]);c=Vector(b[seg+1])
  for i in range(16):
   t=(i+random.random())/16; p=a.lerp(c,t); angle=random.uniform(-1.3,1.1);size=random.uniform(.32,.70); sign=-1 if i%2 else 1; tip=p+Vector((random.uniform(-.07,.14),random.uniform(-.12,.12),sign*random.uniform(.14,.38)))
   curve('fine branch twig',[p,tip],.012,wood);leaf(tip.x,tip.y,tip.z,size,angle,random.choice(leaves))
# Sparse ivy strands grow down the edge of the building and anchor small leaves.
for k in range(3):
 x=5.2+k*.13;curve('ivy stem',[(x,2.46,4.12),(x-.1,2.45,3.55),(x+.1,2.43,3.0),(x-.04,2.42,2.55)],.015,wood)
 for j in range(8):
  z=2.65+j*.18;leaf(x+(-1 if j%2 else 1)*.11,2.41,z,.20,(-1 if j%2 else 1)*.7,random.choice(leaves))
# Envelope subdivided with curl, rough irregular silhouette and physically distinct flap.
center=Vector((-.25,-1.3,2.0));W=3.1;H=1.65;nx=48;nz=26;vs=[];fs=[]
for iz in range(nz+1):
 for ix in range(nx+1):
  u=ix/nx;v=iz/nz;x=(u-.5)*W;z=(v-.5)*H;x+=.006*sin(v*44+1)*(ix in (0,nx));z+=.007*sin(u*59)*(iz in (0,nz));y=.12*(x/W)**2+.05*sin(u*pi)*sin(v*pi)+.012*sin(x*5+z*3);vs.append((x,y,z))
for iz in range(nz):
 for ix in range(nx):a=iz*(nx+1)+ix;fs.append((a,a+1,a+nx+2,a+nx+1))
e=mesh('curved handmade paper envelope',vs,fs,paper);e.location=center;e.rotation_euler=(0,-.23,-.12);e.modifiers.new('real paper thickness','SOLIDIFY').thickness=.015
f=mesh('lifted flap',[(-W*.49,-.035,H*.49),(W*.49,-.035,H*.49),(.05,-.14,-.06),(-W*.49,-.2,H*.56)],[(0,1,2),(0,3,2)],paper);f.location=center;f.rotation_euler=e.rotation_euler;f.modifiers.new('flap thickness','SOLIDIFY').thickness=.012
rot=e.rotation_euler.to_matrix()
def ep(x,y,z):return tuple(center+rot@Vector((x,y,z)))
for pts in [[(-W*.47,-.04,-H*.47),(0,-.1,.1),(W*.47,-.04,-H*.47)],[(-W*.48,-.05,H*.48),(.05,-.14,-.06),(W*.48,-.05,H*.48)]]:curve('subtle fold crease',[ep(*p) for p in pts],.006,stone)
coords=[]
for edge in range(4):
 for i in range(12):
  t=i/12; d=.008 if i%2 else -.008
  x,z=((-0.18+.36*t,-.22+d) if edge==0 else (.18+d,-.22+.44*t) if edge==1 else (.18-.36*t,.22+d) if edge==2 else (-.18+d,.22-.44*t))
  coords.append(ep(1.06+x,-.10,.43+z))
mesh('aged rectangular perforated stamp',coords,[tuple(range(len(coords)))],ink)
# delicate inset border and emblem, on the paper, not a flat red dot
curve('stamp border',[ep(.94,-.115,.30),ep(1.18,-.115,.30),ep(1.18,-.115,.56),ep(.94,-.115,.56),ep(.94,-.115,.30)],.006,paper)
curve('stamp emblem',[ep(1.06+.065*cos(2*pi*i/20),-.12,.43+.08*sin(2*pi*i/20)) for i in range(21)],.007,paper)
back=material('cool mauve sky',(.47,.34,.38),1,2,0)
nodes=back.node_tree.nodes;links=back.node_tree.links;bs=nodes.get('Principled BSDF'); tex=nodes.new('ShaderNodeTexCoord');sep=nodes.new('ShaderNodeSeparateXYZ');links.new(tex.outputs['Generated'],sep.inputs[0]);gradient=nodes.new('ShaderNodeValToRGB');gradient.color_ramp.elements[0].color=(.85,.37,.20,1);gradient.color_ramp.elements[1].color=(.25,.22,.37,1);gradient.color_ramp.elements.new(.42).color=(.62,.39,.43,1);links.new(sep.outputs['Z'],gradient.inputs[0]);links.new(gradient.outputs[0],bs.inputs['Base Color']);links.new(gradient.outputs[0],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.32
extrude('distant dusky sky',[(-15,-1),(15,-1),(15,13),(-15,13)],13,.1,back)
def area(name,loc,target,power,color,size):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('soft gold backlight',(-4,3,5),(0,0,2),1900,(1,.48,.18),4);area('cool violet fill',(1,-7,6),(0,0,2),320,(.55,.62,1),7);area('warm skylight',(-4,-2,8),(0,1,2),850,(1,.68,.38),6)
bpy.ops.object.camera_add(location=(-.2,-13.3,3.15));cam=bpy.context.object;cam.rotation_euler=(Vector((.15,1,2.5))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=43;cam.data.dof.use_dof=True;cam.data.dof.focus_object=e;cam.data.dof.aperture_fstop=7;s.camera=cam
s.render.image_settings.file_format='PNG';s.render.filepath=os.path.join(base,'sample-v2.png');bpy.ops.wm.save_as_mainfile(filepath=os.path.join(base,'sample-v2.blend'));bpy.ops.render.render(write_still=True)
