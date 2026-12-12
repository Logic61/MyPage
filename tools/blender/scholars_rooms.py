"""Author the occupied Cloudrest rooms, movable instruments and court lanterns.

The drawing is in game metres (right, height, south). The Blender collection
uses Z up, so it can be linked at the origin of the courtyard assembly.
"""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import craft_mesh as cm
from export_edited import export_rooms

ROOT = HERE.parents[1]
STAGING = Path(os.environ.get('LIUYUN_GLTF_STAGING', ROOT / 'public/world/blender'))
bpy.ops.wm.read_factory_settings(use_empty=True)
collection = bpy.data.collections.new('Scholar rooms')
bpy.context.scene.collection.children.link(collection)
bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[collection.name]
parents = []


def material(name, color, roughness, metal=0, texture=None):
    return cm.material(name, color, roughness, metal=metal, texture_kind=texture)


elm = material('Figured honey elm', (145, 92, 59), .50, texture='wood')
walnut = material('Smoked chestnut joinery', (95, 61, 45), .54, texture='wood')
endgrain = material('Pale worn timber arris', (170, 116, 73), .53)
ebony = material('Polished ink-black hardwood', (55, 49, 44), .40)
bronze = material('Age-darkened cast bronze', (119, 101, 72), .44, .59)
brass = material('Brushed brass scale', (181, 149, 85), .39, .59)
patina = material('Recessed mineral patina', (71, 97, 87), .51, .38)
marrow = material('Unbleached leaf edges', (215, 200, 168), .90)
paper = material('Cream guard paper', (233, 220, 191), .91)
indigo = material('Indigo book cloth', (60, 83, 106), .92)
teal = material('Tea blue book cloth', (85, 108, 108), .90)
umber = material('Cinnamon book cloth', (145, 96, 65), .92)
ochre = material('Ochre box silk', (166, 135, 83), .84)
silk = material('Reed-green figured silk', (124, 135, 114), .85, texture='rush')
thread = material('Undyed sewing linen', (194, 178, 132), .90)
black = material('Ground ink', (41, 43, 38), .22)
stone = material('Grey ink slate', (76, 80, 74), .71)
stone_light = material('Honed pale limestone', (186, 183, 160), .86, texture='stone')
stone_dark = material('Shaded limestone edge', (137, 144, 131), .85)
celadon = material('Longquan celadon', (158, 188, 170), .23)
porcelain = material('Porcelain under glaze', (222, 220, 197), .24)
red = material('Seal paste and tassel', (157, 70, 49), .62)
shade = material('Tung-oiled lantern silk', (234, 207, 151), .76)
chart = material('InkChart', (237, 219, 184), .94)
poem = material('InkPoem', (231, 216, 183), .94)
notes = material('InkNotes', (232, 220, 194), .94)
verse = material('InkVerse', (232, 220, 194), .94)
host = material('InkPortrait', (229, 219, 194), .94)
atlas = material('InkTitles', (230, 217, 185), .94)
landscape = material('InkLandscape', (232, 225, 205), .96)
textures = {elm: 1.20, walnut: .98, silk: .20, stone_light: .54}
pages = (chart, poem, notes, verse, host, atlas, landscape)


def mount_ink():
    # Room texts are redrawn in the visitor's language. Keep their UVs in the web mesh.
    paper_swatch = bpy.data.images.new('Paper coordinate swatch', width=2, height=2, alpha=False)
    paper_swatch.pixels[:] = [.95,.91,.84,1, .97,.92,.85,1, .96,.90,.85,1, .94,.92,.86,1]
    paper_swatch.pack()
    source_fields = {landscape:'mountain-silk-landscape.webp', host:'folio-pines.webp'}
    for field in pages:
        sampler = field.node_tree.nodes.new('ShaderNodeTexImage')
        sampler.name = 'Mounted leaf'
        sampler.image = paper_swatch
        if field in source_fields:
            image = bpy.data.images.load(str(ROOT/'public/world'/source_fields[field]))
            image.pack()
            sampler.image = image
        field.node_tree.links.new(sampler.outputs['Color'], field.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return paper_swatch


def xyz(point):
    x, h, z = point
    return (x, -z, h)


def node(name, position=(0, 0, 0), yaw=0, parent=None):
    obj = bpy.data.objects.new(name, None)
    collection.objects.link(obj)
    obj.empty_display_size = .09
    obj.parent = parent
    obj.location = xyz(position)
    obj.rotation_euler.z = yaw
    parents.append(obj)
    return obj


def block(parent, name, x, h, z, w, thick, depth, mat, rad=.004):
    o = cm.block(name, xyz((x, h, z)), (w, depth, thick), mat, rad)
    o.parent = parent
    return o


def path(parent, name, points, radius, mat, sides=8, steps=3):
    o = cm.pipe(name, [xyz(p) for p in points], radius, mat, sides, steps)
    o.parent = parent
    return o


def rod(parent, name, a, b, radius, mat, sides=8):
    return path(parent, name, [a, b], radius, mat, sides, 1)


def vessel(parent, name, x, h, z, profile, mat, sides=40, smooth=True):
    o = cm.turned(name, xyz((x, h, z)), profile, mat, sides, smooth=smooth)
    o.parent = parent
    return o


def apron(parent, name, x, h, z, shape, depth, mat, yaw=0, radius=.003):
    o = cm.apron(name, shape, depth, mat, pos=xyz((x, h, z)), angle=yaw, rad=radius)
    o.parent = parent
    return o


def panel(parent, name, corners, mat, uvs=None):
    obj = cm.mesh(name, [xyz(p) for p in corners], [(0, 1, 2, 3)], mat)
    obj.parent = parent
    uv_layer = obj.data.uv_layers.new(name='Page coordinates').data
    for i, uv in enumerate(uvs or [(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv_layer[i].uv = uv
    return obj


def page(parent, name, x, h, z, width, height, mat, title=None):
    uvs = None
    if title is not None:
        row, col = divmod(title % 16, 4)
        l, r = (col+.005)/4, (col+.995)/4
        t, b = 1-(row+.003)/4, 1-(row+.997)/4
        uvs = [(l, b), (r, b), (r, t), (l, t)]
    return panel(parent, name, [(x-width/2,h-height/2,z),(x+width/2,h-height/2,z),
                 (x+width/2,h+height/2,z),(x-width/2,h+height/2,z)], mat, uvs)


def ring(parent, name, center, radius, width, depth, mat, segments=72, tilt=0):
    # A moulded solid hoop with a dark reveal around both face edges.
    profile = [(radius-width,-depth/2+.002),(radius-width+.002,-depth/2),(radius-.002,-depth/2),
               (radius,-depth/2+.002),(radius,depth/2-.002),(radius-.002,depth/2),
               (radius-width+.002,depth/2),(radius-width,depth/2-.002)]
    vertices = []
    for i in range(segments):
        a = i*math.tau/segments
        for r, z in profile:
            vertices.append(xyz((r*math.sin(a), r*math.cos(a), z)))
    k = len(profile)
    faces = [(i*k+j, i*k+(j+1)%k, ((i+1)%segments)*k+(j+1)%k, ((i+1)%segments)*k+j)
             for i in range(segments) for j in range(k)]
    obj = cm.mesh(name, vertices, faces, mat, smooth=True)
    obj.parent = parent
    obj.location = xyz(center)
    obj.rotation_euler.x = tilt
    return obj


def drawer(parent, x, y, z, w, h):
    block(parent,'Drawer framed in elm',x,y,z,w,h,.044,elm,.008)
    block(parent,'Recessed drawer field',x,y,z+.021,w-.04,h-.041,.017,walnut,.007)
    for yy in (-1,1):
        block(parent,'Square bead around drawer', x,y+yy*(h/2-.019),z+.035,w-.056,.009,.008,endgrain,.002)
    ring(parent,'Cast bronze escutcheon',(x,y+.016,z+.037),.035,.013,.009,bronze,32)
    rod(parent,'Ring staple',(x,y+.02,z+.038),(x,y+.014,z+.066),.007,brass)
    ring(parent,'Hanging bronze pull',(x,y-.014,z+.063),.030,.006,.006,brass,36)


def folio(parent, x, h, z, w, d, thick, color, title=None):
    # Flat side-stitched folios are bound on the left long edge of the page.
    block(parent,'Deckled paper block',x,h+thick/2,z,w-.007,thick-.006,d-.008,marrow,.002)
    for off in (.002, thick-.002):
        block(parent,'Cloth cover',x,h+off,z,w,.004,d,color,.001)
    for t in (-.35,-.13,.13,.35):
        at = z+t*d
        path(parent,'Four-hole linen stitching',[(x-w/2+.017,h+thick+.001,at),
             (x-w/2-.002,h+thick+.002,at),(x-w/2-.003,h+.003,at)],.0018,thread,5,2)
    if title is not None:
        a=x+w*.28; y=h+thick+.001
        slip=page(parent,'Book title slip',0,0,0,w*.112,d*.62,atlas,title)
        slip.rotation_euler.x=-math.pi/2; slip.location=xyz((a,y,z))
    return thick


def archive():
    p=node('ArchiveCabinet',(-9.53,.30,-1.82),math.pi/2)
    for x in (-1.285,1.285):
        for z in (-.198,.198):
            block(p,'Rounded cabinet corner stile',x,1.118,z,.074,2.236,.074,elm,.011)
        block(p,'Narrow cabinet side field',x,1.21,0,.037,1.89,.39,walnut)
    for i in range(10):
        block(p,'Tenoned backboard',-.99+i*.220,1.25,-.207,.217,1.80,.029,elm,.002)
    for h,w,d,t in [(.12,2.66,.46,.04),(.31,2.70,.49,.061),(.344,2.66,.50,.016),
                       (.649,2.63,.50,.05),(2.192,2.69,.49,.057),(2.23,2.78,.53,.031),
                       (2.255,2.81,.55,.024)]:
        block(p,'Stepped hardwood cornice and rails',0,h-t/2,0,w,t,d,elm,.007)
    shape=[(-1.28,.13),(1.28,.13),(1.28,-.05),(1.20,-.05),(1.16,-.015),(.96,.036),
           (.44,.052),(.15,.048),(0,.025),(-.15,.048),(-.44,.052),(-.96,.036),(-1.16,-.015),(-1.20,-.05),(-1.28,-.05)]
    apron(p,'Continuous carved lower apron',0,.183,.192,shape,.046,walnut,.0)
    for x in (-.855,0,.855):
        drawer(p,x,.489,.209,.824,.235)
    for h in (1.085,1.586):
        block(p,'Through shelf with proud front edge',0,h-.023,0,2.54,.046,.452,elm)
        block(p,'Hand-planed bead under shelf',0,h-.05,.223,2.54,.009,.013,endgrain,.002)
    for x,lo,hi in [(-.51,.649,1.085),(.48,.649,1.586),(-.72,1.085,1.586),(-.16,1.586,2.16),(.77,1.586,2.16)]:
        block(p,'Housed shelf division',x,(lo+hi)/2,0,.036,hi-lo,.422,elm)
    # Narrow glazed wings hinged back against the cheek, wholly behind the cabinet's elbow line.
    for s in (-1,1):
        for yy in (.72,1.43,2.10):
            block(p,'Lacquered door crossrail',s*1.303,yy,.015,.055,.035,.406,walnut)
            block(p,'Bronze hinge knuckle',s*1.33,yy,.192,.025,.082,.029,bronze)
        for z in (-.18,.20):
            block(p,'Door edge stile',s*1.305,1.43,z,.041,1.43,.036,elm)
    rng_colors=(indigo,teal,umber)
    for j,(x,h,n,w,d) in enumerate([(-.94,.65,5,.48,.33),(-.36,1.086,7,.50,.33),
                                      (.74,1.086,3,.33,.30),(-.93,1.587,5,.46,.32),(.24,1.587,7,.47,.29)]):
        for i in range(n):
            thick=.033+(i%3)*.006
            folio(p,x+.012*math.sin(i*2),h,.043+.007*math.sin(i),w,d,thick,rng_colors[(j+i//4)%3],(j*3+i)%16 if i==n-1 else None)
            h+=thick
    volume=node('ArchiveVolume',(-.31,.651,.053),parent=p)
    folio(volume,0,0,0,.30,.333,.055,indigo,3)
    for i in range(5):
        x=-.117+i*.099
        block(p,'Cloth slipcase',x,.833,.025,.089,.368-i*.012,.292,indigo,.007)
        block(p,'Bone toggles on slipcase',x,.85,.173,.025,.006,.008,thread)
        if i%2==0: page(p,'Title on the case',x,.872,.173,.034,.175,atlas,i)
    for j in range(4):
        x=.84+j*.074
        block(p,'Upper bay book chest',x,1.744,-.025,.067,.309,.245,teal if j==3 else umber,.004)
        page(p,'Archive spine slip',x,1.77,.098,.027,.13,atlas,12+j)
    for row in range(3):
        for i in range(3-row):
            x=-1.12+i*.105+row*.05; y=1.137+row*.087
            o=vessel(p,'Rolled silk scroll',x,y,-.115,[(0,0),(.049,0),(.049,.289),(0,.289)],paper,24)
            o.rotation_euler.x=math.pi/2
            ring(p,'Rolled edge with paper core',(x,y,.176),.036,.005,.002,thread,24)
            ring(p,'Hardwood scroll axle',(x,y,.178),.016,.006,.009,walnut,24)
    vase(p,.87,.652,.038,.80)
    return p


def vase(p, x, y, z, size=1):
    profile=[(0,0),(.053,0),(.059,.009),(.054,.023),(.057,.032),(.084,.051),(.119,.125),
             (.126,.182),(.108,.228),(.073,.277),(.044,.327),(.041,.368),(.047,.380),
             (.046,.388),(.036,.388),(.034,.377),(.032,.351),(.035,.318),(.066,.271),
             (.094,.222),(.105,.178),(.100,.135),(.074,.074),(.044,.051),(0,.048)]
    vessel(p,'Celadon pear vase with open neck',x,y,z,[(r*size,h*size) for r,h in profile],celadon,44)
    vessel(p,'Biscuit foot beneath glaze',x,y,z,[(.053*size,.002*size),(.054*size,.009*size)],marrow,36)


def chair(p, label, x, y, z, yaw):
    seat=node(label,(x,y,z),yaw,p)
    block(seat,'Mortised seat frame',0,.432,0,.55,.071,.50,elm,.012)
    block(seat,'Split-reed inset seat',0,.468,0,.496,.031,.444,silk,.014)
    for sx in (-1,1):
        for sz in (-1,1):
            rod(seat,'Raked through leg',(sx*.237,.02,sz*.213),(sx*.207,.433,sz*.187),[.023,.032],walnut,12)
        rod(seat,'Wedged side foot stretcher',(sx*.228,.187,-.204),(sx*.228,.187,.207),.013,elm,10)
        rod(seat,'Curved rear stile',(sx*.203,.43,-.179),(sx*.223,.87,-.242),[.026,.020],elm,14)
        rod(seat,'Bent arm post',(sx*.212,.447,.161),(sx*.244,.662,.151),[.020,.017],elm,12)
    rod(seat,'Front footrail',(-.229,.168,.207),(.229,.168,.207),.017,walnut,12)
    path(seat,'Horseshoe crest cut in joined sections',[(-.259,.641,.205),(-.256,.67,.13),(-.24,.78,-.09),
         (-.227,.87,-.231),(-.115,.91,-.258),(0,.922,-.268),(.115,.91,-.258),(.227,.87,-.231),
         (.24,.78,-.09),(.256,.67,.13),(.259,.641,.205)],.021,elm,12,5)
    for s in (-1,1):
        path(seat,'Pierced ruyi back splat',[(s*.066,.48,-.198),(s*.059,.58,-.217),(s*.033,.66,-.214),
             (s*.082,.758,-.239),(s*.093,.824,-.246),(s*.051,.895,-.254)], [.026,.023,.021,.022,.020,.022],elm,9,5)
    return seat


def writing_table(p):
    block(p,'Painting table ice-plate edge',0,.738,0,2.94,.078,1.215,walnut,.016)
    block(p,'Framed figured tabletop',0,.781,0,2.91,.019,1.195,elm,.009)
    for s in (-1,1):
        for z in (-.49,.49):
            x=s*1.255
            leg=block(p,'Shouldered leg of painting table',x,.352,z,.117,.704,.112,elm,.013)
            block(p,'Square cut foot',x,.021,z,.124,.039,.122,walnut,.007)
            for u in (-1,1):
                block(p,'Double bead on leg',x+u*.039,.355,z+(.057 if z>0 else -.057),
                      .006,.625,.005,endgrain,.002)
        for h in (.18,.296):
            block(p,'Paired transverse stretcher',s*1.255,h,0,.057,.045,.96,walnut,.008)
        cap=[(-.093,0),(-.021,.01),(.035,.065),(.074,.115),(.119,.132),(.144,.122),
             (.144,.090),(.105,.079),(.073,.023),(.047,-.028),(-.093,-.028)]
        if s<0: cap=[(-a,b) for a,b in reversed(cap)]
        apron(p,'Scrolled end of the painting slab',s*1.369,.779,0,cap,1.183,elm,radius=.006)
    side=[(-1.288,.012),(1.288,.012),(1.288,-.24),(1.20,-.24),(1.176,-.166),(1.10,-.186),
          (1.060,-.141),(1.098,-.116),(1.015,-.095),(.899,-.084),(.71,-.070),
          (0,-.061),(-.71,-.070),(-.899,-.084),(-1.015,-.095),(-1.098,-.116),(-1.060,-.141),
          (-1.10,-.186),(-1.176,-.166),(-1.20,-.24),(-1.288,-.24)]
    for s in (-1,1):
        apron(p,'One-piece cloud apron with shaped shoulders',0,.700,s*.49,side,.059,walnut,radius=.006)
        block(p,'Low narrow lip below tabletop',0,.691,s*.53,2.70,.024,.025,elm,.006)
    block(p,'Woven writing felt',0,.794,0,2.50,.009,.975,silk,.006)
    chair(p,'WritingChair',0,0,-1.01,0)


def brush(p, x, y, z, tilt, spin, scale=1):
    o=vessel(p,'Bamboo brush with darkened ink tip',x,y,z,[(0,0),(.006,.005),(.006,.21),(.008,.235),
             (.007,.254),(0,.254)],elm,14)
    o.rotation_euler=(tilt,spin,0); o.scale=(scale,)*3
    hairs=cm.turned('Separate tapered inked hairs',(0,0,0),[(.006,.246),(.010,.267),(.009,.279),
                  (.005,.297),(.001,.316),(0,.320)],black,16)
    hairs.parent=o


def study():
    p=node('WritingDesk',(0,.94,-10.24))
    writing_table(p)
    book=node('OpenNotebook',(-.39,.799,.072),-.095,p)
    for s,face in [(-1,verse),(1,notes)]:
        x=s*.151
        block(book,'Indigo binding under open manuscript',x,.006,0,.302,.012,.394,indigo,.003)
        block(book,'Curved leaf stack',x,.023,0,.291,.028,.384,marrow,.004)
        corners=[(x-.144,.039,.188),(x+.144,.039,.188),(x+.144,.039,-.188),(x-.144,.039,-.188)]
        corners=[(a,b+.008*(1-min(1,abs(a)/.14))**2,c) for a,b,c in corners]
        panel(book,'Written leaves',corners,face)
    path(book,'Silk bookmark trailing from the sewn spine',[(.015,.035,.04),(.020,.043,.14),
         (.028,.038,.19),(.052,.003,.22),(.068,.001,.24)],.0035,red,6,3)
    for i in range(3):
        folio(p,.965,.799+i*.040,.077,.44,.314,.039,indigo if i!=1 else teal,i+5 if i==2 else None)
    # The carved basin and wetted ink well share a surface so there is no floating mirror.
    block(p,'Brush inkstone basal slab',.38,.816,.048,.261,.032,.191,stone,.015)
    for s in (-1,1):
        block(p,'Rounded ridge of the grinding surface',.38+s*.119,.835,.050,.022,.033,.176,stone,.010)
        block(p,'Cut stone lip',.380,.835,.051+s*.083,.224,.026,.020,stone,.009)
    vessel(p,'Liquid ink pooled in the hollow',.431,.834,.048,
           [(0,0),(.039,0),(.044,.001),(.043,.002),(0,.002)],black,38)
    block(p,'A worn cake of ink',.326,.845,.058,.034,.020,.096,ebony,.005)
    for i in range(3): block(p,'Incised ink cake inscription',.326,.856,.031+i*.018,.012,.001,.003,brass,.0003)
    jar=(.54,.799,-.31)
    vessel(p,'Celadon brush washer',*jar,[(0,0),(.056,0),(.059,.012),(.073,.024),(.078,.129),
           (.081,.155),(.073,.161),(.066,.153),(.062,.033),(0,.028)],celadon,44)
    for i in range(4):
        a=i*2.37
        brush(p,jar[0]+.021*math.cos(a),jar[1]+.018,jar[2]+.021*math.sin(a),.15*math.sin(a),.17*math.cos(a),.97+i*.032)
    apron(p,'Three mountain peaks of a brush rest',.46,.802,.267,[(-.105,0),(.105,0),(.095,.026),
          (.074,.064),(.061,.072),(.045,.038),(.035,.032),(.015,.056),(0,.085),
          (-.013,.085),(-.039,.040),(-.051,.033),(-.074,.057),(-.088,.055),(-.107,.020)],.038,porcelain,radius=.005)
    brush(p,.478,.833,.414,-1.48,.08,1.01)
    block(p,'Square seal base',.752,.84,-.085,.084,.08,.084,red,.008)
    ring(p,'Carved seal loop',(.752,.895,-.086),.028,.008,.018,red,24)
    path(p,'Tied silk seal cord',[(.74,.896,-.08),(.705,.86,-.058),(.686,.80,-.022),(.640,.801,-.018)],.0036,red)
    for i in range(2):
        x=-1.04+i*.108; o=vessel(p,'Two rolled manuscripts',x,.830,-.14,
                  [(0,0),(.031,0),(.031,.318),(0,.318)],paper,26)
        o.rotation_euler.x=-math.pi/2
        ring(p,'Silk band on rolled manuscript',(x,.830,-.33),.034,.005,.045,umber,26)
    vessel(p,'Glazed tea cup and foot',-.88,.799,.23,[(0,0),(.038,0),(.042,.008),(.047,.014),
           (.064,.050),(.066,.064),(.061,.064),(.058,.048),(.038,.019),(0,.018)],celadon)
    vessel(p,'Tea in the cup',-.88,.799,.23,[(0,.047),(.057,.047),(.057,.049),(0,.049)],bronze)


def moon_screen():
    p=node('MoonScreen',(0,3.14,-11.90))
    radius=1.444
    for s in (-1,1):
        block(p,'Screen outer post',s*1.668,-.10,-.12,.090,3.54,.095,elm,.010)
        block(p,'Top and lower framing rail',0,s*1.62,-.12,3.37,.104,.112,elm,.009)
        block(p,'Pedestal of standing screen',s*1.498,-2.064,-.12,.15,.215,.211,walnut,.011)
        block(p,'Low splayed screen foot',s*1.498,-2.150,-.12,.342,.095,.427,walnut,.013)
        for a in (.40,.83,1.215,1.43):
            r=math.sqrt(max(0,(radius+.067)**2-a*a))
            for j in (-1,1):
                rod(p,'Lattice spoke joined at a circular stile',(s*a,j*r,-.116),(s*a,j*1.594,-.116),.016,elm)
                rod(p,'Lattice spoke joined at a circular stile',(s*r,j*a,-.116),(s*1.62,j*a,-.116),.016,elm)
        for j in (-1,1):
            # A single yielding diagonal keys each square corner to its moon-shaped opening.
            path(p,'Stepped corner key in the lattice',[(s*.91,j*1.579,-.117),(s*.91,j*1.45,-.117),
                 (s*1.17,j*1.45,-.117),(s*1.17,j*1.25,-.117),(s*1.41,j*1.25,-.117),(s*1.41,j*.96,-.117)],
                 .017,walnut,7,1)
    for r,w,z,depth,mat in [(1.566,.103,-.075,.118,walnut),(1.574,.023,-.020,.022,elm),
                            (1.486,.018,-.006,.021,brass),(1.469,.077,.000,.020,ochre),(1.403,.012,.013,.013,walnut)]:
        ring(p,'Turned ring and narrow silk mount',(0,0,z),r,w,depth,mat,128)
    vs=[(0,0,.010)]+[(1.398*math.cos(i*math.tau/128),1.398*math.sin(i*math.tau/128),.010) for i in range(128)]
    shape=cm.mesh('Circular hand-painted landscape on silk',[xyz(v) for v in vs],
                  [(0,i+1,(i+1)%128+1) for i in range(128)],landscape)
    shape.parent=p
    uv=shape.data.uv_layers.new(name='Silk field').data
    for loop in shape.data.loops:
        x, y, _=vs[loop.vertex_index]; uv[loop.index].uv=(.5+x/2.796,.5+y/2.796)


def hanging_scroll(x, caption, mat):
    p=node(caption,(x,2.77,-12.14))
    block(p,'Silk brocade mount',0,0,-.025,1.38,2.31,.043,silk,.012)
    for s in (-1,1):
        block(p,'Dark silk boundary',s*.596,0,.001,.012,1.876,.008,walnut,.001)
        block(p,'Narrow woven line',s*.612,0,.002,.013,1.92,.009,ochre,.002)
        block(p,'Scroll upper/lower silk border',0,s*.947,.003,1.24,.016,.007,ochre,.002)
        rod(p,'Roller spindle',(-.797,s*1.168,.006),(.797,s*1.168,.006),.029 if s>0 else .051,walnut,28)
        for t in (-1,1):
            rod(p,'Turned end knob',(t*.72,s*1.168,.006),(t*.80,s*1.168,.006),.047 if s>0 else .064,ebony,24)
            rod(p,'Bronze collar',(t*.717,s*1.168,.006),(t*.733,s*1.168,.006),.048 if s>0 else .061,brass,24)
        rod(p,'Hanging cord',(s*.54,1.17,-.004),(0,1.42,-.047),.005,thread)
    page(p,'Re-mounted written silk',0,0,.009,1.18,1.86,mat)


def station():
    p=node('SurveyBench',(8.09,.30,-1.65),-math.pi/2)
    block(p,'Thick beaded top of the instrument bench',0,.742,0,2.27,.076,1.034,walnut,.013)
    block(p,'Honey elm inset work surface',0,.782,0,2.23,.014,1.00,elm,.007)
    for x in (-1.014,1.014):
        for z in (-.424,.424):
            block(p,'Square-cut through leg',x,.353,z,.081,.706,.082,elm,.007)
            block(p,'Brass shoe under wet-work bench',x,.032,z,.084,.064,.085,bronze,.005)
        block(p,'Recessed end panel',x,.555,0,.045,.266,.805,walnut)
        block(p,'Drawbored low side stretcher',x,.197,0,.056,.048,.836,walnut)
    for z in (-.422,.422):
        apron(p,'Pierced shoulder of the instrument bench',0,.706,z,[(-1.034,.015),(1.034,.015),
              (1.034,-.229),(.825,-.229),(.739,-.188),(.441,-.147),(.20,-.087),
              (0,-.074),(-.25,-.090),(-.568,-.158),(-.793,-.229),(-1.034,-.229)],.055,elm)
    for x in (-.825,.825):
        block(p,'Bench tool chest',x,.55,0,.331,.267,.807,walnut)
        for y in (.480,.607):
            drawer(p,x,y,.407,.309,.114)
    for x in (-.957,.96):
        block(p,'Raised survey shelf cleat',x,.966,-.31,.058,.32,.324,elm)
    block(p,'Delicate instrument platform',0,1.14,-.29,2.09,.058,.48,elm,.008)
    # Only the north half has storage rising above the table. The instrument has clear sky behind its rim.
    for x in (.093,1.052):
        block(p,'Chart-rack side stile',x,1.512,-.693,.041,1.205,.262,elm)
    for i in range(5):
        block(p,'Receding chart-rack backboards',.164+i*.181,1.55,-.820,.177,1.096,.032,walnut)
    for y in (1.23,1.672,2.081):
        block(p,'Calibrators library shelf',.573,y,-.694,1.002,.040,.271,elm)
    for i in range(6):
        x=.204+i*.096
        block(p,'Indigo field catalogue',x,1.835,-.674,.082,.282+.013*(i%2),.161,indigo if i<3 else teal,.003)
        if i%2==0: page(p,'Survey-catalogue slip',x,1.85,-.592,.024,.127,atlas,i+5)
    for i in range(4):
        folio(p,.699,1.251+i*.039,-.669,.388,.192,.038,umber if i==2 else indigo,9 if i==3 else None)
    instrument=node('ArmillaryAxis',(-.47,1.169,-.289),parent=p)
    vessel(instrument,'Octagonal feet below the horizon',0,0,0,
           [(0,0),(.308,0),(.319,.019),(.303,.034),(.28,.042),(.272,.076),(.279,.084),(.280,.097),(0,.097)],
           walnut,8,False)
    vessel(instrument,'Rising bronze standard',0,.091,0,
           [(0,0),(.164,0),(.167,.023),(.118,.042),(.088,.061),(.064,.112),(.069,.144),(.107,.166),(0,.166)],patina)
    for s in (-1,1):
        path(instrument,'Swept bronze bearing standard',[(s*.076,.214,0),(s*.132,.263,0),
             (s*.188,.306,0),(s*.267,.351,0),(s*.344,.436,0),(s*.372,.516,0)],
             [.033,.037,.031,.023,.018,.022],patina,10,5)
        path(instrument,'Returning reed beneath the bearing',[(s*.113,.255,0),(s*.203,.237,0),
             (s*.279,.281,0),(s*.313,.353,0),(s*.361,.447,0)], [.012,.016,.014,.011,.009],brass,8,5)
        ring(instrument,'Bearing boss at the fork',(s*.364,.481,.011),.041,.016,.031,brass,32)
    c=.551
    ring(instrument,'Fixed horizon collar',(0,c,0),.389,.025,.023,patina,100,math.pi/2)
    outer=node('ArmillaryOuter',(0,c,0),parent=instrument)
    ring(outer,'Double-rimmed meridian scale',(0,0,0),.376,.040,.022,brass,112)
    ring(outer,'Patinated inner fillet',(0,0,.009),.341,.008,.008,patina,96)
    for i in range(72):
        a=math.tau*i/72
        lo=.346 if i%6==0 else .36
        rod(outer,'Graduation cut across meridian',(lo*math.sin(a),lo*math.cos(a),.012),
            (.372*math.sin(a),.372*math.cos(a),.012),.0023 if i%6==0 else .0013,ebony,5)
    mid=node('ArmillaryMiddle',(0,c,0),math.pi/2,instrument)
    ring(mid,'Nested equinoctial ring',(0,0,0),.311,.017,.014,brass,96)
    inner=node('ArmillaryInner',(0,c,0),parent=instrument); inner.rotation_euler.x=.83
    ring(inner,'Finer tilted ecliptic',(0,0,0),.271,.016,.012,patina,96)
    for i in range(12):
        a=math.tau*i/12
        rod(inner,'Zodiac station stud',(.263*math.sin(a),.263*math.cos(a),.007),
            (.263*math.sin(a),.263*math.cos(a),.011),.0043,brass,8)
    rod(instrument,'Polar axis',(-.104,c-.259,-.298),(.104,c+.259,.298),.007,bronze,12)
    sphere=[]
    for j in range(21):
        a=math.pi*j/20-math.pi/2
        sphere.append((0 if j in (0,20) else .094*math.cos(a),.094*math.sin(a)))
    vessel(instrument,'Terrestrial globe at the axis',0,c,0,sphere,celadon,40)
    for a in (-.58,0,.58):
        ring(instrument,'Globe parallel',(0,c+.094*math.sin(a),0),.0946*math.cos(a),.0028,.0024,brass,62,math.pi/2)
    alidade=node('Alidade',(0,c,0),parent=instrument)
    a=.71
    rod(alidade,'Sighting tube between pierced sights',(-.27*math.cos(a),-.27*math.sin(a),.085),
        (.27*math.cos(a),.27*math.sin(a),.085),.010,brass,12)
    holder=node('ProjectChart',(.582,1.172,-.070),parent=p); holder.rotation_euler.x=-.30
    block(holder,'Star-chart folding easel',0,.302,0,.821,.604,.048,walnut,.011)
    block(holder,'Inset escutcheon of the star chart',0,.302,.025,.790,.573,.012,brass,.005)
    page(holder,'Survey schema on paper',0,.302,.033,.765,.548,chart)
    # A low work field can still hold an open tin of ink and a folding compass.
    panel(p,'Draft laid flat on the instrument bench',[(-.90,.791,.367),(-.52,.791,.367),(-.52,.791,.074),(-.90,.791,.074)],chart)
    for s in (-1,1):
        rod(p,'Brass divider leg',(-.125,.807,.115),(-.125+s*.124,.800,.394),[.008,.0017],brass)
    vessel(p,'Divider hinge',-.125,.797,.115,[(0,0),(.016,0),(.016,.020),(0,.020)],bronze,16)
    block(p,'Graduated hardwood rule',.335,.803,.262,.530,.021,.062,elm)
    for i in range(18):
        block(p,'Inlaid measuring tick',.094+i*.0275,.815,.279,.002,.0015,.024 if i%3==0 else .013,brass,.0004)
    vessel(p,'Deep brush jar',.853,.790,.230,[(0,0),(.056,0),(.06,.008),(.069,.020),(.074,.138),
           (.080,.149),(.074,.155),(.063,.149),(.057,.035),(0,.032)],patina,32)
    for i in range(3):
        brush(p,.847+.012*i,.806,.231,.15*math.sin(i*2.4),.16*math.cos(i*2.4),.81)


def lantern(name, x, z):
    p=node(name,(x,.30,z))
    vessel(p,'Stepped plinth with chamfered foot',0,0,0,
           [(0,0),(.243,0),(.244,.046),(.233,.056),(.21,.060),(.204,.078),(.18,.084),
            (.167,.105),(.161,.122),(.156,.125),(0,.125)],stone_light,4,False).rotation_euler.z=math.pi/4
    vessel(p,'Octagonal stone stem',0,.11,0,[(0,0),(.143,0),(.149,.034),(.126,.058),
           (.109,.094),(.096,.27),(.109,.317),(.144,.353),(.160,.366),(.153,.383),(0,.383)],stone_light,8,False)
    for h,r in [(.187,.11),(.399,.119)]:
        vessel(p,'Moulded collar',0,h,0,[(r,0),(r+.013,.008),(r+.013,.018),(r,.026)],stone_dark,8,False)
    vessel(p,'Lotus-shaped bronze drip tray',0,.477,0,[(0,0),(.170,0),(.188,.022),(.178,.038),
           (.151,.044),(.157,.062),(0,.062)],bronze,8,False)
    lightmat=material(name+'Paper',(237,207,144),.75)
    shader=lightmat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value=(.8,.50,.21,1)
    shader.inputs['Emission Strength'].default_value=.45
    vessel(p,'Warm oiled paper at the heart',0,.532,0,[(0,0),(.116,0),(.117,.30),(0,.30)],lightmat,4,False).rotation_euler.z=math.pi/4
    for i in range(4):
        frame=node(name+'Bay'+str(i),yaw=i*math.pi/2,parent=p)
        zf=.123
        for s in (-1,1):
            rod(frame,'Slender bronze upright',(s*.125,.525,zf),(s*.125,.842,zf),.009,patina)
            for j in (-1,1):
                path(frame,'Curving lotus petal in the open grille',[(0,.682,zf),(s*.043,.682+j*.030,zf),
                     (s*.087,.682+j*.088,zf),(s*.096,.682+j*.120,zf),(s*.052,.682+j*.095,zf),
                     (s*.024,.682+j*.052,zf),(0,.682,zf)],.0048,brass,6,3)
        for yy in (.539,.832):
            block(frame,'Horizontal lantern frame rail',0,yy,zf,.260,.016,.019,patina,.002)
    for aa in range(4):
        obj=node(name+'Eave'+str(aa),yaw=aa*math.pi/2,parent=p)
        verts=[]; faces=[]
        for j in range(5):
            t=j/4; extent=.050+.158*t
            for k in range(13):
                u=(k-6)/6
                verts.append((u*extent,.852+.126*(1-t)**2+.032*abs(u)**4*t,extent))
                if j and k:
                    i=j*13+k
                    faces.append((i-14,i-1,i,i-13))
        skin=cm.mesh('Concave patinated corner of lamp roof',[xyz(a) for a in verts],faces,patina)
        skin.parent=obj
        path(obj,'Cast eave lip',[(u*.208,.852+.032*abs(u)**4,.208) for u in [-1,-.66,-.33,0,.33,.66,1]],.008,bronze)
        path(obj,'Diagonal hip ending in an upswept tip',[(.046,.985,.046),(.097,.919,.097),
             (.149,.885,.149),(.206,.886,.206),(.223,.902,.223)],[.009,.009,.008,.008,.003],brass)
    vessel(p,'Lotus bud finial',0,.965,0,[(0,0),(.043,0),(.052,.021),(.035,.039),(.024,.062),
           (.043,.085),(.034,.11),(.015,.127),(0,.15)],brass,22)


def sconce(s):
    p=node('SconceWest' if s<0 else 'SconceEast',(s*2.28,3.10,-12.36))
    block(p,'Backplate housed in the wall',0,0,.005,.16,.432,.076,walnut)
    path(p,'Curved bracket below the hanging lamp',[(0,.209,.035),(0,.212,.136),(0,.253,.216),(0,.246,.311)],.024,elm)
    rod(p,'Hanging lantern link',(0,.24,.297),(0,.172,.297),.008,bronze)
    vessel(p,'Hexagonal woven shade',0,-.183,.297,[(0,0),(.106,0),(.119,.027),(.123,.24),(.113,.306),(.089,.324),(0,.324)],shade,6,False)
    for h in (-.188,.122):
        vessel(p,'Cast lamp collar',0,h,.297,[(0,0),(.126,0),(.128,.015),(.118,.025),(0,.025)],bronze,6,False)
    for i in range(6):
        a=i*math.tau/6
        rod(p,'Shade upright',(.119*math.cos(a),-.170,.297+.119*math.sin(a)),
            (.120*math.cos(a),.138,.297+.120*math.sin(a)),.0048,walnut)


def main():
    mount_ink()
    archive(); study(); moon_screen()
    hanging_scroll(-3.68,'PoetryScroll',poem); hanging_scroll(3.68,'BiographyScroll',host)
    station(); sconce(-1); sconce(1)
    for name,x,z in [('PoolLampWest',-2.72,6.88),('PoolLampEast',2.72,6.88),
                     ('PoolLampNW',-2.72,2.65),('PoolLampNE',2.72,2.65)]: lantern(name,x,z)
    for s in (-1,1):
        dx,dz=s*1.11,s*.47
        # Facing the same opponent as the existing chairs, with the gallery aisle clear behind.
        chair(None,'WestChessChair'+str(s+1),-10.90+dx,.434,6.13+dz,math.atan2(dx,dz)+math.pi)
    for obj in list(collection.objects):
        if obj.type=='MESH' and len(obj.data.materials)>0 and obj.data.materials[0] in textures and not obj.data.uv_layers:
            cm.unwrap(obj,textures[obj.data.materials[0]])
        if obj.type=='MESH' and obj.data.uv_layers:
            obj.data.uv_layers.active.name='UVMap'
    # The non-interactive timber children of brushes can be folded into their semantic parent.
    bpy.context.view_layer.update()
    for obj in list(collection.objects):
        if obj.parent and obj.parent.type=='MESH':
            mat=obj.matrix_world.copy()
            obj.parent=obj.parent.parent
            obj.matrix_world=mat
    bpy.context.view_layer.update()
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=23
            area.spaces.active.region_3d.view_location=(0,3,1.45)
            area.spaces.active.shading.color_type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'scholars-rooms.blend'),compress=True)
    STAGING.mkdir(exist_ok=True,parents=True)
    export_rooms(STAGING/'scholars-rooms.glb',collection,parents)


if __name__=='__main__':
    main()
