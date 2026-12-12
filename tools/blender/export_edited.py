"""Deliver the meshes from saved Blender project files. All preparation is in memory."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from craft_mesh import export_set


def glb(path, *, apply_modifiers=True, **settings):
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True,
                              export_animations=False, export_cameras=False, export_lights=False,
                              export_apply=apply_modifiers, **settings)


def export_rooms(path, collection, parents):
    """Bake fittings within their named pivots; the page controls the resulting assemblies."""
    swatch = bpy.data.images['Paper coordinate swatch']
    for mat in bpy.data.materials:
        mounted = mat.node_tree.nodes.get('Mounted leaf') if mat.use_nodes else None
        if mounted is not None:
            mounted.image = swatch
    # A hand-added child may be parented to another carving. Bake it beside that
    # carving under the same semantic pivot before the original mesh is removed.
    for child in collection.all_objects:
        ancestor = child.parent
        if ancestor is not None and ancestor.type == 'MESH':
            placement = child.matrix_world.copy()
            while ancestor and ancestor.type == 'MESH':
                ancestor = ancestor.parent
            child.parent = ancestor
            child.matrix_world = placement
    bpy.context.view_layer.update()
    # Fold the stationary grille panels into their respective switchable lantern.
    lamp_names = {'PoolLampWest', 'PoolLampEast', 'PoolLampNW', 'PoolLampNE'}
    for panel in [p for p in parents if p.parent and p.parent.name in lamp_names]:
        base = panel.parent
        for child in list(panel.children):
            relative = base.matrix_world.inverted() @ child.matrix_world
            child.parent = base
            child.matrix_basis = relative
        parents.remove(panel)
        bpy.data.objects.remove(panel, do_unlink=True)
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    for parent in parents:
        members = [obj for obj in parent.children if obj.type == 'MESH']
        if not members:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        copies = []
        for obj in members:
            data = bpy.data.meshes.new_from_object(obj.evaluated_get(graph), depsgraph=graph)
            data.transform(parent.matrix_world.inverted() @ obj.matrix_world)
            clone = bpy.data.objects.new('Baked delivery', data)
            collection.objects.link(clone)
            clone.select_set(True)
            copies.append(clone)
        bpy.context.view_layer.objects.active = copies[0]
        bpy.ops.object.join()
        merged = bpy.context.view_layer.objects.active
        merged.name = parent.name + 'Carving'
        merged.parent = parent
        for obj in members:
            bpy.data.objects.remove(obj, do_unlink=True)
    glb(path, apply_modifiers=False)  # The copies above already include their modifiers.


def export_fabric(path):
    # The webpage shares maps across courses and registers the animated inscription in UV1.
    for obj in bpy.context.scene.objects:
        if obj.type == 'MESH' and obj.get('courseKey'):
            obj.name = obj['courseKey']
    for mat in bpy.data.materials:
        if mat.use_nodes:
            for node in list(mat.node_tree.nodes):
                if node.type in {'TEX_IMAGE', 'MIX_RGB'}:
                    mat.node_tree.nodes.remove(node)
    glb(path, export_all_vertex_colors=True)


def export_garden_collection(group, path):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in group.all_objects:
        obj.select_set(True)
    glb(path, use_selection=True, export_vertex_color='NAME', export_vertex_color_name='COLOR_0',
        export_extras=False, export_image_format='WEBP', export_image_quality=89)


LOTUS_SPECIMENS = ('Lotus_Dish_1', 'Lotus_Dish_2', 'Lotus_Dish_3', 'Lotus_Blossom',
                   'Lotus_Bud', 'Lotus_Receptacle', 'Lotus_Scroll', 'Lotus_Stem')


def lotus_studio_offset(index):
    return Vector((23 + 2.8*(index % 4), -18 - 2.8*(index // 4), .40))


def export_saved(source_dir, target):
    def open_asset(name):
        bpy.ops.wm.open_mainfile(filepath=str(source_dir / (name + '.blend')), load_ui=False, use_scripts=False)
        if bpy.context.object and bpy.context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
        bpy.context.view_layer.update()

    open_asset('hall-roofs')
    glb(target / 'hall-roofs.glb')

    open_asset('craft')
    for name in ('craft-settle', 'craft-tea', 'craft-go'):
        group = bpy.data.collections[name]
        # In the editing studio each assembly is displayed at its collection-instance offset.
        members = set(group.all_objects)
        for obj in group.all_objects:
            if obj.parent is None:
                obj.location -= group.instance_offset
            elif obj.parent not in members:
                placement = obj.matrix_world.copy()
                placement.translation -= group.instance_offset
                obj.matrix_world = placement
        bpy.context.view_layer.update()
        parts = [obj for obj in group.all_objects if obj.type in {'MESH', 'CURVE', 'SURFACE', 'FONT'}]
        export_set(parts, target / (name + '.glb'))

    open_asset('architecture')
    glb(target / 'architecture.glb', export_image_format='WEBP', export_image_quality=92)

    open_asset('scholars-rooms')
    rooms = bpy.data.collections['Scholar rooms']
    export_rooms(target / 'scholars-rooms.glb', rooms, [o for o in rooms.all_objects if o.type == 'EMPTY'])

    open_asset('garden')
    export_garden_collection(bpy.data.collections['Garden landscape'], target / 'garden-landscape.glb')
    specimens = bpy.data.collections['Garden lotus specimens']
    for index, name in enumerate(LOTUS_SPECIMENS):
        specimens.objects[name].location -= lotus_studio_offset(index)
    bpy.context.view_layer.update()
    export_garden_collection(specimens, target / 'garden-lotus.glb')

    open_asset('swift')
    glb(target / 'mountain-swift.glb')
    open_asset('fabric')
    export_fabric(target / 'court-fabric.glb')


if __name__ == '__main__':
    source, output = sys.argv[sys.argv.index('--')+1:]
    export_saved(Path(source), Path(output))
