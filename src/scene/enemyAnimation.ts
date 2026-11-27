import * as THREE from 'three';
import type { DungeonEnemySnapshot } from '../core/types';
import { ENEMY_ANIMATION_NAMES } from '../content/enemyAssets';

type EnemyAnimationName = typeof ENEMY_ANIMATION_NAMES[number];

/** Visual state only: attack/hit counters survive multiple simulation steps per render. */
export class EnemyAnimationController {
  readonly mixer: THREE.AnimationMixer;
  readonly actions: Partial<Record<EnemyAnimationName, THREE.AnimationAction>> = {};
  currentName: EnemyAnimationName = 'Idle';
  facing: number;
  hitFlashRemaining = 0;
  private x: number;
  private z: number;
  private hp: number;
  private attackSequence: number;
  private hitSequence: number;
  private telegraphId: string | null = null;
  private time = 0;
  private holdUntil = 0;
  private deathElapsed = 0;
  private deathDuration = 0;
  private dead = false;
  private nextHitReactionAt = 0;
  private root: THREE.Object3D;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[], enemy: DungeonEnemySnapshot) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.x = enemy.x;
    this.z = enemy.z;
    this.hp = enemy.hp;
    this.facing = enemy.facing;
    this.attackSequence = enemy.attackSequence ?? 0;
    this.hitSequence = enemy.hitSequence ?? 0;
    for (const name of ENEMY_ANIMATION_NAMES) {
      const clip = clips.find((c) => c.name.replace(/\.\d+$/, '') === name);
      if (clip) this.actions[name] = this.mixer.clipAction(clip);
    }
    this.play('Idle', true);
  }

  get finished(): boolean {
    return this.dead && this.deathElapsed >= this.deathDuration + 0.3;
  }

  get opacity(): number {
    return this.dead ? THREE.MathUtils.clamp((this.deathDuration + 0.3 - this.deathElapsed) / 0.3, 0, 1) : 1;
  }

  private play(name: EnemyAnimationName, loop: boolean, duration?: number, progress = 0) {
    const action = this.actions[name];
    if (!action) return;
    const previous = this.actions[this.currentName];
    action.stopFading().reset();
    action.enabled = true;
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(duration ? action.getClip().duration / duration : 1);
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.time = progress * action.getClip().duration;
    action.play();
    if (previous && previous !== action) previous.crossFadeTo(action, name === 'Death' ? 0.08 : 0.12, false);
    this.currentName = name;
  }

  update(enemy: DungeonEnemySnapshot, dt: number) {
    this.time += dt;
    this.hitFlashRemaining = Math.max(0, this.hitFlashRemaining - dt);
    if (this.dead) {
      this.deathElapsed += dt;
      this.mixer.update(dt);
      return;
    }
    if (!enemy.isAlive || enemy.hp <= 0) {
      this.dead = true;
      this.deathDuration = this.actions.Death?.getClip().duration ?? 0.6;
      this.holdUntil = Infinity;
      this.play('Death', false);
      this.mixer.update(dt);
      return;
    }

    const dx = enemy.x - this.x, dz = enemy.z - this.z;
    const distance = Math.hypot(dx, dz);
    // Teleports must not cause a fast walking cycle or change the attack heading.
    const speed = dt > 0 && distance < 4 ? distance / dt : 0;
    const moving = speed > 0.12 && enemy.stunned <= 0;
    const attacked = (enemy.attackSequence ?? 0) !== this.attackSequence;
    const hit = (enemy.hitSequence ?? 0) !== this.hitSequence || enemy.hp < this.hp;
    const telegraph = enemy.telegraph;
    const interrupted = this.telegraphId !== null && telegraph === null && this.time < this.holdUntil;

    if (hit) this.hitFlashRemaining = 0.1;
    if (interrupted || (enemy.stunned > 0 && ['Attack', 'Walk'].includes(this.currentName))) this.holdUntil = 0;
    if (hit && this.time >= this.nextHitReactionAt) {
      this.play('Hit', false, 0.24);
      this.holdUntil = this.time + 0.24;
      this.nextHitReactionAt = this.time + 0.24;
    } else if (enemy.stunned <= 0 && (attacked || (telegraph && (telegraph.id !== this.telegraphId || (this.currentName !== 'Attack' && this.time >= this.holdUntil))))) {
      const duration = telegraph?.duration ?? 0.48;
      const progress = telegraph ? THREE.MathUtils.clamp(telegraph.elapsed / duration, 0, 0.99) : 0;
      this.play('Attack', false, duration, progress);
      this.holdUntil = this.time + duration * (1 - progress);
    } else if (!telegraph && this.time >= this.holdUntil) {
      const name = moving ? 'Walk' : 'Idle';
      if (this.currentName !== name) this.play(name, true);
      if (name === 'Walk') this.actions.Walk?.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 1.7, 0.5, 2));
    }

    this.facing = moving && this.time >= this.holdUntil ? Math.atan2(dx, dz) : enemy.facing;
    this.x = enemy.x; this.z = enemy.z; this.hp = enemy.hp;
    this.attackSequence = enemy.attackSequence ?? 0;
    this.hitSequence = enemy.hitSequence ?? 0;
    this.telegraphId = telegraph?.id ?? null;
    if (this.currentName === 'Attack' && telegraph) {
      const action = this.actions.Attack;
      if (action) {
        // Sample the simulation's wind-up, including slows; the strike ends with its damage.
        action.setEffectiveTimeScale(0);
        action.time = THREE.MathUtils.clamp(telegraph.elapsed / telegraph.duration, 0, 0.999) * action.getClip().duration;
      }
    }
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}
