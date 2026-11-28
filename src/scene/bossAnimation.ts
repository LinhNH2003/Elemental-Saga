import * as THREE from 'three';
import type { BossTelegraph, CombatSnapshot } from '../core/types';
import { BOSS_ANIMATION_NAMES } from '../content/bossAssets';
import groundingData from '../content/bossGrounding.json';

export interface BossVisualState {
  x: number; z: number; facing: number; hp: number; isAlive: boolean;
  stunned: number; staggerBrokenTimer?: number; phaseIndex?: number;
  telegraph: BossTelegraph | null; attackSequence?: number; hitSequence?: number;
}
type BossAnimationName = typeof BOSS_ANIMATION_NAMES[number];

export function arenaBossVisualState(s: CombatSnapshot): BossVisualState {
  return { x: s.bossX, z: s.bossZ, facing: Math.atan2(s.playerX - s.bossX, s.playerZ - s.bossZ), hp: s.bossHp,
    isAlive: s.bossHp > 0 && s.outcome !== 'victory', stunned: s.bossStunned, staggerBrokenTimer: s.bossStaggerBroken,
    phaseIndex: s.bossPhaseIndex, telegraph: s.bossTelegraph, attackSequence: s.bossAttackSequence, hitSequence: s.bossHitSequence };
}

/** Simulation drives wind-up and interruptions; the mixer never changes damage timing. */
export class BossAnimationController {
  readonly mixer: THREE.AnimationMixer;
  readonly actions: Partial<Record<BossAnimationName, THREE.AnimationAction>> = {};
  currentName: BossAnimationName = 'Idle';
  facing: number;
  hitFlashRemaining = 0;
  private previous: BossVisualState;
  private clock = 0;
  private holdUntil = 0;
  private nextHit = 0;
  private dead = false;
  private deathElapsed = 0;
  private deathDuration = 0;
  private wasStaggered = false;

  constructor(private root: THREE.Object3D, clips: THREE.AnimationClip[], initial: BossVisualState, private assetId?: string) {
    this.previous = { ...initial, telegraph: null };
    this.facing = initial.facing;
    this.mixer = new THREE.AnimationMixer(root);
    for (const name of BOSS_ANIMATION_NAMES) {
      const clip = clips.find(c => c.name.replace(/\.\d+$/, '') === name);
      if (clip) this.actions[name] = this.mixer.clipAction(clip);
    }
    this.play('Idle', true);
  }

  get finished() { return this.dead && this.deathElapsed >= this.deathDuration + .4; }
  get opacity() { return this.dead ? THREE.MathUtils.clamp((this.deathDuration + .4 - this.deathElapsed) / .4, 0, 1) : 1; }

  private play(name: BossAnimationName, loop = false, duration?: number) {
    const next = this.actions[name];
    if (!next) return;
    const old = this.actions[this.currentName];
    next.stopFading().reset().setEffectiveWeight(1).setEffectiveTimeScale(duration ? next.getClip().duration / duration : 1);
    next.enabled = true;
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.play();
    if (old && old !== next) old.crossFadeTo(next, name === 'Death' ? .08 : .12, false);
    this.currentName = name;
  }

  update(s: BossVisualState, dt: number) {
    this.clock += dt;
    this.hitFlashRemaining = Math.max(0, this.hitFlashRemaining - dt);
    if (this.dead) { this.deathElapsed += dt; this.mixer.update(dt); this.ground(); return; }
    if (!s.isAlive || s.hp <= 0) {
      this.dead = true;
      this.deathDuration = this.actions.Death?.getClip().duration ?? .8;
      this.play('Death'); this.mixer.update(dt); this.ground(); return;
    }
    const p = this.previous;
    const distance = Math.hypot(s.x - p.x, s.z - p.z);
    const speed = dt > 0 && distance < 4 ? distance / dt : 0;
    const staggered = s.stunned > 0 || (s.staggerBrokenTimer ?? 0) > 0;
    const phase = (s.phaseIndex ?? 0) !== (p.phaseIndex ?? 0);
    const hit = s.hp < p.hp || (s.hitSequence ?? 0) !== (p.hitSequence ?? 0);
    if (hit) this.hitFlashRemaining = .1;
    if (p.telegraph && !s.telegraph && ['Attack', 'Cast'].includes(this.currentName)) this.holdUntil = 0;
    if (staggered) {
      if (!this.wasStaggered) this.play('Stagger', false, .5);
      this.holdUntil = 0;
    } else if (phase) {
      this.play('Phase', false, .85); this.holdUntil = this.clock + .85;
    } else if (this.currentName === 'Phase' && this.clock < this.holdUntil) {
      // Phase announcement remains readable under damage-over-time ticks.
    } else if (hit && this.clock >= this.nextHit) {
      this.play('Hit', false, .25); this.holdUntil = this.clock + .25; this.nextHit = this.clock + .55;
    } else if (this.clock >= this.holdUntil || s.telegraph?.id !== p.telegraph?.id) {
      if (s.telegraph) {
        const name = ['circle', 'ring'].includes(s.telegraph.type) ? 'Cast' : 'Attack';
        if (this.currentName !== name || s.telegraph.id !== p.telegraph?.id) this.play(name);
      } else if ((s.attackSequence ?? 0) !== (p.attackSequence ?? 0)) {
        this.play('Attack', false, .5); this.holdUntil = this.clock + .5;
      } else {
        const name = speed > .12 ? 'Walk' : 'Idle';
        if (this.currentName !== name) this.play(name, true);
        if (name === 'Walk') this.actions.Walk?.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 1.7, .55, 1.7));
      }
    }
    if (!staggered && s.telegraph && ['Attack', 'Cast'].includes(this.currentName)) {
      const a = this.actions[this.currentName]!;
      a.setEffectiveTimeScale(0);
      a.time = THREE.MathUtils.clamp(s.telegraph.elapsed / Math.max(.01, s.telegraph.duration), 0, .999) * a.getClip().duration;
    }
    this.facing = s.telegraph || staggered || this.clock < this.holdUntil || speed <= .12 ? s.facing : Math.atan2(s.x - p.x, s.z - p.z);
    this.wasStaggered = staggered;
    this.previous = { ...s, telegraph: s.telegraph ? { ...s.telegraph } : null };
    this.mixer.update(dt);
    this.ground();
  }

  private ground() {
    const curves = (groundingData as Record<string, Record<string, number[][]>>)[this.assetId ?? ''];
    if (!curves || this.root.userData.restY === undefined) return;
    let offset = 0, total = 0;
    for (const [name, action] of Object.entries(this.actions)) {
      if (!action.isScheduled() || !action.enabled || action.getEffectiveWeight() <= 0) continue;
      const samples = curves[name];
      if (!samples) continue;
      const t = action.time;
      const right = samples.findIndex(sample => sample[0] >= t);
      const b = samples[right < 0 ? samples.length - 1 : right], a = samples[Math.max(0, right - 1)];
      const value = right < 0 ? b[1] : THREE.MathUtils.lerp(a[1], b[1], b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]));
      offset += value * action.getEffectiveWeight(); total += action.getEffectiveWeight();
    }
    this.root.position.y = this.root.userData.restY + (total > 0 ? offset / total : 0);
  }

  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); }
}
