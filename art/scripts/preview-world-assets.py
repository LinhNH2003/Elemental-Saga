"""Render the exported, runtime-ready libraries rather than unsaved source geometry."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

BASE=Path('D:/game/Elemental-Saga')
labels={'Loot_Essence':'Tinh Hoa','Loot_Dust':'Bụi Thánh Quang','Loot_AstralShard':'Mảnh Tinh Tú','Loot_Core':'Lõi Đột Phá','Loot_Rune':'Cổ Ngữ','Loot_Hammer':'Búa Cổ Ngữ','Loot_RestoreStone':'Tinh Thạch Phục Hồi','Loot_Tome_support':'Cổ Thư Phụ Trợ','Loot_Tome_control':'Cổ Thư Khống Chế','Loot_Tome_environment':'Cổ Thư Môi Trường','Field_lava':'Dung Nham','Field_spring':'Suối Nguồn','Field_frost':'Băng Vực','Field_totem':'Trụ Lôi','Field_tailwind':'Gió Thuận','Field_bulwark':'Thành Lũy','Field_briar':'Bụi Gai','Field_sanctuary':'Thánh Vực','Field_gravity':'Trọng Lực'}
font=bpy.data.fonts.load('C:/Windows/Fonts/arial.ttf') if Path('C:/Windows/Fonts/arial.ttf').exists() else None
for file,prefix,cols,spacing in [('loot_props','Loot_',5,1.8),('vfx_fields','Field_',3,3.1),('dungeon_scenery','Scenery_',4,3.8)]:
    scene=bpy.data.scenes.new('Review_'+file)
    bpy.context.window.scene=scene
    bpy.ops.import_scene.gltf(filepath=str(BASE/'public/assets/models'/f'{file}.glb'))
    roots=sorted([o for o in scene.objects if str(o.get('asset_key','')).startswith(prefix)],key=lambda o:o['asset_key'])
    floor=bpy.data.materials.new('Preview_Floor');floor.use_nodes=True
    p=next(n for n in floor.node_tree.nodes if n.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(.018,.030,.055,1);p.inputs['Roughness'].default_value=.7
    for i,obj in enumerate(roots):
        x,y=(i%cols)*spacing,(i//cols)*spacing
        obj.location=(x,y,0)
        if file=='vfx_fields':
            bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=1,depth=.055,location=(x,y,-.04))
            bpy.context.object.data.materials.append(floor)
        data=bpy.data.curves.new('Label','FONT');data.body=labels.get(obj['asset_key'],obj['asset_key'].replace('Scenery_',''));data.size=.11 if file=='loot_props' else .16;data.align_x='CENTER'
        if font:data.font=font
        text=bpy.data.objects.new('Label',data);scene.collection.objects.link(text);text.location=(x,y-spacing*.40,.01);text.rotation_euler.x=math.radians(60)
    center=Vector(((cols-1)*spacing/2,((len(roots)-1)//cols)*spacing/2,.25))
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.09));bpy.context.object.data.materials.append(floor)
    world=bpy.data.worlds.new('Preview_World');scene.world=world;world.use_nodes=True
    bg=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs['Color'].default_value=(.10,.15,.23,1);bg.inputs['Strength'].default_value=.45
    for pos,energy,size in [((center.x-4,-6,12),1800,8),((center.x+5,4,9),2200,8)]:
        light=bpy.data.lights.new('Softbox','AREA');light.energy=energy;light.shape='DISK';light.size=size
        o=bpy.data.objects.new('Softbox',light);scene.collection.objects.link(o);o.location=pos;o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.cameras.new('Review_Camera');o=bpy.data.objects.new('Review_Camera',camera);scene.collection.objects.link(o)
    o.location=center+Vector((1,-11,12));o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler();camera.type='ORTHO';camera.ortho_scale=cols*spacing*(1.4 if file=='dungeon_scenery' else 1.12);scene.camera=o
    scene.render.resolution_x=1400;scene.render.resolution_y=700 if file=='loot_props' else 1000;scene.render.resolution_percentage=100
    scene.render.filepath=str(BASE/'art/previews'/f'{file}_preview.png')
    bpy.ops.render.render(write_still=True)
print('Rendered exported loot, field and scenery previews')
