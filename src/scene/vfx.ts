import * as THREE from 'three';
import { ELEMENTS } from '../content/elements';
import { AnimationQuality, BossTelegraph, CombatVfxEvent, ElementId, HazardZone } from '../core/types';
import { createMagicCircleTexture } from './materials';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

interface SpellProjectileVfx {
  mesh: THREE.Mesh;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  age: number;
  duration: number;
  color: number;
  trailAccum: number;
}

interface RingBurstVfx {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
}

interface ShockwaveVfx {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
}

const MAX_PARTICLES = 420;
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

/**
 * Zero-GC pooled particle, shockwave torus, projectile trail & 4-stage Spell / Reaction VFX manager.
 */
export class SpellVfxSystem {
  public readonly root = new THREE.Group();
  private particleInst: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private magicCircleTex: THREE.CanvasTexture;
  private ringGeo: THREE.PlaneGeometry;
  private projGeo: THREE.OctahedronGeometry;
  private shockwaveGeo: THREE.TorusGeometry;

  private activeRings: RingBurstVfx[] = [];
  private activeShockwaves: ShockwaveVfx[] = [];
  private activeProjectiles: SpellProjectileVfx[] = [];

  // Reusable boss telegraph indicator
  private telegraphGroup = new THREE.Group();
  private telegraphOuter: THREE.Mesh;
  private telegraphFill: THREE.Mesh;
  private hazardMeshes: Map<string, THREE.Mesh> = new Map();

  public quality: AnimationQuality = 'balanced';

  constructor(maxAnisotropy: number) {
    this.magicCircleTex = createMagicCircleTexture(maxAnisotropy);
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.projGeo = new THREE.OctahedronGeometry(0.34, 0);
    this.shockwaveGeo = new THREE.TorusGeometry(1.0, 0.08, 10, 32);
    this.shockwaveGeo.rotateX(Math.PI / 2);

    // Pooled InstancedMesh particle ring buffer
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInst.frustumCulled = false;
    this.particleInst.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PARTICLES * 3),
      3,
    );

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -99, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.particleInst);

    // Boss ground telegraph meshes (offset Y >= 0.05 + polygonOffset to prevent Z-fighting)
    const tgRingGeo = new THREE.RingGeometry(0.9, 1.0, 36);
    tgRingGeo.rotateX(-Math.PI / 2);
    this.telegraphOuter = new THREE.Mesh(
      tgRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff4455,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const tgFillGeo = new THREE.CircleGeometry(1.0, 36);
    tgFillGeo.rotateX(-Math.PI / 2);
    this.telegraphFill = new THREE.Mesh(
      tgFillGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff3344,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.telegraphOuter.position.y = 0.065;
    this.telegraphFill.position.y = 0.055;
    this.telegraphGroup.add(this.telegraphOuter, this.telegraphFill);
    this.telegraphGroup.visible = false;
    this.root.add(this.telegraphGroup);
  }

  private getQualityScale(): number {
    if (this.quality === 'performance') return 0.45;
    if (this.quality === 'cinematic') return 1.35;
    return 1.0;
  }

  public spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    converge = false,
  ) {
    const scaledCount = Math.max(2, Math.round(count * this.getQualityScale()));
    _tmpColor.setHex(colorHex);
    for (let i = 0; i < scaledCount; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.3) * Math.PI * 0.7;
      const spd = speed * (0.55 + Math.random() * 0.75);

      slot.active = true;
      slot.age = 0;
      slot.life = 0.36 + Math.random() * 0.44;
      slot.size = 0.7 + Math.random() * 0.9;
      slot.color.copy(_tmpColor);

      if (converge) {
        const rad = 1.6 + Math.random() * 1.1;
        slot.x = x + Math.cos(theta) * rad;
        slot.y = y + (Math.random() - 0.2) * 1.4;
        slot.z = z + Math.sin(theta) * rad;
        slot.vx = (x - slot.x) / slot.life;
        slot.vy = (y + 1.2 - slot.y) / slot.life;
        slot.vz = (z - slot.z) / slot.life;
      } else {
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = Math.cos(theta) * Math.cos(phi) * spd;
        slot.vy = Math.abs(Math.sin(phi)) * spd + 1.25;
        slot.vz = Math.sin(theta) * Math.cos(phi) * spd;
      }
    }
  }

  public spawnShockwave(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration = 0.45,
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.activeShockwaves.push({ mesh, age: 0, duration, startScale, endScale });
  }

  public spawnMagicRing(
    x: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    y = 0.08,
    spinSpeed = 1.8,
  ) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.magicCircleTex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.activeRings.push({
      mesh,
      age: 0,
      duration,
      startScale,
      endScale,
      spinSpeed,
    });
  }

  public spawnProjectile(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    colorHex: number,
    duration = 0.28,
    scale = 1.0,
  ) {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 2.3,
      roughness: 0.14,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.scale.setScalar(scale);
    mesh.position.set(fromX, 1.38, fromZ);
    this.root.add(mesh);
    this.activeProjectiles.push({
      mesh,
      fromX,
      fromY: 1.38,
      fromZ,
      toX,
      toY: 1.75,
      toZ,
      age: 0,
      duration,
      color: colorHex,
      trailAccum: 0,
    });
  }

  public handleCombatEvent(ev: CombatVfxEvent) {
    const elColor = ELEMENTS[ev.element]?.colorInt ?? 0x67e8f9;
    const fx = ev.fromX ?? 0;
    const fz = ev.fromZ ?? 4.5;
    const tx = ev.toX ?? 0;
    const tz = ev.toZ ?? -4.2;

    if (ev.type === 'spell_cast') {
      this.spawnMagicRing(fx, fz, elColor, 0.75, 2.9, 0.45, 0.08, 2.4);
      this.spawnParticles(fx, 0.85, fz, elColor, 14, 3.0, true);
    } else if (ev.type === 'spell_hit') {
      const scale = ev.tier === 'supreme' ? 1.75 : ev.tier === 'intermediate' ? 1.25 : 0.92;
      this.spawnProjectile(fx, fz, tx, tz, elColor, 0.24, scale);
      this.spawnMagicRing(tx, tz, elColor, 0.85, ev.tier === 'supreme' ? 5.4 : 3.1, 0.55, 0.09, -2.0);
      if (ev.tier === 'supreme' || ev.isCrit) {
        this.spawnShockwave(tx, 1.4, tz, elColor, 0.5, ev.tier === 'supreme' ? 3.8 : 2.3, 0.36);
      }
      this.spawnParticles(tx, 1.6, tz, elColor, ev.isCrit ? 22 : 12, 6.4, false);
    } else if (ev.type === 'reaction') {
      const els = ev.elements ?? [ev.element];
      els.forEach((e, idx) => {
        const c = ELEMENTS[e].colorInt;
        this.spawnMagicRing(tx, tz, c, 1.0, 4.8 + idx * 0.9, 0.75, 0.1 + idx * 0.03, idx % 2 === 0 ? 2.5 : -2.5);
        this.spawnShockwave(tx, 1.5 + idx * 0.4, tz, c, 0.6, 3.4 + idx * 0.7, 0.48);
        this.spawnParticles(tx, 1.8, tz, c, 16, 7.6, false);
      });
    } else if (ev.type === 'tri_reaction' || ev.type === 'ultimate') {
      const els = ev.elements && ev.elements.length >= 2 ? ev.elements : (['fire', 'water', 'lightning'] as ElementId[]);
      els.forEach((e, idx) => {
        const c = ELEMENTS[e].colorInt;
        const angle = (idx / els.length) * Math.PI * 2;
        const sx = tx + Math.cos(angle) * 5.2;
        const sz = tz + Math.sin(angle) * 5.2;
        this.spawnProjectile(sx, sz, tx, tz, c, 0.36, 1.55);
        this.spawnMagicRing(tx, tz, c, 1.4, 6.6 + idx * 1.1, 1.05, 0.11 + idx * 0.03, idx % 2 === 0 ? 3.0 : -2.6);
        this.spawnShockwave(tx, 1.6 + idx * 0.35, tz, c, 0.7, 4.8 + idx * 0.9, 0.65);
        this.spawnParticles(tx, 2.0, tz, c, 24, 9.4, false);
      });
    } else if (ev.type === 'boss_hit') {
      this.spawnMagicRing(tx, tz, elColor, 0.85, 4.6, 0.55, 0.09, -1.5);
      this.spawnShockwave(tx, 0.6, tz, elColor, 0.5, 3.2, 0.4);
      this.spawnParticles(tx, 0.8, tz, elColor, 18, 6.5, false);
    } else if (ev.type === 'player_dodge') {
      this.spawnShockwave(fx, 0.5, fz, 0x6ee7b7, 0.4, 1.7, 0.25);
      this.spawnParticles(fx, 0.7, fz, 0x6ee7b7, 10, 4.2, false);
    } else if (ev.type === 'channel_mana') {
      this.spawnMagicRing(fx, fz, 0x38bdf8, 1.5, 2.2, 0.42, 0.07, 1.8);
      this.spawnParticles(fx, 0.6, fz, 0x38bdf8, 8, 2.5, true);
    } else if (ev.type === 'phase_shift' || ev.type === 'core_break') {
      this.spawnMagicRing(tx, tz, elColor, 1.2, 7.4, 0.9, 0.12, 2.0);
      this.spawnShockwave(tx, 1.8, tz, elColor, 0.8, 5.4, 0.65);
      this.spawnParticles(tx, 1.8, tz, elColor, 28, 8.8, false);
    }
  }

  public triggerLabCollision(elements: ElementId[], isTri: boolean) {
    const offsets: [number, number][] =
      elements.length >= 3
        ? [
            [-5.4, 0],
            [5.4, 0],
            [0, -5.0],
          ]
        : [
            [-5.2, 0],
            [5.2, 0],
          ];

    elements.forEach((el, idx) => {
      const [ox, oz] = offsets[idx] ?? [0, 4];
      const c = ELEMENTS[el].colorInt;
      this.spawnMagicRing(ox, oz, c, 0.8, 2.6, 0.6, 0.09, 2.2);
      this.spawnProjectile(ox, oz, 0, 0, c, 0.48, 1.5);
      this.spawnParticles(ox, 1.4, oz, c, 12, 3.2, true);
    });

    elements.forEach((el, idx) => {
      const c = ELEMENTS[el].colorInt;
      this.spawnMagicRing(0, 0, c, 0.5, isTri ? 6.8 + idx * 1.0 : 4.8 + idx * 0.7, 1.2, 0.1 + idx * 0.03, idx % 2 === 0 ? 2.4 : -2.4);
      this.spawnShockwave(0, 1.5 + idx * 0.35, 0, c, 0.5, isTri ? 4.8 + idx * 0.8 : 3.4 + idx * 0.6, 0.7);
      this.spawnParticles(0, 1.6, 0, c, isTri ? 26 : 18, 7.8, false);
    });
  }

  public triggerFreeCast(element: ElementId, tier: 'basic' | 'intermediate' | 'supreme', projectileCount: number) {
    const c = ELEMENTS[element].colorInt;
    const fromX = 0;
    const fromZ = 4.2;
    const toX = 0;
    const toZ = -3.4;

    this.spawnMagicRing(fromX, fromZ, c, 0.7, 3.0, 0.65, 0.08, 2.5);
    this.spawnParticles(fromX, 1.1, fromZ, c, 16, 3.2, true);

    const count = Math.max(1, Math.min(5, projectileCount));
    const scale = tier === 'supreme' ? 1.85 : tier === 'intermediate' ? 1.35 : 0.95;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 1.25;
      this.spawnProjectile(fromX + spread * 0.4, fromZ, toX + spread, toZ, c, 0.42 + i * 0.04, scale);
    }

    const endRadius = tier === 'supreme' ? 6.6 : tier === 'intermediate' ? 4.6 : 3.2;
    this.spawnMagicRing(toX, toZ, c, 0.6, endRadius, 1.25, 0.1, -2.2);
    this.spawnShockwave(toX, 1.6, toZ, c, 0.6, endRadius * 0.75, 0.55);
    this.spawnParticles(toX, 1.7, toZ, c, tier === 'supreme' ? 32 : 20, 7.6, false);
  }

  public syncTelegraphAndHazards(telegraph: BossTelegraph | null, hazards: HazardZone[]) {
    if (telegraph) {
      this.telegraphGroup.visible = true;
      this.telegraphGroup.position.set(telegraph.x, 0, telegraph.z);
      const pct = Math.min(1, telegraph.elapsed / Math.max(0.05, telegraph.duration));
      this.telegraphOuter.scale.setScalar(telegraph.radius);
      this.telegraphFill.scale.setScalar(Math.max(0.1, telegraph.radius * pct));
      const outerMat = this.telegraphOuter.material as THREE.MeshBasicMaterial;
      outerMat.color.setHex(telegraph.interruptible ? 0xfde047 : 0xff4455);
    } else {
      this.telegraphGroup.visible = false;
    }

    const activeIds = new Set(hazards.map((h) => h.id));
    for (const [id, mesh] of this.hazardMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.hazardMeshes.delete(id);
      }
    }

    for (const hz of hazards) {
      let mesh = this.hazardMeshes.get(hz.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          map: this.magicCircleTex,
          color: ELEMENTS[hz.element].colorInt,
          transparent: true,
          opacity: hz.isPlayerOwned ? 0.58 : 0.74,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        mesh = new THREE.Mesh(this.ringGeo, mat);
        this.root.add(mesh);
        this.hazardMeshes.set(hz.id, mesh);
      }
      mesh.position.set(hz.x, 0.068, hz.z);
      mesh.scale.setScalar(hz.radius * 2);
      mesh.rotation.y += 0.025;
    }
  }

  public clearAll() {
    for (const r of this.activeRings) {
      this.root.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.activeRings = [];
    for (const sw of this.activeShockwaves) {
      this.root.remove(sw.mesh);
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.activeShockwaves = [];
    for (const p of this.activeProjectiles) {
      this.root.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.activeProjectiles = [];
    for (const mesh of this.hazardMeshes.values()) {
      this.root.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    this.hazardMeshes.clear();
    this.telegraphGroup.visible = false;
  }

  public update(dt: number) {
    // 1. Update pooled particles in-place (zero allocation)
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -99, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 4.2 * dt;

      const t = 1 - p.age / p.life;
      _dummy.position.set(p.x, Math.max(0.08, p.y), p.z);
      _dummy.rotation.set(p.age * 4, p.age * 3, 0);
      _dummy.scale.setScalar(Math.max(0.01, p.size * t));
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
      this.particleInst.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }

    // 2. Update magic rings
    for (let i = this.activeRings.length - 1; i >= 0; i--) {
      const r = this.activeRings[i];
      r.age += dt;
      if (r.age >= r.duration) {
        this.root.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.activeRings.splice(i, 1);
        continue;
      }
      const p = r.age / r.duration;
      const eased = 1 - Math.pow(1 - p, 2);
      const scale = r.startScale + (r.endScale - r.startScale) * eased;
      r.mesh.scale.setScalar(scale);
      r.mesh.rotation.y += r.spinSpeed * dt;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p * p);
    }

    // 3. Update 3D shockwave torus pulses
    for (let i = this.activeShockwaves.length - 1; i >= 0; i--) {
      const sw = this.activeShockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.duration) {
        this.root.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.activeShockwaves.splice(i, 1);
        continue;
      }
      const p = sw.age / sw.duration;
      const eased = 1 - Math.pow(1 - p, 3);
      sw.mesh.scale.setScalar(sw.startScale + (sw.endScale - sw.startScale) * eased);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
    }

    // 4. Update projectiles + sparkling trails
    for (let i = this.activeProjectiles.length - 1; i >= 0; i--) {
      const pr = this.activeProjectiles[i];
      pr.age += dt;
      if (pr.age >= pr.duration) {
        this.spawnParticles(pr.toX, pr.toY, pr.toZ, pr.color, 10, 5.4, false);
        this.root.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.activeProjectiles.splice(i, 1);
        continue;
      }
      const t = pr.age / pr.duration;
      const arcY = Math.sin(t * Math.PI) * 1.15;
      const cx = pr.fromX + (pr.toX - pr.fromX) * t;
      const cy = pr.fromY + (pr.toY - pr.fromY) * t + arcY;
      const cz = pr.fromZ + (pr.toZ - pr.fromZ) * t;
      pr.mesh.position.set(cx, cy, cz);
      pr.mesh.rotation.x += dt * 10;
      pr.mesh.rotation.y += dt * 8;

      pr.trailAccum += dt;
      if (pr.trailAccum >= 0.045) {
        pr.trailAccum = 0;
        this.spawnParticles(cx, cy, cz, pr.color, 2, 1.4, false);
      }
    }
  }

  public dispose() {
    this.clearAll();
    this.magicCircleTex.dispose();
    this.ringGeo.dispose();
    this.projGeo.dispose();
    this.shockwaveGeo.dispose();
    this.particleInst.geometry.dispose();
    (this.particleInst.material as THREE.Material).dispose();
  }
}
