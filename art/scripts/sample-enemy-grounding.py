"""Sample the raw runtime preview in Blender; bake only foot penetration, not airborne poses."""
import bpy
import json
import math
from pathlib import Path

scene = bpy.context.scene
result = {}
for root in [o for o in scene.objects if o.name.startswith('Enemy_') and o.type == 'EMPTY']:
    rig = next(o for o in root.children_recursive if o.type == 'ARMATURE')
    legs = [o for o in root.children_recursive if o.type == 'MESH' and ('Leg' in o.name or '_Left' in o.name)]
    action, slot = rig.animation_data.action, rig.animation_data.action_slot
    def foot_min(frame):
        scene.frame_set(int(frame), subframe=frame % 1)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        heights = []
        for obj in legs:
            evaluated = obj.evaluated_get(depsgraph)
            mesh = evaluated.to_mesh()
            heights.append(min((evaluated.matrix_world @ v.co).z for v in mesh.vertices))
            evaluated.to_mesh_clear()
        return min(heights)
    idle = next(t.strips[0] for t in rig.animation_data.nla_tracks if t.name == 'Idle')
    rig.animation_data.action = idle.action
    rig.animation_data.action_slot = idle.action_slot
    reference = foot_min(idle.action.frame_range[0])
    clips = {}
    for track in rig.animation_data.nla_tracks:
        if track.name == 'Death':
            continue
        strip = track.strips[0]
        rig.animation_data.action = strip.action
        rig.animation_data.action_slot = strip.action_slot
        first, last = strip.action.frame_range
        frames = sorted(set([first, last] + [float(f) for f in range(math.ceil(first), math.floor(last) + 1)]))
        clips[track.name] = [[round((f-first)/scene.render.fps, 6), round(max(0, (reference-foot_min(f))/root.scale.z), 6)] for f in frames]
    result[root.name.removeprefix('Enemy_')] = clips
    rig.animation_data.action, rig.animation_data.action_slot = action, slot
scene.frame_set(1)
path = Path('D:/game/Elemental-Saga/art/enemy-grounding.json')
path.write_text(json.dumps(result, separators=(',', ':')), encoding='utf-8')
print(json.dumps({'roles': len(result), 'max_correction_native_m': {r: max(p[1] for c in clips.values() for p in c) for r, clips in result.items()}}))
