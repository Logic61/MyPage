"""Mesh and surface tools for the Cloudrest pavilion furniture. Units are metres."""
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


def texture(name, rgb, kind):
    # Tile a small signal so long oak fibres, rush weave and cut stone survive glTF.
    size = 256
    y, x = np.mgrid[0:size, 0:size] / size
    rng = np.random.default_rng(73)
    def noise(nx, ny):
        seed = rng.uniform(-1, 1, (ny, nx))
        u, v = x * nx, y * ny
        i, j = u.astype(int), v.astype(int)
        s, t = u % 1, v % 1
        s, t = s*s*(3-2*s), t*t*(3-2*t)
        return ((1-t)*((1-s)*seed[j, i]+s*seed[j, (i+1)%nx])
                +t*((1-s)*seed[(j+1)%ny, i]+s*seed[(j+1)%ny, (i+1)%nx]))
    if kind == 'wood':
        phase = 2*math.pi*(17*y + .68*np.sin(2*math.pi*x)*np.sin(2*math.pi*y) + .39*noise(3, 7))
        rings = np.maximum(0, np.sin(phase))**6
        variation = .19*noise(3, 20)+.07*noise(7, 64)-.17*rings-.11*np.maximum(0,noise(19, 103))**4
    elif kind == 'rush':
        a, b = x*16, y*16
        warp = (np.floor(a) + np.floor(b)).astype(int)%2 == 0
        height = np.where(warp, np.sin(math.pi*(a%1)), np.sin(math.pi*(b%1)))
        variation = .23*(height-.5)+.045*noise(18, 18)+.02*noise(67, 67)
    else:
        variation = .10*noise(4, 4)+.06*noise(13, 13)+.04*noise(32, 32)+.055*rng.normal(size=x.shape)
    pixels = np.empty((size,size,4), dtype=np.float32)
    pixels[:,:,:3] = np.clip(np.array(rgb)[None,None,:]/255*(1+variation[:,:,None]), 0, 1)
    pixels[:,:,3] = 1
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    return img


def material(name, rgb, rough, *, metal=0, texture_kind=None):
    m = bpy.data.materials.new(name)
    color = tuple(((n/255+.055)/1.055)**2.4 if n>10 else n/255/12.92 for n in rgb)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if texture_kind:
        sampler = m.node_tree.nodes.new('ShaderNodeTexImage')
        sampler.image = texture(name, rgb, texture_kind)
        m.node_tree.links.new(sampler.outputs['Color'], shader.inputs['Base Color'])
    return m


def mesh(name, vertices, faces, mat, *, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    for p in data.polygons:
        p.use_smooth = smooth
    return obj


def bevel(obj, radius, segments=3):
    if radius:
        b = obj.modifiers.new('Eased arrises', 'BEVEL')
        b.width, b.segments, b.limit_method = radius, segments, 'ANGLE'
        b.harden_normals = True
        wn = obj.modifiers.new('Face-weighted joinery normals', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
    return obj


def block(name, pos, dim, mat, rad=.005):
    x,y,z = [v*.5 for v in dim]
    vs = [(sx*x,sy*y,sz*z) for sz in [-1,1] for sy in [-1,1] for sx in [-1,1]]
    faces = [(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),(2,0,4,6),(1,3,7,5)]
    obj = mesh(name, vs, faces, mat)
    obj.location = pos
    return bevel(obj, rad)


def turned(name, pos, profile, mat, n=40, flutes=None, smooth=True):
    vs, fs = [], []
    for j,(r,h) in enumerate(profile):
        if r == 0:
            # Single vertex per pole, no degenerate triangles.
            vs.append((0,0,h))
            ring = [len(vs)-1]*n
        else:
            ring = []
            for i in range(n):
                a = math.tau*i/n
                radius = r + (flutes(a,h) if flutes else 0)
                ring.append(len(vs))
                vs.append((radius*math.cos(a), radius*math.sin(a), h))
        if j:
            for i in range(n):
                op = (i+1)%n
                face = tuple(dict.fromkeys([previous[i],previous[op],ring[op],ring[i]]))
                if len(face)>2: fs.append(face)
        previous = ring
    o = mesh(name, vs, fs, mat, smooth=smooth)
    o.location=pos
    return o


def pipe(name, points, r, mat, sides=8, steps=4):
    """Swept tapered tube with a tangent-matched ring and rounded path through knots."""
    pts = [Vector(p) for p in points]
    radii = [r]*len(pts) if isinstance(r,(int,float)) else r
    samples, widths = [], []
    for i in range(len(pts)-1):
        a,b,c,d = pts[max(i-1,0)], pts[i], pts[i+1], pts[min(i+2,len(pts)-1)]
        for j in range(steps):
            t=j/steps
            samples.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
            widths.append(radii[i]*(1-t)+radii[i+1]*t)
    samples.append(pts[-1]); widths.append(radii[-1])
    verts, faces = [], []
    for j,p in enumerate(samples):
        tang = (samples[min(j+1,len(samples)-1)]-samples[max(0,j-1)]).normalized()
        if not j: u = tang.orthogonal().normalized()
        else: u=(u-tang*tang.dot(u)).normalized()
        v=tang.cross(u)
        for k in range(sides):
            a=math.tau*k/sides
            verts.append(tuple(p+widths[j]*(u*math.cos(a)+v*math.sin(a))))
        if j:
            for k in range(sides):
                p0=(j-1)*sides+k; p1=(j-1)*sides+(k+1)%sides
                faces.append((p0,p1,p1+sides,p0+sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range(len(verts)-sides,len(verts))))
    return mesh(name,verts,faces,mat,smooth=True)


def apron(name, points, depth, mat, *, pos=(0,0,0), angle=0, rad=.004):
    """Continuous pierced-outline board. Outline is clockwise in the front elevation."""
    vs = [(x,y,z) for y in [-depth/2,depth/2] for x,z in points]
    n=len(points)
    fs=[tuple(reversed(range(n))),tuple(range(n,n*2))]
    fs.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    obj=mesh(name,vs,fs,mat)
    import bmesh
    bm=bmesh.new(); bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(obj.data);bm.free()
    obj.location=pos;obj.rotation_euler.z=angle
    return bevel(obj,rad)


def unwrap(obj, scale):
    """Planar UVs with grain following the dominant member axis on every face."""
    data=obj.data
    uvs=data.uv_layers.new(name='Cut grain')
    bbox=[max(v.co[i] for v in data.vertices)-min(v.co[i] for v in data.vertices) for i in range(3)]
    for face in data.polygons:
        normal_axis=max(range(3), key=lambda i:abs(face.normal[i]))
        u,v=sorted((i for i in range(3) if i!=normal_axis), key=lambda i:bbox[i], reverse=True)
        for k in face.loop_indices:
            co=data.vertices[data.loops[k].vertex_index].co
            uvs.data[k].uv=(co[u]/scale,co[v]/scale)


def export_set(objects, out):
    """Bake the modifiers on export copies and join by finish for browser rendering."""
    copies=[]
    dg=bpy.context.evaluated_depsgraph_get()
    for original in objects:
        evaluated=original.evaluated_get(dg)
        data=bpy.data.meshes.new_from_object(evaluated,depsgraph=dg)
        o=bpy.data.objects.new(original.name+' delivery',data)
        bpy.context.collection.objects.link(o)
        data.transform(original.matrix_world)
        copies.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in copies:o.select_set(True)
    bpy.context.view_layer.objects.active=copies[0]
    bpy.ops.object.join()
    batch=bpy.context.view_layer.objects.active
    batch.name=Path(out).stem
    bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,
                             export_yup=True,export_animations=False,export_extras=False)
    bpy.data.objects.remove(batch,do_unlink=True)
