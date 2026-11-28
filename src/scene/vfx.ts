import * as THREE from 'three';
import { ELEMENTS } from '../content/elements';
import { AnimationQuality, BossTelegraph, CombatVfxEvent, ElementId, HazardZone, TargetingType } from '../core/types';
import { cloneVfxPart, preloadVfxAssets } from './assetLoader';
import { createMagicCircleTexture } from './materials';
import { VfxShaderBank } from './vfxShaders';
import { EnvironmentFieldVisual } from './environmentFieldVisuals';

export type MagicCircleKind = ElementId | 'reaction' | 'tri';
export type ReactionBurstKind = 'React_Dual' | 'React_Control' | 'React_Break' | 'React_Tri';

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
  obj: THREE.Object3D;
  shaderMats: THREE.ShaderMaterial[];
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
  spin: boolean;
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
  shaderMat: THREE.ShaderMaterial;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
}

interface BurstModelVfx {
  obj: THREE.Object3D;
  shaderMats: THREE.ShaderMaterial[];
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
  dropFromY?: number;
  endY?: number;
}

const MAX_PARTICLES = 420;
const _tmpColor = new THREE.Color();

const ALL_CIRCLE_KEYS: MagicCircleKind[] = [
  'fire',
  'water',
  'ice',
  'lightning',
  'wind',
  'earth',
  'nature',
  'light',
  'dark',
  'reaction',
  'tri',
];

function disposeObjectMaterials(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mat = (child as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    }
  });
}

/**
 * Zero-GC pooled glowing particle sprite system, procedural-noise GLSL elemental shaders,
 * smooth NURBS ribbon/core VFX GLBs, shockwave ripples, and per-element Magic Circle manager.
 */
export class SpellVfxSystem {
  public readonly root = new THREE.Group();
  private shaderBank: VfxShaderBank;
  private elapsed = 0;

  private particlePoints: THREE.Points;
  private particleGeo: THREE.BufferGeometry;
  private posArray = new Float32Array(MAX_PARTICLES * 3);
  private colArray = new Float32Array(MAX_PARTICLES * 3);
  private sizeArray = new Float32Array(MAX_PARTICLES);
  private alphaArray = new Float32Array(MAX_PARTICLES);
  private posAttr: THREE.BufferAttribute;
  private colAttr: THREE.BufferAttribute;
  private sizeAttr: THREE.BufferAttribute;
  private alphaAttr: THREE.BufferAttribute;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private fallbackCircleTex: THREE.CanvasTexture;
  private circleTexMap = new Map<MagicCircleKind, THREE.Texture>();
  private ringGeo: THREE.PlaneGeometry;
  private projFallbackGeo: THREE.SphereGeometry;
  private shockwaveGeo: THREE.TorusGeometry;

  private activeRings: RingBurstVfx[] = [];
  private activeShockwaves: ShockwaveVfx[] = [];
  private activeProjectiles: SpellProjectileVfx[] = [];
  private activeBursts: BurstModelVfx[] = [];

  private telegraphGroup = new THREE.Group();
  private telegraphOuter: THREE.Mesh;
  private telegraphFill: THREE.Mesh;
  private hazardMeshes: Map<string, THREE.Group> = new Map();
  private environmentalFields = new Map<string, EnvironmentFieldVisual>();
  private totemGeo: THREE.OctahedronGeometry;
  private fieldHaloGeo: THREE.RingGeometry;

  public quality: AnimationQuality = 'balanced';

  constructor(maxAnisotropy: number) {
    this.shaderBank = new VfxShaderBank(maxAnisotropy);
    this.fallbackCircleTex = createMagicCircleTexture(maxAnisotropy);
    this.preloadCircleTextures(maxAnisotropy);
    preloadVfxAssets();

    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.projFallbackGeo = new THREE.SphereGeometry(0.32, 18, 14);
    this.shockwaveGeo = new THREE.TorusGeometry(1.0, 0.085, 16, 48);
    this.shockwaveGeo.rotateX(Math.PI / 2);
    this.totemGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.fieldHaloGeo = new THREE.RingGeometry(0.84, 1.0, 48);
    this.fieldHaloGeo.rotateX(-Math.PI / 2);

    this.particleGeo = new THREE.BufferGeometry();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.posArray[i * 3 + 1] = -99;
      this.colArray[i * 3] = 1;
      this.colArray[i * 3 + 1] = 1;
      this.colArray[i * 3 + 2] = 1;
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
    }

    this.posAttr = new THREE.BufferAttribute(this.posArray, 3);
    this.colAttr = new THREE.BufferAttribute(this.colArray, 3);
    this.sizeAttr = new THREE.BufferAttribute(this.sizeArray, 1);
    this.alphaAttr = new THREE.BufferAttribute(this.alphaArray, 1);
    this.particleGeo.setAttribute('position', this.posAttr);
    this.particleGeo.setAttribute('color', this.colAttr);
    this.particleGeo.setAttribute('aSize', this.sizeAttr);
    this.particleGeo.setAttribute('aAlpha', this.alphaAttr);

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const pMat = this.shaderBank.createParticleMaterial(dpr);
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.root.add(this.particlePoints);

    const tgRingGeo = new THREE.RingGeometry(0.9, 1.0, 48);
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
    const tgFillGeo = new THREE.CircleGeometry(1.0, 48);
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

  private preloadCircleTextures(maxAnisotropy: number) {
    if (typeof window === 'undefined') return;
    const texLoader = new THREE.TextureLoader();
    for (const key of ALL_CIRCLE_KEYS) {
      texLoader.load(
        `/assets/vfx/circle_${key}.png`,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAnisotropy;
          this.circleTexMap.set(key, tex);
        },
        undefined,
        () => {
          // Keep procedural fallbackCircleTex silently
        },
      );
    }
  }

  private getCircleTexture(kind?: MagicCircleKind): THREE.Texture {
    if (kind && this.circleTexMap.has(kind)) {
      return this.circleTexMap.get(kind)!;
    }
    return this.fallbackCircleTex;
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
      slot.size = 1.65 + Math.random() * 1.95;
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
    const shaderMat = this.shaderBank.createShockwaveMaterial(colorHex);
    shaderMat.uniforms.uTime.value = this.elapsed;
    const mesh = new THREE.Mesh(this.shockwaveGeo, shaderMat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.activeShockwaves.push({ mesh, shaderMat, age: 0, duration, startScale, endScale });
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
    circleKind?: MagicCircleKind,
  ) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.getCircleTexture(circleKind),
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
    element: ElementId = 'fire',
  ) {
    const glbModel = cloneVfxPart(`Proj_${element}`, colorHex, true);
    let obj: THREE.Object3D;
    let shaderMats: THREE.ShaderMaterial[];
    const spin = element === 'fire' || element === 'wind' || element === 'earth' || element === 'dark';

    if (glbModel) {
      shaderMats = this.shaderBank.applyElementShaderToVfxGroup(glbModel, element, colorHex);
      glbModel.scale.setScalar(scale * 1.15);
      glbModel.position.set(fromX, 1.38, fromZ);
      glbModel.lookAt(toX, 1.75, toZ);
      obj = glbModel;
    } else {
      const mat = this.shaderBank.createCoreMaterial(element, colorHex);
      shaderMats = [mat];
      const mesh = new THREE.Mesh(this.projFallbackGeo, mat);
      mesh.scale.setScalar(scale);
      mesh.position.set(fromX, 1.38, fromZ);
      obj = mesh;
    }

    for (const mat of shaderMats) {
      mat.uniforms.uTime.value = this.elapsed;
    }

    this.root.add(obj);
    this.activeProjectiles.push({
      obj,
      shaderMats,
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
      spin,
    });
  }

  public spawnBurstModel(
    partName: string,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration: number,
    spinSpeed = 2.6,
    dropFromY?: number,
    element: ElementId = 'fire',
  ) {
    const model = cloneVfxPart(partName, colorHex, true);
    if (!model) return;
    const shaderMats = this.shaderBank.applyElementShaderToVfxGroup(model, element, colorHex);
    for (const mat of shaderMats) {
      mat.uniforms.uTime.value = this.elapsed;
    }
    model.position.set(x, dropFromY ?? y, z);
    model.scale.setScalar(startScale);
    this.root.add(model);
    this.activeBursts.push({
      obj: model,
      shaderMats,
      age: 0,
      duration,
      startScale,
      endScale,
      spinSpeed,
      dropFromY,
      endY: y,
    });
  }

  private spawnTargetingShape(
    targeting: TargetingType | undefined,
    element: ElementId,
    elColor: number,
    fx: number,
    fz: number,
    tx: number,
    tz: number,
    isSupreme: boolean,
  ) {
    if (!targeting) return;
    if (targeting === 'shield') {
      this.spawnBurstModel('Cast_Shield', fx, 1.15, fz, elColor, 0.4, 1.15, 0.72, 1.8, undefined, element);
    } else if (targeting === 'nova') {
      this.spawnBurstModel('Cast_Nova', tx, 0.45, tz, elColor, 0.35, isSupreme ? 2.4 : 1.65, 0.52, 3.2, undefined, element);
    } else if (targeting === 'aoe' && isSupreme) {
      this.spawnBurstModel('Cast_Meteor', tx, 0.6, tz, elColor, 1.1, 1.45, 0.52, 4.0, 7.5, element);
    } else if (targeting === 'beam') {
      const beam = cloneVfxPart('Cast_Beam', elColor, true);
      if (beam) {
        const shaderMats = this.shaderBank.applyElementShaderToVfxGroup(beam, element, elColor);
        for (const mat of shaderMats) {
          mat.uniforms.uTime.value = this.elapsed;
        }
        const dist = Math.max(1.0, Math.hypot(tx - fx, tz - fz));
        beam.position.set((fx + tx) * 0.5, 1.4, (fz + tz) * 0.5);
        beam.lookAt(tx, 1.4, tz);
        beam.scale.set(isSupreme ? 1.4 : 1.0, isSupreme ? 1.4 : 1.0, dist);
        this.root.add(beam);
        this.activeBursts.push({
          obj: beam,
          shaderMats,
          age: 0,
          duration: 0.42,
          startScale: 1.0,
          endScale: 0.35,
          spinSpeed: 0,
        });
      }
    }
  }

  public handleCombatEvent(ev: CombatVfxEvent) {
    const elColor = ELEMENTS[ev.element]?.colorInt ?? 0x67e8f9;
    const fx = ev.fromX ?? 0;
    const fz = ev.fromZ ?? 4.5;
    const tx = ev.toX ?? 0;
    const tz = ev.toZ ?? -4.2;

    if (ev.type === 'spell_cast') {
      this.spawnMagicRing(fx, fz, elColor, 0.75, 2.9, 0.48, 0.08, 2.4, ev.element);
      this.spawnParticles(fx, 0.85, fz, elColor, 14, 3.0, true);
      if (ev.targeting === 'shield') {
        this.spawnTargetingShape('shield', ev.element, elColor, fx, fz, tx, tz, ev.tier === 'supreme');
      }
    } else if (ev.type === 'omega_cast') {
      this.spawnMagicRing(fx, fz, 0xfde047, 1.1, 4.4, 0.64, 0.13, 2.8, 'tri');
      this.spawnShockwave(fx, 0.9, fz, 0xfde047, 0.8, 4.8, 0.5);
      this.spawnParticles(fx, 1.3, fz, 0xfde047, 24, 5.6, true);
    } else if (ev.type === 'familiar_bolt') {
      this.spawnProjectile(fx, fz, tx, tz, elColor, 0.28, 0.55, ev.element);
      this.spawnParticles(tx, 1.1, tz, elColor, 6, 3.5, false);
    } else if (ev.type === 'spell_hit') {
      if (ev.targeting === 'self') {
        this.spawnMagicRing(fx, fz, elColor, 0.9, 3.6, 0.65, 0.1, 2.8, ev.element);
        this.spawnShockwave(fx, 1.0, fz, elColor, 0.5, 2.5, 0.42);
        this.spawnParticles(fx, 1.1, fz, elColor, 18, 4.2, false);
        return;
      }
      if (ev.targeting === 'field') {
        this.spawnMagicRing(tx, tz, elColor, 1.2, 6.2, 0.72, 0.1, -2.4, ev.element);
        this.spawnShockwave(tx, 0.4, tz, elColor, 0.7, 4.4, 0.5);
        this.spawnParticles(tx, 0.9, tz, elColor, 22, 5.8, false);
        return;
      }
      const scale = ev.tier === 'supreme' ? 1.75 : ev.tier === 'intermediate' ? 1.25 : 0.92;
      this.spawnProjectile(fx, fz, tx, tz, elColor, 0.24, scale, ev.element);
      if (ev.additionalProjectile) {
        this.spawnProjectile(fx + 0.55, fz, tx - 0.14, tz, elColor, 0.31, scale * 0.9, ev.element);
      }
      this.spawnMagicRing(tx, tz, elColor, 0.85, ev.tier === 'supreme' ? 5.4 : 3.1, 0.55, 0.09, -2.0, ev.element);
      this.spawnTargetingShape(ev.targeting, ev.element, elColor, fx, fz, tx, tz, ev.tier === 'supreme');
      if (ev.tier === 'supreme' || ev.isCrit) {
        this.spawnShockwave(tx, 1.4, tz, elColor, 0.5, ev.tier === 'supreme' ? 3.8 : 2.3, 0.36);
      }
      this.spawnParticles(tx, 1.6, tz, elColor, ev.isCrit ? 22 : 12, 6.4, false);
    } else if (ev.type === 'reaction') {
      const els = ev.elements ?? [ev.element];
      this.spawnMagicRing(tx, tz, elColor, 1.1, 6.2, 0.88, 0.12, 2.8, 'reaction');
      this.spawnBurstModel('React_Dual', tx, 0.1, tz, elColor, 0.45, 1.35, 0.75, 2.4, undefined, ev.element);
      els.forEach((e, idx) => {
        const c = ELEMENTS[e].colorInt;
        this.spawnMagicRing(tx, tz, c, 0.9, 4.6 + idx * 0.9, 0.75, 0.09 + idx * 0.02, idx % 2 === 0 ? 2.5 : -2.5, e);
        this.spawnShockwave(tx, 1.5 + idx * 0.4, tz, c, 0.6, 3.4 + idx * 0.7, 0.48);
        this.spawnParticles(tx, 1.8, tz, c, 16, 7.6, false);
      });
    } else if (ev.type === 'tri_reaction' || ev.type === 'ultimate') {
      const els = ev.elements && ev.elements.length >= 2 ? ev.elements : (['fire', 'water', 'lightning'] as ElementId[]);
      this.spawnMagicRing(tx, tz, 0xfde047, 1.6, 8.2, 1.25, 0.13, 2.4, 'tri');
      this.spawnBurstModel('React_Tri', tx, 0.05, tz, elColor, 0.35, 1.35, 1.15, 2.2, undefined, els[0]);
      els.forEach((e, idx) => {
        const c = ELEMENTS[e].colorInt;
        const angle = (idx / els.length) * Math.PI * 2;
        const sx = tx + Math.cos(angle) * 5.2;
        const sz = tz + Math.sin(angle) * 5.2;
        this.spawnProjectile(sx, sz, tx, tz, c, 0.36, 1.55, e);
        this.spawnMagicRing(tx, tz, c, 1.3, 6.4 + idx * 1.0, 1.05, 0.1 + idx * 0.02, idx % 2 === 0 ? 3.0 : -2.6, e);
        this.spawnShockwave(tx, 1.6 + idx * 0.35, tz, c, 0.7, 4.8 + idx * 0.9, 0.65);
        this.spawnParticles(tx, 2.0, tz, c, 24, 9.4, false);
      });
    } else if (ev.type === 'boss_hit') {
      this.spawnMagicRing(tx, tz, elColor, 0.85, 4.6, 0.55, 0.09, -1.5, ev.element);
      this.spawnShockwave(tx, 0.6, tz, elColor, 0.5, 3.2, 0.4);
      this.spawnParticles(tx, 0.8, tz, elColor, 18, 6.5, false);
    } else if (ev.type === 'player_dodge') {
      this.spawnMagicRing(fx, fz, 0x6ee7b7, 0.5, 2.1, 0.32, 0.07, 3.2, 'wind');
      this.spawnShockwave(fx, 0.5, fz, 0x6ee7b7, 0.4, 1.7, 0.25);
      this.spawnParticles(fx, 0.7, fz, 0x6ee7b7, 10, 4.2, false);
    } else if (ev.type === 'channel_mana') {
      this.spawnMagicRing(fx, fz, 0x38bdf8, 1.5, 2.4, 0.45, 0.07, 1.8, 'water');
      this.spawnParticles(fx, 0.6, fz, 0x38bdf8, 8, 2.5, true);
    } else if (ev.type === 'phase_shift' || ev.type === 'core_break') {
      this.spawnMagicRing(tx, tz, elColor, 1.2, 7.4, 0.9, 0.12, 2.0, ev.element);
      this.spawnBurstModel(
        ev.type === 'core_break' ? 'React_Break' : 'React_Control',
        tx,
        0.2,
        tz,
        elColor,
        0.4,
        1.4,
        0.8,
        2.8,
        undefined,
        ev.element,
      );
      this.spawnShockwave(tx, 1.8, tz, elColor, 0.8, 5.4, 0.65);
      this.spawnParticles(tx, 1.8, tz, elColor, 28, 8.8, false);
    } else if (ev.type === 'field_reaction') {
      const fxColor = ev.colorHex ? Number.parseInt(ev.colorHex.replace('#', ''), 16) : elColor;
      this.spawnMagicRing(tx, tz, fxColor, 1.0, 6.2, 0.85, 0.11, 2.6, 'reaction');
      this.spawnBurstModel('React_Dual', tx, 0.15, tz, fxColor, 0.45, 1.35, 0.72, 2.5, undefined, ev.element);
      this.spawnShockwave(tx, 1.2, tz, fxColor, 0.7, 4.8, 0.52);
      this.spawnParticles(tx, 1.4, tz, fxColor, 22, 7.2, false);
    } else if (ev.type === 'stagger_break') {
      this.spawnMagicRing(tx, tz, 0xfde047, 1.1, 7.6, 0.95, 0.14, -2.8, 'tri');
      this.spawnBurstModel('React_Break', tx, 0.25, tz, 0xfde047, 0.5, 1.65, 0.85, 3.2, undefined, ev.element);
      this.spawnShockwave(tx, 1.9, tz, 0xf59e0b, 0.9, 6.2, 0.68);
      this.spawnParticles(tx, 1.9, tz, 0xfde047, 32, 9.4, false);
    } else if (ev.type === 'punish_burst') {
      this.spawnMagicRing(tx, tz, 0xf43f5e, 1.3, 8.6, 1.05, 0.15, 3.2, 'tri');
      this.spawnMagicRing(tx, tz, 0xfde047, 0.9, 6.4, 0.9, 0.12, -2.6, ev.element);
      this.spawnBurstModel('React_Tri', tx, 0.25, tz, 0xf43f5e, 0.55, 1.85, 0.95, 3.4, undefined, ev.element);
      this.spawnShockwave(tx, 2.0, tz, 0xfde047, 1.0, 7.0, 0.72);
      this.spawnParticles(tx, 2.0, tz, 0xf43f5e, 36, 10.5, false);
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
      this.spawnMagicRing(ox, oz, c, 0.8, 2.8, 0.65, 0.09, 2.2, el);
      this.spawnProjectile(ox, oz, 0, 0, c, 0.48, 1.5, el);
      this.spawnParticles(ox, 1.4, oz, c, 12, 3.2, true);
    });

    this.spawnMagicRing(0, 0, isTri ? 0xfde047 : 0xff9b6a, 0.8, isTri ? 7.8 : 5.6, 1.25, 0.12, 2.4, isTri ? 'tri' : 'reaction');
    this.spawnBurstModel(
      isTri ? 'React_Tri' : 'React_Dual',
      0,
      0.1,
      0,
      ELEMENTS[elements[0]].colorInt,
      0.4,
      1.4,
      1.1,
      2.4,
      undefined,
      elements[0],
    );

    elements.forEach((el, idx) => {
      const c = ELEMENTS[el].colorInt;
      this.spawnMagicRing(0, 0, c, 0.5, isTri ? 6.8 + idx * 1.0 : 4.8 + idx * 0.7, 1.2, 0.09 + idx * 0.02, idx % 2 === 0 ? 2.4 : -2.4, el);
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

    this.spawnMagicRing(fromX, fromZ, c, 0.7, 3.0, 0.65, 0.08, 2.5, element);
    this.spawnParticles(fromX, 1.1, fromZ, c, 16, 3.2, true);

    const count = Math.max(1, Math.min(5, projectileCount));
    const scale = tier === 'supreme' ? 1.85 : tier === 'intermediate' ? 1.35 : 0.95;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 1.25;
      this.spawnProjectile(fromX + spread * 0.4, fromZ, toX + spread, toZ, c, 0.42 + i * 0.04, scale, element);
    }

    const endRadius = tier === 'supreme' ? 6.6 : tier === 'intermediate' ? 4.6 : 3.2;
    this.spawnMagicRing(toX, toZ, c, 0.6, endRadius, 1.25, 0.1, -2.2, element);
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
      outerMat.color.setHex(telegraph.interruptible && !telegraph.isPveTrap ? 0xfde047 : 0xff4455);
    } else {
      this.telegraphGroup.visible = false;
    }

    const activeIds = new Set(hazards.map((h) => h.id));
    for (const [id, group] of this.hazardMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.environmentalFields.get(id)?.dispose();
        this.environmentalFields.delete(id);
        this.root.remove(group);
        disposeObjectMaterials(group);
        this.hazardMeshes.delete(id);
      }
    }

    for (const hz of hazards) {
      let group = this.hazardMeshes.get(hz.id);
      if (!group) {
        group = new THREE.Group();
        const elColor = ELEMENTS[hz.element].colorInt;
        const baseMat = new THREE.MeshBasicMaterial({
          map: this.getCircleTexture(hz.element),
          color: elColor,
          transparent: true,
          opacity: hz.friendly ? 0.72 : hz.isPlayerOwned ? 0.62 : 0.74,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const baseRing = new THREE.Mesh(this.ringGeo, baseMat);
        baseRing.name = 'base_ring';
        baseRing.scale.setScalar(2);
        group.add(baseRing);

        // Distinct perimeter halo for tactical environmental fields
        if (hz.fieldKind) {
          const haloMat = new THREE.MeshBasicMaterial({
            color: hz.friendly ? 0x6ee7b7 : elColor,
            transparent: true,
            opacity: hz.friendly ? 0.75 : 0.55,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
          });
          const halo = new THREE.Mesh(this.fieldHaloGeo, haloMat);
          halo.position.y = 0.02;
          halo.name = 'halo_ring';
          group.add(halo);
        }

        // Floating crystalline pillar for Lightning Totem
        if (hz.fieldKind === 'totem') {
          const totemMat = new THREE.MeshBasicMaterial({
            color: 0xd8b4fe,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
          });
          const totem = new THREE.Mesh(this.totemGeo, totemMat);
          totem.scale.set(0.32, 0.75, 0.32);
          totem.position.y = 0.42;
          totem.name = 'totem_crystal';
          group.add(totem);
        }

        this.root.add(group);
        this.hazardMeshes.set(hz.id, group);
      }
      group.position.set(hz.x, 0.068, hz.z);
      group.scale.setScalar(hz.radius);
      let field = this.environmentalFields.get(hz.id);
      if (field && field.kind !== hz.fieldKind) {
        field.dispose(); this.environmentalFields.delete(hz.id); field = undefined;
      }
      if (hz.fieldKind && !field) {
        field = new EnvironmentFieldVisual(hz);
        group.add(field.root);
        this.environmentalFields.set(hz.id, field);
        const oldTotem = group.getObjectByName('totem_crystal');
        if (oldTotem) { oldTotem.removeFromParent(); disposeObjectMaterials(oldTotem); }
      }
      field?.update(hz, this.elapsed, this.quality);
      const baseRing = group.getObjectByName('base_ring') as THREE.Mesh | undefined;
      if (baseRing) {
        baseRing.rotation.y = this.elapsed * (hz.fieldKind === 'gravity' ? -0.4 : hz.friendly ? 0.15 : 0.25);
        const baseMat = baseRing.material as THREE.MeshBasicMaterial;
        baseMat.color.setHex(ELEMENTS[hz.element].colorInt);
        baseMat.opacity = hz.fieldKind ? 0.25 : hz.friendly ? 0.72 : hz.isPlayerOwned ? 0.62 : 0.74;
        if (hz.mutation?.color) {
          baseMat.color.set(hz.mutation.color);
          baseMat.opacity = 0.85;
        } else if (hz.hazardKind === 'death_bomb' || hz.hazardKind === 'teleporter_warn') {
          const pulse = 0.6 + Math.abs(Math.sin(this.elapsed * 12)) * 0.35;
          baseMat.color.setHex(hz.hazardKind === 'death_bomb' ? 0xfb7185 : 0xc084fc);
          baseMat.opacity = pulse;
        }
      }
      const haloRing = group.getObjectByName('halo_ring') as THREE.Mesh | undefined;
      if (haloRing && hz.mutation?.color) {
        const haloMat = haloRing.material as THREE.MeshBasicMaterial;
        haloMat.color.set(hz.mutation.color);
        haloMat.opacity = 0.85;
      }
      const totem = group.getObjectByName('totem_crystal');
      if (totem) {
        totem.rotation.y += 0.07;
        totem.position.y = 0.36 + Math.sin(this.elapsed * 4.2) * 0.08;
      }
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
      sw.shaderMat.dispose();
    }
    this.activeShockwaves = [];
    for (const pr of this.activeProjectiles) {
      this.root.remove(pr.obj);
      disposeObjectMaterials(pr.obj);
    }
    this.activeProjectiles = [];
    for (const b of this.activeBursts) {
      this.root.remove(b.obj);
      disposeObjectMaterials(b.obj);
    }
    this.activeBursts = [];
    for (const field of this.environmentalFields.values()) field.dispose();
    this.environmentalFields.clear();
    for (const group of this.hazardMeshes.values()) {
      this.root.remove(group);
      disposeObjectMaterials(group);
    }
    this.hazardMeshes.clear();
    this.telegraphGroup.visible = false;
  }

  public update(dt: number) {
    this.elapsed += dt;

    // 1. Update pooled glowing particle sprites in-place (zero allocation)
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.posArray[i * 3 + 1] = -99;
        this.sizeArray[i] = 0;
        this.alphaArray[i] = 0;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 4.2 * dt;

      const t = p.age / p.life;
      const lifeCurve = Math.sin(t * Math.PI);
      this.posArray[i * 3] = p.x;
      this.posArray[i * 3 + 1] = Math.max(0.08, p.y);
      this.posArray[i * 3 + 2] = p.z;
      this.colArray[i * 3] = p.color.r;
      this.colArray[i * 3 + 1] = p.color.g;
      this.colArray[i * 3 + 2] = p.color.b;
      this.sizeArray[i] = Math.max(0.05, p.size * (0.55 + 0.55 * lifeCurve));
      this.alphaArray[i] = Math.max(0, (1 - t * t) * 0.95);
    }
    if (dirty) {
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.alphaAttr.needsUpdate = true;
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

    // 3. Update 3D shockwave energy ripples
    for (let i = this.activeShockwaves.length - 1; i >= 0; i--) {
      const sw = this.activeShockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.duration) {
        this.root.remove(sw.mesh);
        sw.shaderMat.dispose();
        this.activeShockwaves.splice(i, 1);
        continue;
      }
      const p = sw.age / sw.duration;
      const eased = 1 - Math.pow(1 - p, 3);
      sw.mesh.scale.setScalar(sw.startScale + (sw.endScale - sw.startScale) * eased);
      sw.shaderMat.uniforms.uTime.value = this.elapsed;
      sw.shaderMat.uniforms.uAlpha.value = Math.max(0, 0.9 * (1 - p));
    }

    // 4. Update projectiles + sparkling trails + shader time
    for (let i = this.activeProjectiles.length - 1; i >= 0; i--) {
      const pr = this.activeProjectiles[i];
      pr.age += dt;
      if (pr.age >= pr.duration) {
        this.spawnParticles(pr.toX, pr.toY, pr.toZ, pr.color, 10, 5.4, false);
        this.root.remove(pr.obj);
        disposeObjectMaterials(pr.obj);
        this.activeProjectiles.splice(i, 1);
        continue;
      }
      const t = pr.age / pr.duration;
      const arcY = Math.sin(t * Math.PI) * 1.15;
      const cx = pr.fromX + (pr.toX - pr.fromX) * t;
      const cy = pr.fromY + (pr.toY - pr.fromY) * t + arcY;
      const cz = pr.fromZ + (pr.toZ - pr.fromZ) * t;
      pr.obj.position.set(cx, cy, cz);
      if (pr.spin) {
        pr.obj.rotation.z += dt * 7.5;
        pr.obj.rotation.x += dt * 3.2;
      }

      const projAlpha = t > 0.85 ? Math.max(0, 1 - (t - 0.85) / 0.15) : 1.0;
      for (const mat of pr.shaderMats) {
        mat.uniforms.uTime.value = this.elapsed;
        mat.uniforms.uAlpha.value = projAlpha;
      }

      pr.trailAccum += dt;
      if (pr.trailAccum >= 0.04) {
        pr.trailAccum = 0;
        this.spawnParticles(cx, cy, cz, pr.color, 2, 1.4, false);
      }
    }

    // 5. Update 3D Reaction Bursts & Targeting Shapes
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      const b = this.activeBursts[i];
      b.age += dt;
      if (b.age >= b.duration) {
        this.root.remove(b.obj);
        disposeObjectMaterials(b.obj);
        this.activeBursts.splice(i, 1);
        continue;
      }
      const p = b.age / b.duration;
      const eased = 1 - Math.pow(1 - p, 2);
      if (b.spinSpeed !== 0) {
        const s = b.startScale + (b.endScale - b.startScale) * eased;
        b.obj.scale.setScalar(s);
        b.obj.rotation.y += b.spinSpeed * dt;
      }
      if (b.dropFromY !== undefined && b.endY !== undefined) {
        b.obj.position.y = b.dropFromY + (b.endY - b.dropFromY) * eased;
      }

      const fadeIn = Math.min(1, p / 0.12);
      const fadeOut = p > 0.6 ? Math.max(0, 1 - (p - 0.6) / 0.4) : 1.0;
      const alpha = fadeIn * fadeOut;
      for (const mat of b.shaderMats) {
        mat.uniforms.uTime.value = this.elapsed;
        mat.uniforms.uAlpha.value = alpha;
      }
    }
  }

  public dispose() {
    this.clearAll();
    this.shaderBank.dispose();
    this.fallbackCircleTex.dispose();
    for (const tex of this.circleTexMap.values()) tex.dispose();
    this.circleTexMap.clear();
    this.ringGeo.dispose();
    this.projFallbackGeo.dispose();
    this.shockwaveGeo.dispose();
    this.totemGeo.dispose();
    this.fieldHaloGeo.dispose();
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
  }
}
