"""A fork-tailed mountain swift with separate shoulder pivots for the flock."""
import math
import os
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
source = bpy.data.collections.new('Mountain swift')
bpy.context.scene.collection.children.link(source)


def plumage(name, color):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    node = material.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = material.diffuse_color
    node.inputs['Roughness'].default_value = .82
    return material


feathers = [plumage('Blue-black mantle', (.053,.070,.084)),
            plumage('Smoke-grey belly', (.15,.16,.155)), plumage('Pearl throat', (.44,.43,.375))]


def body():
    sections = [(-.39,.009,.009,.042),(-.32,.039,.021,.04),(-.27,.078,.065,.045),
                (-.18,.097,.084,.026),(0,.104,.085,0),(.19,.074,.063,.003),(.35,.031,.028,.008)]
    vs, fs, slots = [], [], []
    n = 16
    for k, (y, width, height, z) in enumerate(sections):
        for i in range(n):
            a = math.tau*i/n
            vs.append((width*math.cos(a),y,z+height*math.sin(a)))
            if k:
                b=(k-1)*n+i; c=(k-1)*n+(i+1)%n
                fs.append((b,b+n,c+n,c))
                slots.append(2 if k in (2,3) and i>=9 else 1 if i>=8 else 0)
    fs += [tuple(range(n)), tuple(reversed(range((len(sections)-1)*n,len(sections)*n)))]
    slots += [0,0]
    for s in (-1,1):
        start=len(vs)
        vs.extend([(s*x,y,z) for x,y,z in [(0,.25,.01),(.065,.23,.018),(.147,.55,.012),
                                               (.070,.446,-.004),(.020,.382,-.005)]])
        face=tuple(range(start,start+5))
        fs.append(face if s>0 else face[::-1]);slots.append(0)
    return vs, fs, slots


def wing(side):
    # Leading edge and long primaries curl behind the shoulder at the tip.
    sections=[(.0,-.097,.136,.019),(.19,-.164,.145,.050),(.36,-.151,.149,.072),
              (.49,-.094,.166,.089),(.63,-.002,.220,.076),(.77,.126,.268,.054),
              (.90,.272,.312,.027),(.97,.371,.372,.012)]
    vs=[];fs=[];slots=[]
    for i,(x,lead,trail,rise) in enumerate(sections):
        for y,z in [(lead,rise),(lead*.6+trail*.4,rise+.024),(trail,rise-.014),(lead*.5+trail*.5,rise-.021)]:
            vs.append((side*x,y,z))
        if i:
            for j in range(4):
                a=(i-1)*4+j;b=(i-1)*4+(j+1)%4
                face=(a,a+4,b+4,b)
                fs.append(face if side>0 else face[::-1]);slots.append(0 if j<2 else 1)
    return vs, fs, slots


def mesh(name, shape):
    vs,fs,slots=shape
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],fs);data.update()
    data.materials.append(silk)
    colors = data.color_attributes.new(name='Feather', type='BYTE_COLOR', domain='CORNER')
    obj=bpy.data.objects.new(name,data);source.objects.link(obj)
    for p,index in zip(data.polygons,slots):
        p.use_smooth=True
        for corner in p.loop_indices: colors.data[corner].color = feathers[index].diffuse_color
    return obj


silk = plumage('Swift plumage', (1,1,1))
paint = silk.node_tree.nodes.new('ShaderNodeVertexColor')
paint.layer_name = 'Feather'
silk.node_tree.links.new(paint.outputs['Color'], silk.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
mesh('SwiftBody',body())
for sign,name in [(-1,'SwiftLeft'),(1,'SwiftRight')]:
    obj=mesh(name,wing(sign));obj.location.x=sign*.045
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'swift.blend'),compress=True)
out=Path(os.environ.get('LIUYUN_GLTF_STAGING',HERE.parents[1]/'public/world/blender'))
out.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out/'mountain-swift.glb'),export_format='GLB',export_yup=True)
