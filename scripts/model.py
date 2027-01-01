"""Generate the five-door demonstration vehicle with Blender 4.3.

Coordinates used here are metres, X left, Y vertical, Z forward.
See MODEL_LICENSE.md for build instructions. No linked assets required.
"""
import bpy
import bmesh
from math import cos, sin, pi, tau
from mathutils import Vector
from pathlib import Path
import tempfile
import os
import subprocess
from collections import defaultdict

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
P = 'Paint'
T = 'Trim'
B = 'Black'
C = 'Chrome'
M = 'Machined'
D = 'RimDark'
G = 'Glass'
L = 'Leather'
I = 'Interior'
R = 'Rubber'
mats = {}


def surface(name, color, metal=.0, rough=.5, emissive=0., opacity=1.):
    rgb = tuple((int(color[i:i+2], 16)/255.)**2.2 for i in (0,2,4))
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*rgb, opacity)
    mat.use_backface_culling = True
    s = mat.node_tree.nodes.get("Principled BSDF").inputs
    s['Base Color'].default_value = (*rgb, 1)
    s['Roughness'].default_value = rough
    s['Metallic'].default_value = metal
    if emissive:
        s['Emission Color'].default_value = (*rgb, 1)
        s['Emission Strength'].default_value = emissive
    if opacity < 1:
        mat.surface_render_method = 'BLENDED'
        s['Alpha'].default_value = opacity
    mats[name] = mat


surface(P,'a32e28',.55,.21)
surface(B,'0c0d10',.08,.47)
surface('Liner','080809',0,.94)
surface('Emboss','37383a',.03,.65)
surface(T,'292b2f',.12,.38)
surface(G,'1e303a',.34,.08,0,.53)
surface('Tint','101822',.38,.085,0,.78)
surface(C,'e7eaed',.91,.19)
surface(M,'919598',.75,.33)
surface(D,'282c33',.64,.3)
surface('Alloy','c3c7ca',.85,.25)
surface(R,'222326',0,.74)
surface('Sidewall','252629',0,.59)
surface('Lens','2b4050',.68,.08)
surface('LED','eaf8ff',.15,.15,3.)
surface('Beam','e5f8ff',.24,.1,2.)
surface('Signal','ff8216',.24,.2,.6)
surface('Brake','ff1b17',.2,.18,.9)
surface('Ruby','831310',.34,.2)
surface(I,'1b1c20',.04,.6)
surface(L,'ab9478',0,.52)
surface('Screen','09101b',.2,.2)
surface('Pixel','dff6ff',.1,.32,.8)
surface('Blue','51d2ff',.15,.3,.8)
surface('Badge','f0f1f2',.12,.32)


def xyz(v):
    return (v[0], -v[2], v[1])


# Keep separate rigid transforms only for animated and switchable parts.
def pivot(name, point=(0,0,0), parent=None):
    global active, offset
    active = bpy.data.objects.new(name, None)
    scene.collection.objects.link(active)
    offset = Vector(point)
    if parent:
        active.parent = parent
    active.location = xyz(point)
    return active


pieces = defaultdict(lambda: defaultdict(lambda: ([],[])))


def mesh(mat, points, polys, radius=0, seg=2):
    if radius:
        bm = bmesh.new()
        nodes = [bm.verts.new(p) for p in points]
        for f in polys:
            bm.faces.new([nodes[i] for i in f])
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.normal_update()
        sel = [e for e in bm.edges if e.calc_face_angle(0) > .44]
        if sel:
            bmesh.ops.bevel(bm,geom=sel,offset=radius,segments=seg,
                             clamp_overlap=True,profile=.55,affect='EDGES')
        bm.verts.index_update()
        points = [v.co.copy() for v in bm.verts]
        polys = [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
    vs,fs = pieces[active][mat]
    count = len(vs)
    vs.extend(xyz(Vector(p)-offset) for p in points)
    fs.extend([count+i for i in f] for f in polys)


def loft(mat, sections, radius=0, seg=2, loop=False):
    n = len(sections[0])
    m = len(sections)
    polys = []
    for j in range(m if loop else m-1):
        for i in range(n):
            a,b = j*n, (j+1)%m*n
            f = [a+i, a+(i+1)%n, b+(i+1)%n,b+i]
            polys.append(f)
    if not loop:
        polys.extend([list(range(n)), list(range((m-1)*n,m*n))])
    mesh(mat, [p for ring in sections for p in ring], polys, radius, seg)


def axis(i, d, u, v):
    return ((d,v,u),(u,d,v),(u,v,d))[i]


def plate(mat, i, a,b, path,r=0, seg=2):
    loft(mat,[[axis(i,d,u,v) for u,v in path] for d in (a,b)],r,seg)


def rect(x,y,w,h):
    return [(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)]


def box(mat,x,y,z,w,h,d,r=0,seg=2):
    plate(mat,2,z-d/2,z+d/2,rect(x,y,w,h),r,seg)


def revolve(mat,i,center,profile,n=48,arc=None):
    start,end = arc or (0,tau)
    rings = []
    for k in range(n+int(bool(arc))):
        t = start+(end-start)*k/n
        rings.append([Vector(center)+Vector(axis(i,d,r*cos(t),r*sin(t))) for d,r in profile])
    loft(mat,rings,loop=not arc)


def ring(mat,i,center,r,thick,width,n=48,arc=None):
    revolve(mat,i,center,rect(0,r,width,thick),n,arc)


def disc(mat,i,center,r,width,n=32,bevel=0):
    loft(mat,[[Vector(center)+Vector(axis(i,d,r*cos(k*tau/n),r*sin(k*tau/n)))
               for k in range(n)] for d in (-width/2,width/2)],bevel)


def rod(mat,p,q,r,n=8):
    a,b = Vector(p), Vector(q)
    normal = (b-a).normalized()
    u = normal.orthogonal().normalized()*r
    v = normal.cross(u)
    loft(mat,[[s + u*cos(k*tau/n)+v*sin(k*tau/n) for k in range(n)] for s in (a,b)])


def line(mat,points,r,n=8):
    for a,b in zip(points,points[1:]):
        rod(mat,a,b,r,n)


def extrude_profile(mat,coords,r=.008,seg=2):
    # List of horizontal rectangular sections, with asymmetric front/rear offsets
    loft(mat,[[(x,y,z) for x,z in rect(cx,(z1+z2)/2,w,z2-z1)]
              for y,cx,w,z1,z2 in coords],r,seg)


def finalize():
    for parent, by_material in pieces.items():
        data = bpy.data.meshes.new(parent.name+'Skin')
        bm = bmesh.new()
        for idx,(mat,(verts,faces)) in enumerate(by_material.items()):
            data.materials.append(mats[mat])
            nodes = [bm.verts.new(p) for p in verts]
            for f in faces:
                face=bm.faces.new([nodes[i] for i in f])
                face.material_index = idx
                face.smooth=True
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.normal_update()
        for e in bm.edges:
            e.smooth = e.calc_face_angle(pi) < .83
        bm.to_mesh(data)
        bm.free()
        obj = bpy.data.objects.new(parent.name+'Skin',data)
        scene.collection.objects.link(obj)
        obj.parent = parent
        mod = obj.modifiers.new('Pressed metal normals','WEIGHTED_NORMAL')
        mod.keep_sharp = True
        mod.weight = 30


def bake_contacts():
    """Short-range diffuse occlusion, baked once. Moving wheels share local shading."""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    meshes = [ob for ob in scene.objects if ob.type == 'MESH']
    def hierarchy(objects):
        verts, faces = [], []
        for obj in objects:
            mesh = obj.data
            base = len(verts)
            verts.extend(obj.matrix_world @ v.co for v in mesh.vertices)
            faces.extend(tuple(base+i for i in f.vertices) for f in mesh.polygons
                         if mesh.materials[f.material_index].name not in (G,'Tint'))
        return BVHTree.FromPolygons(verts,faces)
    shell = hierarchy([m for m in meshes if not m.name.startswith(('Sport','Trail','Tyre'))])
    # Cosine-weighted hemisphere. Ignore the alternate rim and other wheels.
    samples=[]
    for i in range(18):
        r=((i+.5)/18)**.5
        samples.append(Vector((r*cos(i*2.39996),r*sin(i*2.39996),(1-r*r)**.5)))
    cache={}
    for obj in meshes:
        data=obj.data
        wheel=obj.name.startswith(('Tyre','Sport','Trail'))
        tag=obj.name[:5] if wheel else obj.name
        attr=data.color_attributes.new(name='AO',type='BYTE_COLOR',domain='POINT')
        if tag not in cache:
            tree=hierarchy([obj]) if wheel else shell
            matrix=obj.matrix_world
            rotation=matrix.to_3x3()
            shades=[]
            for v in data.vertices:
                normal=(rotation@v.normal).normalized()
                origin=matrix@v.co+normal*.0016
                basis=normal.to_track_quat('Z','Y')
                amount=0.
                for d in samples:
                    dist=tree.ray_cast(origin,basis@d,.145)[3]
                    if dist is not None:
                        amount+=1-dist/.145
                shades.append(max(.17,1-amount/20.)**1.55)
            cache[tag]=shades
        for color,value in zip(attr.data,cache[tag]):
            color.color=(value,value,value,1)

sides=(-1,1)
def side_name(s):
    return 'R' if s<0 else 'L'


# Tread blocks and a stepped tyre carcass. Build a shared positive-X wheel.
def tyre():
    profile = [(-.12,.233),(-.134,.254),(-.138,.29),(-.136,.325),(-.126,.36),
               (-.113,.378),(-.097,.39),(.097,.39),(.113,.378),(.126,.36),
               (.136,.325),(.138,.29),(.134,.254),(.12,.233)]
    revolve(R,0,(0,0,0),profile,64)
    for radius,w in [(.25,.005),(.263,.003),(.27,.002),(.32,.002),(.325,.003)]:
        ring('Sidewall',0,(.137,0,0),radius,w,.004,64)
    for j in range(48):
        for s in sides:
            # Offset staggered lugs around two independent belts
            for tread in (0,1):
                ang = (j+.45*(s>0)+.37*tread)*tau/48
                path = ([(.003,-.037),(.044,-.02),(.046,-.004),(.026,-.006),(.047,.006),(.049,.031),(.003,.012)] if not tread
                   else [(.055,-.04),(.09,-.055),(.117,-.03),(.116,-.016),(.094,-.01),(.115,-.004),(.114,.014),(.055,.006)])
                loft(R,[[(x*s,(r-max(0,x-.1)*.78)*sin(ang+a),(r-max(0,x-.1)*.78)*cos(ang+a))
                         for x,a in path] for r in (.379,.402)])
            if not j%2:
                t = j*tau/48
                loft('Sidewall',[[(s*x,r*sin(t+a),r*cos(t+a)) for a in (-.032,.032)
                                   for x in ((x0,x0+.005) if a<0 else (x0+.005,x0))]
                                  for x0,r in ((.131,.336),(.122,.368),(.112,.385))])
    revolve(D,0,(0,0,0),[(-.123,.225),(-.115,.241),(.125,.243),(.14,.238),(.132,.222),(-.11,.212)],64)
    disc(B,0,(-.105,0,0),.228,.016,48)
    ring('Alloy',0,(.139,0,0),.235,.007,.004,64)
    ring(M,0,(.072,0,0),.148,.075,.028)
    # Recessed rotor hat and tyre valve
    ring(D,0,(.087,0,0),.18,.004,.003,48)
    disc(B,0,(.133,.062,.211),.006,.039,10)
    disc(M,0,(.154,.062,.211),.005,.007,10)
    for j in range(22):
        t=j*tau/22
        for r in (.135,.164):
            disc(D,0,(.086,r*sin(t),r*cos(t)),.004,.002,6)
    disc(T,0,(.068,0,0),.111,.052)
    disc(D,0,(.11,0,0),.081,.073,40,.004)
    disc('Alloy',0,(.147,0,0),.038,.007,32,.001)
    disc(B,0,(.151,0,0),.033,.005)
    # Relief-moulded lettering set on radial baselines
    for angle,name,h in [(0,'ALL TERRAIN',.027),(pi,'4X4',.036),
                         (pi/2,'RADIAL',.014),(-pi/2,'ROXX',.018)]:
        lettering(name,(.139,.294,0),h,wrap=angle)
    for j in range(4):
        for k in range(8):
            angle = (.48+j)*pi/2+(k-3.5)*.03
            ring('Emboss',0,(.138,0,0),.294,.015,.004,2,(angle,angle+.013))
    for sign in sides:
        plate(M,0,.154,.157,[(.024*sign,.011),(.005*sign,.006),(.002*sign,-.009),(.018*sign,.002)])
    for j in range(5):
        t=j*tau/5
        c=(.148,.058*sin(t),.058*cos(t))
        disc(B,0,c,.013,.006,12)
        disc('Alloy',0,(.153,*c[1:]),.009,.012,6,.001)


def spokes(trail):
    count=8 if trail else 5
    for j in range(count):
        a = j*tau/count
        def spoke(mat,path,l,h,bevel):
            loft(mat,[[(d + .016*cos((v-.06)*22),u*cos(a)+v*sin(a),v*cos(a)-u*sin(a))
                      for u,v in path] for d in (l,h)],bevel)
        if trail:
            spoke(D,[(-.023,.065),(.023,.065),(.039,.228),(-.039,.228)],.09,.135,.004)
            spoke(M,[(-.014,.089),(.014,.089),(.025,.219),(-.025,.219)],.134,.138,.001)
            for s in sides:
                t=a+.146*s
                disc(C,0,(.14,.226*sin(t),.226*cos(t)),.005,.007,6)
        else:
            for s in sides:
                def arm(mat,path,l,h,bev):
                    spoke(mat,[(u*s,v) for u,v in path],l,h,bev)
                arm(D,[(-.006,.062),(.039,.051),(.048,.13),(.099,.207),
                       (.057,.226),(.012,.146)],.091,.139,.004)
                arm('Alloy',[(.009,.079),(.031,.072),(.032,.121),(.081,.212),
                             (.057,.219),(.016,.142)],.138,.142,.0014)


def running_gear():
    # Child local space allows opposite wheels to share mesh data and identical spin axes.
    for name in ('FL','FR','RL','RR','Spare'):
        sign = -1 if name[-1]=='R' else 1
        z = 1.425 if name[0]=='F' else -1.425
        spare = name=='Spare'
        c = (0,1.005,-2.194) if spare else (sign*.806,.402,z)
        if not spare:
            pivot('Caliper'+name)
            box('Ruby',sign*.901,.402,z-.155,.032,.141,.062,.014)
            box(D,sign*.917,.402,z-.16,.009,.084,.038,.004)
            for q in (-.053,.053):
                disc(M,0,(sign*.918,.402+q,z-.155),.007,.007,8)
        wheel = pivot('Wheel'+name,c)
        for part in ('Tyre','Sport','Trail'):
            group = pivot(part+name,parent=wheel)
            group.rotation_euler.z = pi/2 if spare else (pi if sign<0 else 0)
            if part=='Tyre':
                tyre()
            else:
                spokes(part=='Trail')


def chassis():
    pivot('Structure')
    box(B,0,.447,-.392,1.643,.151,2.792,.045)
    box(B,0,.506,1.39,1.213,.284,1.04,.045)
    box(B,0,.478,-1.508,1.218,.184,1.053,.05)
    for s in sides:
        box(T,s*.481,.304,0,.116,.143,3.132,.024)
        box(T,s*.818,.43,-.06,.128,.145,1.842,.014)
        box(T,s*.873,.478,-.055,.064,.096,1.822,.009)
        box(D,s*.905,.496,-.055,.009,.018,1.778,.003)
        box(B,s*.917,.353,-.06,.156,.069,1.808,.017)
        box(D,s*.993,.357,-.06,.013,.027,1.701,.005)
        for i in range(22):
            box(T,s*.942,.388,-.808+i*.071,.103,.007,.025)
        for z in (1.425,-1.425):
            disc(D,0,(0,.398,z),.066,1.42)
            # Rounded arch lips grow outward in a series of folded steps.
            profile = [(-.557,.39),(-.546,.547),(-.522,.637),(-.426,.828),
                       (-.38,.88),(-.321,.903),(-.207,.918),(.225,.918),(.344,.902),
                       (.412,.858),(.514,.67),(.551,.553),(.573,.392)]
            if z > 0:
                profile = profile[:-2] + [(.551,.584)]
            def arch(mat,cut):
                loft(mat,[[(s*x,.402+(h-.402)*f,z+dz*f) for x,f in cut] for dz,h in profile],.006)
            arch('Liner',[(.548,.849),(.923,.849),(.942,.878),(.921,.924),(.546,.94)])
            plate('Liner',0,s*.53,s*.624,[(z+dz*.91,.402+(h-.402)*.91)
                                         for dz,h in profile],.007)
            disc('Liner',0,(s*.623,.402,z),.254,.047,32)
            # Dark return panels between the inner wells and fender shoulders
            arch('Liner',[(.621,.925),(.845,.916),(.852,1.031),(.621,1.044)])
            arch(T,[(.842,.94),(.95,.891),(.967,.905),(.968,.947),(.946,.99),(.84,1.014)])
            arch(P,[(.833,.989),(.954,.969),(.958,1.005),(.936,1.045),
                    (.919,1.056),(.855,1.081),(.824,1.096)])
            arch(D,[(.965,.914),(.969,.913),(.97,.939),(.966,.942)])
            box(B,s*.806,.36,z-.51,.247,.242,.038,.013)
            box('Ruby',s*.894,.416,z-.169,.044,.153,.061,.016)
        # rear quarter with window sill and angled rear edge
        plate(P,0,.595*s,.866*s,[(-2.046,.663),(-2.044,1.267),(-1.12,1.256),
            (-1.078,.917),(-1.774,.887),(-1.92,.668)],.029,3)
        plate(P,0,.627*s,.868*s,[(.798,.494),(.798,1.226),(1.954,1.216),
                            (1.989,.891),(1.079,.884),(.904,.502)],.023,3)
        # Sculpted wing caps roll downward into the running lamps
        def wing(z,base,edge):
            return [(s*x,y) + (z,) for x,y in [(.803,base-.125),(edge-.019,base-.096),
                    (edge,base-.033),(edge-.007,base-.009),(edge-.036,base),
                    (.866,base+.014),(.801,base+.059)]]
        loft(P,[wing(z,y,x) for z,y,x in [(.891,.931,.874),(.961,.965,.904),
            (1.073,.976,.948),(1.355,.987,.963),(1.7,.978,.961),(1.948,.96,.959),
            (2.024,.943,.95),(2.042,.909,.923)]],.009)
        # Hood latch, side marker, slotted scuttle vents
        plate(B,0,s*.863,s*.882,[(.853,.995),(.863,1.16),(1.093,1.145),(1.047,1.014)],.007)
        for j in range(3):
            z=.89+.048*j
            plate(D,0,s*.88,s*.891,[(z,.999),(z,1.135),(z+.027,1.133),(z+.019,1.005)],.004)
        box('Signal',s*.961,.956,1.815,.011,.025,.125,.005)
        box(B,s*.871,1.116,1.295,.018,.066,.302,.008)
        box(D,s*.882,1.116,1.295,.007,.051,.289,.003)
        lettering('ROXX',(s*.89,1.117,1.295),.035,side=s)
        box(B,s*.858,1.214,1.815,.044,.143,.068,.01)
        box(D,s*.878,1.199,1.815,.036,.098,.048,.006)
        for h in (1.155,1.237):
            rod(M,(s*.895,h,1.781),(s*.895,h,1.848),.01)
        if s==1:
            disc(B,0,(s*.87,1.091,-1.475),.087,.012,40,.003)
            disc(T,0,(s*.878,1.091,-1.475),.077,.01,40,.003)
            ring(D,0,(s*.884,1.091,-1.475),.062,.009,.007,40)
            for j in range(6):
                a=j*tau/6
                disc(M,0,(.886,1.091+.066*sin(a),-1.475+.066*cos(a)),.004,.007,6)
        else:
            lettering('4X4',(s*.872,1.094,-1.492),.052,side=s)
        # rear side glazing and pillars
        plate(T,0,s*.755,s*.84,[(-2.039,1.222),(-1.937,1.84),(-.886,1.84),(-1.094,1.226)],.018)
        plate('Tint',0,s*.839,s*.848,[(-1.937,1.31),(-1.862,1.757),(-1.011,1.757),(-1.171,1.31)],.004)
        plate(P,0,s*.838,s*.861,[(-1.14,1.265),(-.962,1.805),(-.889,1.806),(-1.089,1.25)],.006)
        plate(P,0,s*.77,s*.841,[(.51,1.837),(.634,1.837),(.939,1.242),(.781,1.192)],.016)
        box(B,s*.808,1.474,-.154,.082,.725,.092,.02)
        # Hip crease and exposed hinges
        box(D,s*.871,1.233,-1.53,.021,.023,.803,.006)
        for z in (.786,-.184):
            for y in (.68,1.1):
                box(P,s*.885,y,z,.046,.057,.104,.006)
                for q in (-.016,.016):
                    disc(B,1,(s*.904,y+q,z),.0146,.003,12)
                disc(T,1,(s*.904,y,z),.014,.071,12,.002)
                for u in [-1,1]:
                    disc(M,0,(s*.909,y,z+.033*u),.005,.004,6)
    # Roof pressing and raised rain channels
    extrude_profile(T,[(1.787,0,1.697,-1.96,.64),(1.874,0,1.684,-1.906,.603),
                       (1.899,0,1.606,-1.863,.558)],.019,3)
    box('Tint',0,1.897,-.441,1.279,.013,1.666,.006)
    for s in sides:
        box(D,s*.84,1.824,-.662,.034,.037,2.603,.009)
        box(B,s*.735,1.896,-.675,.041,.029,2.316,.011)
        for x in (.18,.368,.555):
            box(T,s*x,1.897,-1.557,.044,.019,.468,.006)
    # Cowl, windscreen and wipers
    plate(G,0,-.79,.79,[(.855,1.251),(.58,1.816),(.598,1.816),(.872,1.251)],.004)
    box(B,0,1.809,.589,1.616,.063,.089,.012)
    box(T,0,1.258,.879,1.679,.083,.183,.019)
    box(B,0,1.286,.932,1.562,.028,.089,.009)
    for s in sides:
        x=s*.373
        rod(T,(x-.184,1.305,.926),(x+.084,1.355,.854),.009)
        rod(B,(x-.235,1.363,.834),(x+.307,1.363,.834),.012)
        box(B,x-.19,1.306,.928,.031,.031,.027,.005)
    box(B,0,.866,.868,1.63,.792,.137,.04)
    # Sculpted hood with curved shoulders, raised centre and twin pressed ridges
    box(B,0,1.224,1.483,1.69,.057,1.086,.022)
    cross=[(0,1.357),(.287,1.354),(.414,1.342),(.487,1.322),(.559,1.299),(.665,1.301),
           (.713,1.313),(.778,1.311),(.818,1.298),(.851,1.273),(.855,1.243),(.814,1.239)]
    top=[(-x,h) for x,h in cross[:0:-1]]+cross
    loft(P,[[(x*f,h+dy,z) for x,h in top] for z,f,dy in
            [(.95,1.,.006),(1.13,1.005,.012),(1.66,1.,.009),(1.938,.992,0),
             (2.011,.978,-.014),(2.035,.964,-.036)]],.006,3)
    for s in sides:
        box(P,s*.622,1.316,1.036,.091,.036,.175,.005)
        rod(D,(s*.573,1.326,1.),(s*.673,1.326,1.),.012)
        for j in range(6):
            z=1.194+j*.038
            box(D,s*.604,1.311,z,.079,.009,.014,.003)


def doors():
    for s in sides:
        for front in (True,False):
            a,b = (-.156,.789) if front else (-1.084,-.169)
            dz=(b+a)/2
            name='Door'+('F' if front else 'R')+side_name(s)
            pivot(name,(.88*s,.7,b))
            def links(mat,levels,r):
                loft(mat,[[(s*x,y,z) for x,z in [(xmin,z1),(xmax,z1),(xmax,b),(xmin,b)]]
                          for y,xmin,xmax,z1 in levels],r)
            def rear(h):
                return a if front else max(a,-.872-max(h-.493,0)*.55)
            links(P,[(h,.795,w,rear(h)) for h,w in [(.522,.853),(.555,.876),(.584,.887),
                    (.605,.89),(.628,.883),(.662,.865),(.695,.861),(.731,.861),(.836,.877),
                    (.952,.886),(.99,.888),(1.006,.883),(1.029,.882),(1.094,.884),
                    (1.159,.879),(1.171,.87),(1.187,.879),(1.248,.866)]],.005)
            for z in (b-.006,a+.007):
                if z==a+.007 and not front:
                    continue
                box(B,.837*s,.873,z,.033,.722,.021,.006)
            line(B,[(.856*s,.513,rear(.513)),(.865*s,.516,b)],.007)
            # Molded upper door surrounds with true openings
            aa,bb=(a,.538) if front else (-.879,b)
            upper=[(1.236,a,b),(1.789,aa,bb)]
            def surround(mat,t,depth=.859):
                loft(mat,[[(s*x,h,z) for x,z in [(.793,u),(.793,v),(depth,v),(depth,u)]]
                          for h,u,v in t],.004)
            surround(P,[(h,u,u+.055) for h,u,v in upper])
            surround(P,[(h,v-.057,v) for h,u,v in upper])
            box(P,s*.825,1.775,(aa+bb)/2,.07,.038,bb-aa,.009)
            surround(B,[(h,u+.04,u+.078) for h,u,v in upper],.863)
            surround(B,[(h,v-.074,v-.045) for h,u,v in upper],.863)
            box(B,s*.838,1.749,(aa+bb)/2,.047,.028,bb-aa-.069,.005)
            box(B,s*.853,1.255,dz,.056,.031,b-a,.005)
            plate(G,0,.839*s,.849*s,[(a+.052,1.252),(aa+.055,1.754),(bb-.054,1.754),(b-.052,1.252)])
            # Pull, door card, grab handle, speaker
            z=a+.19
            box(B,.884*s,1.069,z,.017,.079,.205,.008)
            box(T,.916*s,1.074,z,.038,.038,.2,.012)
            for q in (-.08,.08):
                box(D,.902*s,1.065,z+q,.04,.053,.037,.007)
            disc(M,0,(.938*s,1.074,z+.071),.009,.007,12)
            box(M,.936*s,1.081,z-.021,.003,.004,.131)
            box(D,.761*s,1.117,dz+.094,.032,.065,.204,.012)
            ring(D,0,(.737*s,.778,dz+.167),.089,.005,.009,28)
            box(I,.787*s,.933,dz,.054,.602,b-a-.128,.021)
            box(L,.75*s,.953,dz,.052,.119,b-a-.172,.022)
            box(T,.725*s,.974,dz,.033,.023,.277,.006)
            box(M,.751*s,1.117,dz+.094,.027,.031,.152,.01)
            disc(B,0,(.753*s,.778,dz+.167),.088,.028,28)
            if front:
                plate(B,0,s*.799,s*.884,[(.548,1.251),(.646,1.457),(.767,1.25)],.008)
                rod(D,(.848*s,1.247,.636),(1.018*s,1.285,.637),.035)
                rod(T,(.935*s,1.265,.637),(1.013*s,1.329,.637),.029)
                disc(B,1,(1.011*s,1.309,.636),.044,.035,16,.004)
                extrude_profile(T,[(1.321,1.034*s,.155,.568,.68),(1.364,1.024*s,.233,.553,.71),
                                  (1.471,1.019*s,.214,.553,.703),(1.496,1.009*s,.178,.566,.679)],.024,4)
                box('Lens',s*1.024,1.412,.55,.175,.114,.017,.008)
                box('Signal',s*1.049,1.387,.708,.131,.015,.016,.004)
                box(D,s*1.05,1.365,.709,.142,.018,.014,.005)


def lettering(txt,c,h,back=False,wrap=None,side=0):
    """Original monoline strokes for display lettering."""
    glyphs = {
        'L':[[0,8,0,0,6,0]],'E':[[6,8,0,8,0,0,6,0],[0,4,5,4]],'I':[[3,8,3,0]],
        'N':[[0,0,0,8,6,0,6,8]],'D':[[0,0,0,8,4,8,6,6,6,2,4,0,0,0]],
        'T':[[0,8, 6,8],[3,8,3,0]],'H':[[0,8,0,0],[6,8,6,0],[0,4,6,4]],
        'A':[[0,0,2.6,8,3.4,8,6,0],[1,3,5,3]],'R':[[0,0,0,8,4,8,6,7,6,5,4,4,0,4],[3,4,6,0]],
        'O':[[0,1,0,7,1,8,5,8,6,7,6,1,5,0,1,0,0,1]],'X':[[0,0,6,8],[0,8,6,0]],
        '4':[[5,0,5,8,0,3,6,3]],'0':[[0,0,0,8,6,8,6,0,0,0]],
        '1':[[1,6,4,8,4,0]],'2':[[0,8,6,8,6,4,0,4,0,0,6,0]],
        '3':[[0,8,6,8,6,0,0,0],[1,4,6,4]],'5':[[6,8,0,8,0,4,6,4,6,0,0,0]],
        '6':[[6,8,0,8,0,0,6,0,6,4,0,4]],'7':[[0,8,6,8,2,0]],
        '8':[[0,0,0,8,6,8,6,0,0,0],[0,4,6,4]],'9':[[0,4,0,8,6,8,6,0],[0,4,6,4]],
    }
    def vertex(x,y):
        if wrap is not None:
            t=wrap+x/c[1]
            return (c[0],(c[1]+y)*cos(t),-(c[1]+y)*sin(t))
        if side:
            return c[0],c[1]+y,c[2]-side*x
        return c[0]+(-x if back else x),c[1]+y,c[2]
    for j,g in enumerate(txt):
        for path in glyphs.get(g,[]):
            line('Emboss' if wrap is not None else 'Badge',
                 [vertex(((j-len(txt)/2+.5)*9.5+x-3)*h/8,(y-4)*h/8)
                  for x,y in zip(path[::2],path[1::2])],h*.084,4 if wrap is not None else 6)


def fascia():
    pivot('Face')
    # Deep slotted grille with staggered mesh behind the recessed channels
    box(P,0,1.048,1.945,1.739,.392,.149,.044,4)
    box('Liner',0,1.068,2.023,1.037,.382,.047,.02)
    for j in range(16):
        box(T,0,.896+j*.0225,2.049,.987,.005,.009,.001,1)
    for j in range(26):
        box(D,(j-12.5)*.038,.99+.076,2.049,.005,.3,.007)
    for s in sides:
        for j in range(3):
            x=s*(.081+.163*j)
            for y,h in [(1.154,.194),(.962,.148)]:
                # Folded dark ribs and machined inner reveal around each slot
                for t in sides:
                    box(D,x+t*.067,y,2.069,.031,h,.062,.012,3)
                    box(M,x+t*.054,y,2.091,.007,h-.026,.011,.003)
                for t in sides:
                    box(D,x,y+t*(h/2-.009),2.068,.145,.018,.043,.006)
                    box(M,x,y+t*(h/2-.017),2.086,.103,.005,.009,.002)
        box(T,s*.493,1.068,2.055,.034,.369,.05,.012)
        box(D,s*.228,1.046,2.078,.448,.018,.045,.007)
        # LED C rings, main projector and secondary reflectors
        x,y=s*.659,1.113
        disc(B,2,(x,y,2.022),.173,.042,64,.006)
        ring(D,2,(x,y,2.043),.163,.012,.012,64)
        disc('Lens',2,(x,y,2.046),.151,.012,64)
        ring(M,2,(x,y,2.053),.147,.004,.004,64)
        a = 0 if s==-1 else pi
        ring('LED',2,(x,y,2.059),.132,.017,.012,64,(a+.34,a+tau-.34))
        ring('LED',2,(x,y,2.06),.119,.003,.008,64,(a+.49,a+tau-.49))
        disc(B,2,(x,y,2.055),.104,.009,48)
        for j in range(7):
            box(M,x,y-.047+j*.016,2.061,.205,.003,.004)
        box(D,x,y,2.063,.207,.042,.009,.004)
        disc('Lens',2,(x,y,2.068),.073,.02,48,.004)
        ring(C,2,(x,y,2.081),.063,.007,.012,48)
        ring(M,2,(x,y,2.077),.052,.004,.008,48)
        # Rounded projector element, machined bezel and fine concentric reflector steps.
        revolve('Beam',2,(x,y,2.08),[(-.003,.001),(-.003,.043),(.004,.042),(.012,.034),(.016,.019),(.018,.001)],40)
        for radius in (.046,.054,.098,.108,.155):
            ring(C,2,(x,y,2.076 if radius<.08 else 2.059),radius,.0018,.003,48)
        for j in range(32):
            a=j*tau/32
            rod(M,(x+.109*cos(a),y+.109*sin(a),2.055),(x+.116*cos(a),y+.116*sin(a),2.055),.0015,4)
        box('LED',x-s*.118,y,2.066,.064,.011,.015,.005)
        # side return and upper bumper cap
        box(P,s*.747,.893,1.989,.402,.11,.168,.03,3)
        box(T,s*.748,.892,2.065,.365,.078,.052,.017)
        box('LED',s*.735,.9,2.096,.297,.015,.012,.004)
        box('Signal',s*.904,.9,2.096,.035,.015,.012,.003)
        box(B,s*.756,.873,2.096,.306,.014,.009)
        # Cheek armour around the fog lights with a deep chamfer at the lower corners
        loft(T,[[(s*x,y,z) for x,y in xy] for z,xy in [
            (1.827,[(.477,.54),(.903,.492),(.956,.584),(.964,.848),(.474,.847)]),
            (2.04,[(.488,.521),(.859,.543),(.958,.651),(.957,.849),(.492,.849)]),
            (2.097,[(.51,.566),(.821,.59),(.926,.682),(.926,.835),(.52,.843)]),
            (2.123,[(.536,.582),(.814,.605),(.886,.681),(.886,.804),(.557,.813)])
        ]],.012,3)
    # Split bumper, trapezoidal stone guard and recessed auxiliary lamps
    plate(T,2,1.91,2.107,[(-.68,.856),(-.721,.713),(-.712,.584),(-.543,.526),
           (.543,.526),(.712,.584),(.721,.713),(.68,.856)],.03,3)
    plate(B,2,2.102,2.134,[(-.551,.835),(-.465,.594),(.465,.594),(.551,.835)],.01)
    for j in range(5):
        y=.631+.041*j
        box(D,0,y,2.14,.916+.026*j,.014,.018,.003)
    for j in range(19):
        box(T,(j-9)*.047,.706,2.14,.013,.188,.02,.004)
    plate(M,2,1.891,2.128,[(-.673,.591),(-.533,.413),(.533,.413),(.673,.591),
            (.469,.616),(-.469,.616)],.022,3)
    for j in range(-3,4):
        box(D,j*.122,.513,2.129,.067,.082,.019,.009)
        box(B,j*.122,.506,2.139,.053,.067,.008,.004)
    for s in sides:
        plate('Liner',2,2.105,2.135,[(s*.577,.811),(s*.655,.638),(s*.848,.663),
                                 (s*.878,.802)],.013)
        x=s*.751
        disc(D,2,(x,.731,2.137),.073,.018,36)
        ring(M,2,(x,.731,2.148),.059,.008,.01,36)
        disc('Lens',2,(x,.731,2.147),.051,.009,36)
        box('Beam',x,.73,2.154,.073,.014,.008,.003)
        plate(D,2,2.126,2.151,[(s*.548,.609),(s*.515,.607),(s*.58,.805),
                              (s*.591,.78)],.003)
        for y in (.63,.808):
            disc(M,2,(s*.543,y,2.107),.011,.018,12)
        disc(B,2,(s*.493,.494,2.13),.055,.011,24)
        ring('Ruby',2,(s*.493,.494,2.144),.036,.019,.042,20)
    # Centre emblem and front plate
    box(B,0,1.063,2.105,.148,.071,.021,.009)
    for s in sides:
        plate(C,2,2.115,2.125,[(s*.004,1.067),(s*.062,1.093),(s*.045,1.067),
               (s*.011,1.04)],.002)
    box(T,0,.735,2.163,.533,.138,.028,.007)
    box(B,0,.735,2.179,.513,.119,.007,.003)
    lettering('THAR ROXX',(0,.735,2.188),.043)


def tail():
    pivot('Tailgate')
    box(P,0,.928,-1.99,1.683,.692,.13,.034)
    box(B,0,1.528,-1.913,1.613,.577,.082,.022)
    plate('Tint',0,-.741,.741,[(-2.051,1.273),(-1.952,1.798),(-1.931,1.798),(-2.028,1.273)],.005)
    box(T,0,1.805,-1.945,1.601,.062,.147,.019)
    box('Brake',0,1.792,-2.022,.421,.026,.017,.006)
    box(B,0,.968,-2.055,1.259,.541,.022,.01)
    box(P,0,.97,-2.067,1.234,.517,.025,.012)
    box(B,0,.575,-2.021,1.812,.216,.231,.041)
    box(M,0,.466,-2.025,1.204,.101,.157,.029)
    box(T,0,.56,-2.143,.553,.142,.026,.007)
    lettering('4X4',(0,.56,-2.165),.057,True)
    for s in sides:
        x=s*.729
        box(B,x,.997,-2.056,.224,.32,.075,.03)
        box('Ruby',x,.997,-2.096,.19,.285,.042,.019)
        for t in sides:
            box('Brake',x+.068*t,1.,-2.12,.025,.221,.012,.005)
            box('Brake',x,1.+t*.1,-2.12,.12,.021,.012,.004)
            for y in (.963,1.038):
                box('Brake',x,y,-2.117,.082,.033,.009,.004)
        box('Signal',x,1.,-2.118,.112,.016,.012,.004)
        box('Ruby',x,.59,-2.141,.191,.032,.029,.007)
        for h in (.799,1.193):
            box(D,s*.604,h,-2.081,.107,.027,.025,.006)



def cabin():
    pivot('Cockpit')
    box(I,0,.553,-.52,1.58,.113,2.72,.034)
    box(B,0,.64,-.23,.253,.22,1.849,.04)
    box(B,0,.724,-1.447,1.47,.296,1.011,.044)
    box(I,0,1.114,-1.61,1.497,.047,.684,.017)
    for s in sides:
        for row in (0,1):
            dz = -.816*row
            x = .416*s
            box(B,x,.673,dz,.511,.173,.454,.028)
            box(L,x,.788,dz,.517,.118,.54,.049,4)
            for k in sides:
                j=x+k*.203
                box(L,j,.827,dz,.111,.123,.539,.048,4)
                extrude_profile(L,[(.817,j,.099,dz-.263,dz-.046),
                    (1.17,j,.116,dz-.331,dz-.138),
                    (1.345,j-k*.025,.091,dz-.371,dz-.19)],.036,3)
                rod(M,(x+k*.065,1.31,dz-.293),(x+k*.065,1.422,dz-.307),.009)
                box(T,x+k*.071,1.348,dz-.291,.043,.084,.041,.009)
            extrude_profile(L,[(.794,x,.418,dz-.292,dz-.131),
                (1.21,x,.477,dz-.361,dz-.205),
                (1.36,x,.391,dz-.391,dz-.223)],.05,4)
            extrude_profile(L,[(1.391,x,.252,dz-.399,dz-.235),
                (1.539,x,.293,dz-.41,dz-.244),
                (1.613,x,.225,dz-.412,dz-.271)],.036,4)
            for i in range(4):
                y=.903+.067*i
                z=dz-.131-(y-.794)*.179
                line(I,[(x-.136,y,z),(x,y-.027,z+.005),(x+.136,y,z)],.0015,5)
            box(T,x-.266*s,.843,dz-.118,.036,.072,.052,.009)
            box('Ruby',x-.266*s,.88,dz-.118,.031,.012,.038,.003)
        rod(B,(s*.738,1.56,-.214),(s*.721,.667,-.234),.017)
        rod(M,(s*.683,1.761,.339),(s*.683,1.761,.12),.015)
        rod(I,(s*.711,1.404,.699),(s*.711,1.691,.56),.018)
        for y,z in [(1.404,.699),(1.691,.56)]:
            rod(T,(s*.711,y,z),(s*.819,y,z),.016)
    for x,w in ((-.594,.062),(-.451,.117)):
        rod(D,(x,.681,.677),(x,.853,.75),.014)
        box(T,x,.688,.656,w,.093,.026,.006)
        for j in range(5):
            box(M,x,.658+.015*j,.642,w-.016,.005,.004)
    for side in sides:
        x=.422*side
        box(I,x,.614,.485,.524,.014,.433,.006)
        for j in range(12):
            box(B,x,.622,.312+j*.03,.437,.004,.004)
    # Layered dashboard and controls
    extrude_profile(I,[(.819,0,1.49,.649,.891),(1.131,0,1.565,.621,.866),
                      (1.237,0,1.608,.664,.855)],.028,3)
    box(L,0,1.084,.631,1.509,.188,.083,.036,4)
    box(T,0,1.194,.674,1.579,.083,.185,.031,3)
    box(M,0,1.17,.58,1.479,.019,.032,.006)
    box('Blue',0,1.15,.58,1.473,.004,.009)
    box(B,.394,.941,.616,.474,.137,.035,.017)
    box(I,.394,.941,.598,.465,.125,.032,.015)
    box(B,.394,.972,.578,.13,.027,.015,.007)
    box(M,.394,.979,.569,.106,.006,.005,.002)
    box(D,0,1.06,.578,.047,.055,.033,.009)
    line('Ruby',[(-.016,1.049,.559),(0,1.078,.559),(.016,1.049,.559),(-.016,1.049,.559)],.003,6)
    for x in (-.676,-.094,.094,.676):
        disc(I,2,(x,1.064,.577),.071,.037,36,.005)
        ring(M,2,(x,1.064,.552),.063,.008,.023,36)
        ring(D,2,(x,1.064,.55),.047,.019,.016,36)
        ring(B,2,(x,1.064,.535),.054,.005,.008,36)
        ring(M,2,(x,1.064,.532),.053,.0015,.004,36)
        for j in range(7):
            y=1.064+.014*(j-3)
            box(T,x,y,.539,.108-.004*(j-3)**2,.006,.012,.001,1)
        box(M,x,1.064,.531,.029,.01,.012,.002)
    box(T,0,.909,.589,.395,.129,.131,.029)
    box(B,0,.91,.52,.348,.093,.022,.011)
    for s in sides:
        x=.128*s
        disc(D,2,(x,.908,.496),.036,.047,24,.003)
        ring(M,2,(x,.908,.471),.032,.004,.009,24)
        lettering('22',(x,.908,.469),.016,True)
        for j in range(3):
            x=s*(.016+.031*j)
            box(T,x,.926,.498,.026,.027,.022,.005)
            box('Pixel',x,.926,.486,.011,.003,.003)
            box(M,x,.894,.496,.024,.014,.017,.003)
    box(B,0,.803,.071,.245,.139,.784,.031)
    box(L,0,.901,-.129,.238,.096,.364,.041)
    box(D,0,.873,.266,.212,.032,.383,.012)
    disc(M,1,(0,.891,.278),.083,.013,36,.002)
    disc(B,1,(0,.898,.278),.075,.006,36)
    folds=[]
    for i,(y,r) in enumerate([(.901,.07),(.907,.063),(.912,.051),(.921,.056),(.932,.039),(.94,.043),(.958,.023),(.968,.021)]):
        section=[]
        for j in range(24):
            a=j*tau/24
            radius=r*(1+.086*sin(6*a+i*.43))
            section.append((radius*cos(a),y+.002*sin(3*a+i),.278-.003*i+radius*sin(a)))
        folds.append(section)
    loft(I,folds)
    disc(M,1,(0,.963,.257),.025,.019,24)
    extrude_profile(T,[(.966,0,.056,.224,.284),(1.,0,.079,.206,.302),(1.019,0,.07,.216,.289)],.012,3)
    box(M,0,1.019,.255,.062,.009,.066,.004)
    box(B,0,1.024,.255,.052,.006,.056,.003)
    for side in sides:
        box(M,side*.11,.87,.268,.006,.01,.347,.003)
        box(B,side*.061,.891,.134,.073,.012,.049,.005)
        box(T,side*.061,.898,.134,.061,.011,.033,.004)
        box(M,side*.061,.904,.124,.044,.004,.005)
    for j in range(4):
        box('Blue' if not j else M,.09,.891,.236+j*.026,.007,.004,.01)
    # Floating main display with vector navigation graphics
    box(D,0,1.257,.611,.357,.199,.048,.019,4)
    box('Screen',0,1.257,.585,.343,.184,.008,.004)
    # Instrument binnacle and wheel
    x=-.418
    box(B,x,1.224,.625,.361,.162,.127,.03)
    box('Screen',x,1.224,.562,.329,.138,.015,.007)
    for s in sides:
        rod(B,(x,1.105,.52),(x+.177*s,1.167,.513),.011)
    # Raise the steering assembly to frame the cluster in the rim opening.
    wheel_start={mat:len(group[0]) for mat,group in pieces[active].items()}
    disc(I,2,(x,1.113,.542),.065,.167,24,.007)
    revolve(I,2,(x,1.13,.437),[(.021*cos(k*tau/10),.175+.021*sin(k*tau/10)) for k in range(10)],56)
    ring(M,2,(x,1.13,.424),.16,.004,.008,56)
    for s in sides:
        rod(T,(x+s*.05,1.126,.501),(x+s*.213,1.179,.49),.01)
        disc(I,0,(x+s*.211,1.177,.49),.017,.057,16,.003)
        disc(M,0,(x+s*.227,1.177,.49),.0175,.003,16)
        plate(D,2,.418,.455,[(x+s*u,1.13+y) for u,y in [(.03,.031),(.172,.026),
                  (.171,-.021),(.084,-.057),(.048,-.152),(.011,-.167),(.012,-.05)]],.007)
        box(B,x+s*.114,1.123,.413,.077,.051,.019,.007)
        for j in range(3):
            box(T,x+s*(.089+.024*j),1.125,.402,.021,.039,.009,.004)
            box('Pixel',x+s*(.089+.024*j),1.125,.397,.009,.003,.003)
        rod(M,(x+s*.067,1.076,.411),(x+s*.03,.978,.414),.005)
    disc(T,2,(x,1.121,.411),.08,.058,36,.011)
    disc(D,2,(x,1.121,.382),.039,.008,32)
    ring(M,2,(x,1.121,.378),.039,.002,.004,36)
    for sign in sides:
        plate(M,2,.374,.378,[(x+u*sign,1.121+v) for u,v in [(.027,.012),(.005,.004),(.002,-.012),(.022,.004)]])
    for mat,(vertices,_) in pieces[active].items():
        for j in range(wheel_start.get(mat,0),len(vertices)):
            u,v,w=vertices[j]
            vertices[j]=(u,v,w+.039)
    rod(B,(0,1.768,.58),(0,1.686,.47),.015)
    box(T,0,1.682,.467,.282,.083,.038,.015)
    box('Lens',0,1.682,.446,.265,.071,.013,.006)


if __name__=='__main__':
    cabin()
    chassis()
    doors()
    fascia()
    tail()
    running_gear()
    finalize()
    bake_contacts()
    with tempfile.TemporaryDirectory() as temp:
        raw = str(Path(temp)/'suv.glb')
        out = root/'public'/'model'/'roxx.glb'
        out.parent.mkdir(exist_ok=True,parents=True)
        bpy.ops.export_scene.gltf(filepath=raw,export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True,export_format='GLB',export_apply=True,export_yup=True)
        pack = os.environ.get('GLTFPACK','gltfpack.cmd' if os.name=='nt' else 'gltfpack')
        for path,options in [(out,[]),(out.with_name('roxx-lite.glb'),['-sp','-si','0.36','-se','0.0018'])]:
            subprocess.run([pack,'-i',raw,'-o',str(path),'-cc','-ce','ext','-kn','-km','-vp','16','-vn','12',*options],check=True)
            print(path,path.stat().st_size)

