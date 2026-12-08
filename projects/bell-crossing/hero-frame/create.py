"""Create an original, posed 3D still of The Tide Bell in Blender."""
import bpy
import math
import os
import random
from mathutils import Vector
from math import pi, sin, cos, sqrt

random.seed(927)
root = os.path.dirname(os.path.abspath(__file__))
preview = os.environ.get("BELL_PREVIEW") == "1"
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene

def c(code):
    code = code.lstrip('#')
    def linear(v):
        v /= 255
        return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4
    return (*(linear(int(code[i:i+2], 16)) for i in (0, 2, 4)), 1.)

def mat(name, base, rough=.52, metal=0., second=None, detail=7., bump=0., micro=140., sss=0., emission=0., shear=False):
    m = bpy.data.materials.new(name)
    m.diffuse_color = c(base)
    m.use_nodes = True
    tree = m.node_tree
    n = tree.nodes
    link = tree.links.new
    p = n.get('Principled BSDF')
    p.inputs['Base Color'].default_value = c(base)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Subsurface Weight'].default_value = sss
    p.inputs['Subsurface Radius'].default_value = (.9, .51, .32)
    if emission:
        p.inputs['Emission Color'].default_value = c(base)
        p.inputs['Emission Strength'].default_value = emission
    coord = n.new('ShaderNodeTexCoord')
    src = coord.outputs['Object']
    if second:
        noise = n.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = detail
        noise.inputs['Detail'].default_value = 3
        if shear:
            scale = n.new('ShaderNodeVectorMath')
            scale.operation = 'MULTIPLY'
            scale.inputs[1].default_value = (2., 13., 24.)
            link(src, scale.inputs[0]); link(scale.outputs[0], noise.inputs['Vector'])
        else:
            link(src, noise.inputs['Vector'])
        ramp = n.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = .16
        ramp.color_ramp.elements[1].position = .81
        ramp.color_ramp.elements[0].color = c(base)
        ramp.color_ramp.elements[1].color = c(second)
        link(noise.outputs['Fac'], ramp.inputs[0]); link(ramp.outputs[0], p.inputs['Base Color'])
    if bump:
        noise = n.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = micro
        noise.inputs['Detail'].default_value = 2
        link(src, noise.inputs['Vector'])
        bm = n.new('ShaderNodeBump')
        bm.inputs['Strength'].default_value = bump
        bm.inputs['Distance'].default_value = .029
        link(noise.outputs['Fac'], bm.inputs['Height'])
        link(bm.outputs[0], p.inputs['Normal'])
    return m

skin = mat('Terracotta · sculpted skin', '#c6815d', .50, second='#db9f7c', detail=20, bump=.105, micro=190, sss=.075)
skinDark = mat('Clay blush', '#ab5e48', .53, second='#ce8d71', detail=20, bump=.08, sss=.075)
skinLight = mat('Warm clay on knuckles', '#bd7859', .54, second='#e5a483', detail=34, sss=.055)
scar = mat('Faint marks', '#93553d', .64, sss=.08)
hair = mat('Dark brown felt hair', '#2e1d1c', .67, second='#563729', detail=21, bump=.27, micro=165)
cap = mat('Coal blue wool', '#172835', .78, second='#39545c', detail=23, bump=.32, micro=175)
rib = mat('Wool ribbing', '#253845', .84, second='#4a5c5c', detail=16, bump=.36, micro=170)
eyeWhite = mat('Ivory sclera', '#d9c5a7', .37, sss=.06)
iris = mat('Amber iris', '#593b21', .28, second='#93653c', detail=39)
pupil = mat('Pupil', '#171419', .18)
lash = mat('Dark lid rim', '#51362e', .64)
lip = mat('Muted red clay', '#995547', .61, second='#b87258', detail=25, sss=.07)
seam = mat('Waxed thread', '#a3a283', .86, second='#706d57', detail=23, bump=.35, micro=220)
jacket = mat('Moss canvas', '#3f5145', .83, second='#66715e', detail=18, bump=.26, micro=173)
jacketDark = mat('Shade canvas', '#304139', .84, second='#526359', detail=19, bump=.24, micro=167)
lining = mat('Worn corduroy collar', '#535747', .83, second='#8b805f', detail=25, bump=.24, micro=120)
trousers = mat('Slate trousers', '#303739', .82, second='#4f5954', detail=19, bump=.27, micro=135)
shoe = mat('Cracked boot leather', '#30242a', .68, second='#654938', detail=25, bump=.37, micro=95)
wood = [mat('Saltwood '+str(i), a, .66, second=b, detail=2.6, bump=.38, micro=21, shear=True)
        for i,(a,b) in enumerate([('#3b2925','#926c4e'),('#493127','#a28159'),('#322720','#725740'),('#493429','#87765c')])]
iron = mat('Salted iron', '#292d31', .65, .68, '#62675e', 19, .41, 38)
brass = mat('Aged bell bronze', '#61533a', .36, .7, '#ae8446', 19, .28, 58)
brassLight = mat('Polished bronze rim', '#9c7645', .35, .74, '#d3a46b', 19, .17, 150)
red = mat('Scarlet hemp', '#6f1b20', .83, second='#b74234', detail=35, bump=.38, micro=196)
redMid = mat('Hemp warm fibres', '#8d292c', .82, second='#bd5140', detail=39, bump=.25, micro=174)
redDark = mat('Hemp shadow fibres', '#712632', .81, second='#aa413e', detail=31, bump=.29, micro=130)
stone = [mat('Harbor limestone '+str(i), a, .72, second=b, detail=7, bump=.35, micro=37)
         for i,(a,b) in enumerate([('#414b49','#7a7c70'),('#42484a','#75776a'),('#3e494e','#817e73'),('#4b5052','#777765'),('#384244','#6a716d')])]
glass = mat('Warm window glass', '#b88c64', .52, emission=.95)
glow = mat('Window core', '#d2a57d', .44, emission=1.2)

def assign(obj, m):
    if m is not None: obj.data.materials.append(m)
    return obj

def smooth(obj):
    for p in obj.data.polygons: p.use_smooth = True
    return obj

def ell(name, loc, scale, m, rot=(0,0,0), segments=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=16, location=loc, rotation=rot)
    obj=bpy.context.object; obj.name=name; obj.scale=scale
    return smooth(assign(obj,m))

def bevel(obj, size, count=3):
    if size:
        mod = obj.modifiers.new('Soft tool marks', 'BEVEL')
        mod.width = size; mod.segments = count
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    return obj

def box(name, pos, dim, m, size=.03, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj=bpy.context.object; obj.name=name; obj.dimensions=dim
    if rot: obj.rotation_euler=rot
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return bevel(assign(obj,m), size)

def tube(name, points, r, m, radii=None, res=6):
    curve=bpy.data.curves.new(name,'CURVE'); curve.dimensions='3D'
    curve.resolution_u=12; curve.bevel_depth=r; curve.bevel_resolution=res
    if radii is None: radii=[1]*len(points)
    sp=curve.splines.new('BEZIER'); sp.bezier_points.add(len(points)-1)
    for cp,pt,k in zip(sp.bezier_points,points,radii):
        cp.co=pt; cp.handle_left_type='AUTO'; cp.handle_right_type='AUTO'; cp.radius=k
    obj=bpy.data.objects.new(name,curve); scene.collection.objects.link(obj)
    return assign(obj,m)

def cyl(name, a, b, r, m, vertices=32, edge=.01):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=r, depth=d.length, location=(a+b)*.5)
    obj=bpy.context.object; obj.name=name
    obj.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    return bevel(smooth(assign(obj,m)),edge)

def surface(name, verts, faces, m, subdiv=0):
    geo=bpy.data.meshes.new(name); geo.from_pydata(verts,[],faces); geo.update()
    obj=bpy.data.objects.new(name,geo); scene.collection.objects.link(obj)
    if subdiv:
        modifier=obj.modifiers.new('Smooth sculpted transitions','SUBSURF'); modifier.levels=subdiv
    return smooth(assign(obj,m))

def fabric(name, sections, radii, m, orientation=(0.,-1.,0.), folds=.04):
    verts=[]; n=40
    vec=[Vector(p) for p in sections]
    view=Vector(orientation)
    for j,p in enumerate(vec):
        direction=(vec[min(j+1,len(vec)-1)]-vec[max(j-1,0)]).normalized()
        u=direction.cross(view).normalized()
        v=direction.cross(u).normalized()
        ru,rv=radii[j]
        for i in range(n):
            a=i*2*pi/n
            g=1.+folds*(sin(7*a+.44*j)+.67*sin(11*a-.74*j))
            verts.append(p+g*(u*ru*cos(a)+v*rv*sin(a)))
    faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(vec)-1) for i in range(n)]
    faces += [tuple(range(n-1,-1,-1)), tuple((len(vec)-1)*n+i for i in range(n))]
    return surface(name,verts,faces,m,2)

# Waxed jacket and asymmetrical stance, pulling toward the rope.
fabric('Draped work coat', [(-.77,.10,1.36),(-.78,.11,1.47),(-.73,.086,1.70),(-.63,.06,1.96),(-.57,.045,2.19),(-.53,.055,2.38),(-.47,.065,2.49)],
       [(.24,.15),(.32,.23),(.33,.24),(.32,.225),(.34,.22),(.31,.20),(.135,.14)], jacket)
fabric('Corduroy collar', [(-.49,.058,2.35),(-.47,.047,2.43),(-.45,.03,2.51),(-.45,.035,2.54)],
       [(.19,.17),(.232,.17),(.19,.15),(.14,.137)], lining, folds=.095)
tube('Coat placket', [(-.77,-.117,1.49),(-.68,-.166,1.70),(-.60,-.175,1.97),(-.54,-.196,2.22),(-.51,-.195,2.38)], .012,jacketDark)
for x,y,z in [(-.64,-.173,1.76),(-.60,-.183,1.94),(-.553,-.207,2.14),(-.51,-.211,2.27)]:
    ell('Coat stud',(x,y,z),(.024,.014,.024),brass,segments=18)
tube('Pocket flap top', [(-.95,-.073,1.78),(-.81,-.142,1.84),(-.72,-.16,1.85)], .014,jacketDark)
tube('Pocket flax seam', [(-.94,-.08,1.76),(-.82,-.145,1.81),(-.74,-.155,1.82)], .0033,seam)
for j in range(5):
    z=1.60+.027*j; x=-.919+.019*j
    tube('Repaired coat stitches',[(x-.024,-.105-j*.006,z),(x+.025,-.111-j*.006,z+.011)],.0034,seam)
fabric('Near bent sleeve', [(-.285,.004,2.267),(-.081,-.025,2.19),(.06,-.135,2.06),(.215,-.232,2.016),(.35,-.29,2.08),(.472,-.344,2.162),(.556,-.393,2.236)],
       [(.132,.164),(.163,.155),(.145,.141),(.116,.118),(.115,.108),(.099,.095),(.076,.076)], jacket,folds=.09)
fabric('Pulling sleeve cuff',[(.465,-.343,2.16),(.499,-.367,2.189),(.54,-.386,2.225),(.585,-.417,2.262)],
       [(.102,.096),(.10,.103),(.096,.097),(.075,.076)], jacketDark,folds=.068)
tube('Long sleeve seam',[(-.19,-.12,2.295),(-.017,-.157,2.221),(.13,-.242,2.151),(.263,-.328,2.105),(.435,-.397,2.16),(.54,-.436,2.222)],.0036,lining)
ell('Copper cuff fastener',(.534,-.458,2.188),(.022,.013,.021),brassLight)
for i in range(3):
    tube('Compression fold beside elbow',[(.107+.023*i,-.24-.013*i,1.954+.028*i),(.171+.022*i,-.30-.013*i,1.956+.027*i),(.203+.022*i,-.32-.010*i,1.987+.027*i)],
         .010-i*.002, jacketDark, [.3,1.,.22])
fabric('Far sleeve', [(-.84,.075,2.27),(-.98,.14,2.09),(-1.11,.13,1.912),(-1.22,-.021,1.79),(-1.30,-.16,1.70)],
       [(.148,.155),(.15,.139),(.122,.112),(.101,.099),(.077,.074)], jacketDark)
ell('Far wrist',(-1.317,-.179,1.675),(.057,.058,.075),skinDark,rot=(.20,.38,-.1))
ell('Far palm',(-1.355,-.208,1.629),(.058,.052,.077),skinDark,rot=(.29,.55,.09))
for i in range(4):
    shift = i*.019
    tube('Far folded fingers',[(-1.38+shift,-.201,1.624+shift*.53),
         (-1.425+shift,-.22,1.581+shift*.54),(-1.399+shift,-.260,1.585+shift*.54)],
         .0145,skin,[.91,1.,.68],res=4)
tube('Far thumb',[(-1.323,-.228,1.660),(-1.308,-.251,1.625),(-1.339,-.272,1.600)],.020,skin,[1,.93,.72],res=4)
fabric('Near trouser leg', [(-.61,-.002,1.53),(-.47,-.106,1.32),(-.23,-.197,1.07),(-.18,-.208,.925),(-.29,-.217,.76),(-.40,-.228,.60)],
       [(.22,.195),(.24,.197),(.235,.182),(.163,.135),(.137,.124),(.108,.098)], trousers, folds=.072)
fabric('Far trouser leg', [(-.91,.11,1.5),(-.88,.17,1.22),(-.997,.16,1.035),(-1.095,.131,.85),(-1.22,.142,.72),(-1.26,.17,.56)],
       [(.18,.18),(.196,.157),(.158,.145),(.149,.123),(.131,.101),(.093,.094)], trousers, folds=.08)
tube('Near knee crease',[(-.384,-.33,1.10),(-.286,-.358,1.07),(-.163,-.36,1.07)],.009, jacketDark,[.3,1.,.22])
for xp,yp in [(-.40,-.23),(-1.26,.17)]:
    ell('Boot upper', (xp,yp-.08,.52),(.139,.226,.129),shoe)
    ell('Boot toe', (xp,yp-.18,.472),(.15,.204,.085),shoe)
    box('Boot sole',(xp,yp-.145,.418),(.287,.415,.045),iron,.032)
fabric('Neck', [(-.47,.042,2.42),(-.455,.034,2.51),(-.444,.034,2.61)],[(.117,.111),(.13,.111),(.114,.114)],skin)

# Face geometry is made in a local frontal frame and posed together as a separate sculpt.
head=bpy.data.objects.new('Head transform',None); scene.collection.objects.link(head)
head.location=(-.47,-.023,2.715)
head.rotation_euler=(.125,-.11,.43)
model = []
def faceell(name,loc,scale,m,rot=(0,0,0), segments=32):
    o=ell(name,loc,scale,m,rot,segments); o.parent=head; return o
def facecurve(name,points,r,m,radii=None):
    o=tube(name,points,r,m,radii); o.parent=head; return o
def rawpart(name,loc,scale,rot=(0,0,0)):
    o=ell(name,loc,scale,skin,rot,segments=40); model.append(o); return o
rawpart('Cranium', (0,.009,.064),(.255,.209,.293))
rawpart('Upper jaw',(.013,-.025,-.075),(.221,.186,.190))
rawpart('Jaw and chin',(.014,-.062,-.151),(.189,.154,.113))
rawpart('Near cheek',(.13,-.123,-.062),(.111,.114,.104),(0,-.05,-.17))
rawpart('Far cheek',(-.126,-.114,-.058),(.103,.111,.104),(0,.03,.16))
rawpart('Nose bridge',(.005,-.168,-.012),(.068,.091,.101),(-.24,0,.045))
rawpart('Nose tip',(.009,-.24,-.064),(.064,.081,.056),(.10,0,0))
rawpart('Near nostril wing',(.046,-.222,-.077),(.046,.051,.034))
rawpart('Far nostril wing',(-.032,-.221,-.079),(.045,.048,.033))
bpy.ops.object.select_all(action='DESELECT')
for o in model:
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.context.view_layer.objects.active=model[0]; bpy.ops.object.join()
face=bpy.context.object; face.name='Remeshed clay apprentice face'
rem=face.modifiers.new('Fuse sculpt planes','REMESH'); rem.mode='VOXEL'; rem.voxel_size=.006
bpy.ops.object.modifier_apply(modifier=rem.name)
sm=face.modifiers.new('Soften cheek and nose transitions','SMOOTH'); sm.factor=.85; sm.iterations=7
bpy.ops.object.modifier_apply(modifier=sm.name)
face.parent=head; smooth(face)
for s in [-1,1]:
    cx=s*.111
    ey=.028 if s==1 else .016
    faceell('Eye white',(cx,-.202,ey),(.075,.033,.047),eyeWhite,rot=(.08,s*.14,s*.23))
    faceell('Iris',(cx+.028,-.232,ey-.007),(.029,.012,.032),iris,rot=(0,0,s*.14))
    faceell('Pupil',(cx+.029,-.242,ey-.006),(.013,.006,.019),pupil)
    faceell('Soft eye highlight',(cx+.022,-.248,ey+.005),(.005,.0025,.006),eyeWhite,segments=20)
    facecurve('Carved upper eyelid',[(cx-.073,-.197,ey+.001),(cx-.051,-.227,ey+.032),(cx-.009,-.238,ey+.046),
       (cx+.029,-.235,ey+.04),(cx+.069,-.198,ey+.007)],.012,skinLight,[.5,.86,1.,.9,.31])
    facecurve('Upper lid shadow',[(cx-.066,-.208,ey+.003),(cx-.041,-.232,ey+.03),(cx+.003,-.240,ey+.038),
       (cx+.035,-.233,ey+.029),(cx+.067,-.207,ey+.007)],.0047,lash,[.46,.88,1,.82,.25])
    facecurve('Lower eyelid',[(cx-.067,-.204,ey-.006),(cx-.039,-.224,ey-.028),(cx+.005,-.232,ey-.033),
       (cx+.045,-.221,ey-.022),(cx+.068,-.205,ey+.003)],.009,skinDark,[.32,.75,1.,1.,.31])
    brow = [(-.061,-.185,.071),(-.04,-.208,.089),(.005,-.215,.098),(.046,-.195,.086),(.072,-.171,.066)]
    facecurve('Knit brow profile',[(cx+dx,y,ey+z-.011*(1-s*dx/.071)) for dx,y,z in brow],
       .0138,hair,[.3,.83,1.,.76,.2])
    for j in range(6):
        u=j/5
        dx=-.05+u*.103
        facecurve('Short brow hairs',[(cx+dx,-.205+abs(dx)*.3,ey+.074+.013*sin(pi*u)+.009*s*dx/.071),(cx+dx+.013,-.201+abs(dx)*.3,ey+.09+.014*sin(pi*u)+.009*s*dx/.071)],.0018,hair)
    faceell('Nostril shadow',(s*.038+.005,-.264,-.093),(.016,.012,.006),scar,rot=(.2,0,s*.22))
    faceell('Ear',(s*.241,-.006,-.044),(.055,.054,.086),skin,rot=(.07,0,s*.16))
    faceell('Inner ear',(s*.260,-.049,-.044),(.024,.016,.048),skinDark,rot=(.13,0,.2))
    facecurve('Helix',[(s*.257,-.051,-.11),(s*.279,-.053,-.071),(s*.286,-.039,-.013),(s*.264,-.02,.02)],.009,skinLight,[.36,1.,1.,.28])
    for j in range(10):
        x=s*(.083+random.random()*.094)
        z=-.067+random.uniform(-.035,.016)
        y=-.232+.43*(abs(x)-.08)
        faceell('Soft clay fleck',(x,y,z),(.003,.002,.0035),scar,segments=12)
facecurve('Upper lip sculpture',[(-.059,-.204,-.156),(-.030,-.219,-.148),(-.009,-.228,-.146),(.014,-.232,-.149),(.038,-.224,-.15),(.070,-.199,-.157)],.012,lip,[.23,.78,.83,.9,.8,.2])
facecurve('Lip closure',[(-.061,-.209,-.16),(-.030,-.229,-.156),(.017,-.238,-.155),(.051,-.221,-.157),(.071,-.204,-.16)],.005,lash,[.28,.8,1.,.72,.21])
facecurve('Lower lip',[(-.055,-.208,-.161),(-.018,-.227,-.167),(.021,-.228,-.168),(.049,-.218,-.163),(.070,-.206,-.16)],.010,skinDark,[.21,.8,1.,.52,.18])
faceell('Windworn lower cheek',(.154,-.151,-.111),(.043,.014,.024),skinDark,rot=(.26,-.2,.28))
faceell('Apprentice small bronze ear stud',(-.259,-.054,-.092),(.014,.01,.015),brassLight)

# Knitted watch cap and a loose forelock.
faceell('Wool crown',(-.01,.024,.209),(.264,.220,.187),cap,rot=(.04,-.23,-.07))
faceell('Ribbed cap roll',(-.008,.015,.165),(.275,.226,.071),rib,rot=(.04,-.19,-.02))
for i in range(74):
    a=i*2*pi/74
    pts=[(.268*cos(a)-.007,.222*sin(a)+.015,.126+.048*cos(a)-.009*sin(a)),
         (.271*cos(a)-.007,.226*sin(a)+.014,.163+.046*cos(a)-.010*sin(a)),
         (.261*cos(a)-.009,.22*sin(a)+.016,.204+.047*cos(a)-.011*sin(a))]
    facecurve('Cap knit loops',pts,.0042,rib,[.34,1,.46])
for j in range(8):
    s=j/7
    facecurve('Windblown forelock',[(-.197+.091*s,-.133-.038*s,.188),(-.166+.094*s,-.198-.008*s,.156),
        (-.133+.097*s,-.224,.104+.021*s),(-.089+.084*s,-.236,.067+.052*s)],.0205,hair,[.83,1,.78,.07])
for s in [-1,1]:
    facecurve('Temples curled hair',[(s*.234,-.09,.164),(s*.247,-.101,.093),(s*.23,-.106,.034),(s*.223,-.078,-.025)],.021,hair,[1,.95,.74,.19])

# Palm behind the taut line; distinct finger joints hook toward the lens.
wrist=(.596,-.419,2.264)
ell('Visible wrist',(.589,-.427,2.26),(.111,.071,.072),skinLight,rot=(.16,-.52,-.28))
ell('Grasping palm',(.678,-.456,2.308),(.105,.061,.087),skin,rot=(.16,-.36,-.33))
rope_center=Vector((.754,-.486,2.337))
for i in range(4):
    z=2.388-i*.039
    x=.758 + .010*sin(i*1.1)
    y=-.486
    spread=.007*(i-1.5)
    finger = [(x-.079,y+.038,z+.005+spread),(x-.006,y+.041,z+.008),
              (x+.049,y+.015,z-.001),(x+.045,y-.033,z-.015),(x+.009,y-.060,z-.021),
              (x-.015,y-.050,z-.018)]
    tube('Individual curled finger '+str(i+1), finger, .022-i*.0012, skinLight,[.84,.99,1,.97,.82,.62])
    ell('Finger knuckle',finger[2],(.026,.023,.023),skinLight,segments=20)
    face=ell('Worn nail', (x+.005,y-.077,z-.019),(.018,.005,.009),skinDark,rot=(.1,0,.14),segments=20)
thumb=[(.639,-.484,2.302),(.678,-.523,2.323),(.723,-.552,2.348),(.754,-.551,2.365),(.781,-.534,2.374)]
tube('Thumb clamped across front',thumb,.025,skin,[.97,1.07,1.,.87,.7])
ell('Thumb nail',(.756,-.568,2.371),(.023,.005,.012),skinDark,rot=(0,.39,0),segments=20)
for j in range(2):
    tube('Knuckle flex creases',[(.706+.014*j,-.551,2.32+.026*j),(.723+.014*j,-.556,2.324+.026*j)], .0027,skinDark,[.32,.32])

def simple_interp(values, t):
    u=t*(len(values)-1); j=min(len(values)-2,int(u))
    return Vector(values[j]).lerp(Vector(values[j+1]), u-j)
line=[(.955,-.384,4.6),(.835,-.448,3.26), tuple(rope_center),(.714,-.46,1.80),(.771,-.405,1.40),(.841,-.34,1.21)]
tube('Taut handwoven rope core',line,.041,red)
for k,m in enumerate([redMid,red,redDark,redMid]):
    pts=[]
    for i in range(180):
        t=i/179
        p=simple_interp(line,t)
        ang=t*pi*38+2*pi*k/4.
        pts.append((p.x+.033*cos(ang),p.y+.033*sin(ang),p.z))
    tube('Twisted hemp ply '+str(k),pts,.010,m,res=3)
for k in range(7):
    p=Vector(line[-1])
    q=(p.x+random.uniform(-.07,.058),p.y+random.uniform(-.048,.03),p.z-random.uniform(.075,.17))
    tube('Frayed loose rope tip',[p,q],.0035,redMid,[1.,.22])

# Foreground cart with planed boards, forged pins and wet fenders.
box('Heavy float hull',(-.47,.47,.32),(2.66,1.31,.16),wood[2],.059,rot=(0,-.034,-.045))
for j in range(9):
    xx=-1.68+j*.298
    box('Planed deck board',(xx,.34,.419),(.276,1.26,.087),wood[j%len(wood)],.023,rot=(0,-.034,-.045))
    for y in [-.21,.86]:
        ell('Driven nail',(xx,y,.463+xx*.034),(.022,.018,.008),iron,segments=16)
box('Near hull rail',(-.43,-.285,.346),(2.65,.155,.15),wood[1],.027,rot=(0,-.034,-.045))
box('Forged corner band',(.806,-.299,.344),(.095,.20,.25),iron,.015)
cyl('Wheel with iron tread',(-1.46,-.29,.268),(-1.46,-.43,.268),.256,iron,vertices=36,edge=.014)
cyl('Wet oak wheel hub',(-1.46,-.43,.268),(-1.46,-.45,.268),.224,wood[1],vertices=36)
cyl('Bronze axle',(-1.46,-.45,.268),(-1.46,-.50,.268),.087,brass,vertices=28)
cyl('Bell mallet handle',(.10,-.027,.475),(.70,-.02,.556),.052,wood[1],edge=.016)
cyl('Heavy bronze mallet',(.665,-.184,.544),(.665,.134,.544),.109,brass,edge=.02)
for y in [-.165,.112]:
    cyl('Mallet dark edge',(.665,y,.544),(.665,y+.035,.544),.114,brassLight,edge=.009)

# Identifiable harbor shapes, softened by distance and a real volume.
for i in range(7):
    z=.24+i*.41
    for j in range(3):
        off=(i%2)*.42
        box('Bell tower ashlar',(2.03+off+j*.85,2.67,z),(.798,.65,.387),stone[(j+2*i)%5],.045,rot=(random.uniform(-.022,.022),0,random.uniform(-.035,.035)))
    box('Far arch jamb',(-1.25-(i%2)*.18,4.28,z),(.64,.64,.38),stone[(i+1)%5],.046)
for i in range(11):
    a=i*pi/10; r=1.38
    box('Voussoir arch stone',(.40+r*cos(a),4.40,1.62+r*sin(a)),(.50,.56,.49),stone[i%5],.043,rot=(0,pi/2-a,0))
box('Distant narrow facade',(.1,5.5,1.74),(3.3,.42,3.6),stone[0],.11)
box('Dull amber port window',(1.03,5.229,1.78),(.43,.06,.68),glass,.036)
box('Window inset light',(1.03,5.193,1.781),(.22,.024,.47),glow,.014)
for x in [.81,1.03,1.25]:
    box('Window wood mullion',(x,5.16,1.78),(.055,.10,.77),wood[2],.012)
for z in [1.44,1.77,2.12]:
    box('Window horizontals',(1.03,5.16,z),(.49,.10,.045),wood[2],.011)
for i in range(8):
    x=-5.5+i*1.6+random.uniform(-.15,.15); y=7.3+random.uniform(-.6,2.2)
    h=2.2+random.uniform(.1,2)
    box('Across-the-harbor warehouse',(x,y,.55*h),(1.41,1.12,h),stone[i%5],.065)
    o=box('Roof silhouette',(x,y,.55*h+h*.5+.22),(1.58,1.29,.40),iron,.035,rot=(0,.09,0))
    if i%2==1:
        box('Warehouse pin light',(x,y-.57,h*.71),(.24,.06,.3),glass,.013)
for x,y in [(-2.3,1.45),(-2.48,2.04),(2.49,2.6),(3.11,2.91),(-3.31,3.1)]:
    cyl('Weathered mooring post',(x,y,-.2),(x+.023,y,1.13+random.uniform(-.1,.17)),.12,wood[2],edge=.02)
    cyl('Mooring iron cuff',(x,y,.84),(x+.002,y,.96),.128,iron,edge=.006)

# Sculpted ripples convey moving water around the cart without a baked image.
water = mat('Sea glass and capillary ripples', '#334d50', .205, .24, '#748f8c', detail=4, bump=.48, micro=22)
p=water.node_tree.nodes['Principled BSDF']
p.inputs['Transmission Weight'].default_value=.20
p.inputs['IOR'].default_value=1.33
p.inputs['Coat Weight'].default_value=.46
p.inputs['Coat Roughness'].default_value=.21
nx,ny=122,115
vertices=[]
for i in range(ny):
    y=-3.9+15*i/(ny-1)
    for j in range(nx):
        x=-11+22*j/(nx-1)
        ship = sqrt((x+.41)**2*.41+(y-.30)**2)
        z=.127+.011*sin(5.2*x+8.2*y)+.006*sin(13.8*y-2.7*x)+.013*sin(12.1*ship)*math.exp(-((ship-1.12)*1.24)**2)
        vertices.append((x,y,z))
faces=[(i*nx+j,i*nx+j+1,(i+1)*nx+j+1,(i+1)*nx+j) for i in range(ny-1) for j in range(nx-1)]
surface('Harbor water surface',vertices,faces,water)
box('Wet ground below water',(0,3,-.20),(26,23,.08),stone[2],.01)

# Warm key and cool harbor bounce. The two important action planes stay sharp.
def light(name, pos, target, power, color, size, shape='DISK', size_y=None):
    data=bpy.data.lights.new(name,'AREA'); data.energy=power; data.color=tuple(int(color[i:i+2],16)/255 for i in (0,2,4))
    data.shape=shape; data.size=size
    if size_y is not None: data.size_y=size_y
    obj=bpy.data.objects.new(name,data); scene.collection.objects.link(obj)
    obj.location=pos; obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj
light('Late warm light',(-3.6,-4.4,5.9),(-.43,0,2.22),750,'FFCCA3',2.75)
light('Sea reflected fill',(3.2,-3.0,2.82),(-.39,-.12,2.18),172,'A9E4F9',4.)
light('Harbor edge light',(.61,2.1,4.89),(-.48,.03,2.19),485,'C3E1F7',2.7)
light('Near water glint',(-3.5,.69,2.75),(.5,1.,.2),240,'FFE3C2',2.8,'RECTANGLE',.68)
light('Far terrace directional',(3.5,4.5,6.75),(.4,4.2,1.2),325,'C5D4DE',5.5)
world=bpy.data.worlds.new('Blue grey harbor sky'); world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=c('#7894a4')
world.node_tree.nodes['Background'].inputs[1].default_value=.49
scene.world=world
mist=bpy.data.materials.new('Harbor depth mist'); mist.use_nodes=True
tree=mist.node_tree; tree.nodes.remove(tree.nodes['Principled BSDF'])
v=tree.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=.045
v.inputs['Color'].default_value=c('#aec3c9'); v.inputs['Anisotropy'].default_value=.16
tree.links.new(v.outputs['Volume'],tree.nodes['Material Output'].inputs['Volume'])
box('Atmosphere beyond the cart',(0,6.5,3.25),(20,12.2,6.5),mist,0)

data=bpy.data.cameras.new('Action portrait 52mm')
cam=bpy.data.objects.new('Action portrait 52mm',data)
scene.collection.objects.link(cam)
cam.location=(-.71,-6.74,2.84)
aim=Vector((-.07,-.025,1.817))
cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
data.lens=47
data.dof.use_dof=True
data.dof.focus_distance=(cam.location-Vector((.0,-.28,2.44))).length
data.dof.aperture_fstop=3.8
scene.camera=cam

scene.render.engine='CYCLES'
scene.cycles.samples=12 if preview else 72
scene.cycles.use_denoising=True
scene.cycles.max_bounces=6
scene.cycles.transparent_max_bounces=5
scene.cycles.volume_bounces=1
scene.render.resolution_x=1440
scene.render.resolution_y=810
scene.render.resolution_percentage=58 if preview else 100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.12
scene.render.image_settings.file_format='PNG'
scene.render.fps=30
scene.frame_start=268
scene.frame_end=268
scene.frame_set(268)
if preview:
    scratch=os.path.join(root,'.scratch')
    os.makedirs(scratch,exist_ok=True)
    scene.render.filepath=os.path.join(scratch,'internal-preview.png')
else:
    scene.render.filepath='//bell-crossing.png'
    bpy.context.preferences.filepaths.save_version=0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'bell-crossing.blend'))
bpy.ops.render.render(write_still=True)
