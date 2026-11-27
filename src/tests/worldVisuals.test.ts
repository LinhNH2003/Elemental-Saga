import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { AREAS } from '../content/areas';
import { DUNGEON_VISUAL_THEMES, FIELD_ART, SCENERY_PARTS, getLootArt } from '../content/worldVisualAssets';
import type { HazardZone, WorldLootDrop } from '../core/types';
import { generateDungeonFloor } from '../sim/dungeonMap';
import { planDungeonScenery } from '../scene/dungeonScenery';
import { EnvironmentFieldVisual } from '../scene/environmentFieldVisuals';
import { animateLootPickup } from '../scene/lootVisuals';

const drop = (overrides: Partial<WorldLootDrop> = {}): WorldLootDrop => ({ id:'loot',x:0,z:0,kind:'essence',rarity:'common',label:'Loot',colorHex:'#ffffff',sourceTier:'normal',sourceName:'Mob',essence:10,exp:0,holyDust:0,astralShards:0,age:1,...overrides });

function glb(name: string) {
  const b=fs.readFileSync(new URL(`../../public/assets/models/${name}.glb`,import.meta.url));
  assert.equal(b.readUInt32LE(0),0x46546c67);
  const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.equal(j.scenes.length,1,`${name} must not export other Blender scenes`);
  return j;
}

function bounds(j: any, root: number): THREE.Box3 {
  const box=new THREE.Box3();
  function visit(index: number, parent: THREE.Matrix4) {
    const n=j.nodes[index];
    const local=n.matrix?new THREE.Matrix4().fromArray(n.matrix):new THREE.Matrix4().compose(new THREE.Vector3().fromArray(n.translation??[0,0,0]),new THREE.Quaternion().fromArray(n.rotation??[0,0,0,1]),new THREE.Vector3().fromArray(n.scale??[1,1,1]));
    const world=parent.clone().multiply(local);
    if(n.mesh!==undefined)for(const p of j.meshes[n.mesh].primitives){const a=j.accessors[p.attributes.POSITION];box.union(new THREE.Box3(new THREE.Vector3().fromArray(a.min),new THREE.Vector3().fromArray(a.max)).applyMatrix4(world));}
    for(const child of n.children??[])visit(child,world);
  }
  visit(root,new THREE.Matrix4());return box;
}

test('bundled loot selects its distinctive reward without confusing equipment, cores and currencies',()=>{
  assert.equal(getLootArt(drop()).part,'Loot_Essence');
  assert.equal(getLootArt(drop({holyDust:2})).part,'Loot_Dust');
  assert.equal(getLootArt(drop({materialElement:'ice',materialAmount:2})).part,'Mat_ice');
  assert.equal(getLootArt(drop({astralShards:1,holyDust:3})).part,'Loot_AstralShard');
  assert.equal(getLootArt(drop({coreElement:'water',tomeType:'support'})).part,'Loot_Core');
  assert.equal(getLootArt(drop({tomeType:'control'})).part,'Loot_Tome_control');
  assert.equal(getLootArt(drop({runeDrop:'rune_fire'})).part,'Loot_Rune');
  assert.equal(getLootArt(drop({runeHammerDrop:1})).part,'Loot_Hammer');
  assert.equal(getLootArt(drop({restoreStoneDrop:1})).part,'Loot_RestoreStone');
  for(const slot of ['staff','robe','ring','core'] as const)assert.equal(getLootArt(drop({item:{slot} as any})).part,`Gear_${slot[0].toUpperCase()+slot.slice(1)}`);
});

test('three art libraries have only expected roots; field geometry stays inside gameplay radius',()=>{
  const expected:Record<string,string[]>={loot_props:['Essence','Dust','AstralShard','Core','Rune','Hammer','RestoreStone','Tome_support','Tome_control','Tome_environment'].map(x=>'Loot_'+x),vfx_fields:Object.keys(FIELD_ART).map(x=>'Field_'+x),dungeon_scenery:SCENERY_PARTS.map(x=>'Scenery_'+x)};
  for(const [file,keys]of Object.entries(expected)){
    const j=glb(file),roots=j.scenes[0].nodes;
    assert.deepEqual(roots.map((i:number)=>j.nodes[i].extras?.asset_key??j.nodes[i].name).sort(),keys.sort());
    assert.ok(!j.skins?.length,`${file} must not contain unrelated character rigs`);
    for(const index of roots){const b=bounds(j,index);assert.ok(Number.isFinite(b.min.x)&&b.max.y>b.min.y);if(file==='vfx_fields')assert.ok(Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.min.z),Math.abs(b.max.z))<=1.01,j.nodes[index].name);}
  }
});

test('all 11 dungeon themes place deterministic decoration outside movement and portal paths',()=>{
  for(const area of AREAS){
    assert.ok(DUNGEON_VISUAL_THEMES[area.id]);
    const {layout}=generateDungeonFloor(3,area.id);
    const before=JSON.stringify(layout),p=planDungeonScenery(layout,area);
    assert.ok(p.length>=6,area.id);
    assert.deepEqual(p,planDungeonScenery(layout,area));
    assert.equal(JSON.stringify(layout),before);
    for(const obj of p){
      assert.ok(SCENERY_PARTS.includes(obj.part));
      assert.ok(layout.rooms.every(r=>Math.abs(obj.x-r.x)>r.w/2+1.59||Math.abs(obj.z-r.z)>r.d/2+1.59),`${area.id}/${obj.part}`);
      assert.ok(Math.hypot(obj.x-layout.portalX,obj.z-layout.portalZ)>2);
    }
  }
});

test('field lifecycle respects radius, mutation, low quality and expiry without changing simulation data',()=>{
  for(const kind of Object.keys(FIELD_ART)as (keyof typeof FIELD_ART)[]){
    const hz:HazardZone={id:kind,fieldKind:kind,x:0,z:0,radius:4,remaining:3,maxDuration:5,element:'fire',dps:10,isPlayerOwned:true};
    const before=JSON.stringify(hz),visual=new EnvironmentFieldVisual(hz);
    visual.update(hz,1,'balanced');
    assert.equal(visual.root.scale.x,1);assert.equal(visual.root.scale.z,1);
    visual.update({...hz,mutation:{color:'#00ffff'} as any},2,'performance');
    visual.update({...hz,remaining:0},5,'balanced');
    assert.equal(JSON.stringify(hz),before);
    visual.dispose();visual.dispose();
  }
});

test('pickup keeps the art briefly, converges on the player then retires',()=>{
  const rig={root:new THREE.Group(),visualRoot:new THREE.Group(),gemMesh:new THREE.Mesh(),beamMesh:new THREE.Mesh(),ringMesh:new THREE.Mesh()};
  rig.root.position.set(4,0,4);
  assert.equal(animateLootPickup(rig,.05,0,0),false);
  assert.ok(rig.root.position.x<4&&rig.root.position.z<4);
  assert.equal(rig.beamMesh.visible,false);
  for(let i=0;i<4;i++)animateLootPickup(rig,.05,0,0);
  assert.equal(animateLootPickup(rig,.01,0,0),true);
});
