"""Re-survey the masonry with -- --survey file.glb, or export the edited fabric.blend."""
import argparse
import os
from pathlib import Path
import sys

import bpy
import bmesh

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from water_study import build_water
from export_edited import export_fabric
source = HERE/'fabric.blend'
parser = argparse.ArgumentParser()
parser.add_argument('--survey', type=Path)
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])

SURFACES = {
    '留云阁': 'cloudrest-cedar-tablet.webp',
    '摘星留云': 'star-hall-nameboard.webp',
    'Mineral-pigment crane painting': 'cloud-crane-frieze.webp',
    'Oiled, quarter-sawn veranda timber': 'oiled-elm.webp',
    'Light timber floors and window reveals': 'oiled-elm.webp',
    'Quiet walnut structural joinery': 'oiled-elm.webp',
    'Turned and oiled jujube wood': 'oiled-elm.webp',
    'mountain-surface-wood': 'oiled-elm.webp',
    'mountain-surface-paleWood': 'oiled-elm.webp',
    'mountain-surface-limestone': 'honed-limestone.webp',
    'mountain-surface-stone': 'court-stone.webp',
    'Honed warm mountain limestone': 'honed-limestone.webp',
    'Weathered celadon-grey lantern stone': 'court-stone.webp',
    'mountain-surface-ground': 'pine-bed-soil.webp',
    'Warm white lime plaster': 'limewash-color.webp',
    'Pale courtyard limestone': 'honed-limestone.webp',
    'Quiet green-grey forecourt side courses': 'honed-limestone.webp',
    'Oiled amber cedar': 'lacquer-grain.webp',
    'Cinnabar stained cedar': 'lacquer-grain.webp',
    'Chisel-cut cedar posts': 'lacquer-grain.webp',
    'Blue-black glazed ridge clay': 'fired-tile-grain.webp',
}


def material_study():
    assets = HERE.parents[1] / 'public/world'
    for mat in bpy.data.materials:
        image_name = SURFACES.get(mat.name.split('.')[0])
        if not image_name or not mat.use_nodes:
            continue
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
        image = tree.nodes.new('ShaderNodeTexImage')
        image.image = bpy.data.images.load(str(assets / image_name), check_existing=True)
        image.image.pack()
        tint = tree.nodes.new('ShaderNodeMixRGB')
        tint.blend_type = 'MULTIPLY'
        tint.inputs[0].default_value = 1
        tint.inputs[1].default_value = shader.inputs['Base Color'].default_value
        if mat.name.startswith('Quiet walnut'):
            tint.inputs[1].default_value = (.30,.22,.15,1)
        tree.links.new(image.outputs['Color'], tint.inputs[2])
        tree.links.new(tint.outputs['Color'], shader.inputs['Base Color'])
        if mat.name == 'Chisel-cut cedar posts':
            ink = tree.nodes.new('ShaderNodeTexImage')
            ink.image = bpy.data.images.load(str(assets / 'gate-stroke-light.webp'), check_existing=True)
            ink.image.pack()
            uv = tree.nodes.new('ShaderNodeUVMap')
            uv.uv_map = 'UVMap.001'
            tree.links.new(uv.outputs['UV'], ink.inputs['Vector'])
            tree.links.new(ink.outputs['Color'], shader.inputs['Emission Color'])
            shader.inputs['Emission Strength'].default_value = .24


def dress(course):
    """Ease the exposed arrises of square-cut frames while keeping the tongue and groove intact."""
    data = course.data
    members = course.get('members', '')
    is_sawn = any(word in members.lower() for word in ('lintel','jamb','sill','stile','dado','framing','plaster'))
    if not is_sawn or len(data.polygons)>9000 or data.color_attributes or len(data.uv_layers)>1:
        return
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00005)
    bm.to_mesh(data); bm.free()
    mod = course.modifiers.new('Hand-planed edge', 'BEVEL')
    mod.width=.0025; mod.segments=1; mod.limit_method='ANGLE'; mod.angle_limit=.74
    mod.harden_normals=True
    norm=course.modifiers.new('Broad timber faces','WEIGHTED_NORMAL')
    norm.keep_sharp=True


if args.survey:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.survey.resolve()),merge_vertices=True)
    collection=bpy.data.collections.new('Court fabric')
    bpy.context.scene.collection.children.link(collection)
    trades = {}
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH' or not obj.name.startswith('Course_'): continue
        obj['courseKey'] = obj.name
        finish = obj.data.materials[0].name.split('.')[0]
        label = (obj.get('members') or finish).split(',')[0]
        obj.name = label if label == finish else f'{label} | {finish}'
        if finish not in trades:
            trades[finish] = bpy.data.collections.new(finish)
            collection.children.link(trades[finish])
        for parent in list(obj.users_collection):
            parent.objects.unlink(obj)
        trades[finish].objects.link(obj)
        dress(obj)
    if not collection.all_objects: raise ValueError('No measured site members in the survey')
    material_study()
    water = bpy.data.collections.new('Court water')
    bpy.context.scene.collection.children.link(water)
    build_water(water)
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
else:
    bpy.ops.wm.open_mainfile(filepath=str(source))

folder=Path(os.environ.get('LIUYUN_GLTF_STAGING', HERE.parents[1]/'public/world/blender'))
folder.mkdir(parents=True,exist_ok=True)
export_fabric(folder/'court-fabric.glb')
