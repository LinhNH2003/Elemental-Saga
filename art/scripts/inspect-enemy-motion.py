"""Run in Blender's Enemy Runtime Preview scene (including through Blender MCP)."""
import bpy
import json
from pathlib import Path
from mathutils import Vector

scene = bpy.context.scene
checks = []
for root in [o for o in scene.objects if o.name.startswith('Enemy_') and o.type == 'EMPTY']:
    descendants = list(root.children_recursive)
    rig = next(o for o in descendants if o.type == 'ARMATURE')
    meshes = [o for o in descendants if o.type == 'MESH' and not o.hide_get()]
    original_action = rig.animation_data.action
    original_slot = rig.animation_data.action_slot
    for track in rig.animation_data.nla_tracks:
        strip = track.strips[0]
        rig.animation_data.action = strip.action
        rig.animation_data.action_slot = strip.action_slot
        first, last = strip.action.frame_range
        frames = [first, (first + last) / 2, last - 0.01]
        samples = []
        for frame in frames:
            scene.frame_set(int(frame), subframe=frame % 1)
            depsgraph = bpy.context.evaluated_depsgraph_get()
            points = []
            for obj in meshes:
                evaluated = obj.evaluated_get(depsgraph)
                mesh = evaluated.to_mesh()
                points.extend(evaluated.matrix_world @ v.co for v in mesh.vertices)
                evaluated.to_mesh_clear()
            lo = [min(v[k] for v in points) for k in range(3)]
            hi = [max(v[k] for v in points) for k in range(3)]
            feet = {name: round((rig.matrix_world @ rig.pose.bones[name].head).z, 4)
                    for name in ['foot.l', 'foot.r'] if name in rig.pose.bones}
            samples.append({'frame': round(frame, 2), 'min_z': round(lo[2], 4),
                            'height': round(hi[2] - lo[2], 4), 'feet_z': feet})
        checks.append({'role': root.name, 'clip': track.name, 'bones': len(rig.pose.bones), 'samples': samples})
    rig.animation_data.action = original_action
    rig.animation_data.action_slot = original_slot
scene.frame_set(1)
path = Path('D:/game/Elemental-Saga/art/previews/enemy_motion_checks.json')
path.write_text(json.dumps(checks, indent=2), encoding='utf-8')
walk_checks = [c for c in checks if c['clip'] == 'Walk']
print(json.dumps({'clips_checked': len(checks), 'walk_min_z': {c['role']: min(s['min_z'] for s in c['samples']) for c in walk_checks}, 'report': str(path)}))
