import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ENEMY_ANIMATION_NAMES, ENEMY_MODEL_ASSETS } from '../content/enemyAssets';
import type { DungeonEnemySnapshot } from '../core/types';
import { EnemyAnimationController } from '../scene/enemyAnimation';
import { CombatSimulation } from '../sim/combatSim';
import { computePlayerStats } from '../sim/characterStats';
import { createInitialSave } from '../persistence/saveManager';

function enemy(overrides: Partial<DungeonEnemySnapshot> = {}): DungeonEnemySnapshot {
  return { id: 'mob', name: 'Mob', tier: 'normal', archetype: 'swarmer', element: 'fire', x: 0, z: 0, facing: 0, radius: 0.6, hp: 100, maxHp: 100, auras: [], stunned: 0, armorShred: 0, isAggro: true, isAlive: true, telegraph: null, attackSequence: 0, hitSequence: 0, ...overrides };
}

function controller() {
  const root = new THREE.Group();
  const body = new THREE.Object3D(); body.name = 'Body'; root.add(body);
  const clips = ENEMY_ANIMATION_NAMES.map((name) => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('Body.position[y]', [0, 0.5, 1], [0, 0.1, 0])]));
  return new EnemyAnimationController(root, clips, enemy());
}

test('enemy locomotion does not restart its cycle; hit and immediate melee attacks return to locomotion', () => {
  const animator = controller();
  animator.update(enemy({ x: 0.1 }), 0.1);
  assert.equal(animator.currentName, 'Walk');
  const firstTime = animator.actions.Walk!.time;
  animator.update(enemy({ x: 0.2 }), 0.1);
  assert.ok(animator.actions.Walk!.time > firstTime);
  animator.update(enemy({ x: 0.2, attackSequence: 1 }), 0.02);
  assert.equal(animator.currentName, 'Attack');
  animator.update(enemy({ x: 0.2, attackSequence: 1, hp: 90, hitSequence: 3 }), 0.02);
  assert.equal(animator.currentName, 'Hit');
  assert.ok(animator.hitFlashRemaining > 0);
  animator.update(enemy({ x: 0.2, attackSequence: 1, hp: 90, hitSequence: 3 }), 0.3);
  assert.equal(animator.currentName, 'Idle');
  animator.dispose();
});

test('attack samples simulation wind-up, resumes after a hit and stops when interrupted', () => {
  const animator = controller();
  const telegraph = { id: 'cast', type: 'circle' as const, x: 0, z: 0, radius: 2, elapsed: 0.5, duration: 2, damage: 10, element: 'fire' as const, label: 'Cast', interruptible: true };
  animator.update(enemy({ telegraph, attackSequence: 1 }), 0.1);
  assert.equal(animator.currentName, 'Attack');
  assert.ok(Math.abs(animator.actions.Attack!.time - 0.25) < 0.001);
  animator.update(enemy({ telegraph, attackSequence: 1, hp: 90, hitSequence: 1 }), 0.1);
  assert.equal(animator.currentName, 'Hit');
  animator.update(enemy({ telegraph: { ...telegraph, elapsed: 1.2 }, attackSequence: 1, hp: 90, hitSequence: 1 }), 0.3);
  assert.equal(animator.currentName, 'Attack');
  assert.ok(Math.abs(animator.actions.Attack!.time - 0.6) < 0.001);
  animator.update(enemy({ attackSequence: 1, hp: 90, hitSequence: 1, stunned: 1 }), 0.1);
  assert.equal(animator.currentName, 'Idle');
  animator.dispose();
});

test('death overrides attacks and hits, holds its final pose, fades, then retires; clones remain independent', () => {
  const animator = controller(), other = controller();
  animator.update(enemy({ attackSequence: 1 }), 0.1);
  animator.update(enemy({ isAlive: false, hp: 0, hitSequence: 1 }), 0.1);
  assert.equal(animator.currentName, 'Death');
  assert.equal(animator.finished, false);
  animator.update(enemy({ attackSequence: 4, hitSequence: 5 }), 0.7);
  assert.equal(animator.currentName, 'Death');
  assert.equal(animator.finished, false);
  assert.equal(other.currentName, 'Idle');
  animator.update(enemy({ isAlive: false, hp: 0 }), 0.5);
  assert.ok(animator.opacity < 1);
  animator.update(enemy({ isAlive: false, hp: 0 }), 0.2);
  assert.equal(animator.finished, true);
  animator.dispose(); other.dispose();
});

test('all seven runtime models embed textures and five clips with real joint animation', () => {
  for (const asset of Object.values(ENEMY_MODEL_ASSETS)) {
    const bytes = fs.readFileSync(new URL(`../../public/assets/models/${asset.file}`, import.meta.url));
    assert.equal(bytes.readUInt32LE(0), 0x46546c67);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.ok(gltf.skins.length > 0, asset.file);
    assert.ok(gltf.images.every((image: { bufferView: number }) => Number.isInteger(image.bufferView)), asset.file);
    const joints = new Set(gltf.skins.flatMap((skin: { joints: number[] }) => skin.joints));
    assert.deepEqual(gltf.animations.map((clip: { name: string }) => clip.name), [...ENEMY_ANIMATION_NAMES]);
    for (const clip of gltf.animations) {
      assert.ok(clip.channels.filter((channel: { target: { node: number } }) => joints.has(channel.target.node)).length >= 20, `${asset.file}/${clip.name}`);
    }
  }
});

test('live dungeon simulation publishes monotonic attack/hit signals and a dead snapshot before removal', () => {
  const save = createInitialSave(1_700_000_000_000);
  const stats = { ...computePlayerStats(save), maxHp: 100000, spellPower: 80, maxMana: 1000 };
  const sim = new CombatSimulation({ mode: 'tower', areaId: 'origin_plains', bossId: 'boss_aetherion', towerFloor: 1, playerLevel: 8, seed: 12345, playerStats: stats, equippedSpellIds: ['fire_basic'], spellMastery: save.magic.spellMastery, autoEnabled: true, strategy: 'reaction_first' });
  const previous = new Map<string, DungeonEnemySnapshot>();
  let attacked = false, hurt = false, died = false;
  for (let i = 0; i < 2000 && !(attacked && hurt && died); i++) {
    sim.step(0.05);
    for (const e of sim.getSnapshot().dungeon!.enemies) {
      const prev = previous.get(e.id);
      if (prev) {
        assert.ok(e.attackSequence! >= prev.attackSequence!);
        assert.ok(e.hitSequence! >= prev.hitSequence!);
        if (e.hp < prev.hp) assert.ok(e.hitSequence! > prev.hitSequence!);
      }
      if (e.tier !== 'boss') {
        attacked ||= e.attackSequence! > 0;
        hurt ||= e.hitSequence! > 0;
        died ||= !e.isAlive && e.hp === 0 && e.hitSequence! > 0;
      }
      previous.set(e.id, e);
    }
  }
  assert.ok(attacked && hurt && died, JSON.stringify({ attacked, hurt, died }));
});
