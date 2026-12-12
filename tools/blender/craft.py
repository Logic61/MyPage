"""Rebuild the playable tea and Go pavilion furniture from Blender.

blender --background --factory-startup --python tools/blender/craft.py
Editable sources are saved before temporary glTF batching.
"""
import math
import os
from pathlib import Path
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from craft_mesh import apron, bevel, block, export_set, material, mesh, pipe, turned, unwrap

PROJECT=HERE.parents[1]
DELIVERY=Path(os.environ.get('LIUYUN_GLTF_STAGING', PROJECT/'public/world/blender'))
DELIVERY.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)


def finish(name, rgb, rough, **kw):
    return material(name,rgb,rough,**kw)


elm=finish('Oiled red elm',(141,82,48),.46,texture_kind='wood')
heart=finish('Heartwood in shadow',(98,55,38),.51,texture_kind='wood')
edge=finish('Polished elm arrises',(171,108,67),.43,texture_kind='wood')
honey=finish('Planed torreya board edge',(191,146,91),.56)
rush=finish('Split bamboo weave',(174,152,98),.87,texture_kind='rush')
binding=finish('Rush bound in tea-green silk',(113,113,72),.78)
bronze=finish('Worn bronze pegs',(152,118,72),.49,metal=.48)
clay=finish('Purple sandy red clay',(134,65,43),.59,texture_kind='stone')
tea=finish('Tea in the yun cup',(114,70,33),.16)
celadon=finish('Quiet celadon glaze',(153,185,167),.22)
unglazed=finish('Exposed porcelain foot',(195,184,150),.71)
stone=finish('Warm grey dressed limestone',(191,180,156),.80,texture_kind='stone')
pale=finish('Fresh cut leaf edges',(207,197,173),.72,texture_kind='stone')
recess=finish('Rebated grey stone',(145,138,120),.85,texture_kind='stone')
patina=finish('Mineral green bronze',(78,101,88),.50,metal=.43)
black=finish('Polished slate counters',(46,49,48),.30)
white=finish('Polished shell counters',(227,220,195),.26)


def collection(name):
    col=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection.children[col.name]
    return col


def bound_seat(cx, half=.348):
    # Five perimeter rings crown towards the centre. The sit position is 0.524 m.
    levels=[(.006,.006,.482),(.0,.0,.488),(.0,.0,.500),(.007,.006,.512),(.017,.014,.518),(.083,.048,.522)]
    verts=[];faces=[];count=0
    for cut,dy,z in levels:
        h,d,r=half-cut,.222-dy,.036
        pts=[]
        for i,(a,b) in enumerate([(h-r,d-r),(-h+r,d-r),(-h+r,-d+r),(h-r,-d+r)]):
            for n in range(5):
                angle=i*math.pi/2+n*math.pi/8
                pts.append((cx+a+r*math.cos(angle),.012+b+r*math.sin(angle),z))
        j=len(verts);count=len(pts)
        verts+=pts
        if j:
            faces.extend((j-count+k,j-count+(k+1)%count,j+(k+1)%count,j+k) for k in range(count))
    faces.append(tuple(reversed(range(count))))
    faces.append(tuple(range(len(verts)-count,len(verts))))
    cushion=mesh('Three separate rush seat pads',verts,faces,rush)
    cushion.data.materials.append(binding)
    for p in cushion.data.polygons:
        if p.index<len(faces)-2 and p.index<2*count:p.material_index=1


def scrolled_legs(name, width, depth, top, size):
    # Flared foot, short return and eased knee form a continuous load-bearing stile.
    for ax in [-1,1]:
        for ay in [-1,1]:
            vs=[];fs=[]
            for j,(h,s,flare) in enumerate([(0,1.16,.013),(.025,1.17,.013),(.046,.98,.010),
                                             (.090,.83,.004),(top*.65,.82,0),(top*.86,1.10,-.004),(top,1.15,-.004)]):
                for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                    vs.append((ax*(width+flare)+x*size*s/2,ay*(depth+flare)+y*size*s/2,h))
                if j:
                    fs.extend((j*4-4+k,j*4-4+(k+1)%4,j*4+(k+1)%4,j*4+k) for k in range(4))
            fs.extend([(3,2,1,0),tuple(range(len(vs)-4,len(vs)))])
            bevel(mesh(name,vs,fs,elm),.004)


def skirt(name, length, z, y, h, angle=0, x=0):
    # A sawn and scraped apron with a yielding centre and full-depth shoulders.
    half=length*.5
    shoulder=[(1,-1),(.938,-1),(.924,-.86),(.919,-.58),(.893,-.51),(.86,-.53),
              (.837,-.68),(.805,-.70),(.80,-.56),(.776,-.46),(.727,-.41),(.56,-.42),(.32,-.62),(0,-.72)]
    sill=[(half*s,h*level) for s,level in shoulder]
    contour=[(-half,0),(half,0)]+sill+[(-a,b) for a,b in reversed(sill[:-1])]
    apron(name,contour,.036,heart,pos=(x,y,z),angle=angle,rad=min(.004,h*.08))
    # Raised silk line tracks the apron as a shadow at visitor eye level.
    outline=sill[1:]+[(-a,b) for a,b in reversed(sill[1:-1])]
    inner=[(a,.0185,b+.012) for a,b in outline]
    for side in [-1,1]:
        rotated=[(x+u*math.cos(angle)-side*v*math.sin(angle),
                  y+u*math.sin(angle)+side*v*math.cos(angle),z+w) for u,v,w in inner]
        pipe('Beaded edge of the cut apron',rotated,.0027,edge,sides=6,steps=3)


def splat(cx, h, width):
    # Continuous pierced back splat, formed from stepped front/back rings around an actual opening.
    base=.515
    outer=[(0,0),(.51,.015),(.62,.06),(.43,.13),(.29,.22),(.28,.39),(.37,.54),
           (.78,.62),(1,.72),(.98,.81),(.80,.89),(.56,.89),(.30,.96),(0,1)]
    inner=[(0,.24),(.055,.255),(.102,.28),(.115,.34),(.13,.405),(.16,.46),(.245,.53),
           (.48,.61),(.57,.69),(.56,.75),(.43,.78),(.28,.77),(.15,.83),(0,.86)]
    def loop(pts):
        chain=pts+[(-a,b) for a,b in pts[-2:0:-1]]
        rounded=[]
        for i,(x,z) in enumerate(chain):
            xx,zz=chain[(i+1)%len(chain)]
            for t in [.16,.84]:
                rounded.append((x*(1-t)+xx*t,z*(1-t)+zz*t))
        return rounded
    a,b=loop(outer),loop(inner)
    vs=[];fs=[]
    for pts,y in [(a,-.025),(b,-.025),(b,.024),(a,.024)]:
        vs.extend((cx+s*width/2,-.254+y-t*.050,base+t*h) for s,t in pts)
    n=len(a)
    for l in range(4):
        for k in range(n):
            j=(k+1)%n; m=(l+1)%4
            fs.append((l*n+k,l*n+j,m*n+j,m*n+k))
    obj=mesh('Pierced ruyi vase-back splat',vs,fs,elm)
    import bmesh
    bm=bmesh.new();bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(obj.data);bm.free()
    bevel(obj,.007)
    for sign in [-1,1]:
        pts=[(cx+sign*s*width/2,-.226-t*.050,base+t*h) for s,t in
             [(.18,.12),(.18,.23),(.23,.40),(.32,.50),(.55,.58),(.78,.67),(.81,.76),(.66,.82),(.48,.82)]]
        pipe('Hand-scraped bead following the pierced shoulder',pts,.0032,edge,steps=3)


def settle():
    scrolled_legs('Elm settle stile with a turned-out foot',1.069,.235,.450,.073)
    for y in [-.241,.241]:
        skirt('Deep cloud apron',2.12,.423,y,.113)
        block('Long seat rail',(0,y,.453),(2.33,.075,.065),elm,.012)
        block('Thin lip of the seat frame',(0,y,.485),(2.34,.084,.011),edge,.004)
        block('Lower longitudinal foot rail',(0,y,.157),(2.13,.032,.033),heart,.007)
    for x in [-1.113,1.113]:
        block('Side seat frame',(x,0,.453),(.096,.49,.065),elm,.013)
        block('Side foot stretcher',(x*.961,0,.138),(.035,.48,.036),heart)
        for y in [-.238,.238]:
            pipe('Curved arm stile',[(x*.959,y,.455),(x*.962,y,.61),(x*.97,y*.98,.72),
                 (x*.988,y*1.04,.821 if y>0 else .972)], [.034,.032,.031,.029],elm,sides=12)
    wing=[(1.114,.273,.816),(1.117,.257,.854),(1.120,.210,.870),(1.121,.085,.876),
          (1.120,-.065,.909),(1.115,-.185,.958),(1.098,-.235,.976),(1.062,-.252,.987)]
    crest=[(-x,y,z) for x,y,z in wing]+[(-.94,-.262,.990),(-.72,-.271,1.002),
          (-.42,-.286,1.034),(-.25,-.298,1.093),(0,-.310,1.139),(.25,-.298,1.093),
          (.42,-.286,1.034),(.72,-.271,1.002),(.94,-.262,.99)]+list(reversed(wing))
    pipe('Continuous horseshoe rail around the bench',crest,[.026,.031]+[.0345]*(len(crest)-4)+[.031,.026],
         elm,sides=14,steps=5)
    block('Mortised back sill supporting all three splats',(0,-.252,.506),(2.147,.081,.079),elm,.009)
    block('Scraped bead across the back sill',(0,-.213,.514),(2.097,.009,.012),edge,.003)
    for side in [-1,0,1]:
        cx=side*.698
        bound_seat(cx)
        splat(cx,.610 if not side else .480,.265 if not side else .219)
    for x in [-1.069,1.069]:
        for y in [-.282,.282]:
            pin=turned('Visible through-tenon fastening',(x,y,.447),[(0,0),(.008,0),(.008,.002),(0,.002)],bronze,16)
            pin.rotation_euler.x=math.copysign(math.pi/2,-y)


def tea_table():
    scrolled_legs('Tea stand leg',.185,.164,.500,.043)
    for y in [-.165,.165]:
        skirt('Tea stand pierced apron',.349,.495,y,.070)
        block('Cross stretcher below the tea stand',(0,y,.119),(.37,.018,.023),heart,.004)
    for x in [-.186,.186]:
        skirt('Tea stand side apron',.295,.495,0,.062,math.pi/2,x)
        block('Side stretcher below the tea stand',(x,0,.119),(.018,.326,.023),heart,.004)
    block('Framed top of side table',(0,0,.511),(.468,.437,.037),elm,.009)
    block('Inset quarter-sawn top',(0,0,.530),(.426,.394,.010),edge,.003)
    block('Lacquered tea boat',(0,0,.545),(.408,.312,.020),heart,.009)
    for y in [-.145,.145]:
        block('Raised rim of tea boat',(0,y,.562),(.402,.019,.025),elm,.006)
    for x in [-.194,.194]:
        block('Raised rim of tea boat',(x,0,.562),(.016,.277,.025),elm,.006)
    for i in range(12):
        block('Split slat of the draining tea boat',((i-5.5)*.0298,0,.5555),(.025,.256,.003),edge,.001)
    bx,by,bz=-.092,.029,.557
    turned('Small lotus saucer',(bx,by,bz),[(0,0),(.036,0),(.050,.004),(.067,.009),(.072,.012),
           (.072,.016),(.068,.017),(.054,.011),(.038,.006),(0,.005)],celadon,48)
    turned('Unglazed foot of the gaiwan',(bx,by,bz+.005),[(0,0),(.023,0),(.026,.003),(.026,.009),(0,.009)],unglazed)
    turned('Thin-walled gaiwan with a rolled rim',(bx,by,bz+.010),[(0,0),(.024,0),(.028,.006),(.041,.014),
           (.052,.026),(.059,.039),(.063,.048),(.068,.050),(.069,.053),(.066,.055),(.062,.053),
           (.057,.043),(.047,.028),(.033,.014),(.019,.009),(0,.009)],celadon,56)
    lid=turned('Gaiwan lid resting across its lip',(bx+.002,by,bz+.058),[(0,0),(.055,0),(.059,.002),
               (.058,.005),(.052,.006),(.039,.012),(.024,.017),(.013,.020),(.011,.024),(.013,.029),
               (.017,.029),(.017,.033),(.013,.034),(.010,.030),(0,.029)],celadon,48)
    lid.rotation_euler.x=.037
    px,py,pz=.076,-.028,.557
    turned('Rounded Yixing zhuni pot body',(px,py,pz),[(0,0),(.027,0),(.032,.003),(.032,.008),
           (.044,.012),(.060,.026),(.066,.044),(.065,.056),(.058,.067),(.046,.076),(.037,.078),
           (.037,.082),(.033,.083),(.032,.079),(.035,.074)],clay,56)
    turned('Fitted pot lid with bridge finial',(px,py,pz+.080),[(0,0),(.036,0),(.039,.002),
           (.039,.005),(.033,.006),(.024,.013),(.013,.016),(.005,.017),(.004,.020),
           (.008,.022),(.009,.026),(.007,.029),(0,.030)],clay,48)
    # A hollow tapered spout; the dark mouth is inside the lip, never a blunt solid cylinder.
    direction=(.982,.189)
    def potpoint(d,h):
        return (px+d*direction[0],py+d*direction[1],pz+h)
    pipe('Rounded loop handle',[potpoint(d,h) for d,h in [(-.047,.069),(-.069,.077),(-.087,.074),
         (-.095,.061),(-.091,.042),(-.079,.027),(-.056,.022)]],[.009,.007,.006,.0065,.007,.008,.011],clay,10,5)
    rings=[(.045,.034,.017),(.061,.040,.016),(.073,.048,.012),(.081,.063,.009),
           (.091,.080,.0075),(.100,.089,.0085),(.101,.090,.0060),(.094,.084,.005)]
    out=[];faces=[]
    for j,(d,h,r) in enumerate(rings):
        x,y,z=potpoint(d,h)
        for i in range(20):
            a=math.tau*i/20
            out.append((x+r*math.cos(a)*direction[1]-.65*r*math.sin(a)*direction[0],
                        y-r*math.cos(a)*direction[0]-.65*r*math.sin(a)*direction[1],z+.76*r*math.sin(a)))
        if j:
            faces.extend(((j-1)*20+i,(j-1)*20+(i+1)%20,j*20+(i+1)%20,j*20+i) for i in range(20))
    spout=mesh('Open hand-pulled swan-neck spout',out,faces,clay,smooth=True)
    # Cross-section winding places the outer shell outward.
    spout.data.flip_normals()
    spout.data.update()


def raised_petal(angle, upper=True):
    # A bas-relief lotus petal rises out of the capital. A central keel divides
    # two folded surfaces. The shoulder melds into the neck of the pedestal.
    z0=.230 if upper else .125
    height=.17 if upper else .08
    tiers=[(0,.004),(.13,.035),(.33,.056),(.58,.065),(.76,.051),(.92,.022),(1,.002)]
    vs=[];fs=[]
    for j,(t,w) in enumerate(tiers):
        z=z0+t*height
        r=(.211+.125*t**1.25) if upper else (.311-.09*t)
        for u in [-1,-.68,0,.68,1]:
            relief=.020*(1-abs(u))**.7*math.sin(math.pi*t)+.004
            vs.append(((r+relief)*math.cos(angle)-w*u*math.sin(angle),
                       (r+relief)*math.sin(angle)+w*u*math.cos(angle),z))
        if j:
            fs.extend(((j-1)*5+k,(j-1)*5+k+1,j*5+k+1,j*5+k) for k in range(4))
    o=mesh('Folded lotus capital petal' if upper else 'Reversed water-leaf undercollar',vs,fs,stone,smooth=True)
    mod=o.modifiers.new('Return edge into stone','SOLIDIFY');mod.thickness=.008
    bevel(o,.0015,2)


def ruled_board():
    width=.931
    playing_width=.846
    pitch=playing_width/18
    size=1024
    texel=width/size
    coords=(np.arange(size,dtype=np.float32)+.5)*texel-width*.5
    x,y=np.meshgrid(coords,coords)
    r=np.maximum(np.abs(x),np.abs(y))

    def coverage(distance, half_width):
        return np.clip((half_width-distance)/texel+.5,0,1)

    # 2.4 mm strokes and their nine star points share the wood texture's mip chain.
    # Fractional texel coverage also keeps the unfiltered source lines even.
    def nearest_line(a):
        return np.abs(a-np.clip(np.rint(a/pitch),-9,9)*pitch)
    strokes=coverage(np.minimum(nearest_line(x),nearest_line(y)),.0012)
    strokes*=coverage(r,playing_width*.5+.0012)
    stars=np.zeros_like(strokes)
    for a in [-6,0,6]:
        for b in [-6,0,6]:
            stars=np.maximum(stars,coverage(np.hypot(x-a*pitch,y-b*pitch),.0045))

    # Quarter-sawn torreya has close, warm growth lines. A shallow sweep keeps
    # the grain legible at a hand's breadth and quiet at standing distance.
    phase=2*math.pi*(44*y+.42*np.sin(4*x+6*y)+.13*np.sin(12*x-7*y))
    grain=.013*np.sin(phase)-.014*np.maximum(np.cos(phase*2+.30*np.sin(7*x)),0)**3
    grain+=.006*np.sin(15*x+9*y)+.004*np.sin(phase*5)
    rgb=np.array([208,169,111],dtype=np.float32)*(1+grain[:,:,None])
    frame=coverage(np.abs(r-.449),.0009)[:,:,None]
    rgb=rgb*(1-frame)+np.array([123,89,56])*frame
    mark=np.maximum(strokes,stars)[:,:,None]
    rgb=rgb*(1-mark)+np.array([65,47,34])*mark
    pixels=np.ones((size,size,4),dtype=np.float32)
    pixels[:,:,:3]=rgb/255
    img=bpy.data.images.new('Torreya face with nineteen ruled lines',width=size,height=size,alpha=False)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    face=finish('Ruled torreya playing face',(208,169,111),.59)
    sampler=face.node_tree.nodes.new('ShaderNodeTexImage');sampler.image=img
    shader=face.node_tree.nodes.get('Principled BSDF')
    face.node_tree.links.new(sampler.outputs['Color'],shader.inputs['Base Color'])
    board=block('Torreya board with a ruled playing field',(0,0,.625),(width,width,.032),honey,.006)
    bpy.context.view_layer.objects.active=board
    for mod in list(board.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    board.data.materials.append(face)
    uvs=board.data.uv_layers.new(name='Cut grain')
    for poly in board.data.polygons:
        if poly.normal.z<.999 or poly.center.z<.0159:continue
        poly.material_index=1
        for idx in poly.loop_indices:
            co=board.data.vertices[board.data.loops[idx].vertex_index].co
            uvs.data[idx].uv=(co.x/width+.5,co.y/width+.5)
    return pitch


def go_setting():
    # All feet rest on the pavilion's raised paving, while the tabletop sits at
    # the original elbow height and never grows into the two playable approaches.
    foot=[(0,0),(.412,0),(.429,.012),(.430,.043),(.424,.053),(.408,.060),
          (.390,.064),(.385,.076),(.382,.086),(.365,.093),(.360,.115),(.323,.135),(0,.135)]
    turned('Eight-sided stepped foot',(0,0,0),foot,stone,8,smooth=False).rotation_euler.z=math.pi/8
    turned('Lower turned lotus collar',(0,0,0),[(0,.106),(.317,.106),(.330,.116),(.330,.125),(.306,.132),
           (.298,.148),(.268,.169),(.226,.190),(.222,.203),(0,.204)],stone,64)
    turned('Bronze-collared waist',(0,0,0),[(0,.193),(.228,.193),(.235,.201),(.232,.212),
           (.214,.216),(.212,.233),(.224,.235),(.226,.242),(.216,.249),(0,.251)],patina,48)
    for h,r in [(.202,.234),(.234,.224)]:
        turned('Burnished edge of patinated collar',(0,0,h),[(r,0),(r+.002,.002),(r,.004)],bronze,48)
    turned('Swept stone lotus capital',(0,0,0),[(0,.24),(.218,.24),(.221,.255),(.245,.281),(.275,.327),
           (.304,.36),(.340,.387),(.352,.397),(.352,.402),(.372,.41),(.379,.423),(0,.423)],stone,64)
    for i in range(16):
        raised_petal(i*math.tau/16)
        raised_petal((i+.5)*math.tau/16,False)
    block('Deeply rebated underside of tabletop',(0,0,.444),(1.284,1.148,.066),recess,.024)
    block('Modulated lower edge of table apron',(0,0,.483),(1.363,1.238,.046),stone,.012)
    block('Chamfered upper stone slab',(0,0,.535),(1.409,1.276,.090),stone,.019)
    block('Thin dressed lip catching the skylight',(0,0,.582),(1.385,1.254,.011),pale,.004)
    for side in range(4):
        angle=side*math.pi/2
        extent=.639 if side%2==0 else .705
        span=.51 if side%2==0 else .46
        # Double-ended cloud scroll, carved low and left with the tone of the stone.
        for sign in [-1,1]:
            raw=[(.023,-.006),(.062,-.011),(.104,-.003),(.149,.011),(.21,.012),(.251,-.005),
                 (.282,-.008),(.307,.002),(.307,.011),(.296,.015),(.286,.009)]
            pts=[]
            for u,h in raw:
                a=sign*u*span/.34
                pts.append((math.cos(angle)*a-math.sin(angle)*extent,
                            math.sin(angle)*a+math.cos(angle)*extent,.535+h))
            pipe('Shallow scrolling cloud in the slab edge',pts,.0042,pale,sides=7,steps=3)
    block('Underboard dark coved rebate',(0,0,.602),(.945,.945,.028),heart,.009)
    pitch=ruled_board()
    shape=[(0,0),(.009,0),(.017,.0026),(.021,.0068),(.020,.0105),(.014,.0147),(.006,.0164),(0,.0168)]
    opening=[(-6,5),(-5,5),(-6,4),(-5,3),(-5,4),(-4,4),(-7,3),(-4,6),(-4,5),(5,6),
             (6,-6),(5,-6),(6,-5),(5,-4),(6,-3),(3,-6),(4,-5),(-1,1),(4,2)]
    for i,(x,y) in enumerate(opening):
        turned('Black and shell stones on intersecting lines',(x*pitch,y*pitch,.64147),shape,black if i%2==0 else white,22)
    for s in [-1,1]:
        x=s*.575;y=s*.344;z=.5875
        bowl=[(0,0),(.056,0),(.064,.004),(.066,.012),(.070,.015),(.087,.023),(.103,.037),(.112,.055),
              (.115,.078),(.113,.092),(.106,.101),(.107,.108),(.104,.112),(.097,.113),(.094,.109),(.095,.103),
              (.101,.094),(.103,.075),(.099,.054),(.086,.038),(.061,.027),(.032,.023),(0,.023)]
        turned('Hollow turned Go bowl',(x,y,z),bowl,heart,56)
        turned('Polished bowl shoulder at the rebate',(x,y,z+.102),[(.106,0),(.108,.002),(.106,.005)],edge,52)
        cover=[(0,0),(.092,0),(.097,.003),(.106,.004),(.110,.009),(.107,.014),(.096,.017),
               (.084,.023),(.051,.030),(.024,.033),(.019,.038),(.018,.044),(.023,.047),(.022,.051),(.016,.054),(0,.054)]
        if s>0:
            turned('Closed chess jar with button lid',(x,y,z+.108),cover,elm,52)
        else:
            turned('Open lid set face-up for captured stones',(x,y+.244,z),cover,elm,52)
            for i in range(22):
                a=i*2.39996;r=.077*math.sqrt(i/21)
                token=turned('Stones nestled in the bowl',(x+r*math.cos(a),y+r*math.sin(a),
                        z+.074+.014*(1-r/.077)+.003*math.sin(i*3.7)),shape,white,18)
                token.rotation_euler.x=.23*math.sin(i*1.84)


def main():
    makers={'craft-settle':settle,'craft-tea':tea_table,'craft-go':go_setting}
    groups={}
    for name,make in makers.items():
        group=collection(name)
        make()
        groups[name]=list(group.objects)
        for obj in groups[name]:
            mats=obj.data.materials
            if not len(mats) or obj.data.uv_layers:continue
            if any(m.node_tree.nodes.get('Image Texture') for m in mats):
                uv_scale=.132 if rush in mats[:] else 1.02 if mats[0] in [elm,heart,edge] else .55
                unwrap(obj,uv_scale)
    # Store each assembly in its own collection and studio bay for convenient editing.
    # Offsets are removed again before glTF export; each asset uses the exact game pivot.
    offsets={'craft-settle':(-1.9,0), 'craft-tea':(-.26,0), 'craft-go':(1.33,0)}
    for name,objs in groups.items():
        dx,dy=offsets[name]
        bpy.data.collections[name].instance_offset=(dx,dy,0)
        for o in objs:o.location.x+=dx;o.location.y+=dy
    bpy.context.scene.render.engine='CYCLES'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_distance=5.6
                area.spaces.active.region_3d.view_location=(-.35,0,.44)
                area.spaces.active.shading.color_type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'craft.blend'),compress=True)
    for name,objs in groups.items():
        dx,dy=offsets[name]
        for o in objs:o.location.x-=dx;o.location.y-=dy
        bpy.context.view_layer.update()
        export_set(objs,DELIVERY/(name+'.glb'))


if __name__=='__main__':
    main()
