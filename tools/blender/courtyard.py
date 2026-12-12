"""Assemble the full linked courtyard and survey cameras in site coordinates."""
from math import atan, cos, pi, radians, sin, tan
from pathlib import Path

import bpy
from mathutils import Vector


HERE = Path(__file__).resolve().parent
OUTPUT = HERE / 'courtyard.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.resolution_x = 1600
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


reference = collection('Site survey | floors, thresholds and timber bearings')
assemblies = collection('Modelled architecture and furniture')
cameras = collection('Visitor viewpoints')


def world(x, height, z):
    return Vector((x, -z, height))


def finish(name, rgba):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgba, 1.0)
    return material


stone = finish('Survey | pale stone', (.58, .55, .48))
wood = finish('Survey | timber', (.27, .16, .10))
plaster = finish('Survey | plaster', (.67, .64, .55))
water = finish('Survey | water level', (.14, .31, .28))


def place_reference(obj, name, material):
    obj.name = name
    obj.data.materials.append(material)
    for current in list(obj.users_collection):
        current.objects.unlink(obj)
    reference.objects.link(obj)
    return obj


def slab(name, x0, x1, z0, z1, bottom, top, material=stone):
    center = world((x0 + x1) / 2, (top + bottom) / 2, (z0 + z1) / 2)
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.dimensions = (x1 - x0, z1 - z0, top - bottom)
    return place_reference(obj, name, material)


def post(x, z, radius, bottom, top):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=top-bottom,
                                        location=world(x, (top+bottom)/2, z))
    place_reference(bpy.context.object, 'Column at bearing', wood)


def link_assemblies(file, placements):
    with bpy.data.libraries.load(str(HERE / file), link=True) as (source, chosen):
        missing = placements.keys() - set(source.collections)
        if missing:
            raise ValueError(f'Missing collections in {file}: {missing}')
        chosen.collections = list(placements)
    for group in chosen.collections:
        location, yaw = placements[group.name]
        obj = bpy.data.objects.new(group.name, None)
        assemblies.objects.link(obj)
        obj.instance_type = 'COLLECTION'
        obj.instance_collection = group
        obj.location = location
        obj.rotation_euler.z = yaw
        obj.empty_display_size = .15


# As in hall-terrace.ts and water-court.ts; site blocks are dimension references.
slab('Central court to the steps', -7.20, 7.20, -6.52, 2.64, -.15, .30)
slab('Court south of pool', -6.27, 6.27, 6.87, 13.17, -.15, .30)
for side in (-1, 1):
    lo, hi = sorted((side*2.26, side*7.20))
    slab('Side of the lotus pool', lo, hi, 2.64, 6.87, -.15, .30)
    lo, hi = sorted((side*7.20, side*15.02))
    slab('Gallery floor', lo, hi, -8.10, 3.43, -.15, .30, wood)
    for x in (7.20, 10.10):
        for z in (-5.73, -4.22, .52):
            post(x*side, z, .11, .30, 2.915 if x == 7.20 else 3.12)
slab('Pool waterline', -2.26, 2.26, 2.64, 6.87, .16, .257, water)
slab('North portico terrace', -6.48, 6.48, -12.73, -6.52, .30, .94)
for step in range(1, 4):
    front = -6.52 + (4-step)*.36
    slab('Central stone tread', -2.28, 2.28, front-.36, front, .30, .30+step*.16)
for x in (-6.03, -3.20, 3.20, 6.03):
    for z in (-8.34, -12.38):
        post(x, z, .17, .94, 5.51)
for z in (-8.34-.48, -12.38+.48):
    slab('Recessed inner binding plate', -6.15, 6.15, z-.11, z+.11, 5.695, 5.965, wood)
slab('Clerestory mass', -5.07, 5.07, -11.90, -9.10, 7.74, 8.76, wood)
slab('North wall', -6.1, 6.1, -12.60, -12.45, .94, 4.82, plaster)
for x in (-2.10, 2.10):
    for z in (12.79, 13.65):
        post(x, z, .29, .30, 4.10)
slab('Gate lintel', -2.60, 2.60, 12.60, 13.84, 4.01, 4.35, wood)

slab('East tea terrace', 8.85, 12.76, 6.76, 10.82, -.08, .30)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=2.58, depth=.135,
                                    location=world(-10.67, .3675, 6.02))
place_reference(bpy.context.object, 'West chess terrace', stone)

origin = (Vector((0, 0, 0)), 0)
link_assemblies('hall-roofs.blend', {name: origin for name in (
    'North Hall - Lower Eaves', 'North Hall - Upper Roof', 'West Archive - Eaves', 'East Studio - Eaves')})
yaw = -1.33
dx, dz = 1.23, -.53
tea_x = 10.14 + dx*cos(yaw) + dz*sin(yaw)
tea_z = 8.86 - dx*sin(yaw) + dz*cos(yaw)
link_assemblies('craft.blend', {
    'craft-settle': (world(10.14, .30, 8.86), yaw),
    'craft-tea': (world(tea_x, .30, tea_z), 0),
    'craft-go': (world(-10.90, .434, 6.13), 0),
})
link_assemblies('architecture.blend', {'Court architecture':origin})
link_assemblies('scholars-rooms.blend', {'Scholar rooms':origin})
link_assemblies('garden.blend', {'Garden landscape':origin, 'Garden pond planting':origin})
link_assemblies('fabric.blend', {'Court fabric':origin, 'Court water':origin})
link_assemblies('swift.blend', {'Mountain swift':(world(-18,13.8,-32),-.56)})
reference.hide_render = True
reference.hide_viewport = True


def camera(name, eye, target, vertical_fov=67, above=False):
    data = bpy.data.cameras.new(name)
    obj = bpy.data.objects.new(name, data)
    cameras.objects.link(obj)
    obj.location = world(*eye)
    obj.rotation_euler = (world(*target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    data.sensor_fit = 'HORIZONTAL'
    data.angle = 2*atan(tan(radians(vertical_fov)/2) * 16/9)
    data.clip_start = .055
    data.display_size = .32
    if above:
        data.type = 'ORTHO'
        data.ortho_scale = 48
    return obj


scene.camera = camera('Inside the gate | standing', (0, 1.98, 11.76), (0, 3.90, -9.50))
camera('Pool west bank | walking', (-3.45, 1.98, 6.87), (-1, 3.25, -8.34))
camera('Pool east bank | walking', (3.45, 1.98, 6.87), (1, 3.25, -8.34))
camera('Under the lower eave | standing', (-5.00, 2.62, -6.83), (-6.03, 5.82, -8.34))
camera('East tea table | approaching', (11.69, 1.98, 9.72), (tea_x, .91, tea_z))
camera('West chess table | approaching', (-9.30, 2.11, 5.25), (-10.90, 1.04, 6.13))
camera('South bridge | arriving', (0,1.98,23), (0,3,11), 63)
camera('West archive | borrowing', (-8.0,1.98,-.45), (-8.76,1.42,-3.77), 73)
camera('East workbench | at the instruments', (6.7,1.98,-1.65), (8.35,1.61,-1.72), 64)
camera('Moon screen | at the desk', (0,2.62,-8.6), (0,2.4,-11.95), 68)
camera('East footbridge | approaching the ring', (17.9,1.98,5), (26,1.61,5), 64)
camera('Court plan', (0, 45, .001), (0, .30, 0), above=True)

# A direction-only cyclorama keeps the distant mountain painting at infinity in the native scene.
world_light = bpy.data.worlds.new('Mountain daylight')
scene.world = world_light
world_light.use_nodes = True
nodes = world_light.node_tree.nodes
wire = world_light.node_tree.links.new
direction = nodes.new('ShaderNodeTexCoord')
axes = nodes.new('ShaderNodeSeparateXYZ')
wire(direction.outputs['Generated'], axes.inputs[0])


def operation(op, left, right=None):
    node = nodes.new('ShaderNodeMath')
    node.operation = op
    for index, value in enumerate([left, right]):
        if value is None:
            continue
        if isinstance(value, (float, int)):
            node.inputs[index].default_value = value
        else:
            wire(value, node.inputs[index])
    return node.outputs[0]


azimuth = operation('ARCTAN2', axes.outputs['X'], axes.outputs['Y'])
offset = operation('ADD', operation('DIVIDE', azimuth, 2*pi), .695)
longitude = operation('PINGPONG', operation('MULTIPLY', offset, 2), 1)
height = axes.outputs['Z']
horizontal = operation('SQRT', operation('MAXIMUM', .0001, operation('SUBTRACT', 1, operation('MULTIPLY', height, height))))
elevation = operation('DIVIDE', height, horizontal)
latitude = operation('ADD', .37, operation('MULTIPLY', elevation, 3/pi))
uv = nodes.new('ShaderNodeCombineXYZ')
wire(longitude, uv.inputs['X']); wire(latitude, uv.inputs['Y'])
matte = nodes.new('ShaderNodeTexImage')
matte.image = bpy.data.images.load(str(HERE.parents[1]/'public/world/immortal-mountains-panorama.webp'))
matte.image.pack()
matte.extension = 'EXTEND'
wire(uv.outputs[0], matte.inputs['Vector'])
background = nodes.get('Background')
wire(matte.outputs['Color'], background.inputs['Color'])
background.inputs['Strength'].default_value = .85

sun = bpy.data.lights.new('Afternoon sun over the southwest bridge', 'SUN')
sun.energy = 3.0
sun.angle = radians(5)
sun.color = (1.0,.91,.77)
fixture = bpy.data.objects.new(sun.name, sun)
scene.collection.objects.link(fixture)
fixture.rotation_euler = Vector((.52,.64,-.81)).to_track_quat('-Z','Y').to_euler()
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.view_settings.view_transform = 'AgX'
scene.display.shading.color_type = 'MATERIAL'
scene.display.shading.light = 'STUDIO'
scene.display.shading.show_shadows = True
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.shading.type = 'MATERIAL'
        area.spaces.active.shading.use_scene_world = True
        area.spaces.active.shading.use_scene_lights = True
        area.spaces.active.shading.color_type = 'MATERIAL'
        area.spaces.active.overlay.show_overlays = False
scene['Site survey'] = 'Linked architectural, landscape and furnishing studies. Enable Site survey to inspect measured walkway envelopes.'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=True)
bpy.ops.file.make_paths_relative()
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True)
