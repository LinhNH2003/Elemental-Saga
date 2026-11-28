"""Run through Blender MCP after node art/scripts/build-boss-assets.mjs."""
import bpy, json, os, tempfile, math
from mathutils import Vector, Matrix

ROOT = 'D:/game/Elemental-Saga'
RAW = os.path.join(tempfile.gettempdir(), 'elemental-saga-boss-build')
catalog = json.load(open(os.path.join(RAW, 'catalog.json')))
palette = {'earth':(.85,.44,.10), 'nature':(.12,.8,.32), 'fire':(1,.18,.025), 'water':(.05,.48,1), 'ice':(.3,.85,1), 'lightning':(.66,.28,1), 'wind':(.1,.85,.66), 'light':(1,.78,.25), 'dark':(.57,.12,.85)}
report = []
for old in list(bpy.data.scenes):
    if old.name.startswith('Upgrade_boss_'): bpy.data.scenes.remove(old)
for index, definition in enumerate(catalog):
    scene = bpy.data.scenes.new('Upgrade_' + definition['id'])
    bpy.context.window.scene = scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, definition['id']+'.glb'))
    original = list(scene.objects)
    rigs = [o for o in original if o.type == 'ARMATURE']
    for rig in rigs:
        ad = rig.animation_data
        if ad:
            for track in ad.nla_tracks: track.mute = True
            idle = next((t.strips[0] for t in ad.nla_tracks if t.name == 'Idle'), None)
            if idle:
                ad.action = idle.action
                ad.action_slot = idle.action_slot
    scene.frame_set(1); scene.frame_set(0)
    bpy.context.view_layer.update()
    def bounds():
        dg = bpy.context.evaluated_depsgraph_get()
        pts = [o.matrix_world @ Vector(c) for obj in original if obj.type=='MESH' for o in [obj.evaluated_get(dg)] for c in o.bound_box]
        return Vector(tuple(min(p[i] for p in pts) for i in range(3))), Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    low, high = bounds()
    scale = definition['height'] / (high.z-low.z)
    anchor = bpy.data.objects.new(definition['id'], None)
    scene.collection.objects.link(anchor)
    for o in original:
        if o.parent is None: o.parent = anchor
    anchor.scale = (scale,)*3
    anchor.location = (-(low.x+high.x)*scale/2, -(low.y+high.y)*scale/2, -low.z*scale + (.22 if definition['floating'] else 0))
    anchor['asset_key'] = definition['id']
    color = palette[definition['element']]
    # Keep the source silhouettes and palette textures; recolor flat Quaternius materials.
    for obj in original:
        if obj.type != 'MESH': continue
        for mat in obj.data.materials:
            if not mat or not mat.use_nodes: continue
            p = next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if p and 'bosses/' in definition['source']:
                if 'Main' in mat.name: p.inputs['Base Color'].default_value = tuple(c*.42 for c in color)+(1,)
                elif 'Secondary' in mat.name: p.inputs['Base Color'].default_value = tuple(min(1,c*.7+.2) for c in color)+(1,)
                p.inputs['Roughness'].default_value = .48
    glow = bpy.data.materials.new(definition['id']+'_Element')
    glow.use_nodes = True
    p = next(n for n in glow.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color,1)
    p.inputs['Emission Color'].default_value = (*color,1)
    p.inputs['Emission Strength'].default_value = .7
    p.inputs['Metallic'].default_value = .38
    p.inputs['Roughness'].default_value = .26
    bpy.context.view_layer.update()
    # Faceted elemental crest follows the actual head bone through attacks and death.
    rig = rigs[0]
    bone = next((b for b in rig.pose.bones if b.name.lower() in ('head','head_main','headmain')),None)
    if bone is None: bone = max(rig.pose.bones, key=lambda b:(rig.matrix_world@b.head).z)
    center = rig.matrix_world @ bone.head
    _, bodytop = bounds()
    center.z = bodytop.z - .08
    for k in range(3):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=center+Vector(((k-1)*.21,0,.30+(.14 if k==1 else 0))))
        gem=bpy.context.object;gem.name=definition['id']+'_Crest_'+str(k)
        gem.scale=(.11,.13,.27 if k==1 else .19)
        gem.data.materials.append(glow)
        bpy.context.view_layer.update()
        world=gem.matrix_world.copy()
        gem.parent=rig;gem.parent_type='BONE';gem.parent_bone=bone.name
        bpy.context.view_layer.update();gem.matrix_world=world
    motion={}
    for name in ['Idle','Walk','Attack','Cast','Hit','Stagger','Phase','Death']:
        rig.animation_data.action=None
        for pose_bone in rig.pose.bones: pose_bone.matrix_basis = Matrix.Identity(4)
        strip=next(t.strips[0] for t in rig.animation_data.nla_tracks if t.name==name)
        rig.animation_data.action=strip.action;rig.animation_data.action_slot=strip.action_slot
        samples=[]
        for f in [strip.action_frame_start,(strip.action_frame_start+strip.action_frame_end)/2,strip.action_frame_end]:
            scene.frame_set(int(f),subframe=f-int(f));bpy.context.view_layer.update()
            samples.append([round(v,4) for b in rig.pose.bones for row in b.matrix for v in row])
        motion[name]={'seconds':round((strip.action_frame_end-strip.action_frame_start)/scene.render.fps,3),'poseDelta':round(max(abs(a-b) for a,b in zip(samples[0],samples[1])),4)}
    idle=next(t.strips[0] for t in rig.animation_data.nla_tracks if t.name=='Idle')
    rig.animation_data.action=None
    for pose_bone in rig.pose.bones: pose_bone.matrix_basis = Matrix.Identity(4)
    rig.animation_data.action=idle.action;rig.animation_data.action_slot=idle.action_slot
    scene.frame_set(1);scene.frame_set(0);bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models',definition['id']+'.glb'),export_format='GLB',use_selection=True,use_active_scene=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_extras=True)
    report.append({'id':definition['id'],'height':definition['height'],'floating':definition['floating'],'bones':sum(len(r.data.bones) for r in rigs),'motion':motion})
    # Move only the editable preview after export.
    anchor.location.x += (index%4)*6
    anchor.location.y += (index//4)*7
out=os.path.join(ROOT,'art/previews');os.makedirs(out,exist_ok=True)
json.dump(report,open(os.path.join(out,'boss-motion-report.json'),'w'),indent=2)
scenes={s for s in bpy.data.scenes if s.name.startswith('Upgrade_boss_')}
bpy.data.libraries.write(os.path.join(ROOT,'art/blender/boss_assets.blend'),scenes,fake_user=True,compress=True)
print('BOSS_UPGRADE_COMPLETE',json.dumps([{'id':r['id'],'bones':r['bones'],'clips':len(r['motion'])} for r in report]))
