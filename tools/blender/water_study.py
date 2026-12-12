"""The water mirror and three connected veils at the southwest spring, in site metres."""
from math import ceil, cos, exp, hypot, sin
import bpy


def surface(collection, name, vertices, faces, uv, color, lanes=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    mesh.update()
    map0 = mesh.uv_layers.new(name='Flow')
    map1 = mesh.uv_layers.new(name='Veil') if lanes else None
    wash = mesh.color_attributes.new(name='Watercolour', type='FLOAT_COLOR', domain='POINT')
    for i, c in enumerate(color):
        wash.data[i].color = (*c, 1)
    for loop in mesh.loops:
        i = loop.vertex_index
        map0.data[loop.index].uv = (uv[i][0], 1-uv[i][1])
        if map1:
            map1.data[loop.index].uv = (lanes[i], 1)
    for face in mesh.polygons:
        face.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    mat = bpy.data.materials.new(name + ' | celadon water')
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    pigment = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = wash.name
    mat.node_tree.links.new(pigment.outputs[0], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .15
    shader.inputs['Alpha'].default_value = .60
    shader.inputs['Metallic'].default_value = .08
    mat.diffuse_color = (.22,.45,.43,.60)
    mesh.materials.append(mat)


def smooth(x):
    t = min(1, max(0, x))
    return t*t*(3-2*t)


def build_water(collection):
    vertices, faces, uv, color = [], [], [], []
    width, depth = 4.52, 4.23
    for j in range(83):
        for i in range(89):
            u, v = i/88, j/82
            x, z = (u-.5)*width, 2.64+v*depth
            shore = smooth(min(u,v,1-u,1-v)/.38)
            # A shallow mineral-green margin frames a quiet, darker central mirror.
            wash = .017*cos(2.4*x+.3*z)*sin(1.6*z-.4*x)*shore
            color.append(tuple(a+(b-a)*shore+wash for a,b in
                               zip((.54,.58,.40),(.088,.206,.181))))
            vertices.append((x,.257,z))
            uv.append((u,v))
            a = j*89+i
            if j < 82 and i < 88:
                faces.append((a,a+89,a+90,a+1))
    surface(collection, 'PondMirror', vertices, faces, uv, color)

    vertices, faces, uv, color, lanes = [], [], [], [], []
    rx, rz = 4/hypot(4,2.8), 2.8/hypot(4,2.8)
    for left,right,splay,speed in [(0,.14,-.19,.74),(.14,.80,-.055,1.04),(.80,1,.29,.81)]:
        cols, start = ceil((right-left)*60), len(vertices)
        for row in range(72):
            t = row/12-1 if row<=12 else (row-12)*1.82/59
            up, fall = max(0,-t), max(0,t)
            split = smooth((fall-.045)/.285)
            for col in range(cols+1):
                lane = col/cols
                s = left+(right-left)*lane
                width = .96-.62*up+.13*fall
                across = (.71*up*up-.12*fall + (s-.5)*width
                          - (s-(left+right)/2)*width*(.14 if speed>1 else .43)*split
                          + splay*split*(.62+.42*fall))
                lip = .19+.075*sin(6.2*s+.4)+.052*cos(11*s+.8)
                fold = .022*sin(18*s+.6*sin(4*t+s))+.016*cos(29*s-2.8*t)
                out = lip-.69*up+fall*(.99+(speed-.99)*split)+.17*(1-exp(-3*fall))+fold*(.25+.7*split)
                h = .326+.065*up-.48*fall-4.9*fall*fall+.008*sin(9*s-2*t)+.016*(s-.5)
                vertices.append((-4.43+rx*across-rz*out,h,15.57+rz*across+rx*out))
                uv.append((s,t)); lanes.append(lane)
                light = .5+.5*cos(s*88+sin(4*t)+s*8*t)
                color.append((.31+.26*light,.46+.25*light,.45+.28*light))
                a = start+row*(cols+1)+col
                if row<71 and col<cols:
                    faces.append((a,a+cols+1,a+cols+2,a+1))
    surface(collection, 'SpringVeils', vertices, faces, uv, color, lanes)
