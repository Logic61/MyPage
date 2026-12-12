"""Author the gate, covered walks, pavilions, bridge masonry and court paving in metres.

Drawing coordinates follow the visitor survey: east, height, south. Each
Blender mesh keeps a local pivot; its placement survives the Y-up GLB export.
"""
import math
import os
from pathlib import Path
import random
import sys
import tempfile

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hall_roofs as roof
from hall_roofs import V, UP, X, Z, TAU, arc, material, rect

ROOT = HERE.parents[1]
TARGET = Path(os.environ.get('LIUYUN_GLTF_STAGING', ROOT/'public/world/blender'))
ZERO = V((0,0,0))


class Mesh(roof.Mesh):
    def face(self, verts, mat, normal=None, smooth=False, uv=None):
        if uv is None and mat.get('mineral_surface'):
            a,b,c=[self.points[i] for i in verts[:3]]
            n=(b-a).cross(c-a)
            axis=max(range(3),key=lambda i:abs(n[i]))
            first,second=((1,2),(0,2),(0,1))[axis]
            uv=[(self.points[i][first]/.84,self.points[i][second]/.84) for i in verts]
        super().face(verts,mat,normal,smooth,uv)


def collection(name, parent):
    result = bpy.data.collections.new(name)
    parent.children.link(result)
    return result


def block(mesh, center, along, length, width, height, mat, bevel=.008):
    across = V((-along.z,0,along.x))
    mesh.sweep([center-along*length/2,center+along*length/2], across,
               rect(width/2,-height/2,height/2,bevel),mat)


def turned(mesh, point, profile, mat, segments=24, smooth=True, phase=0):
    rings=[]
    for radius, h in profile:
        rings.append([mesh.vertex(point+V((radius*math.cos(phase+TAU*i/segments),h,
                                           radius*math.sin(phase+TAU*i/segments)))) for i in range(segments)])
    for j in range(1,len(rings)):
        for i in range(segments):
            k=(i+1)%segments
            mesh.face([rings[j-1][k],rings[j-1][i],rings[j][i],rings[j][k]],mat,smooth=smooth)
    mesh.face(rings[0],mat,-UP);mesh.face(rings[-1],mat,UP)


def ridge(mesh, point, direction, half, scale=1):
    across=V((-direction.z,0,direction.x))
    run=[point+direction*((i/10-1)*half)+UP*(scale*.11*abs(i/10-1)**5) for i in range(21)]
    mesh.sweep(run,across,rect(scale*.075,-.043*scale,.082*scale,.013),roof.RIDGE)
    mesh.sweep([p+UP*(.078*scale) for p in run],across,arc(.049*scale,.035*scale,8),roof.COVER,True)
    for s in (-1,1):
        base=run[0 if s<0 else -1]
        # The turned fin curls back towards the ridge, leaving a light sky notch.
        profile=[(-.24,-.015),(-.08,-.018),(.06,.010),(.155,.102),(.22,.24),(.215,.365),
                 (.184,.40),(.143,.375),(.137,.285),(.094,.256),(.072,.328),(.037,.313),
                 (.049,.20),(-.019,.128),(-.145,.096),(-.24,.103)]
        mesh.sweep([base-across*.048,base+across*.048],direction*s,
                   [(x*scale,y*scale) for x,y in profile],roof.RIDGE)


def hips(group,name,origin,params,angles,grand=False):
    tile=Mesh(name+' | coursed grey pan and cover tile',origin)
    frame=Mesh(name+' | rafters, drip ends and riding hips',origin)
    for along,outward,(w,d,rw,rd,rise,lift) in zip(
            [V((math.cos(a),0,math.sin(a))) for a in angles],
            [V((-math.sin(a),0,math.cos(a))) for a in angles],params):
        roof.roof_face((tile,frame),origin,along,outward,w,d,rw,rd,rise,lift,grand)
    tile.finish(group);frame.finish(group)


def pitched(group,name,origin,hx,hz,rx,rz,rise,lift,grand=False):
    params=[(hx,hz,rx,rz,rise,lift),(hz,hx,rz,rx,rise,lift)]*2
    hips(group,name,origin,params,[0,-math.pi/2,math.pi,math.pi/2],grand)
    top=Mesh(name+' | ridge and crest ends',origin)
    ridge(top,origin+UP*(rise+.06),X if rx>rz else Z,max(rx,rz),.91 if grand else .65)
    top.finish(group)


def architectural_timber(parent):
    gate=collection('Mountain gate | sunlit threshold',parent)
    # The main cap takes the central bay and the small shoulder caps cover the paired columns.
    origin=V((0,4.35,13.22))
    pitched(gate,'Gate principal cap',origin,2.42,1.235,1.38,.031,.85,.39,True)
    structure=Mesh('Gate | shoulders, cantilevers and carved beam returns',origin)
    for sign in (-1,1):
        shoulder=V((sign*2.20,4.055,13.22))
        pitched(gate,'Gate flanking cap '+str(sign),shoulder,.76,1.14,.039,.55,.38,.235)
        for face in (-1,1):
            at=V((sign*2.10,3.663,13.22+face*.43))
            roof.bracket(structure,at,X,Z*face,.73,False)
            curving=[(-.04,0),(.43,0),(.44,-.06),(.37,-.071),(.33,-.112),(.27,-.11),
                     (.25,-.17),(.17,-.17),(.122,-.23),(.06,-.23),(.042,-.27),(-.04,-.27)]
            origin2=at+UP*.17+Z*face*.105
            structure.sweep([origin2-Z*.049,origin2+Z*.049],-X*sign,curving,roof.LACQUER)
        for z in (12.85,13.59):
            block(structure,V((sign*1.91,4.175,z)),X,1.28,.21,.19,roof.CEDAR,.025)
    block(structure,V((0,4.177,13.22)),X,4.20,.40,.262,roof.LACQUER,.025)
    structure.finish(gate)

    for sign,title in [(-1,'West bamboo gallery'),(1,'East instrument gallery')]:
        group=collection(title,parent)
        origin=V((sign*11.785,3.23,-3.05))
        pitched(group,title,origin,1.905,4.70,.024,3.28,.67,.245)
        truss=Mesh(title+' | open crescent braces',origin)
        for z in (-7.32,-4.55,-1.80,1.24):
            at=V((sign*13.38,3.006,z))
            roof.bracket(truss,at,Z,X*sign,.52,False)
            # Curved timber corbel springs into the tie; the outer passage stays level.
            profile=[(-.041,-.44),(.035,-.44),(.075,-.35),(.17,-.275),(.27,-.26),
                     (.335,-.182),(.49,-.14),(.54,-.07),(.60,-.042),(.60,.04),(-.041,.04)]
            truss.sweep([at-Z*.046,at+Z*.046],-X*sign,profile,roof.CEDAR)
        truss.finish(group)

    chess=collection('Chess pavilion | hexagonal canopy',parent)
    origin=V((-10.67,3.384,6.02))
    radius=2.71
    angles=[-math.pi/2-math.pi/3*i for i in range(6)]
    hips(chess,'Six-sided canopy',origin,[(radius*.5,radius*math.sqrt(3)/2,.038,.065,1.26,.36)]*6,angles)
    trim=Mesh('Chess pavilion | six radial ties and open coffer',origin)
    # Begin the crown in the open bay so the stone game can be seen through the opposite opening.
    turned(trim,origin+UP*1.212,[(.20,0),(.207,.04),(.135,.09),(.108,.14),(.105,.20),
           (.137,.267),(.122,.33),(.069,.395),(.043,.426),(.061,.456),(.033,.506),(.009,.548)],roof.OCHRE,32)
    for r,h,width in [(1.38,.142,.115),(.90,.47,.093),(.50,.77,.072)]:
        corners=[origin+V((r*math.cos(math.pi/6+i*TAU/6),h,-r*math.sin(math.pi/6+i*TAU/6))) for i in range(6)]
        for i,p in enumerate(corners):
            b=corners[(i+1)%6];delta=b-p
            block(trim,(p+b)/2,delta.normalized(),delta.length+.018,width,.084,roof.CEDAR)
    for i in range(6):
        a=math.pi/6+i*TAU/6
        away=V((math.cos(a),0,-math.sin(a)))
        tangent=V((-away.z,0,away.x))
        at=origin+away*2.20-UP*.22
        roof.bracket(trim,at,tangent,away,.64,False)
        curve=[origin+away*(2.22*(1-t)+.22*t)+UP*(-.12+.92*t+.14*t*t) for t in [j/6 for j in range(7)]]
        trim.sweep(curve,tangent,rect(.051,-.06,.06,.009),roof.LACQUER)
    trim.finish(chess)

    tea=collection('Tea veranda | open ridge to the east',parent)
    origin=V((10.73,3.237,8.91))
    pitched(tea,'Tea veranda',origin,1.86,1.99,.025,1.24,.89,.29)
    tea_frame=Mesh('Tea veranda | scroll returns and screened gable',origin)
    for sx in (-1,1):
        for sz in (-1,1):
            at=origin+V((sx*1.38,-.245,sz*1.49))
            roof.bracket(tea_frame,at,Z,X*sx,.52,False)
            # Fan-shaped apron ending above eye level, open all the way down to the seat.
            profile=[(-.045,-.43),(.028,-.43),(.125,-.31),(.245,-.28),(.282,-.198),
                     (.44,-.16),(.49,-.083),(.61,-.02),(.61,.035),(-.045,.035)]
            tea_frame.sweep([at-X*.042,at+X*.042],-Z*sz,profile,roof.LACQUER)
    for sz in (-1,1):
        at=origin+Z*(sz*1.46)
        for x in range(-4,5):
            h=.44*(1-abs(x)/5)
            block(tea_frame,at+X*x*.198+UP*(.04+h/2),X,.024,.055,h,roof.CEDAR,.002)
        block(tea_frame,at+UP*.025,X,1.87,.09,.075,roof.CEDAR)
    tea_frame.finish(tea)


def stone_material(work, name, rgb):
    """Mineral inclusions below the honed surface, on a repeating 0.8 m sample."""
    size=192
    yy,xx=np.mgrid[:size,:size]/size
    rng=np.random.default_rng(817)
    noise=1.35*rng.normal(0,1,(size,size))
    noise+=3*np.sin(TAU*(xx+2*yy)+.80*np.sin(TAU*(2*xx-yy)))
    phase=TAU*(2*xx-yy)+1.25*np.sin(TAU*(xx+yy))+.12*np.sin(5*TAU*yy)
    noise-=3*np.exp(-((np.sin(phase)/.13)**2))
    pixels=np.clip(np.array(rgb)+noise[:,:,None],0,255).astype(np.uint8)
    mat=material(name,(255,255,255),.83)
    mat['mineral_surface']=True
    node=mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=roof.packed_png(work,name,size,size,b''.join(b'\0'+row.tobytes() for row in pixels))
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return mat


def dressed(mesh, center, tangent, length, breadth, height, mat, bevel=.012):
    block(mesh,center,tangent,length,breadth,height,mat,bevel)


def railing(mesh, points, scale, omit_start=False):
    # Hanbai-stone grammar: broadened foot, separate lintel, pierced lotus lozenge, fine bronze cuff.
    def size_post(p):
        for h,hgt,w,b,m in [(0,.102,.314,.013,SHADE),(.103,.060,.283,.013,LIME),
                             (.164,.516,.203,.016,LIME),(.68,.065,.251,.014,LIME),
                             (.746,.046,.275,.014,SHADE),(.785,.047,.288,.014,LIME)]:
            dressed(mesh,p+UP*((h+hgt/2)*scale),X,w,w,hgt*scale,m,b)
        turned(mesh,p+UP*(.827*scale),[(.083,0),(.103,.023*scale),(.104,.047*scale),
               (.077,.071*scale),(.103,.107*scale),(.090,.145*scale),(.020,.21*scale)],LIME,8,False,math.pi/8)
        turned(mesh,p+UP*(.812*scale),[(.104,0),(.106,.010*scale),(.099,.018*scale)],BRASS,12)
    pts=[V((x,.30,z)) for x,z in points]
    for i,p in enumerate(pts):
        if i or not omit_start:size_post(p)
        if not i:continue
        a=pts[i-1]; delta=p-a; length=delta.length; along=delta.normalized()
        normal=V((-along.z,0,along.x)); mid=(p+a)/2
        for bottom,top,half,m in [(0,.078,.139,SHADE),(.078,.125,.116,LIME),(.125,.167,.105,LIME),
                                  (.622,.658,.083,SHADE),(.657,.712,.104,LIME),(.711,.737,.079,LIME)]:
            mesh.sweep([a+along*.052,p-along*.052],normal,rect(half,bottom*scale,top*scale,.007),m)
        # Pairs of stepped stiles and an open octagonal frame. Every closed loop
        # is formed from stone strips, so mountain and cloud show through each opening.
        clear=length-.196
        for s in (-1,1):
            for f in (.425,.208):
                tail=mid+along*(s*clear*f)
                width=.057 if f>.3 else .048
                dressed(mesh,tail+UP*.395*scale,along,width,.075,.467*scale,LIME,.004)
            panel=mid+along*(s*clear*.318)
            for y in (.278,.521):
                dressed(mesh,panel+UP*y*scale,along,clear*.22,.066,.043*scale,LIME,.004)
        rx=min(.27,clear*.16);ry=.157*scale; c=mid+UP*.40*scale
        points2=[(rx,ry*.48),(rx*.54,ry),(-rx*.54,ry),(-rx,ry*.48),(-rx,-ry*.48),
                 (-rx*.54,-ry),(rx*.54,-ry),(rx,-ry*.48)]
        for j,(u,v) in enumerate(points2):
            U,H=points2[(j+1)%8]
            poly=[(u,v),(U,H),(U*.76,H*.74),(u*.76,v*.74)]
            mesh.sweep([c-normal*.044,c+normal*.044],along,poly,LIME)
        for s in (-1,1):
            length2=clear*.207-rx
            if length2>0:
                dressed(mesh,c+along*s*(rx+length2/2),along,length2,.079,.052*scale,LIME,.007)


def rail_plans():
    def line(a,b,n):
        return [(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1)]
    for side in (-1,1):
        yield line((side*2.20,13.06),(side*6.10,13.06),2),.85,False
        yield line((side*6.10,13.06),(side*6.10,11.17),1),.85,True
        yield line((side*10.24,-7.90),(side*14.84,-7.90),3),.91,False
        yield line((side*14.84,-7.90),(side*14.84,1.85),5),.91,True
        yield line((side*14.84,1.85),(side*12.74,3.24),2),.91,True
        yield line((side*1.54,15.90),(side*1.54,31.85),8),.95,False
        yield line((13.65,5+side*1.45),(23.85,5+side*1.45),5),.79,False
    yield [(-12.74,6.34),(-12.74,8.04)],.91,False
    yield [(12.84,6.72),(12.63,8.03),(12.63,9.35),(12.63,10.67),(11.04,10.67)],.81,False
    yield [(-1.80,17.04),(-3.24,16.04),(-4.63,15.09)],.71,False
    yield [(1.77,17.22),(3.41,16.87),(4.51,15.43)],.71,False
    for x,z,r,lo,hi,scale in [(0,34,3.94,-.93,.93,.76),(0,34,3.94,math.pi-.93,math.pi+.93,.76),
                               (26,5,4.03,.22*math.pi,.82*math.pi,.80),(26,5,4.03,1.18*math.pi,1.78*math.pi,.80)]:
        yield [(x+r*math.cos(lo+(hi-lo)*i/4),z+r*math.sin(lo+(hi-lo)*i/4)) for i in range(5)],scale,False


def bridges(parent):
    spans=collection('Cloud valley | two stone crossings',parent)
    for title,c,along,length,width,n,rise in [
        ('Entrance twin arches',V((0,0,23.875)),Z,16.25,3.30,2,2.15),
        ('East single moon arch',V((18.75,0,5)),X,10.5,3.12,1,1.76)]:
        mesh=Mesh(title,c);normal=V((-along.z,0,along.x)); bay=length/n; opening=bay*.417
        # Full-depth cut spandrels and individual concentric archivolt stones.
        spring=-rise-.56
        for j in range(n):
            p=c+along*(-length/2+(j+.5)*bay)
            arr=[(-bay/2,.003),(bay/2,.003),(bay/2,spring),(opening,spring)]
            arr+=[(opening*math.cos(math.pi*k/28),spring+rise*math.sin(math.pi*k/28)) for k in range(1,29)]
            arr.append((-bay/2,spring))
            mesh.sweep([p-normal*(width/2-.136),p+normal*(width/2-.136)],along,arr,SHADE)
            for s in (-1,1):
                f=p+normal*s*(width/2-.126)
                for k in range(23):
                    a=math.pi*(k+.023)/23; b=math.pi*(k+.977)/23
                    h=.235 if k==11 else .194
                    outline=[((opening-.025)*math.cos(a),spring+(rise-.025)*math.sin(a)),
                             ((opening-.025)*math.cos(b),spring+(rise-.025)*math.sin(b)),
                             ((opening+h)*math.cos(b),spring+(rise+h)*math.sin(b)),
                             ((opening+h)*math.cos(a),spring+(rise+h)*math.sin(a))]
                    mesh.sweep([f-normal*.048,f+normal*.048],along,outline,LIME if k%4 else GREEN)
                for h in (-.18,-.07):
                    dressed(mesh,p+normal*s*(width/2-.072)+UP*h,along,bay-.010,.198,.095,LIME,.010)
        if n>1:
            for h,w,d,depth,m in [(-2.78,1.52,3.20,.28,SHADE),(-3.00,1.61,3.36,.22,LIME),(-3.81,1.30,3.22,1.48,PIER),(-4.60,1.46,3.30,.17,PIER)]:
                dressed(mesh,c+UP*h,along,w,d,depth,m,.032)
            # A battered ashlar pier disappears into the same cloud stratum as
            # the island cliffs. Its buried footing is below the last visible cloud.
            for course in range(12):
                h=-4.935-course*.52
                dressed(mesh,c+UP*h,along,1.31+course*.019,3.22+course*.012,.526,PIER,.014)
            dressed(mesh,c-UP*19.02,along,1.57,3.40,16.26,PIER,.025)
        # The mortar lies one centimetre below the paving. The arch remains in
        # contact with the slab at its underside, even beneath a standing joint.
        dressed(mesh,c+UP*.138,along,length,width,.314,SHADE,.010)
        rows=round(length/.62); step=length/rows
        for i in range(rows):
            start=-width/2
            joints=([-width/2,-width/2+.20,-.60,.60,width/2-.20,width/2]
                    if i%2 else [-width/2,-width/2+.20,-.94,0,.94,width/2-.20,width/2])
            for k,end in enumerate(joints[1:]):
                pos=c+along*(-length/2+(i+.5)*step)+normal*((start+end)/2)+UP*.245
                mat=GREEN if k in (0,len(joints)-2) else [LIME,WARM,LIME][(i*3+k)%3]
                dressed(mesh,pos,along,step-.005,end-start-.005,.12,mat,.006);start=end
        mesh.finish(spans)
    # Divide the perimeter into quadrants for frustum culling.
    rails={}
    for points,scale,omit in rail_plans():
        x,z=points[len(points)//2]
        key='East ring' if x>17 else 'Southern approach' if z>13 else 'East court' if x>0 else 'West court'
        if key not in rails:rails[key]=Mesh(key+' | pierced stone parapets',V((x,.30,z)))
        railing(rails[key],points,scale,omit)
    for mesh in rails.values():mesh.finish(spans)


def celestial_dial(parent):
    group=collection('Eastern island | sighting instrument',parent)
    c=V((27.31,3.03,5));r=2.54
    frame=Mesh('Bronze meridian circle and graduated limb',c)
    def point(a,radius,x=0):
        return c+V((x,radius*math.cos(a),radius*math.sin(a)))
    def band(q,profile,mat):
        # A true turned cross-section; all fluting wraps around the empty sight.
        for i in range(len(profile)):
            p=profile[i];s=profile[(i+1)%len(profile)]
            out=V((s[0]-p[0],0,p[1]-s[1]))
            for j in range(112):
                a,b=TAU*j/112,TAU*(j+1)/112
                coords=[point(a,q+p[0],p[1]),point(b,q+p[0],p[1]),point(b,q+s[0],s[1]),point(a,q+s[0],s[1])]
                mid=(a+b)/2;expected=X*out.x+V((0,math.cos(mid),math.sin(mid)))*out.z
                frame.face([frame.vertex(v) for v in coords],mat,expected)
    band(r,[(-.173,-.071),(-.152,-.099),(.139,-.099),(.175,-.067),(.175,.067),
            (.14,.099),(-.152,.099),(-.173,.071)],PATINA)
    for depth in (-.104,.104):
        for q in (r-.141,r+.135):
            band(q,[(.012*math.cos(i*TAU/7),depth+.012*math.sin(i*TAU/7)) for i in range(7)],BRASS)
        for i in range(96):
            a=TAU*i/96; major=i%8==0
            span=.125 if major else .083 if i%2==0 else .044
            half=.009 if major else .004
            at=r+.123-span
            face=[point(a-half,at,depth),point(a+half,at,depth),point(a+half,at+span,depth),point(a-half,at+span,depth)]
            frame.face([frame.vertex(v) for v in face],BRASS,X*(1 if depth>0 else -1))
    # A narrow oblique ecliptic arc follows the top half. It returns to the
    # hinge cartridges above heads, preserving the mountain framed by the dial.
    for depth in (-1,1):
        for i in range(74):
            a,b=-1.67+i*3.34/74,-1.67+(i+1)*3.34/74
            def ecl(angle,extra):
                p=point(angle,r+.18+extra)
                p.x+=depth*.29*math.cos(angle)
                return p
            edges=[ecl(a,-.023),ecl(b,-.023),ecl(b,.023),ecl(a,.023)]
            for side in (-1,1):
                quad=[v+X*side*.021 for v in edges]
                frame.face([frame.vertex(v) for v in quad],BRASS,side*X)
            for j,k in [(0,1),(2,3)]:
                frame.face([frame.vertex(edges[j]+X*.021),frame.vertex(edges[k]+X*.021),
                            frame.vertex(edges[k]-X*.021),frame.vertex(edges[j]-X*.021)],PATINA)
    mounts=Mesh('Paired cloud-shoulder bearings and carved stone soles',c)
    for sign in (-1,1):
        foot=V((27.31,.481,5+sign*1.72))
        for y,w,d,h,m in [(.070,1.52,1.08,.14,SHADE),(.204,1.42,1.00,.15,LIME),(.304,1.47,1.036,.06,WARM)]:
            dressed(mounts,foot+UP*y,Z,w,d,h,m,.026)
        # Hollow arch in each cheek keeps a visible opening above the stepped shoe.
        profile=[(-.59,0),(.59,0),(.64,.11),(.49,.25),(.53,.36),(.39,.57),
                 (.29,.75),(.30,.88),(.42,1.00),(.39,1.15),(.27,1.24),(.13,1.22),
                 (.03,1.09),(.045,.88),(-.047,.76),(-.23,.77),(-.37,.88),(-.52,.83),
                 (-.54,.74),(-.42,.628),(-.39,.54),(-.49,.39),(-.53,.27),(-.69,.17)]
        at=foot+UP*.332
        mounts.sweep([at-X*.157,at+X*.157],Z*sign,profile,PATINA)
        for face in (-1,1):
            f=at+X*face*.16
            for center_y,reach,diam in [(.32,.13,.17),(.70,-.32,.095)]:
                p=f+UP*center_y+Z*sign*reach
                mounts.sweep([p,p+X*face*.026],Z,arc(diam,diam,16),BRASS)
                p+=X*face*.027
                mounts.sweep([p,p+X*face*.020],Z,arc(diam*.72,diam*.72,16),PATINA)
    frame.finish(group);mounts.finish(group)


def pathfield(Xgrid,Zgrid,knots):
    """Nearest distance to a centripetal-looking, C1 Hermite stone inlay."""
    samples=[]; knots=np.asarray(knots,dtype=np.float64)
    for i in range(len(knots)-1):
        a,b=knots[i],knots[i+1]
        m=(b-knots[max(0,i-1)])*.46;n=(knots[min(len(knots)-1,i+2)]-a)*.46
        for t in np.linspace(0,1,12,endpoint=False):
            samples.append((2*t**3-3*t*t+1)*a+(t**3-2*t*t+t)*m+(-2*t**3+3*t*t)*b+(t**3-t*t)*n)
    samples.append(knots[-1])
    result=np.full(Xgrid.shape,1e3,dtype=np.float32)
    xline=Xgrid[0];zline=Zgrid[:,0]
    for a,b in zip(samples,samples[1:]):
        margins=.48
        i0,i1=np.searchsorted(xline,[min(a[0],b[0])-margins,max(a[0],b[0])+margins])
        j0,j1=np.searchsorted(zline,[min(a[1],b[1])-margins,max(a[1],b[1])+margins])
        local=result[j0:j1,i0:i1]
        dx=Xgrid[j0:j1,i0:i1]-a[0];dz=Zgrid[j0:j1,i0:i1]-a[1]
        d=b-a
        t=np.clip((dx*d[0]+dz*d[1])/max(1e-9,np.dot(d,d)),0,1)
        np.minimum(local,np.hypot(dx-t*d[0],dz-t*d[1]),out=local)
    return result


def atlas_material(work,name,pixels,roughness=.85):
    h,w,_=pixels.shape
    image=roof.packed_png(work,name,w,h,b''.join(b'\0'+row.tobytes() for row in pixels.astype(np.uint8)))
    mat=material(name,(255,255,255),roughness)
    n=mat.node_tree.nodes.new('ShaderNodeTexImage');n.image=image
    mat.node_tree.links.new(n.outputs['Color'],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return mat


def court_stone(work):
    """Map a continuous hand-laid pair of dark stone bands across individual flags."""
    dims=(1280,1280)
    xx,zz=np.meshgrid(np.linspace(-10.4,10.4,dims[0]),np.linspace(-6,13.3,dims[1]))
    path=[(0,11.67),(.96,11.28),(2.92,10.48),(3.99,9.57),(4.15,8.64),(3.54,7.26),
          (3.48,5.32),(3.72,3.25),(4.37,1.88),(5.71,1.31),(6.89,.70),(7.23,-.10)]
    field=np.minimum(pathfield(xx,zz,path),pathfield(xx,zz,[(-x,z) for x,z in path]))
    shoulder=[(3.94,2.41),(3.02,1.29),(2.22,.34),(2.06,-1.33),(2.08,-3.20),(2.19,-5.76)]
    loop=np.minimum(pathfield(xx,zz,shoulder),pathfield(xx,zz,[(-x,z) for x,z in shoulder]))
    # A low-contrast second joint turns back to the foot of the central flight.
    midtone=np.broadcast_to([194.,186.,168.],(*xx.shape,3)).copy()
    def paint(distance,width,color):
        alpha=np.clip((width+.009-distance)/.018,0,1)[:,:,None]
        midtone[:]=midtone*(1-alpha)+np.array(color)*alpha
    paint(loop,.060,[141,148,135]);paint(loop,.042,[163,163,141])
    paint(field,.236,[204,193,161]);paint(field,.204,[98,111,107]);paint(field,.161,[120,132,124])
    # Narrow joints separate pieces in the curved stone ribbon itself.
    gr=np.minimum(np.abs(np.sin(zz*math.pi/.63)),np.abs(np.sin((xx+.3)*math.pi/1.11)))
    shade=np.where((field<.20)&(gr<.052),-.075,0)
    harmonic=2.9*np.sin(xx*4.3+zz*2.7+.62*np.cos(zz*7.2))+1.9*np.cos(xx*8.6-zz*7.4)
    macro=np.sin(xx*1.97-zz*3.92+.8*np.cos(zz*2))
    freckle=1.3*np.random.default_rng(431).normal(size=xx.shape)
    midtone*=1+shade[:,:,None]
    return atlas_material(work,'Split cloud paths in mountain limestone',np.clip(midtone+(harmonic+macro+freckle)[:,:,None],0,255))


def carved_carpet(work):
    # A mirrored hand-cut ruyi cloud. The same distance field drives both the
    # true shallow relief and its paler polished shoulders in the glTF material.
    x,z=np.meshgrid(np.linspace(-1.27,1.27,670),np.linspace(-1.75,1.75,900))
    field=np.full(x.shape,1e3)
    scroll=[(0,-.21),(.27,-.35),(.55,-.34),(.76,-.49),(.81,-.68),(.72,-.83),(.56,-.86),
            (.46,-.77),(.48,-.66),(.58,-.62),(.62,-.69)]
    plume=[(.23,-.32),(.34,-.53),(.28,-.76),(.36,-.95),(.57,-1.03),(.73,-1.15),
           (.77,-1.31),(.65,-1.43),(.52,-1.41),(.49,-1.30),(.58,-1.27)]
    lip=[(.07,-.58),(.12,-.78),(.061,-.93),(0,-1.01)]
    for sx in (-1,1):
        for sz in (-1,1):
            for knots in (scroll,plume,lip):
                field=np.minimum(field,pathfield(x,z,[(sx*a,sz*b) for a,b in knots]))
    border=np.minimum(1.226-np.abs(x),1.705-np.abs(z))
    wide=np.maximum(0,1-field/.09)
    cut=np.minimum(field,np.min([np.abs(border-offset) for offset in (.028,.064,.174,.199)],axis=0))
    # Large clouds sit in the same pale stone; recesses respond to the low sun.
    height=.0042*wide-.0075*np.maximum(0,1-cut/.024)
    shade=np.clip(10*wide-39*np.maximum(0,1-cut/.018)+8*np.exp(-((cut-.030)/.009)**2),-44,18)
    rough=2.4*np.sin(7*x+11*z+.6*np.cos(z*17))+np.random.default_rng(701).normal(size=x.shape)
    base=np.broadcast_to([191,182,158],(*x.shape,3)).copy().astype(float)
    band=(border>.07)&(border<.161)
    base[band]=[150,151,129]
    return atlas_material(work,'Polished low relief in the gate carpet',np.clip(base+(shade+rough)[:,:,None],0,255)),height


def subtract_rect(rect,hole):
    x0,x1,z0,z1=rect;a,b,c,d=hole
    if x1<=a or x0>=b or z1<=c or z0>=d:return [rect]
    a,b=max(x0,a),min(x1,b);c,d=max(z0,c),min(z1,d)
    return [p for p in [(x0,a,z0,z1),(b,x1,z0,z1),(a,b,z0,c),(a,b,d,z1)] if p[1]-p[0]>.012 and p[3]-p[2]>.012]


def paving(parent,work):
    group=collection('Water court | forked stone promenade',parent)
    stone=court_stone(work);carpet,relief=carved_carpet(work)
    rng=random.Random(814)
    insert=(-1.27,1.27,12.20,15.70)
    zones=[(-7.20,7.20,-5.80,.60),(-10.1,10.1,.60,1.65),(-6.35,6.35,1.65,8.40),
           (-5.99,5.99,8.40,13.17),(-1.82,1.82,13.17,15.75)]
    holes=[(-2.42,2.42,2.48,7.03),(-5.91,-4.29,9.32,11.97),(4.29,5.91,9.32,11.97),insert]
    uv=lambda p:((p.x+10.4)/20.8,1-(p.z+6)/19.3)
    for i,(x0,x1,z0,z1) in enumerate(zones):
        mesh=Mesh('Promenade | field '+str(i+1),V((0,.30,(z0+z1)/2)))
        rows=round((z1-z0)/(.68 if i<2 else .58));rh=(z1-z0)/rows
        for row in range(rows):
            z=z0+row*rh; left=x0-rng.uniform(.05,.98)
            while left<x1-.015:
                right=left+rng.uniform(.88,1.82)
                cuts=[(max(x0,left),min(x1,right),z,z+rh)]
                for h in holes: cuts=[p for rect0 in cuts for p in subtract_rect(rect0,h)]
                for a,b,c,d in cuts:
                    if b-a<.015:continue
                    edge=[(a+.003,c+.003),(b-.003,c+.003),(b-.003,d-.003),(a+.003,d-.003)]
                    centre=V(((a+b)/2,.304,(c+d)/2))
                    top=[];bottom=[]
                    for ex,ez in edge:
                        dx=1 if ex<centre.x else -1;dz=1 if ez<centre.z else -1
                        top.append(V((ex+dx*.004,.304,ez+dz*.004)))
                        bottom.append(V((ex,.296,ez)))
                    t=[mesh.vertex(p) for p in top];low=[mesh.vertex(p) for p in bottom]
                    mesh.face(t,stone,UP,uv=[uv(p) for p in top])
                    for k in range(4):
                        l=(k+1)%4
                        mesh.face([t[k],t[l],low[l],low[k]],stone,(top[k]+top[l])/2-centre+UP*.003,
                                  uv=[uv(p) for p in [top[k],top[l],bottom[l],bottom[k]]])
                left=right
        mesh.finish(group)
    rug=Mesh('Gate threshold | carved cloud carpet',V((0,.30,13.95)))
    nx,nz=124,170
    def position(u,v):
        h,w=relief.shape
        y=.308+float(relief[min(h-1,round(v*(h-1))),min(w-1,round(u*(w-1)))])
        return V(((u-.5)*2.54,y,12.20+v*3.50))
    rug.grid(nx,nz,position,carpet,UP,lambda u,v:(u,1-v));rug.finish(group)


def build():
    global LIME, SHADE, GREEN, WARM, PATINA, BRASS, PIER
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parent=collection('Court architecture',bpy.context.scene.collection)
    with tempfile.TemporaryDirectory() as directory:
        work=Path(directory)
        roof.KILN=roof.kiln_glaze(work)
        roof.CEDAR=roof.oiled_timber(work,'Honey cedar • rafter grain',(145,98,63),.73)
        roof.LACQUER=roof.oiled_timber(work,'Cinnabar lacquer • beam edge',(149,90,59),.65)
        roof.DARK_RED=roof.oiled_timber(work,'Chestnut timber • bracket cut',(109,66,45),.74)
        roof.COVER=material('Aged blue grey | glazed tile',(85,101,109),.52,.045)
        roof.RIDGE=material('Dark clinker | ridge',(55,66,72),.56,.035)
        roof.TEAL=material('Malachite | painted band',(64,88,81),.71)
        roof.OCHRE=material('Warm ochre | raised moulding',(183,142,83),.57,.19)
        LIME=stone_material(work,'Pale limestone',(191,191,175))
        WARM=stone_material(work,'Warm honed flag',(189,186,169))
        GREEN=stone_material(work,'Celadon-grey sandstone',(147,156,144))
        SHADE=stone_material(work,'Schist in shadow',(131,138,129))
        PIER=stone_material(work,'Bridge masonry in cloud',(135,143,131))
        PATINA=material('Patinated bronze',(74,96,85),.49,.53)
        BRASS=material('Burnished dial graduations',(195,155,83),.42,.64)
        architectural_timber(parent)
        bridges(parent)
        celestial_dial(parent)
        paving(parent,work)
    bpy.context.scene.unit_settings.system='METRIC'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='MATERIAL'
                space.region_3d.view_location=(3,-7,1)
                space.region_3d.view_distance=43
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'architecture.blend'),compress=True)
    TARGET.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(TARGET/'architecture.glb'),export_format='GLB',
                              export_image_format='WEBP',export_image_quality=92,export_animations=False,
                              export_cameras=False,export_lights=False,export_yup=True)


if __name__=='__main__':
    build()
