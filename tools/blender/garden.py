"""Author the cliff garden, tree groves and rooted lotus prototype library in Blender."""
import math
import os
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from garden_mesh import Surface, linear, material, tint
from export_edited import LOTUS_SPECIMENS, export_garden_collection, lotus_studio_offset

WORLD=HERE.parents[1]/'public/world'
OUT=Path(os.environ.get('LIUYUN_GLTF_STAGING',WORLD/'blender'))
TAU=math.tau
UP=Vector((0,1,0))
V=Vector
OUTLINE=[(-15.14,-11.57),(-7.8,-14.2),(.2,-13.2),(8.7,-12.4),(15.73,-8.72),
         (16.50,-5.22),(16.80,-1.2),(16.66,1.70),(14.69,3.6),(14.1,8.3),(10.7,12),
         (5.5,14.4),(3.6,17.1),(-1.1,17.9),(-5.1,15.1),(-11.4,12),(-14.9,6.1),
         (-14.78,3.72),(-16.72,1.54),(-17.13,-.8),(-16.63,-6.52)]
# Positions agree with the evergreen trunk colliders in pine-grove.ts.
PINES=[(-5.10,10.645,5.742,119,.91),(5.10,10.645,5.61,91,.88),
       (-13.96,4.22,7.986,13,1.0),(-11.75,9,6.732,42,1.0),
       (-10.8,-10.4,7.92,77,1.0),(10.7,-10.4,7.128,31,1.0),
       (15.86,.82,6.732,108,.90),(8.1,10.6,6.27,86,.84),
       (-8.35,10.7,6.666,52,.94),(-2.85,35.5,6.336,67,.94)]


def collection(name):
    c=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def heading(angle):
    return V((math.cos(angle),0,math.sin(angle)))


def angular(a,n,phase):
    return math.sin(n*a+phase)


def rock_lobe(surface,center,scale,seed,moss=True):
    """One joint-bounded, weathered block with a slightly sloping slab top."""
    rng=random.Random(seed)
    phase=rng.random()*TAU
    cx,cy,cz=center
    sx,sy,sz=scale
    # Broad planes alternate with small ledges. The last three rings round the summit.
    rings=[(.42,-1),(.65,-.86),(.74,-.52),(.77,-.48),(.71,-.44),(.88,-.21),
           (.91,.12),(.85,.18),(.93,.23),(.94,.60),(.98,.67),(.89,.77),(.69,.91),(.36,.985),(.016,1)]
    def sample(u,v):
        r,h=rings[round(v*(len(rings)-1))]
        a=u*TAU
        c,s=math.cos(a),math.sin(a)
        face=1+.125*angular(a,3,phase)+.058*angular(a,5,-phase)+.034*angular(a,9,phase+h*.4)
        x=cx+sx*(math.copysign(abs(c)**.76,c)*r*face+.08*h)
        z=cz+sz*(math.copysign(abs(s)**.76,s)*r*face+.06*h)
        y=cy+sy*(h+.10*r*c+.045*r*s+(.021*angular(a,4,phase)*r))
        lichen=max(0,min(1,(v-.75)*3.4))*(.34+.25*math.cos(a+phase)) if moss else 0
        tone=.83+.12*math.sin(a*2.1+phase)+.035*math.cos(h*8)
        col=tint((tone*.85,tone*.96,tone),(.52,.64,.36),lichen)
        return (x,y,z),col,((x*.69+z*.35)*.39,(y+.17*z)*.38)
    # u/v wind around the vertical surface from bottom to top.
    surface.grid(19,len(rings)-1,sample,True)


def cliffs(group):
    cliff=Surface(); spurs=Surface()
    def land(poly,center,depth,seed):
        cx,cz=center
        noise=random.Random(seed)
        for i,(ax,az) in enumerate(poly):
            bx,bz=poly[(i+1)%len(poly)]
            dx,dz=bx-ax,bz-az
            run=math.hypot(dx,dz)
            parts=max(3,round(run/.41))
            # Sample continuous jointing in map coordinates so section boundaries meet.
            def sample(u,v):
                x0=ax+dx*u;z0=az+dz*u
                theta=math.atan2(z0-cz,x0-cx)
                height=.278-depth*(1-v)
                t=1-v
                phase=theta*(27 if depth>23 else 13)+.19*math.sin(theta*7)+.14*math.sin(t*4+theta*8)
                fissure=(.5+.5*math.cos(phase))**6
                dark=(.5+.5*math.cos(phase+.65))**2
                radius=math.hypot(x0-cx,z0-cz)
                back=(1-math.exp(-22*t))*(.12+1.17*fissure)+t**1.35*min(3.2,radius*.60)
                back+=.14*math.sin(5*theta+13*t)*math.sin(math.pi*t)
                x=cx+(x0-cx)*(1-back/radius);z=cz+(z0-cz)*(1-back/radius)
                shade=.83-.20*dark+.07*math.sin(.42*height+theta*7)
                col=tint((shade*.78,shade*.94,shade),(.64,.70,.42),.42*math.exp(-12*t))
                return (x,height,z),col,((x*.52+z*.21)*.45,(height+z*.07)*.34)
            cliff.grid(parts,29,sample,True)
            if run<1.55:
                continue
            # Large groups of related buttresses, with crevices continuing below the cap.
            for j in range(max(1,round(run/3.2))):
                along=(j+.5+noise.uniform(-.19,.19))/max(1,round(run/3.2))
                x=ax+dx*along; z=az+dz*along
                if abs(x+4.43)<1.6 and abs(z-15.57)<1.5:
                    continue
                height=noise.uniform(2.9,6.0)
                r=noise.uniform(.70,1.36)
                nx=(x-cx)/math.hypot(x-cx,z-cz); nz=(z-cz)/math.hypot(x-cx,z-cz)
                rock_lobe(spurs,(x-nx*.55,-height-.24-noise.uniform(0,.48),z-nz*.55),
                          (r*(1+.28*abs(nz)),height,r*(1+.28*abs(nx))),seed+i*27+j)
    land(OUTLINE,(0,.4),29,66)
    for x,z,r,h,n in [(0,34,4.18,20.7,17),(26,5,4.28,21.4,97)]:
        # The top meets the genuinely circular paving edge of the existing landing.
        poly=[(x+r*math.cos(TAU*i/72),z+r*math.sin(TAU*i/72)) for i in range(72)]
        land(poly,(x,z),h,n)
        for j in range(12):
            a=j*TAU/12+.16*math.sin(j*8)
            hh=3.65+1.6*math.sin(2.4*j)
            rock_lobe(spurs,(x+math.cos(a)*(r-.40),-hh-.25-.21*(j%3),z+math.sin(a)*(r-.40)),
                      (.61+.15*(j%3),hh,.72+.11*(j%2)),n+j)
    cliff.finish(group,'Garden_cliff_jointed_granite',granite)
    spurs.finish(group,'Garden_cliff_buttresses',granite)


def source(group):
    stone=Surface()
    r=V((4,0,2.8)).normalized(); normal=V((-r.z,0,r.x)); origin=V((-4.43,0,15.57))
    def at(across,height,out):
        return origin+r*across+normal*out+UP*height
    def bed(u,v):
        s=-.17+1.34*u
        t=-1.12+1.56*v; up=max(0,-t);fall=max(0,t)
        width=.96-.62*up+.13*fall
        lip=.19+.075*math.sin(6.2*s+.4)+.052*math.cos(11*s+.8)
        ripple=.022*math.sin(s*18+.6*math.sin(4*t+s))+.016*math.cos(s*29-2.8*t)
        across=.71*up*up-.12*fall+(s-.5)*width
        peel=min(1,max(0,(t+.025)/.435));peel=peel*peel*(3-2*peel)
        out=lip-.69*up+fall*1.04+.17*(1-math.exp(-3*fall))+ripple*.25-.022-.32*peel
        y=.326+.065*up-.48*fall-4.90*fall*fall+.008*math.sin(9*s-2*t)+.016*(s-.5)-.037-.055*peel
        p=at(across,y,out)
        wet=.66+.07*math.sin(s*12+v*8)
        return p,(wet*.61,wet*.85,wet*.91),(p.x*.79,p.z*.82+p.y*.32)
    stone.grid(26,23,bed,True)
    for i,(side,out,height,radius,deep) in enumerate([
            (-.88,.21,.36,.35,.42),(-1.33,.16,.33,.44,.47),(-.68,-.52,.29,.20,.21),
            (.81,.19,.37,.32,.40),(1.13,.13,.34,.39,.38),(.65,-.57,.29,.21,.18),
            (-.87,.07,-.32,.42,.54),(.75,.14,-.23,.30,.54)]):
        p=at(side,height-deep,out)
        rock_lobe(stone,p,(radius,deep,radius*.97),2603+i)
    stone.finish(group,'Garden_spring_worn_lip_and_bed',washed)


def pine(group,index,spec):
    x,z,h,seed,spread=spec
    rng=random.Random(seed)
    wood=Surface();needles=Surface()
    base=.31 if index<2 else .28
    origin=V((x,base,z))
    phase=rng.uniform(-1,1)
    # One deliberate lean, with a compact leader above the asymmetrical lateral crown.
    def axis(t):
        return origin+V((h*(.032*t+.045*t*t)*math.cos(phase),h*t,h*.043*t*t*math.sin(phase)))
    def radius(t):
        return .012+h*.040*(1-t)**.79*(1+.46*math.exp(-15*t))
    ts=[0,.022,.055,.12,.25,.39,.50,.62,.73,.84,.92,.97,1]
    barktone=(.99,.91,.82)
    wood.tube([axis(t) for t in ts],[radius(t) for t in ts],barktone,16,True)
    for n in range(6):
        a=phase+n*TAU/6+rng.uniform(-.23,.23)
        ray=heading(a); length=rng.uniform(.37,.66)
        wood.tube([axis(.038),origin+ray*(length*.50)+UP*.07,origin+ray*length-UP*.012],
                  [radius(0)*.53,radius(0)*.33,.009],barktone,8,True)
    def spray(anchor,angle,length,turn,shade,tip):
        front=heading(angle);side=heading(angle+math.pi/2)
        def card(u,v):
            # The photograph's woody attachment starts close to the lower left.
            w=(v-.105)*length*.51
            p=anchor+front*(u*length)+side*(w*math.cos(turn))+UP*(w*math.sin(turn)+
                length*(.058*math.sin(math.pi*u)+tip*u))
            return p,(shade*.89,shade,shade*.86),(u,v)
        needles.grid(3,2,card)
    joints=[(.42,.29),(.53,.34),(.63,.39),(.67,.35),(.73,.40),(.755,.40),(.78,.36),
            (.82,.39),(.84,.40),(.866,.37),(.89,.35),(.912,.34),(.937,.30),(.955,.23),(.98,.19)]
    prevailing=.42 if x<0 else math.pi+.38
    for j,(t,frac) in enumerate(joints):
        a=phase+j*2.39996+rng.uniform(-.24,.24)
        front=heading(a); side=heading(a+math.pi/2)
        reach=h*frac*spread*(1+.15*math.cos(a-prevailing))*rng.uniform(.88,1.04)
        elbow=rng.uniform(-.16,.16)*reach
        def main(f):
            return axis(t)+front*(reach*f)+side*(elbow*math.sin(f*2.1))+UP*(
                -reach*.14*math.sin(f*math.pi)+reach*(.05+.09*t)*f)
        b=max(.024,radius(t)*(.45 if j<5 else .39))
        wood.tube([main(f) for f in (0,.19,.38,.58,.79,1)],[b,b*.78,b*.61,b*.47,b*.24,.007],barktone,8,True)
        count=4 if t<.72 else 6
        for k in range(count):
            f=.25+.70*k/(count-1)
            ray=a+(-1 if k%2 else 1)*rng.uniform(.55,1.05)
            bare=main(f)
            leng=reach*rng.uniform(.31,.47)*(1-.20*f)
            twig=heading(ray)
            def shoot(u):
                return bare+twig*leng*u+UP*(leng*(.22*u*u-.065*math.sin(math.pi*u)))
            wood.tube([shoot(u) for u in (0,.44,.78,1)],[b*.48*(1-f*.62),b*.22,b*.10,.0038],
                      barktone,6)
            for leaf in range(5 if j<4 else 7):
                u=.025+.94*leaf/(4 if j<4 else 6)
                delta=(-1 if leaf%2 else 1)*rng.uniform(.34,.95)
                size=h*rng.uniform(.113,.172)*(1.19-.30*u)*(.86+.16*t)
                spray(shoot(u),ray+delta,size,rng.uniform(.24,.81)*(-1 if leaf%2 else 1),
                      rng.uniform(.64,.97),rng.uniform(.015,.12))
        # Overlapping compact upper pads shade the apex itself from any azimuth.
        if j>9:
            spray(axis(t),a+.22,h*.165,.49,.86,.15)
    wood.finish(group,f'Garden_pine_{index:02d}_bark',bark)
    needles.finish(group,f'Garden_pine_{index:02d}_sprays',needle)


def blade(surface, base, angle, length, width, rise, droop, color, twist=0):
    """Five cross-sections, folded central rib and a pointed, hanging tip."""
    ray=heading(angle); side=heading(angle+math.pi/2)
    back=tuple(c*.72 for c in color)
    def sample(u,v):
        q=2*u-1; spread=max(.002,math.sin(math.pi*v)**.80)
        bend=rise*v-droop*v*v
        p=base+ray*(length*v)+side*(q*width*spread+twist*length*v*v)
        p+=UP*(length*bend+width*spread*(.22*(1-abs(q))-.18*q*q))
        return p,tint(back,color,.70*(1-abs(q))+.18*v+.12),(u,v)
    surface.grid(2,5,sample)


def bamboos(group):
    poles=Surface(); leaves=Surface(); rng=random.Random(881)
    palette=[linear(c) for c in [(68,101,70),(78,117,75),(98,130,75),(111,137,81),(105,137,89)]]
    culm=linear((124,146,86));node=linear((173,168,107));seam=linear((86,105,63))
    # Three loose stools form a screen along the outer bank, broken to show the hills.
    for i in range(16):
        a=rng.uniform(0,TAU);r=rng.uniform(.10,.41)
        x=-16.04+r*math.cos(a); z=-.88+(i%3-1)*.85+r*math.sin(a)
        h=rng.uniform(3.55,5.40); lean=heading(a)*rng.uniform(.12,.55)
        def stem(t):
            return V((x,.34+h*t,z))+lean*(t*t)
        rad=rng.uniform(.030,.057)
        stations=[0,.055,.13,.228,.34,.456,.571,.685,.785,.871,.941,1]
        for j,(lower,upper) in enumerate(zip(stations,stations[1:])):
            r0=rad*(1-.65*lower);r1=rad*(1-.65*upper)
            points=[stem(lower),stem(lower)+UP*.012,stem(lower)+UP*.020,stem(lower)+UP*.034,
                    stem((lower+upper)/2),stem(upper)]
            def colors(k,angle):
                m=[seam,node,node,culm,culm,culm][k]
                return tuple(v*(.91+.07*math.cos(angle)+.045*math.sin(angle*5+j)) for v in m)
            poles.tube(points,[r0,r0*1.19,r0*1.12,r0,r0*.95,r1],colors,9)
            if j<4 or (i+j)%2:
                continue
            turn=a+j*2.47; width=rng.uniform(.47,.86)
            if x> -16.1 and math.cos(turn)>.4 and lower<.60:
                width*=.60
            base=stem(lower)+UP*.033;ray=heading(turn)
            def off(t):
                return base+ray*(t*width)+UP*(width*(.76*t-.60*t*t))
            poles.tube([off(t) for t in (0,.38,.68,1)],[r0*.35,.009,.005,.002],culm,5)
            for k in range(4):
                fork=turn+(-1 if k%2 else 1)*rng.uniform(.45,.85)
                foot=off(.27+.22*k);dist=width*(.42-.037*k)
                tip=foot+heading(fork)*dist+UP*(dist*.12)
                poles.tube([foot,foot.lerp(tip,.53)+UP*.024,tip],[.004,.0028,.0016],culm,4)
                for m in range(5):
                    leafturn=fork+(-1 if m%2 else 1)*rng.uniform(.27,.60)
                    blade(leaves,foot.lerp(tip,.12+.20*m),leafturn,rng.uniform(.18,.34),rng.uniform(.013,.026),
                          rng.uniform(.16,.58),rng.uniform(.32,.70),rng.choice(palette),rng.uniform(-.05,.05))
    poles.finish(group,'Garden_bamboo_culm_and_nodes',foliage)
    leaves.finish(group,'Garden_bamboo_foliage',foliage)


def limestone(surface,base,scale,twist,seed):
    """Triangulate a single eroded volume. The apertures flare at the face of the stone."""
    c,s=math.cos(twist),math.sin(twist)
    def field(x,y,z):
        ripple=.019*math.sin(31*x+4*y+2.2*z+seed)+.013*math.cos(24*y-6*z+9*x)
        cx=.072*math.sin(y*5+.3)-.072*y
        width=.385+.061*math.sin(y*10+.6)+.021*math.cos(y*19)
        contour=abs((x-cx)/width)**2.65+abs((z-.017*math.cos(6*y))/.130)**2.65
        crown=.67+.078*math.sin(x*8+.30)
        outer=(contour+abs((y-.59)/crown)**3.25-1)*.22+ripple
        holes=[]
        for px,py,rx,ry,dip in [(.037,.429,.192,.187,.43),(-.072,.89,.146,.188,-.49),(.284,1.06,.099,.103,.28)]:
            dx=x-px+.09*z
            dy=y-py-dip*dx+.045*math.sin(3.1*dx+6*z)
            holes.append((1-(dx/(rx+.20*abs(z)))**2-(dy/(ry+.23*abs(z)))**2)*.14+
                         .009*math.sin(y*24+x*16))
        return max(outer,*holes)
    cells=(22,27,9)
    grid=[]; values=[]
    nx,ny,nz=cells
    for k in range(nz+1):
        for j in range(ny+1):
            for i in range(nx+1):
                p=V((-.58+1.16*i/nx,-.17+1.57*j/ny,-.29+.58*k/nz))
                grid.append(p);values.append(field(*p))
    def index(i,j,k): return i+(nx+1)*(j+(ny+1)*k)
    cuts={}
    def crossing(a,b):
        key=(min(a,b),max(a,b))
        if key not in cuts:
            p=grid[a].lerp(grid[b],values[a]/(values[a]-values[b]))
            x,y,z=p
            pos=base+V(((x*c-z*s)*scale,y*scale,(x*s+z*c)*scale))
            vein=(.5+.5*math.cos(27*x+14*y+2.1*math.sin(6*y+x)+8*z))**7
            shade=.66+.13*math.sin(7*x+11*y-6*z)-.102*vein
            col=tint((shade*.86,shade*.94,shade*.92),(.37,.46,.30),max(0,.26-y)*.9)
            idx=surface.vertex(pos,col,(x*2.6+.41*z,y*1.43+.16*z))
            cuts[key]=(idx,p)
        return cuts[key]
    offsets=[(0,0,0),(1,0,0),(1,1,0),(0,1,0),(0,0,1),(1,0,1),(1,1,1),(0,1,1)]
    tets=[(0,1,2,6),(0,2,3,6),(0,3,7,6),(0,7,4,6),(0,4,5,6),(0,5,1,6)]
    for k in range(nz):
        for j in range(ny):
            for i in range(nx):
                ids=[index(i+dx,j+dy,k+dz) for dx,dy,dz in offsets]
                if min(values[n] for n in ids)>0 or max(values[n] for n in ids)<0: continue
                for tet in tets:
                    inside=[ids[n] for n in tet if values[ids[n]]<0]
                    outside=[ids[n] for n in tet if values[ids[n]]>=0]
                    if not inside or not outside: continue
                    verts=[crossing(a,b) for a in inside for b in outside]
                    centre=sum((p for _,p in verts),V((0,0,0)))/len(verts)
                    outward=(grid[outside[0]]-grid[inside[0]]).normalized()
                    axis=outward.orthogonal().normalized();across=outward.cross(axis)
                    verts.sort(key=lambda v:math.atan2((v[1]-centre).dot(across),(v[1]-centre).dot(axis)))
                    surface.faces.append(tuple(idx for idx,_ in verts))


def fern(surface,base,scale,seed):
    rng=random.Random(seed)
    for k in range(8):
        a=TAU*k/8+rng.uniform(-.23,.23)
        ray=heading(a);length=scale*rng.uniform(.21,.35)
        def centre(t):
            return base+ray*(length*t)+UP*(scale*(.52*t-.44*t*t))
        surface.tube([centre(t) for t in (0,.3,.6,1)],[.004,.003,.002,.0008],linear((101,124,63)),4)
        for j in range(1,9):
            t=j/10
            for sign in [-1,1]:
                leaflen=scale*(.026+.073*(math.sin(math.pi*t)**.72))*(1-.49*t)
                blade(surface,centre(t+sign*.012),a+sign*(1.04-.43*t),leaflen,leaflen*.13,
                      .55,.37,linear(rng.choice([(104,139,70),(92,131,65),(123,146,75)])),.08)


def orchids(fans,flowers,base,scale,seed):
    rng=random.Random(seed)
    for j in range(15):
        a=(0 if j%2 else math.pi)+.33+rng.uniform(-.45,.45)
        blade(fans,base+heading(a)*(.01+.025*rng.random()),a,
              scale*rng.uniform(.23,.40),scale*rng.uniform(.012,.020),
              rng.uniform(1.7,2.35),rng.uniform(.99,1.48),linear(rng.choice([(55,97,58),(78,122,68),(95,133,72)])),.11)
    def stalk(t):
        return base+V((.12*t*t,.50*t,-.035*t+.046*t*t))*scale
    fans.tube([stalk(t) for t in (0,.28,.60,.82,1)],[.007,.005,.0038,.0026,.002],linear((115,134,78)),6)
    for k in range(3):
        foot=stalk(.58+.18*k);a=.9+2.1*k
        head=foot+heading(a)*scale*(.071-.013*k)+UP*.035*scale
        fans.tube([foot,foot.lerp(head,.48),head],[.0029,.0025,.0020],linear((118,128,70)),5)
        for j in range(5):
            ray=heading(a)*(scale*.060)
            spread=heading(a+math.pi/2)
            phi=j*TAU/5+.20
            tip=spread*math.sin(phi)+UP*math.cos(phi)
            tangent=spread*math.cos(phi)-UP*math.sin(phi)
            def petal(u,v):
                s=2*u-1;w=math.sin(math.pi*v)**.76
                p=head+ray*(.46*v+.40*s*s*w)+scale*(tip*(.062*v)+tangent*(s*.016*w))
                return p,tint(linear((173,170,98)),linear((245,234,194)),.44+.51*v),(u,v)
            flowers.grid(3,6,petal)
        # The speckled lip is wider and warmer than the two lateral petals.
        def lip(u,v):
            s=2*u-1;w=math.sin(math.pi*v)
            p=head+heading(a)*(.019+.036*v)*scale+heading(a+math.pi/2)*(s*.021*w)*scale-UP*(.029*v)*scale
            col=linear((155,83,47)) if abs(s)<.45 and v>.24 else linear((235,206,126))
            return p,col,(u,v)
        flowers.grid(4,4,lip)


def beds(group):
    soil=Surface(); rocks=Surface(); sculpture=Surface(); moss=Surface(); green=Surface(); white=Surface()
    def pad(mesh,x,y,z,rx,rz,h,seed):
        def point(u,v):
            a=u*TAU;t=v
            edge=1+.070*math.sin(a*3+seed)+.064*math.cos(a*7+seed)
            p=(x+rx*edge*t*math.cos(a),y+h*(1-t*t)+.005*math.sin(t*17+a*2)*t,
               z+rz*edge*t*math.sin(a))
            value=.80+.13*math.cos(a+seed)*t
            return p,(value,value*.98,value*.90),(p[0]*1.83,p[2]*1.71)
        mesh.grid(18,5,point)
    banks=[(-2.82,35.47,.94,1.10),(-15.90,-3.50,.62,1.97),(-16.01,-.80,.78,1.83),
           (-13.95,4.35,.59,.96),(15.86,-3.91,.58,1.95),(15.79,-1.15,.53,.83),(15.86,.85,.62,.94),
           (-7.91,10.65,1.43,.94),(8.04,10.70,.60,.84),(-4.52,14.08,.97,.90),(3.66,14.67,1.0,.66)]
    for i,(x,z,rx,rz) in enumerate(banks):
        pad(moss,x,.256,z,rx*.91,rz*.90,.115,i)
        pad(soil,x+rx*.10,.351,z-rz*.11,rx*.24,rz*.22,.028,i+10)
        rock_lobe(rocks,(x-rx*.29,.340,z+rz*.14),(rx*.24,.15,rz*.17),123+i)
        rock_lobe(rocks,(x+rx*.26,.327,z+rz*.24),(rx*.15,.078,rz*.12),148+i)
        if i not in (2,5,7,10):
            fern(green,V((x-.13,.393,z-.14)),.63,i*47)
    # The east seat sees open air along the bridge. The tallest stone sits in the west trough.
    limestone(sculpture,V((-10.64,.507,-1.87)),.86,-.91,77)
    for z,scale in [(-2.49,1.0),(-1.21,.91)]:
        fern(green,V((-10.64,.516,z)),scale,round(z*210))
    for i,(x,z) in enumerate([(-5.10,10.645),(5.10,10.645)]):
        s=1 if i==0 else -1
        limestone(sculpture,V((x-.23*s,.335,z+.53*s)),.63 if i==0 else .51,1.31+i*.78,45+i)
        for dx,dz,rx,rz in [(-.17,.63,.39,.42),(.17,.39,.27,.30),(-.28,.23,.20,.28),(-.18,-.76,.34,.34)]:
            pad(moss,x+dx*s,.337,z+dz*s,rx,rz,.048,i+13)
        orchids(green,white,V((x+.27*s,.34,z-.68*s)),.88+i*.06,8+i)
        fern(green,V((x+.28*s,.34,z+.83*s)),.75,37+i)
    # Under the waterfall two moss shelves flank the source without hiding the lip.
    for i,(x,z) in enumerate([(-5.68,14.54),(-3.61,15.99)]):
        rock_lobe(rocks,(x,-.16,z),(.64,.58,.53),147+i)
        pad(moss,x,.365,z,.40,.30,.049,57+i)
        fern(green,V((x,.40,z-.09)),.76,62+i)
    soil.finish(group,'Garden_soil_banks',humus)
    moss.finish(group,'Garden_sheltered_moss',mossmat)
    rocks.finish(group,'Garden_bank_boulders',granite)
    sculpture.finish(group,'Garden_scholar_stones',weathered_lime)
    green.finish(group,'Garden_orchids_and_ferns',foliage)
    white.finish(group,'Garden_cymbidium_flowers',silk)


def lotus_templates(group):
    for i,phase in enumerate([.3,1.8,3.7]):
        blade_mesh=Surface()
        def leaf(u,v):
            a=TAU*u;r=max(.002,v)
            # A peltate leaf rises at its perimeter, then folds down along two scallops.
            outline=1+.061*math.cos(3*a+phase)+.031*math.sin(7*a-phase)
            vein=.5+.5*math.cos(16*a+.18*math.sin(2*a))
            x=r*outline*math.cos(a);z=r*outline*.94*math.sin(a)
            rim=.11*math.sin(4*a+phase)+.062*math.sin(7*a-phase)
            h=-.019+.205*r**1.42+rim*r**2.73+.035*vein**6*r*(1-r)
            tone=.91+.075*vein**3+.045*math.sin(a+phase)
            return (x,h,z),(tone,.95*tone,.84*tone),(.5+x*.44,.5-z*.44)
        blade_mesh.grid(64,9,leaf)
        blade_mesh.finish(group,'Lotus_Dish_'+str(i+1),leafwax)
    petals=Surface()
    ivory=linear((251,235,201));pink=linear((215,112,152));vein_col=linear((193,106,132))
    for layer,(count,length,width,top,lift) in enumerate([
            (11,.156,.059,.065,.004),(10,.139,.054,.107,.011),(8,.103,.044,.133,.018),
            (6,.062,.030,.123,.024)]):
        for j in range(count):
            a=j*TAU/count+layer*1.71; ray=heading(a);side=heading(a+math.pi/2)
            def petal(u,v):
                s=2*u-1;spread=max(.0015,math.sin(math.pi*v)**.79)
                cup=s*s*spread
                y=lift+top*(v**1.55)+.021*cup+.006*math.sin(3.3*v+j)*v
                p=ray*(.013+length*v+.002*cup)+UP*y+side*(width*spread*s*(.78+.40*v))
                blush=.04+.64*(v**1.69)+.25*abs(s)**3*v
                col=tint(ivory,pink,blush)
                grain=(.5+.5*math.cos(s*28+1.8*v))**7
                return p,tint(col,vein_col,.074*grain*v),(u,v)
            petals.grid(8,9,petal)
    def cone(mesh, center, profile, color, n=24):
        pts=[center+UP*h for rad,h in profile]
        mesh.tube(pts,[r for r,h in profile],color,n)
    center=V((0,.030,0))
    cone(petals,center,[(.01,0),(.029,.014),(.037,.027),(.036,.031),(.001,.034)],linear((218,174,75)))
    for j in range(43):
        a=j*TAU/43;t=.8+.2*math.sin(j*2.4)
        p=center+heading(a)*(.032*t);tip=p+heading(a)*.017+UP*(.040+.013*t)
        petals.tube([p,p.lerp(tip,.57),tip,tip+UP*.004],[.0018,.0013,.0028,.0006],linear((236,183,69)),4)
    petals.finish(group,'Lotus_Blossom',silk)
    bud=Surface()
    for j in range(6):
        a=j*TAU/6
        def folded(u,v):
            s=2*u-1
            angle=a+s*.66*(.48+.52*math.sin(math.pi*v))
            radius=.041*math.sin(math.pi*v)**.74*(1+.068*math.cos(4*s))+.0012
            p=heading(angle)*radius+UP*(.148*v+.005*(1-abs(s))*math.sin(math.pi*v))
            col=tint(linear((154,157,93)),linear((220,140,157)),v**.84)
            return p,tint(col,ivory,.18*abs(s)),(u,v)
        bud.grid(5,9,folded)
    bud.finish(group,'Lotus_Bud',silk)
    pod=Surface()
    cone(pod,V((0,0,0)),[(.009,0),(.018,.012),(.034,.040),(.044,.048),(.045,.053),(.039,.057),(.001,.056)],
         linear((156,162,79)),32)
    for j in range(12):
        a=j*2.39996;r=.031*math.sqrt(j/11)
        c=heading(a)*r+UP*.055
        cone(pod,c,[(.006,0),(.005,.0024),(.0028,.0017),(.0003,.0005)],linear((102,112,54)),10)
    pod.finish(group,'Lotus_Receptacle',silk)
    curled=Surface()
    def scroll(u,v):
        a=(.45+1.53*v)*math.pi*u;r=.011+.028*v
        p=(math.sin(a)*r,.22*v+.017*math.sin(a)*v,math.cos(a)*r+.039*v*v)
        return p,tint(linear((93,129,72)),linear((153,163,91)),u*.46+.12*v),(u,v)
    curled.grid(16,9,scroll)
    curled.finish(group,'Lotus_Scroll',silk)
    stipe=Surface()
    stipe.tube([V((0,-.5,0)),V((0,0,0)),V((0,.5,0))],[.008,.007,.006],
               linear((108,131,73)),9)
    stipe.finish(group,'Lotus_Stem',silk)


def planted_pond(specimens):
    """Linked mesh instances in the same five colonies as the interactive pond."""
    display=collection('Garden pond planting')
    basis=Matrix.Rotation(math.pi/2,4,'X')
    unbasis=basis.inverted()
    translate=Matrix.Translation
    rotate=lambda angle,axis:Matrix.Rotation(angle,4,axis)
    def scale(x,y,z):
        return Matrix.Diagonal((x,y,z,1))
    patches=[(-.33,-.64,.225,.278),(.09,-.53,.245,.52),(.35,-.29,.17,.302),
             (-.29,-.08,.285,.412),(.17,.09,.245,.282),(-.34,.40,.208,.277),
             (.08,.57,.274,.36),(.38,.73,.18,.275)]
    for x,z,side,azimuth,s in [(-1.40,3.68,-1,-.37,.97),(-.78,3.37,1,.95,.66),
                               (1.30,5.76,1,-.45,1.08),(.47,5.97,-1,.86,.75),(1.47,3.38,1,.44,.64)]:
        level=.24*(1-s)
        colony=translate(V((x,level,z)))@rotate(azimuth,'Y')@scale(s,s,s)
        def place(name,local):
            obj=bpy.data.objects.new('Planted '+name.replace('Lotus_',''),specimens.objects[name].data)
            display.objects.link(obj)
            obj.matrix_world=basis@colony@local@unbasis
        def stem(x,h,z,lean):
            start=V((x-lean,(.155-level)/s,z-.018))
            end=V((x,h,z))
            ray=end-start
            pitch=UP.rotation_difference(ray.normalized()).to_matrix().to_4x4()
            place('Lotus_Stem',translate((start+end)*.5)@pitch@scale(1,ray.length,1))
        for j,(dx,dz,r,h) in enumerate(patches):
            px=side*dx;standing=h>.4
            stem(px,h,dz,side*.027)
            local=translate(V((px,h,dz)))@rotate(j*2.39*side,'Y')@rotate(.17 if standing else .026,'X')
            local=local@rotate((.24 if standing else .045)*math.cos(j),'Z')
            place('Lotus_Dish_'+str(1+j%3),local@scale(r,r*(1.7 if standing else .55),r))
        h=.64 if s>.8 else .54
        stem(side*.25,h+.006,-.48,.036)
        place('Lotus_Blossom',translate(V((side*.25,h,-.48)))@rotate(side*.6,'Y'))
        if s>.8:
            stem(side*.22,.628,.27,.047)
            place('Lotus_Receptacle',translate(V((side*.22,.62,.27)))@rotate(azimuth,'Y')@
                  rotate(.41,'X')@rotate(.12,'Z')@scale(1.57,1.57,1.57))
        stem(-side*.34,.686,.47,.036)
        place('Lotus_Bud',translate(V((-side*.34,.68,.47)))@rotate(side*.8,'Y')@rotate(.072*side,'Z'))
        stem(side*.38,.39,-.08,.017)
        place('Lotus_Scroll',translate(V((side*.38,.39,-.08)))@rotate(side*.22,'Z'))


if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    OUT.mkdir(parents=True,exist_ok=True)
    landscape=collection('Garden landscape')
    prototypes=collection('Garden lotus specimens')
    granite=material('Weathered granite and foliated stone',.89,WORLD/'cloud-pass-granite.webp')
    washed=material('Water-darkened granite at the spring',.48,WORLD/'cloud-pass-granite.webp')
    weathered_lime=material('Pale folded limestone',.81,WORLD/'honed-limestone.webp')
    bark=material('Garden pine fissured bark',.88,WORLD/'pine-bark-color.webp')
    needle=material('Garden pine needle sprays',.82,WORLD/'pine-bough.webp',True)
    foliage=material('Garden bamboo and understory',.79)
    silk=material('Botanical silk and seed',.59)
    leafwax=material('Lotus waxy folded blades',.58,WORLD/'lotus-leaf.webp')
    humus=material('Pine duff',.96,WORLD/'pine-bed-soil.webp')
    mossmat=material('Moss on sheltered granite',.92,WORLD/'pine-bed-moss.webp')
    # The palette is also legible in Blender's lightweight solid-edit display.
    for mat,swatch in [(granite,(145,143,128)),(washed,(105,121,116)),(weathered_lime,(157,164,151)),
                       (bark,(98,85,64)),(needle,(62,92,65)),(foliage,(96,134,78)),
                       (silk,(217,172,157)),(leafwax,(106,143,85)),(humus,(102,83,61)),(mossmat,(111,123,78))]:
        mat.diffuse_color=(*linear(swatch),1)
    cliffs(landscape);source(landscape);beds(landscape);bamboos(landscape)
    for i,spec in enumerate(PINES):
        pine(landscape,i,spec)
    lotus_templates(prototypes)
    export_garden_collection(landscape,OUT/'garden-landscape.glb')
    export_garden_collection(prototypes,OUT/'garden-lotus.glb')
    planted_pond(prototypes)
    # In the editing library the lotus organs sit in a labelled specimen row outside the court.
    # In the runtime GLB every organ pivots at its attachment to the stalk.
    for i,name in enumerate(LOTUS_SPECIMENS):
        prototypes.objects[name].location=lotus_studio_offset(i)
    bpy.context.scene.unit_settings.system='METRIC'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='MATERIAL'
            space.shading.type='MATERIAL'
            space.region_3d.view_location=(0,-3,2)
            space.region_3d.view_distance=44
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'garden.blend'),compress=True)
