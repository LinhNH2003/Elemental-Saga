import { GameViewportEngine } from '../../src/scene/GameViewport.ts';
import { CombatSimulation } from '../../src/sim/combatSim.ts';
import { computePlayerStats } from '../../src/sim/characterStats.ts';
import { createInitialSave } from '../../src/persistence/saveManager.ts';
import { BOSSES } from '../../src/content/areas.ts';
import { BOSS_MODEL_ASSETS } from '../../src/content/bossAssets.ts';

const delay = ms => new Promise(r => setTimeout(r, ms));
async function until(check) {
  for (let i=0;i<320;i++) { if (check()) return; await delay(25); }
  throw new Error('Boss model load timeout');
}
export async function createBossQA() {
  const save=createInitialSave(Date.now());
  const sim=new CombatSimulation({mode:'tower',areaId:'origin_plains',bossId:'boss_aetherion',towerFloor:1,playerLevel:8,seed:12345,playerStats:computePlayerStats(save),equippedSpellIds:['fire_basic'],spellMastery:save.magic.spellMastery,autoEnabled:false,strategy:'reaction_first'});
  let snapshot=sim.getSnapshot();
  snapshot.playerX=0;snapshot.playerZ=8;snapshot.dungeon.enemies=[];
  const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:9999;background:#101827';document.body.append(host);
  const engine=new GameViewportEngine(host,{onHubStructureClick(){},onHubHoverLabel(){},onFloatingCallout(){}},()=>({snapshot,vfxEvents:[]}));
  engine.setShellState('playing'); engine.setSceneMode('combat','origin_plains','boss_aetherion',true);
  cancelAnimationFrame(engine.frameId);clearTimeout(engine.frameId);
  function frame(dt=.05) { engine.updateFrame(dt);engine.camera.position.set(14,22,24);engine.camera.lookAt(0,1,0);engine.renderer.render(engine.scene,engine.camera); }
  const ids=Object.keys(BOSS_MODEL_ASSETS), report={dungeon:[],arena:[],cleanup:null};
  const makeEnemy=(id,i)=>({id:'qa_'+id,name:id,tier:'boss',archetype:'boss',bossId:id,bossArchetype:BOSSES[id].archetype,element:BOSSES[id].element,x:(i%4-1.5)*6,z:(Math.floor(i/4)-1)*7,facing:0,radius:1.5,hp:100,maxHp:100,auras:[],stunned:0,armorShred:0,isAggro:true,isAlive:true,telegraph:null,attackSequence:0,hitSequence:0,phaseIndex:0});
  snapshot.dungeon.enemies=ids.map(makeEnemy); frame();
  await until(()=>[...engine.dungeonEnemyRigs.values()].filter(r=>r.bossRig?.visualAnimator).length===11); frame();
  const pose=rig=>{rig.root.updateMatrixWorld(true);const values=[];rig.root.traverse(o=>{if(o.isBone)values.push(...o.matrix.elements);});return values;};
  for (const e of snapshot.dungeon.enemies) {
    const r=engine.dungeonEnemyRigs.get(e.id), a=r.bossRig.visualAnimator, before=pose(r);
    e.x+=.12;frame(.1); const walk=a.currentName;
    e.telegraph={id:'cast_'+e.id,type:'circle',x:e.x,z:e.z,radius:3,elapsed:.7,duration:2,damage:10,element:e.element,label:'QA',interruptible:true};e.attackSequence++;
    frame(.1);const cast=a.currentName,castTime=a.actions.Cast.time;
    const after=pose(r),boneMotion=before.some((v,i)=>Math.abs(v-after[i])>.001);
    e.telegraph=null;e.hp=90;e.hitSequence++;frame(.1);const hit=a.currentName;
    e.staggerBrokenTimer=1;frame(.1);const stagger=a.currentName;
    e.staggerBrokenTimer=0;e.phaseIndex=1;frame(.1);const phase=a.currentName;
    report.dungeon.push({id:e.bossId,walk,cast,castTime,hit,stagger,phase,boneMotion,materials:r.hitFlashMaterials.length});
  }
  // Reset the preview to Idle after the transition.
  for(let i=0;i<25;i++)frame();
  const dungeonSnapshot=structuredClone(snapshot);
  function deathDungeon() {snapshot=structuredClone(dungeonSnapshot);for(const e of snapshot.dungeon.enemies){e.hp=0;e.isAlive=false;}frame();const held=engine.dungeonEnemyRigs.size;for(let i=0;i<50;i++)frame();report.death={held,retired:engine.dungeonEnemyRigs.size};return report.death;}
  deathDungeon();
  async function arena(id) {
    snapshot=structuredClone(dungeonSnapshot);delete snapshot.dungeon;
    snapshot.mode='boss';snapshot.bossId=id;snapshot.bossArchetype=BOSSES[id].archetype;snapshot.bossElement=BOSSES[id].element;snapshot.bossHp=100;snapshot.bossMaxHp=100;snapshot.bossX=0;snapshot.bossZ=-3;snapshot.bossPhaseIndex=0;snapshot.bossTelegraph=null;snapshot.outcome='ongoing';snapshot.bossAttackSequence=0;snapshot.bossHitSequence=0;
    frame();await until(()=>!!engine.bossRig.visualAnimator);frame();
    const a=engine.bossRig.visualAnimator;
    snapshot.bossTelegraph={id:'arena_'+id,type:'line',x:0,z:-3,radius:3,elapsed:.8,duration:2,damage:10,element:snapshot.bossElement,label:'QA',interruptible:true};snapshot.bossAttackSequence++;frame();
    const attack=a.currentName,attackTime=a.actions.Attack.time;
    snapshot.bossTelegraph=null;snapshot.bossHp=90;snapshot.bossHitSequence++;frame();const hit=a.currentName;
    snapshot.bossPhaseIndex=1;frame();const phase=a.currentName;
    snapshot.bossHp=0;snapshot.outcome='victory';frame();const death=a.currentName;
    for(let i=0;i<45;i++)frame();
    return {id,attack,attackTime,hit,phase,death,finished:a.finished};
  }
  for(const id of ids) report.arena.push(await arena(id));
  async function lineup(){snapshot=structuredClone(dungeonSnapshot);frame();await until(()=>[...engine.dungeonEnemyRigs.values()].filter(r=>r.bossRig?.visualAnimator).length===11);for(let i=0;i<25;i++)frame();}
  await lineup();
  function finish(){engine.setSceneMode('sanctum');report.cleanup={dungeonRigs:engine.dungeonEnemyRigs.size};engine.dispose();report.cleanup.arenaDisposed=engine.bossRig?.disposed;host.remove();return report;}
  return {engine,report,frame,lineup,arena,finish,get snapshot(){return snapshot;}};
}
