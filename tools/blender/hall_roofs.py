"""Rebuild the four pavilion roofs. Run with Blender 4.5+ in background mode.

blender -b -P tools/blender/hall_roofs.py

Coordinates in the drawing are x, height, south. Object origins are placed
at their building centre so each roof can be selected and edited in Blender.
"""
import math
import os
from pathlib import Path
import struct
import tempfile
import zlib

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


ROOT = Path(__file__).resolve().parents[2]
ART = Path(os.environ.get("LIUYUN_GLTF_STAGING", ROOT / "public/world/blender")) / "hall-roofs.glb"
SOURCE = ROOT / "tools/blender/hall-roofs.blend"
V = Vector
UP = V((0, 1, 0))
X = V((1, 0, 0))
Z = V((0, 0, 1))
TAU = math.tau


def linear(c):
    x = c / 255
    return x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4


def material(name, rgb, roughness, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    color = tuple(linear(c) for c in rgb) + (1,)
    m.diffuse_color = color
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metal
    return m


def packed_png(work, name, width, height, scanlines):
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data))
    path=work/(name+".png")
    header=struct.pack(">IIBBBBB",width,height,8,2,0,0,0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",header)
                     +chunk(b"IDAT",zlib.compress(scanlines,9))+chunk(b"IEND",b""))
    image=bpy.data.images.load(str(path))
    image.pack()
    return image


def oiled_timber(work, name, color, roughness):
    """Periodic, elongated cambium lines for planed members, understated at eye height."""
    width,height=256,128
    pixels=bytearray()
    for j in range(height):
        pixels.append(0)
        v=j/height
        for i in range(width):
            u=i/width
            grain=TAU * (v*11+.16*math.sin(TAU*u+2*math.sin(TAU*v))+.047*math.sin(TAU*(3*u+v)))
            growth=math.sin(grain)+.53*math.sin(3*grain+.23*math.cos(TAU*u))
            pores=max(0,math.sin(v*93*TAU+.7*math.sin(TAU*(2*u+v)))-.62)
            figure=math.sin(TAU*(2*v+.23*math.sin(TAU*u)))
            tone=4.2*growth+4.5*figure-8*pores
            pixels.extend(round(c+tone*f) for c,f in zip(color,(1,.84,.65)))
    m=material(name,color,roughness)
    tree=m.node_tree
    image=tree.nodes.new("ShaderNodeTexImage")
    image.image=packed_png(work,name.split(" • ")[0],width,height,pixels)
    tree.links.new(image.outputs["Color"],tree.nodes["Principled BSDF"].inputs["Base Color"])
    m["timber_grain"]=True
    return m


def kiln_glaze(work):
    """A repeat of four by four hand-laid clay courses, baked at real tile scale."""
    size = 256
    albedo, normal = bytearray(), bytearray()

    def height(u, v):
        s, t = u % 1, v % 1
        pan = .045 * math.cos(s * TAU)
        lap = .027 * max(0, 1 - t / .14)
        return pan + lap

    for y in range(size):
        albedo.append(0)
        normal.append(0)
        for x in range(size):
            u, v = x * 4 / size, -y * 4 / size
            t = v % 1
            course = math.floor(v) % 4
            bay = math.floor(u) % 4
            mottling = 2.8 * math.sin((x + 10 * math.sin(y * TAU / size)) * 3 * TAU / size)
            fired = 3.5 * math.sin(21.83 * bay + 8.63 * course)
            lap = 10 * math.exp(-((t - .06) / .10) ** 2) - 23 * math.exp(-((t - .95) / .06) ** 2)
            trough = -6 * math.sin(u * math.pi) ** 2
            grain = 1.65 * math.sin(11 * x + 21 * y) + 1.4 * math.cos(4 * x - 9 * y)
            shift = fired + mottling + lap + trough + grain
            albedo.extend(round(base + shift) for base in (81, 93, 100))
            dx = (height(u + .012, v) - height(u - .012, v)) / .024
            dy = (height(u, v + .012) - height(u, v - .012)) / .024
            n = V((-dx * .72, -dy * .50, 1)).normalized()
            normal.extend(round(127.5 + 127.5 * c) for c in n)

    kiln = material("Smoke-blue pan tile • kiln slip", (255, 255, 255), .57, .035)
    tree = kiln.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    normal_map = tree.nodes.new("ShaderNodeNormalMap")
    normal_map.inputs["Strength"].default_value = .75
    diffuse = tree.nodes.new("ShaderNodeTexImage")
    diffuse.image = packed_png(work,"kiln-slip-color",size,size,albedo)
    relief = tree.nodes.new("ShaderNodeTexImage")
    relief.image = packed_png(work,"course-lap-normal",size,size,normal)
    relief.image.colorspace_settings.name = "Non-Color"
    tree.links.new(diffuse.outputs["Color"], bsdf.inputs["Base Color"])
    tree.links.new(relief.outputs["Color"], normal_map.inputs["Color"])
    tree.links.new(normal_map.outputs["Normal"], bsdf.inputs["Normal"])
    return kiln


def blender_point(point):
    return point.x, -point.z, point.y


class Mesh:
    def __init__(self, name, origin):
        self.name, self.origin = name, origin
        self.points, self.polygons, self.uvs = [], [], []
        self.slots, self.material_indices, self.smooth = [], [], []

    def face(self, verts, mat, normal=None, smooth=False, uv=None):
        if normal is not None:
            a, b, c = [self.points[i] for i in verts[:3]]
            if (b - a).cross(c - a).dot(normal) < 0:
                verts = verts[::-1]
                uv = uv[::-1] if uv else None
        if uv is None and mat.get("timber_grain"):
            a,b,c=[self.points[i] for i in verts[:3]]
            n=(b-a).cross(c-a)
            if abs(n.y)>max(abs(n.x),abs(n.z)):
                uv=[(self.points[i].x/1.64,self.points[i].z/.34) for i in verts]
            elif abs(n.x)>abs(n.z):
                uv=[(self.points[i].z/1.64,self.points[i].y/.34) for i in verts]
            else:
                uv=[(self.points[i].x/1.64,self.points[i].y/.34) for i in verts]
        self.polygons.append(verts)
        if mat not in self.slots:
            self.slots.append(mat)
        self.material_indices.append(self.slots.index(mat))
        self.smooth.append(smooth)
        self.uvs.append(uv)

    def vertex(self, p):
        self.points.append(p.copy())
        return len(self.points) - 1

    def grid(self, across, along, point, mat, normal, uv=None, smooth=True):
        ids = [[self.vertex(point(i / across, j / along)) for i in range(across + 1)]
               for j in range(along + 1)]
        for j in range(along):
            for i in range(across):
                corners = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                self.face([ids[b][a] for a, b in corners], mat, normal, smooth,
                          [uv(a / across, b / along) for a, b in corners] if uv else None)

    def sweep(self, line, axis, cross, mat, smooth=False):
        """Extrude an anticlockwise profile in the local transverse/up plane."""
        rings = []
        for center in line:
            rings.append([self.vertex(center + axis * a + UP * b) for a, b in cross])
        for j in range(len(rings) - 1):
            for i in range(len(cross)):
                k = (i + 1) % len(cross)
                tangent = cross[k][0] - cross[i][0], cross[k][1] - cross[i][1]
                outward = axis * tangent[1] - UP * tangent[0]
                self.face([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]],
                          mat, outward, smooth)
        # Profiles may be concave. Tessellation also avoids fragile n-gon diagonals.
        coords = [V((a, b, 0)) for a, b in cross]
        caps = tessellate_polygon([coords])
        for j, expected in [(0, line[0] - line[1]), (-1, line[-1] - line[-2])]:
            for tri in caps:
                self.face([rings[j][i] for i in tri], mat, expected)

    def finish(self, collection):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([blender_point(p - self.origin) for p in self.points], [], self.polygons)
        for m in self.slots:
            mesh.materials.append(m)
        uv = mesh.uv_layers.new(name="Tile pitch", do_init=False) if any(self.uvs) else None
        for poly, slot, smooth, coords in zip(mesh.polygons, self.material_indices, self.smooth, self.uvs):
            poly.material_index = slot
            poly.use_smooth = smooth
            if coords:
                for idx, pair in zip(poly.loop_indices, coords):
                    uv.data[idx].uv = pair
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        collection.objects.link(obj)
        obj.location = blender_point(self.origin)
        return obj


def rect(half, bottom, top, bevel=0):
    b = min(bevel, half * .5, (top - bottom) * .3)
    if not b:
        return [(-half, bottom), (half, bottom), (half, top), (-half, top)]
    return [(-half+b, bottom), (half-b, bottom), (half, bottom+b), (half, top-b),
            (half-b, top), (-half+b, top), (-half, top-b), (-half, bottom+b)]


def arc(rx, ry, sides):
    return [(rx * math.cos(TAU * i / sides), ry * math.sin(TAU * i / sides)) for i in range(sides)]


def upturn(t, u):
    return abs(u) ** 4.4 * (1-t) ** 1.65


def roof_face(parts, start, side, outward, width, depth, ridge_width, ridge_depth,
              rise, lift, grand, gable_front=False, gable_end=False):
    """A single trapezoidal slope, measured by distance along its eave.

    The barrel rows are parallel to gravity's projection on the roof instead
    of converging into a fan. Their lengths are clipped by the diagonal hips.
    """
    tile, frame = parts
    knee = .49
    t_top = knee if gable_end else 1
    def span(t):
        cut = min(1,t/knee) if gable_front else t
        return width + (ridge_width - width) * cut

    def surface(u, t):
        cut = min(1,t/knee) if gable_end else t
        horizontal = side * (u * span(t)) + outward * (depth + (ridge_depth - depth) * cut)
        hip_t = min(1,t/knee) if gable_end or gable_front else t
        return start + horizontal + UP * (rise * (.24*t + .76*t*t) + lift * upturn(hip_t, u))

    pitch = .233 if grand else .204
    runs = max(3, round(2*width / pitch))
    pitch = 2*width / runs
    slope_len = math.hypot(depth - ridge_depth, rise)
    tile.grid(20, 10, lambda u,t: surface(2*u-1,t*t_top), KILN, UP,
              lambda u,t: ((2*u-1)*span(t*t_top)/(4*pitch), t*t_top*slope_len/(4*.30)))
    frame.grid(14, 6, lambda u,t: surface(2*u-1,t*t_top)-UP*.13, CEDAR, -UP)
    line = [surface(2*i/24-1, 0)-UP*.095 for i in range(25)]
    frame.sweep(line, outward, rect(.043, -.091, .05, .011), LACQUER)
    frame.sweep(line, outward, rect(.055, -.066, -.045,.004), OCHRE if grand else CEDAR)
    for j in range(runs):
        offset = -width + pitch * (j + .5)
        if abs(offset)+.045 > ridge_width:
            edge_t=(width-abs(offset)-.045)/(width-ridge_width)
            max_t = min(t_top,edge_t*knee if gable_front else edge_t)
        else:
            max_t=t_top
        if max_t <= .025:
            continue
        def mid(t):
            return surface(offset/span(t), t)
        # Only the round outer shell is exposed. The tile bed closes its back.
        # A shallow raised lip and a dark course line give each cover its own
        # end; keep the line jointed even where the hips clip it before the ridge.
        courses=max(1,round(max_t*slope_len/.30))
        def barrel(u,row):
            index=round(row*courses*2)
            step=(index//2+(.13 if index%2 else 0))/courses
            flare=.007 if index%2==0 else 0
            return (mid(max_t*step)+side*((.052+flare)*math.cos(math.pi*u))
                    +UP*((.058+flare)*math.sin(math.pi*u)+.003))
        def barrel_uv(u,row):
            index=round(row*courses*2)
            return ((j+.5+.42*(u-.5))/4,(index//2+(.13 if index%2 else 0))/4)
        tile.grid(4,courses*2,barrel,KILN,UP,barrel_uv)
        mouth = mid(0)+UP*.014
        frame.sweep([mouth+outward*.001, mouth+outward*.025], side, arc(.053,.057,10), RIDGE, True)
        if grand:
            frame.sweep([mouth+outward*.026, mouth+outward*.031], side, arc(.029,.032,8), COVER, True)
        # The pointed apron hangs between adjacent barrel ends. A shallow
        # fan-shaped lip makes a scalloped shadow when seen from the courtyard.
        if j+1 < runs:
            pan_end = surface((offset + .5*pitch)/width, 0)
            apron = [(-.079,.005), (-.065,-.028), (-.018,-.074), (0,-.084),
                     (.018,-.074), (.065,-.028), (.079,.005)]
            frame.sweep([pan_end+outward*.006,pan_end+outward*.038],side,apron,RIDGE)
        if j % 2 == 0:
            last=min(max_t,.61)
            line=[mid(.012+(last-.012)*n/4)-UP*.163 for n in range(5)]
            frame.sweep(line,side,rect(.045,-.037,.038,.008),CEDAR)

    # A layered saddle cap sweeps down each hip, then turns up into a leaf-like tip.
    hip_top = knee if gable_end or gable_front else 1
    hip = [surface(-1,hip_top*i/16)+UP*.044 for i in range(17)]
    outside = (hip[0] - hip[1]); outside.y=0; outside.normalize()
    transverse = V((outside.z,0,-outside.x))
    # The haunch beds into both slopes. A cap balanced on the barrel crowns
    # would show pinholes of sky along its windward foot in an oblique view.
    cap_profile = [(-.113,-.115),(.113,-.115),(.113,.004),(.097,.034),(.054,.060),
                   (.044,.105),(0,.121),(-.044,.105),(-.054,.060),(-.097,.034),(-.113,.004)]
    frame.sweep(hip,transverse,cap_profile,RIDGE)
    if grand:
        frame.sweep([p+UP*.124 for p in hip],transverse,arc(.019,.013,6),OCHRE,True)
    beak = [(-.38,-.05),(-.16,-.035),(.07,.033),(.23,.15),(.29,.32),(.282,.39),
            (.25,.37),(.16,.24),(.050,.17),(-.12,.12),(-.35,.10)]
    scale = 1 if grand else .62
    frame.sweep([hip[0]-transverse*.061,hip[0]+transverse*.061],outside,
                [(a*scale,b*scale) for a,b in beak],RIDGE)

    if gable_end:
        # The upper triangle of the short side is a recessed timber gable. The
        # two slopes above it project past the infill, protecting its joinery.
        gable = surface(0,knee)
        gable_span = span(knee)
        def verge(u):
            t=1-(1-knee)*abs(u)
            return gable + side*(u*gable_span) + UP*(
                rise*(.24*t+.76*t*t)-rise*(.24*knee+.76*knee*knee))
        frame.grid(18,1,lambda u,t:
                   (gable+side*((2*u-1)*gable_span)).lerp(verge(2*u-1),t)-outward*.13,
                   CEDAR,outward,smooth=False)
        for i in range(-5,6):
            u=i/6
            foot=gable+side*(u*gable_span)-outward*.095
            top=verge(u)-outward*.095-UP*.04
            width=.036 if i else .070
            # A narrow strip within the plane follows the gable's vertical grain.
            frame.grid(1,1,lambda s,t: foot.lerp(top,t)+side*((2*s-1)*width),
                       DARK_RED,outward,smooth=False)
        for sign in [-1,1]:
            edge=[verge(sign*i/9)-UP*.037+outward*.013 for i in range(10)]
            frame.sweep(edge,outward,rect(.055,-.105,.04,.014),LACQUER)
            frame.sweep([p-UP*.074+outward*.051 for p in edge],outward,
                        rect(.013,-.009,.009),OCHRE)
        tie=[gable-side*gable_span+UP*.018,gable+side*gable_span+UP*.018]
        frame.sweep(tie,outward,rect(.059,-.055,.055,.008),RIDGE)

def four_slopes(collection, origin, half_x, half_z, ridge_x, ridge_z, rise, lift, grand, gabled=False):
    tile = Mesh(collection.name + " - clay slopes", origin)
    frame = Mesh(collection.name + " - cornice and flying hips", origin)
    for side, out, width, depth, rw, rd in [
        (X,Z,half_x,half_z,ridge_x,ridge_z), (-Z,X,half_z,half_x,ridge_z,ridge_x),
        (-X,-Z,half_x,half_z,ridge_x,ridge_z), (Z,-X,half_z,half_x,ridge_z,ridge_x),
    ]:
        roof_face((tile,frame),origin,side,out,width,depth,rw,rd,rise,lift,grand,
                  gabled and bool(out.z),gabled and bool(out.x))
    if not grand:
        y = origin+UP*(rise+.045)
        line = [y+Z*((i/10-1)*ridge_z)+UP*(.083*abs(i/10-1)**5) for i in range(21)]
        # Sweeps must be anticlockwise in their transverse/vertical plane.
        frame.sweep(line,X,rect(.070,-.07,.052,.014),RIDGE)
        frame.sweep([p+UP*.056 for p in line],X,arc(.047,.034,8),COVER,True)
    tile.finish(collection)
    frame.finish(collection)


def bracket(mesh, origin, tangent, front, scale, grand):
    """A stacked ludou, transverse gong, two sandou and a projecting ang."""
    def board(c, along, across, profile, depth, mat):
        mesh.sweep([c-across*(depth*scale/2),c+across*(depth*scale/2)],along,
                   [(x*scale,y*scale) for x,y in profile],mat)

    def dou(c, along, across, width, depth, h):
        # The block flares towards its seat. A second, smaller horizontal
        # band catches light at the change of slope, like a planed arris.
        shape=[(-width*.35,0),(width*.35,0),(width*.5,h*.64),
               (width*.5,h),(-width*.5,h),(-width*.5,h*.64)]
        board(c,along,across,shape,depth,DARK_RED)
        board(c+UP*h*.68*scale,along,across,rect(width*.50,0,h*.12),depth+.009,OCHRE)

    dou(origin,tangent,front,.34,.36,.18)
    arm=[(-.61,.19),(-.52,.19),(-.485,.135),(-.435,.120),(-.415,.071),
         (-.35,.066),(-.311,.010),(-.14,-.025),(.14,-.025),(.311,.010),
         (.35,.066),(.415,.071),(.435,.120),(.485,.135),(.52,.19),
         (.61,.19),(.61,.326),(.445,.326),(.426,.29),(.33,.29),
         (.292,.23),(-.292,.23),(-.33,.29),(-.426,.29),(-.445,.326),(-.61,.326)]
    c = origin + UP*.15*scale
    board(c,tangent,front,arm,.185,LACQUER)
    # The face of the carved bracket is inlaid with a thin ochre cloud curl.
    face = c+front*(.095*scale)
    for sign in [-1,1]:
        trace=[(.19,.084),(.28,.10),(.36,.165),(.44,.18),(.49,.23),(.535,.24)]
        plaque=[(sign*x,y) for x,y in trace]+[(sign*x,y+.018) for x,y in reversed(trace)]
        board(face,tangent,front,plaque,.008,OCHRE)
        seat=c+tangent*sign*.48*scale+UP*.326*scale
        dou(seat,front,tangent,.24,.21,.115)
    ang=[(-.36,0),(-.16,-.045),(.30,.06),(.60,.07),(.72,.185),(.745,.23),
         (.69,.255),(.60,.215),(.33,.21),(-.34,.11)]
    board(origin+UP*.31*scale,front,tangent,ang,.175,DARK_RED)
    if grand:
        step=c+UP*.435*scale+front*.165*scale
        board(step,tangent,front,[(x*.93,y*.53) for x,y in arm],.17,LACQUER)
        board(origin+UP*.60*scale+front*.19*scale,tangent,front,
              rect(.64,-.02,.09,.012),.21,TEAL)


def porch_carriage(mesh, sign):
    """Two outward-stepping purlins resting on the main column-head cantilevers."""
    front=Z*sign
    z=-8.34 if sign>0 else -12.38
    # The north portico has a slightly shorter overhang than the courtyard one.
    for x in [-6.03,-3.20,3.20,6.03]:
        support=V((x,5.51,z))
        for dx in [-.40,.40]:
            c=support+X*dx+UP*.62
            profile=[(-.14,0),(.12,-.014),(.76,.11),(.82,.145),(.91,.15),
                     (.96,.23),(.92,.27),(.78,.24),(.60,.23),(.12,.14),(-.14,.14)]
            mesh.sweep([c-X*.071,c+X*.071],front,profile,LACQUER)
        # A taller transverse saddle carries the interior purlin.
        c=support+front*.18+UP*.745
        mesh.sweep([c-X*.26,c+X*.26],front,rect(.091,0,.19,.018),CEDAR)
    for distance,height,half,depth,material_ in [
        (.18,6.48,6.39,.14,CEDAR),(.83,6.37,6.71,.12,CEDAR)]:
        line=[V((half*(i/8-1),height+.08*abs(i/8-1)**5,z))+front*distance for i in range(17)]
        mesh.sweep(line,front,rect(depth,-.095,.14,.023),material_)
        mesh.sweep([p+front*depth-UP*.035 for p in line],front,rect(.009,-.011,.011),OCHRE)


def build():
    global KILN, COVER, RIDGE, CEDAR, LACQUER, DARK_RED, TEAL, OCHRE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory() as temp:
        work=Path(temp)
        KILN=kiln_glaze(work)
        CEDAR=oiled_timber(work,"Oiled cedar • soffit",(155,103,65),.76)
        LACQUER=oiled_timber(work,"Madder lacquer • carved timber",(157,91,56),.64)
        DARK_RED=oiled_timber(work,"Oxblood • block ends",(111,66,45),.75)
    COVER = material("Fired blue-gray • barrel tile", (86,102,110),.52,.045)
    RIDGE = material("Clinker • hip and drip tiles",(57,68,76),.56,.035)
    TEAL = material("Malachite • beam ground",(60,88,80),.71)
    OCHRE = material("Burnished ochre • cut lines",(189,142,79),.57,.19)
    def collection(name):
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        return c
    # World-space survey of the two occupied terraces. The north hall is raised
    # .64 m on its terrace; the flat thresholds and visitor routes stay in place.
    lower = collection("North Hall - Lower Eaves")
    upper = collection("North Hall - Upper Roof")
    four_slopes(lower,V((0,6.34,-10.50)),8.02,4.02,5.12,1.48,1.55,.69,True)
    four_slopes(upper,V((0,8.79,-10.50)),6.55,2.92,4.16,.025,2.16,.73,True,gabled=True)
    main = Mesh("North Hall - Column-head bracket sets",V((0,5.54,-8.34)))
    clerestory = Mesh("North Hall - Clerestory bracket sets",V((0,8.35,-10.50)))
    for sign in [-1,1]:
        outward=Z*sign
        porch_carriage(main,sign)
        for x in [-6.03,-3.20,3.20,6.03]:
            bracket(main,V((x,5.51,-8.34 if sign>0 else -12.38)),X,outward,1.10,True)
        for bay in range(6):
            bracket(clerestory,V(((bay-2.5)*2.01,8.31,-10.50+sign*1.56)),X,outward,.73,True)
    main.finish(lower)
    clerestory.finish(upper)
    for sign,name in [(-1,"West Archive"),(1,"East Studio")]:
        wing = collection(name+" - Eaves")
        four_slopes(wing,V((sign*8.75,3.33,-2.46)),2.12,3.87,.022,2.12,.94,.37,False)
        joinery = Mesh(name+" - Column-head bracket sets",V((sign*7.20,2.93,-2.46)))
        for z in [-5.73,-4.22,.52]:
            bracket(joinery,V((sign*7.20,2.90,z)),Z,-X*sign,.68,False)
        joinery.finish(wing)
    bpy.context.scene.unit_settings.system = "METRIC"
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space=area.spaces.active
                space.shading.color_type="MATERIAL"
                space.region_3d.view_location=(0,7,6)
                space.region_3d.view_distance=28
    ART.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(ART),export_format="GLB",export_animations=False,
                              export_cameras=False,export_lights=False,export_yup=True)


if __name__ == "__main__":
    build()
