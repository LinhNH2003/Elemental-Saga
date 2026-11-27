// Import through the local Vite server. Uses the real renderer in an isolated QA overlay.
import { GameViewportEngine } from '../../src/scene/GameViewport.ts';
import { CombatSimulation } from '../../src/sim/combatSim.ts';
import { computePlayerStats } from '../../src/sim/characterStats.ts';
import { createInitialSave } from '../../src/persistence/saveManager.ts';
import { AREAS } from '../../src/content/areas.ts';
import { ELEMENT_IDS } from '../../src/content/elements.ts';
import { FIELD_ART } from '../../src/content/worldVisualAssets.ts';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
  for (let i = 0; i < 240; i++) {
    if (check()) return;
    await delay(25);
  }
  throw new Error('World art did not finish loading within 6 seconds');
}

export async function createWorldArtQA() {
  const save = createInitialSave(Date.now());
  const sim = new CombatSimulation({ mode: 'tower', areaId: 'origin_plains', bossId: 'boss_aetherion', towerFloor: 1, playerLevel: 1, seed: 12345, playerStats: computePlayerStats(save), equippedSpellIds: ['fire_basic'], spellMastery: save.magic.spellMastery, autoEnabled: false, strategy: 'reaction_first' });
  const base = sim.getSnapshot();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#101827';
  document.body.append(host);
  let snapshot = structuredClone(base);
  snapshot.playerX = 0; snapshot.playerZ = 9;
  snapshot.dungeon.enemies = [];
  snapshot.dungeon.lootDrops = [];
  snapshot.dungeon.targetEnemyId = null;
  const engine = new GameViewportEngine(host, { onHubStructureClick() {}, onHubHoverLabel() {}, onFloatingCallout() {} }, () => ({ snapshot, vfxEvents: [] }));
  engine.setShellState('playing');
  engine.setSceneMode('combat', 'origin_plains', 'boss_aetherion', true);
  cancelAnimationFrame(engine.frameId); clearTimeout(engine.frameId);
  function frame(dt = 0.05) {
    engine.updateFrame(dt);
    engine.camera.position.set(14, 23, 23);
    engine.camera.lookAt(0, 0, 1);
    engine.renderer.render(engine.scene, engine.camera);
  }
  async function biome(area) {
    snapshot.areaId = area.id;
    snapshot.dungeon.areaId = area.id;
    snapshot.dungeon.floor = area.index;
    snapshot.dungeon.layout.areaId = area.id;
    snapshot.hazards = [];
    snapshot.dungeon.lootDrops = [];
    frame();
    await until(() => engine.dungeonScenery.art.length === engine.dungeonScenery.placements.length);
    frame();
    return { id: area.id, planned: engine.dungeonScenery.placements.length, loaded: engine.dungeonScenery.art.length, sceneryRoots: engine.scene.children.filter(o => o.name.startsWith('Scenery_')).length, calls: engine.renderer.info.render.calls };
  }
  const report = { biomes: [], loot: [], fields: [], cleanup: null };
  for (const area of AREAS) report.biomes.push(await biome(area));

  async function showFields() {
    await biome(AREAS[1]);
    const kinds = Object.keys(FIELD_ART);
    snapshot.hazards = kinds.map((kind, i) => ({ id: `qa_${kind}`, fieldKind: kind, element: FIELD_ART[kind].element, x: (i % 3 - 1) * 5, z: 6 - Math.floor(i / 3) * 5, radius: 2.1, remaining: 5, maxDuration: 6, dps: 10, isPlayerOwned: true, friendly: ['spring', 'tailwind', 'bulwark', 'sanctuary'].includes(kind) }));
    frame();
    await until(() => [...engine.vfx.environmentalFields.values()].every(f => f.model));
    frame();
    report.fields = [...engine.vfx.environmentalFields.values()].map(f => ({ kind: f.kind, loaded: !!f.model, movingParts: f.moving.length }));
  }
  async function showLoot() {
    await biome(AREAS[0]);
    const variants = [{}, { holyDust: 2 }, { astralShards: 1 }, { coreElement: 'fire' }, { runeDrop: 'rune_fire' }, { runeHammerDrop: 1 }, { restoreStoneDrop: 1 }, ...['support', 'control', 'environment'].map(tomeType => ({ tomeType })), ...ELEMENT_IDS.map(materialElement => ({ materialElement, materialAmount: 1 })), ...['staff', 'robe', 'ring', 'core'].map(slot => ({ kind: 'equipment', item: { slot } }))];
    snapshot.dungeon.lootDrops = variants.map((variant, i) => ({ id: `qa_loot_${i}`, x: (i % 6 - 2.5) * 2, z: 6 - Math.floor(i / 6) * 2.6, kind: 'material', rarity: 'epic', label: 'QA', colorHex: '#fde047', sourceTier: 'normal', sourceName: 'QA', essence: 10, exp: 0, holyDust: 0, astralShards: 0, age: 2, ...variant }));
    frame();
    await until(() => engine.lootDropRigs.size === variants.length && [...engine.lootDropRigs.values()].every(r => r.artModel));
    frame();
    report.loot = [...engine.lootDropRigs.values()].map(r => r.artModel.name);
  }
  await showFields();
  const poses = [...engine.vfx.environmentalFields.values()].map(f => f.moving.map(p => [...p.obj.matrix.elements]));
  for (let i = 0; i < 8; i++) frame();
  report.fieldMotion = [...engine.vfx.environmentalFields.values()].map((f, i) => ({ kind: f.kind, animated: f.moving.some((p, k) => p.obj.matrix.elements.some((value, index) => Math.abs(value - poses[i][k][index]) > 0.001)) }));
  engine.vfx.quality = 'performance'; frame();
  report.performanceMode = [...engine.vfx.environmentalFields.values()].every(f => !f.model.visible);
  engine.vfx.quality = 'balanced';
  await showLoot();
  snapshot.dungeon.lootDrops = []; frame();
  report.pickupHeld = engine.lootDropRigs.size === report.loot.length;
  for (let i = 0; i < 8; i++) frame();
  report.pickupRetired = engine.lootDropRigs.size === 0;

  function finish() {
    engine.setSceneMode('sanctum');
    report.cleanup = { loot: engine.lootDropRigs.size, fields: engine.vfx.environmentalFields.size, sceneryRoots: engine.scene.children.filter(o => o.name.startsWith('Scenery_')).length };
    engine.dispose(); host.remove();
    return report;
  }
  return { report, engine, frame, showFields, showLoot, biome, finish };
}
