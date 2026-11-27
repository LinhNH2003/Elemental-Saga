"""Run through Blender MCP. Creates an isolated review scene; preserves existing scenes."""
import bpy
import math
from mathutils import Vector

scene = bpy.data.scenes.new('Enemy Assets Final')
bpy.context.window.scene = scene
scene.render.fps = 30
scene.frame_start, scene.frame_end = 1, 60
roles = [('swarmer', 1.65), ('ranged', 2.05), ('brute', 2.65), ('warden', 2.85), ('shielder', 2.1), ('trapper', 1.85), ('bomber', 1.8)]
for i, (role, height) in enumerate(roles):
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=f'D:/game/Elemental-Saga/public/assets/models/enemy_{role}.glb')
    imported = set(scene.objects) - before
    root = bpy.data.objects.new('Enemy_' + role, None)
    scene.collection.objects.link(root)
    for obj in imported:
        if obj.parent is None:
            obj.parent = root
    scene.frame_set(1)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    points = []
    for obj in imported:
        if obj.type != 'MESH' or obj.hide_get():
            continue
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        points.extend(evaluated.matrix_world @ v.co for v in mesh.vertices)
        evaluated.to_mesh_clear()
    lo = Vector([min(v[k] for v in points) for k in range(3)])
    hi = Vector([max(v[k] for v in points) for k in range(3)])
    scale = height / (hi.z - lo.z)
    root.scale = (scale,) * 3
    x = (i - 3) * 3.1
    root.location = (x - (lo.x + hi.x) * scale / 2, -(lo.y + hi.y) * scale / 2, -lo.z * scale)

def material(name, color, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = 0.5
    return mat

ground = material('EnemyPreview_Ground', (0.025, 0.038, 0.065))
gold = material('EnemyPreview_Gold', (0.48, 0.29, 0.085), 0.7)
bpy.ops.mesh.primitive_plane_add(size=200)
bpy.context.object.location.z = -0.07
bpy.context.object.data.materials.append(ground)
for i, (role, _) in enumerate(roles):
    x = (i - 3) * 3.1
    bpy.ops.mesh.primitive_torus_add(major_radius=1.18, minor_radius=0.025, major_segments=48, minor_segments=8, location=(x, 0, -0.035))
    bpy.context.object.data.materials.append(gold)
    data = bpy.data.curves.new('Label_' + role, 'FONT')
    data.body, data.align_x, data.size = role.upper(), 'CENTER', 0.22
    obj = bpy.data.objects.new('Label_' + role, data)
    scene.collection.objects.link(obj)
    obj.location = (x, -1.52, 0.03)
    obj.rotation_euler.x = math.radians(65)
    data.materials.append(gold)

world = bpy.data.worlds.new('EnemyPreview_World')
scene.world = world
world.use_nodes = True
background = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
background.inputs['Color'].default_value = (0.12, 0.17, 0.27, 1)
background.inputs['Strength'].default_value = 0.4
for name, pos, energy, size, color in [
    ('Key', (-5, -8, 10), 2400, 10, (1, 0.87, 0.72)),
    ('Fill', (6, -2, 8), 1900, 9, (0.55, 0.75, 1)),
    ('Rim', (0, 5, 7), 2600, 12, (0.5, 0.8, 1)),
]:
    data = bpy.data.lights.new('EnemyPreview_' + name, 'AREA')
    data.energy, data.shape, data.size, data.color = energy, 'DISK', size, color
    obj = bpy.data.objects.new(data.name, data)
    scene.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (Vector((0, 0, 1)) - obj.location).to_track_quat('-Z', 'Y').to_euler()
data = bpy.data.cameras.new('EnemyPreview_Camera')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
camera.location = (0, -22, 10)
camera.rotation_euler = (Vector((0, 0, 1.1)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
data.type, data.ortho_scale = 'ORTHO', 22.5
scene.camera = camera
scene.render.resolution_x, scene.render.resolution_y = 1600, 600
scene.render.resolution_percentage = 100
scene.render.filepath = 'D:/game/Elemental-Saga/art/previews/enemy_lineup.png'
scene.render.image_settings.file_format = 'PNG'
scene.frame_set(1)
print('Prepared final enemy preview with seven independent skeletal rigs')
