"""Blender MCP: author loot/field props and adapt CC0 scenery in a new scene.
Run from Blender, never from system Python. Existing scenes and source files are preserved.
"""
import bpy
import math
import random
import json
from pathlib import Path
from mathutils import Vector

BASE = Path('D:/game/Elemental-Saga')
scene = bpy.data.scenes.new('World Asset Workshop')
bpy.context.window.scene = scene
rng = random.Random(4096)
libraries = {'loot_props': [], 'vfx_fields': [], 'dungeon_scenery': []}

def mat(name, color, metal=0, emission=0, rough=.55):
    m = bpy.data.materials.new('WorldArt_' + name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    p.inputs['Emission Color'].default_value = (*color, 1)
    p.inputs['Emission Strength'].default_value = emission
    return m

gold = mat('Gold', (.65,.39,.09), .8, .05, .28)
stone = mat('Slate', (.16,.20,.27), .1)
dark = mat('Obsidian', (.035,.025,.065), .3, 0, .3)
bone = mat('Ivory', (.77,.73,.60), .05)
leaf = mat('Leaves', (.06,.29,.15))
bark = mat('Bark', (.20,.10,.055))
snow = mat('Snow', (.72,.86,.94), .05)
colors = {'fire':(1,.12,.018),'water':(.025,.38,.85),'ice':(.17,.8,1),'lightning':(.49,.12,1),'wind':(.17,.88,.60),'earth':(.63,.34,.085),'nature':(.12,.64,.2),'light':(1,.79,.22),'dark':(.38,.065,.65)}
glow = {k: mat(k, v, .2, 1.3, .26) for k,v in colors.items()}
soft = {k: mat(k+'_Body', tuple(c*.55 for c in v), .15, .2, .45) for k,v in colors.items()}

def root(library, name):
    o = bpy.data.objects.new(name, None)
    o['asset_key'] = name
    scene.collection.objects.link(o)
    libraries[library].append(o)
    return o

def finish(o, parent, material, name, bevel=0):
    o.name = name
    o.parent = parent
    o.data.materials.append(material)
    if bevel:
        mod=o.modifiers.new('Crafted edges','BEVEL');mod.width=bevel;mod.segments=2
    return o

def box(p, pos, size, m, name='Stone', bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o=bpy.context.object;o.scale=size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o,p,m,name,bevel)

def sphere(p, pos, scale, m, name='Gem', detail=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1, location=pos)
    o=bpy.context.object;o.scale=scale
    return finish(o,p,m,name)

def cyl(p, pos, r, depth, m, name='Base', vertices=12, top=None):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r,radius2=r if top is None else top,depth=depth,location=pos)
    return finish(bpy.context.object,p,m,name,.012 if r>.06 else 0)

def ring(p, pos, r, tube, m, name='Spin_Ring', rotation=None):
    bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=6,major_radius=r,minor_radius=tube,location=pos)
    o=finish(bpy.context.object,p,m,name)
    if rotation:o.rotation_euler=rotation
    return o

def curve(p, points, radius, m, name='Vine'):
    d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=radius;d.bevel_resolution=2;d.resolution_u=8
    s=d.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
    for b,co in zip(s.bezier_points,points):b.co=co;b.handle_left_type='AUTO';b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.parent=p;d.materials.append(m)
    return o

def crystal(p, x,y,z,h,m,name='Crystal'):
    o=cyl(p,(x,y,z+h*.5),h*.19,h,m,name,6,0)
    o.rotation_euler=(rng.uniform(-.17,.17),rng.uniform(-.17,.17),rng.random())
    cyl(p,(x,y,z+h*.10),h*.19,h*.2,m,name+'_Foot',6,h*.25)
    return o

# Ten distinct resource silhouettes. Equipment and elemental crystals reuse existing libraries.
o=root('loot_props','Loot_Essence')
sphere(o,(0,0,.44),(.27,.27,.30),glow['light'],'Float_Orb',2)
ring(o,(0,0,.44),.35,.025,gold,'Spin_Orbit',(math.pi/3,.3,0))
for z in [.12,.76]:cyl(o,(0,0,z),.14,.08,gold,'Orb_Cap',8,.07)
o=root('loot_props','Loot_Dust')
cyl(o,(0,0,.28),.22,.4,soft['light'],'Dust_Vial',10,.19)
cyl(o,(0,0,.52),.14,.12,gold,'Vial_Stopper',10)
ring(o,(0,0,.13),.22,.025,gold,'Vial_Trim')
for i in range(7):sphere(o,(rng.uniform(-.12,.12),rng.uniform(-.12,.12),rng.uniform(.18,.42)),(.035,)*3,glow['light'],'Dust_Mote')
o=root('loot_props','Loot_AstralShard')
crystal(o,0,0,.05,.85,glow['water'],'Astral_Shard')
ring(o,(0,0,.35),.27,.025,gold,'Spin_Orbit',(.5,.7,0))
for role,element in [('support','light'),('control','lightning'),('environment','nature')]:
    o=root('loot_props','Loot_Tome_'+role)
    box(o,(0,0,.13),(.58,.43,.08),soft[element],'Book_Back',.035)
    box(o,(0,0,.22),(.52,.38,.12),bone,'Book_Pages',.01)
    box(o,(0,0,.32),(.58,.43,.06),soft[element],'Book_Cover',.035)
    for x in [-.22,.22]:box(o,(x,0,.36),(.035,.40,.025),gold,'Book_Filigree',.005)
    sphere(o,(0,0,.39),(.1,.10,.05),glow[element],'Book_Seal')
o=root('loot_props','Loot_Core')
cyl(o,(0,0,.10),.25,.12,gold,'Core_Pedestal',8)
sphere(o,(0,0,.45),(.23,.23,.28),glow['fire'],'Element_Core',2)
for a in range(3):ring(o,(0,0,.44),.31,.024,gold,'Spin_CoreRing',(.5+a*.6,a*.8,0))
o=root('loot_props','Loot_Rune')
box(o,(0,0,.35),(.43,.17,.64),stone,'Rune_Stone',.08)
curve(o,[(-.10,-.10,.20),(.08,-.10,.38),(-.08,-.10,.48),(.06,-.10,.58)],.017,glow['lightning'],'Rune_Inscription')
o=root('loot_props','Loot_Hammer')
box(o,(0,0,.36),(.10,.12,.60),bark,'Hammer_Handle',.02)
box(o,(0,0,.68),(.58,.25,.24),stone,'Hammer_Head',.05)
for x in [-.25,.25]:box(o,(x,0,.68),(.06,.28,.27),gold,'Hammer_Caps',.015)
o=root('loot_props','Loot_RestoreStone')
sphere(o,(0,0,.35),(.27,.16,.35),glow['nature'],'Restore_Stone',2)
ring(o,(0,0,.35),.30,.025,gold,'Spin_RestoreRing',(math.pi/2,0,0))

# Environmental spells: unit-radius models; runtime scales them to the actual hazard radius.
for kind,el in [('lava','fire'),('spring','water'),('frost','ice'),('totem','lightning'),('tailwind','wind'),('bulwark','earth'),('briar','nature'),('sanctuary','light'),('gravity','dark')]:
    o=root('vfx_fields','Field_'+kind)
    if kind in ['spring','tailwind','gravity','sanctuary']:
        for j in range(3):
            r=.32+j*.21
            points=[]
            for k in range(18):
                a=k/17*math.pi*2.4+j*.8
                points.append((r*math.cos(a),r*math.sin(a),.04+j*.045+.035*math.sin(a*2)))
            curve(o,points,.012 if kind!='gravity' else .02,glow[el],'Spin_Current_'+str(j))
    if kind=='lava':
        for j in range(7):
            a=j*math.tau/7
            stone_o=sphere(o,(.68*math.cos(a),.68*math.sin(a),.07),(.16,.13,.11),dark,'Basalt')
            curve(o,[(.17*math.cos(a),.17*math.sin(a),.025),(.45*math.cos(a+.1),.45*math.sin(a+.1),.04),(.77*math.cos(a),.77*math.sin(a),.05)],.022,glow[el],'Pulse_MoltenVein')
    if kind=='frost':
        for j in range(9):
            a=j*math.tau/9
            crystal(o,.72*math.cos(a),.72*math.sin(a),0,.16+(j%3)*.09,glow[el],'Pulse_Ice')
    if kind=='totem':
        cyl(o,(0,0,.07),.18,.14,stone,'Totem_Plinth',8)
        crystal(o,0,0,.1,.65,glow[el],'Float_Totem')
        ring(o,(0,0,.40),.28,.012,gold,'Spin_Conductor',(.5,.2,0))
        for j in range(4):
            a=j*math.pi/2
            curve(o,[(0,0,.53),(.3*math.cos(a),.3*math.sin(a),.4),(.55*math.cos(a),.55*math.sin(a),.18)],.009,glow[el],'Pulse_Arc')
    if kind=='bulwark':
        for j in range(8):
            a=j*math.tau/8
            rock=box(o,(.79*math.cos(a),.79*math.sin(a),.13),(.23,.15,.26),soft[el],'Bastion_Stone',.04)
            rock.rotation_euler.z=a
            sphere(o,(.80*math.cos(a),.80*math.sin(a),.28),(.035,)*3,glow[el],'Pulse_EarthSeal')
    if kind=='briar':
        for j in range(6):
            a=j*math.tau/6
            curve(o,[(.35*math.cos(a),.35*math.sin(a),.03),(.7*math.cos(a+.3),.7*math.sin(a+.3),.18),(.83*math.cos(a),.83*math.sin(a),.29)],.035,leaf,'Briar_Root')
            for k in range(2):sphere(o,(.7*math.cos(a+.2*k),.7*math.sin(a+.2*k),.2+k*.07),(.10,.035,.065),glow[el],'Pulse_Leaf')
    if kind=='sanctuary':
        for j in range(6):
            a=j*math.tau/6
            crystal(o,.77*math.cos(a),.77*math.sin(a),.02,.2,gold,'Sanctuary_Candle')
            sphere(o,(.77*math.cos(a),.77*math.sin(a),.29),(.028,.028,.07),glow[el],'Pulse_Light')
    if kind=='gravity':
        sphere(o,(0,0,.20),(.14,.14,.14),dark,'Float_VoidCore',2)
        for j in range(5):
            a=j*math.tau/5
            sphere(o,(.63*math.cos(a),.63*math.sin(a),.19),(.07,.10,.065),stone,'Float_Debris')
    if kind=='spring':
        for j in range(4):
            a=j*math.pi/2
            sphere(o,(.76*math.cos(a),.76*math.sin(a),.025),(.15,.09,.035),soft['water'],'Spring_Pebble')
    if kind=='tailwind':
        for j in range(3):
            a=j*math.tau/3
            sphere(o,(.7*math.cos(a),.7*math.sin(a),.08),(.12,.035,.025),leaf,'Float_WindLeaf')

# CC0 architectural details from the newly downloaded official dungeon pack.
for key,filename,height in [('Pillar','dungeon/pillar_decorated.gltf.glb',3.1),('Arch','dungeon/wall_arched.gltf.glb',3.5),('Rubble','dungeon/rubble_large.gltf.glb',.65),('Barrels','dungeon/barrel_large_decorated.gltf.glb',1.1),('Crates','dungeon/crates_stacked.gltf.glb',1.25),('Column','dungeon/column.gltf.glb',1.6),('Tree','nature/tree_oak_dark.glb',3.1),('Fern','nature/plant_bushDetailed.glb',.65),('Mushrooms','nature/mushroom_redGroup.glb',.5),('Rocks','nature/rock_largeA.glb',.9),('FloatingRock','nature/rock_largeD.glb',1.2)]:
    o=root('dungeon_scenery','Scenery_'+key)
    before=set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(BASE/'art/cc0_sources'/filename))
    imported=set(scene.objects)-before
    meshes=[x for x in imported if x.type=='MESH']
    # Match the game's forest palette while retaining the artist-authored shapes/details.
    for mesh in meshes:
        for slot in mesh.material_slots:
            if slot.material and any(word in slot.material.name.lower() for word in ['leaf','grass']):
                slot.material=slot.material.copy()
                bsdf=next(n for n in slot.material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                bsdf.inputs['Base Color'].default_value=(.09,.34,.13,1)
    pts=[x.matrix_world@Vector(v) for x in meshes for v in x.bound_box]
    lo=Vector([min(v[k] for v in pts) for k in range(3)]);hi=Vector([max(v[k] for v in pts) for k in range(3)])
    s=height/max(.1,hi.z-lo.z)
    for x in imported:
        if not x.parent:x.parent=o
    o.scale=(s,s,s)
    # Bake normalization into a wrapper so library root transforms remain identity.
    wrapper=bpy.data.objects.new(key+'_Normalized',None);scene.collection.objects.link(wrapper);wrapper.parent=o
    for child in list(o.children):
        if child!=wrapper:child.parent=wrapper
    wrapper.scale=(s,s,s);wrapper.location=(-(hi.x+lo.x)*s/2,-(hi.y+lo.y)*s/2,-lo.z*s)
    o.scale=(1,1,1)

for key in ['Basalt','Ice','Coral','Obelisk','BonePile']:
    o=root('dungeon_scenery','Scenery_'+key)
    if key in ['Rocks','Basalt','FloatingRock']:
        for j in range(4):
            h=.25+j*.19
            sphere(o,(rng.uniform(-.55,.55),rng.uniform(-.4,.4),h*.6),(.38+h*.35,.35+h*.3,h),dark if key=='Basalt' else stone,'Rock',2 if j==0 else 1)
        if key=='Basalt':
            for j in range(3):curve(o,[(-.35+j*.2,-.35,.1),(0+j*.1,0,.45),(.2+j*.1,.3,.20)],.025,glow['fire'],'Lava_Seam')
    if key=='Ice':
        for j in range(5):crystal(o,rng.uniform(-.5,.5),rng.uniform(-.4,.4),0,.5+j*.25,glow['ice'],'Ice_Shard')
        sphere(o,(0,0,.09),(.9,.65,.16),snow,'Snowbank',2)
    if key=='Tree':
        cyl(o,(0,0,.95),.19,1.9,bark,'Tree_Trunk',8,.1)
        for j in range(5):
            a=j*math.tau/5
            curve(o,[(0,0,.4),(.3*math.cos(a),.3*math.sin(a),.12),(.8*math.cos(a),.8*math.sin(a),.02)],.08,bark,'Tree_Root')
            sphere(o,(.53*math.cos(a),.53*math.sin(a),1.7+(j%2)*.35),(.72,.65,.65),leaf,'Canopy',2)
    if key=='Fern':
        for j in range(9):
            a=j*math.tau/9
            curve(o,[(0,0,0),(.24*math.cos(a),.24*math.sin(a),.32),(.6*math.cos(a),.6*math.sin(a),.19)],.024,leaf,'Fern_Stem')
            for k in range(3):
                r=.18+k*.12
                frond=sphere(o,(r*math.cos(a),r*math.sin(a),.29),(.17,.055,.025),leaf,'Fern_Leaf')
                frond.rotation_euler.z=a+.5
    if key=='Mushrooms':
        for j in range(4):
            x,y=rng.uniform(-.4,.4),rng.uniform(-.4,.4);h=.2+j*.1
            cyl(o,(x,y,h/2),.035,h,bone,'Mushroom_Stem',8)
            sphere(o,(x,y,h),(.15,.15,.09),soft['nature'],'Mushroom_Cap',2)
            sphere(o,(x,y,h+.07),(.035,.035,.02),glow['nature'],'Spore_Light')
    if key=='Coral':
        for j in range(5):
            a=j*math.tau/5
            curve(o,[(0,0,0),(.3*math.cos(a),.3*math.sin(a),.4),(.48*math.cos(a+.3),.48*math.sin(a+.3),.7+j*.07)],.05,soft['water'],'Coral_Branch')
            sphere(o,(.48*math.cos(a+.3),.48*math.sin(a+.3),.7+j*.07),(.055,)*3,glow['water'],'Coral_Tip')
    if key=='Obelisk':
        cyl(o,(0,0,.1),.43,.2,stone,'Obelisk_Base',6)
        crystal(o,0,0,.2,1.6,dark,'Obelisk_Tower')
        curve(o,[(0,-.20,.45),(0,-.28,.9),(.08,-.18,1.4)],.025,glow['lightning'],'Obelisk_Rune')
        ring(o,(0,0,1.2),.35,.025,gold,'Spin_ObeliskRing')
    if key=='BonePile':
        for j in range(4):
            b=cyl(o,(rng.uniform(-.4,.4),rng.uniform(-.3,.3),.12),.045,.65,bone,'Fallen_Bone',8)
            b.rotation_euler=(math.pi/2,0,j*.7)
        sphere(o,(0,0,.2),(.19,.15,.2),bone,'Skull',2)

report={}
for name,roots in libraries.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in roots:
        obj.select_set(True)
        for child in obj.children_recursive:
            if child.name in bpy.context.view_layer.objects: child.select_set(True)
    bpy.context.view_layer.objects.active=roots[0]
    bpy.ops.export_scene.gltf(filepath=str(BASE/'public/assets/models'/f'{name}.glb'),use_selection=True,use_active_scene=True,export_animations=False,export_apply=True,export_extras=True)
    report[name]=[r.name for r in roots]

# Arrange the editable workshop only after canonical exports, for convenient review.
for row,(library,roots) in enumerate(libraries.items()):
    for i,obj in enumerate(roots):obj.location=((i%6)*3.2,(i//6)*3.6+row*12,0)
bpy.data.libraries.write(str(BASE/'art/blender/world_assets.blend'),{scene},fake_user=True,compress=True)
(BASE/'art/previews/world_asset_catalog.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report))
