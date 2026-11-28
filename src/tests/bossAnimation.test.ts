import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { BOSS_ANIMATION_NAMES, BOSS_MODEL_ASSETS, BOSS_VICTORY_PRESENTATION_MS } from '../content/bossAssets';
import { BossAnimationController, type BossVisualState } from '../scene/bossAnimation';
import grounding from '../content/bossGrounding.json';

const state = (patch: Partial<BossVisualState> = {}): BossVisualState => ({ x: 0, z: 0, hp: 100, facing: 0, isAlive: true, stunned: 0, phaseIndex: 0, attackSequence: 0, hitSequence: 0, telegraph: null, ...patch });
function controller() {
  const root = new THREE.Group(); const bone = new THREE.Bone(); bone.name = 'Head'; root.add(bone);
  return new BossAnimationController(root, BOSS_ANIMATION_NAMES.map(name => new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('Head.rotation[x]', [0,.5,1], [0,.4,0])])), state());
}

test('boss wind-up follows simulation time, resumes after hits and interrupts on stagger', () => {
  const a = controller();
  a.update(state({ x: .1 }), .1); assert.equal(a.currentName, 'Walk');
  const telegraph = { id: 'cast', type: 'circle' as const, x: 0, z: 0, radius: 3, elapsed: .5, duration: 2, damage: 10, element: 'fire' as const, label: 'Cast', interruptible: true };
  a.update(state({ telegraph, attackSequence: 1 }), .1);
  assert.equal(a.currentName, 'Cast'); assert.equal(a.actions.Cast!.time, .25);
  a.update(state({ telegraph: { ...telegraph, elapsed: .6 }, hp: 90, hitSequence: 3, attackSequence: 1 }), .1);
  assert.equal(a.currentName, 'Hit');
  a.update(state({ telegraph: { ...telegraph, elapsed: 1 }, hp: 90, hitSequence: 3, attackSequence: 1 }), .3);
  assert.equal(a.currentName, 'Cast'); assert.equal(a.actions.Cast!.time, .5);
  a.update(state({ hp: 90, stunned: 2, phaseIndex: 1 }), .1);
  assert.equal(a.currentName, 'Stagger');
  a.update(state({ hp: 90, stunned: 1, hitSequence: 20 }), .2);
  assert.equal(a.currentName, 'Stagger');
  a.update(state({ hp: 90, hitSequence: 20 }), .1); assert.equal(a.currentName, 'Idle'); a.dispose();
});

test('phase is readable under repeated damage, death wins and holds before cleanup', () => {
  const a = controller(), b = controller();
  a.update(state({ phaseIndex: 1, hp: 60 }), .1); assert.equal(a.currentName, 'Phase');
  a.update(state({ phaseIndex: 1, hp: 55, hitSequence: 2 }), .2); assert.equal(a.currentName, 'Phase');
  a.update(state({ phaseIndex: 2, hp: 0, isAlive: false, stunned: 1 }), .1);
  assert.equal(a.currentName, 'Death'); assert.equal(a.finished, false);
  a.update(state(), 1.1); assert.equal(a.currentName, 'Death'); assert.ok(a.opacity < 1);
  assert.equal(b.currentName, 'Idle');
  a.update(state(), .4); assert.equal(a.finished, true);
  a.dispose(); b.dispose();
});

test('all eleven boss GLBs contain eight animated skeletal states and no external dependencies', () => {
  for (const id of Object.keys(BOSS_MODEL_ASSETS)) {
    const bytes = fs.readFileSync(new URL(`../../public/assets/models/${id}.glb`, import.meta.url));
    assert.equal(bytes.readUInt32LE(8), bytes.length, id);
    const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.ok(doc.skins.length > 0, id);
    assert.ok((doc.images ?? []).every((i: { uri?: string }) => !i.uri), id);
    assert.deepEqual(doc.animations.map((a: {name: string}) => a.name).sort(), [...BOSS_ANIMATION_NAMES].sort(), id);
    const joints = new Set(doc.skins.flatMap((s: {joints: number[]}) => s.joints));
    for (const clip of doc.animations) {
      assert.ok(clip.channels.some((c: {target: {node: number}}) => joints.has(c.target.node)), `${id}/${clip.name}`);
      assert.ok(clip.samplers.every((s: {input: number}) => doc.accessors[s.input].count > 1), `${id}/${clip.name}`);
      const paths = new Set(clip.channels.map((c: {target: {node: number; path: string}}) => `${c.target.node}/${c.target.path}`));
      for (const joint of joints) for (const path of ['translation','rotation','scale']) assert.ok(paths.has(`${joint}/${path}`), `${id}/${clip.name}: sparse joint ${joint}/${path}`);
      if (clip.name === 'Death') {
        const duration = Math.max(...clip.samplers.map((s: {input: number}) => doc.accessors[s.input].max[0]));
        assert.ok(BOSS_VICTORY_PRESENTATION_MS / 1000 >= duration + .4, id);
      }
    }
    assert.equal(doc.nodes.filter((n: {name?: string}) => n.name?.includes('_Crest_')).length, 3, id);
  }
});

test('ground correction ignores stopped actions even if their enabled flag and weight remain set', () => {
  for (const clips of Object.values(grounding)) for (const samples of Object.values(clips)) for (const sample of samples) assert.ok(sample.every(Number.isFinite));
  const root = new THREE.Group(); root.userData.restY = 2;
  const curves = grounding.boss_aetherion.Walk;
  const [t,offset] = curves.filter(sample => sample[0] > .05).reduce((best,sample) => sample[1] > best[1] ? sample : best);
  const clips = BOSS_ANIMATION_NAMES.map(name => new THREE.AnimationClip(name, 2, []));
  const a = new BossAnimationController(root, clips, state(), 'boss_aetherion');
  a.actions.Hit!.setEffectiveWeight(100);
  a.update(state({x:1.7*t}),t);
  assert.equal(a.currentName, 'Walk'); assert.equal(a.actions.Hit!.isScheduled(),false);
  assert.ok(Math.abs(root.position.y-(2+offset)) < .0001);
  a.dispose();
});
