import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ELEMENTS } from '../content/elements';
import { ENEMY_MODEL_ASSETS, type EnemyModelId } from '../content/enemyAssets';
import { BossArchetype, DungeonEnemySnapshot, ElementId } from '../core/types';
import type { AnimatorHandle, BossRig, DungeonEnemyRig, MageRig, SanctumWorldRig } from './meshes';
import { EnemyAnimationController } from './enemyAnimation';
import { BossAnimationController } from './bossAnimation';
import { BOSS_MODEL_ASSETS } from '../content/bossAssets';

const MODEL_BASE = '/assets/models/';

const BOSS_ARCHETYPE_MAP: Record<BossArchetype, string> = {
  monolith: 'boss_aetherion.glb',
  golem: 'boss_golem.glb',
  serpent: 'boss_serpent.glb',
  prism: 'boss_prism.glb',
  archon: 'boss_archon.glb',
};

const BOSS_ID_MAP: Record<string, string> = {
  boss_aetherion: 'boss_aetherion.glb',
  boss_sylvanus: 'boss_sylvanus.glb',
  boss_ignis: 'boss_ignis.glb',
  boss_leviatha: 'boss_leviatha.glb',
  boss_glacieris: 'boss_glacieris.glb',
  boss_voltaris: 'boss_voltaris.glb',
  boss_zephyra: 'boss_zephyra.glb',
  boss_terranos: 'boss_terranos.glb',
  boss_solaris: 'boss_solaris.glb',
  boss_umbrax: 'boss_umbrax.glb',
  boss_chaos_prime: 'boss_chaos_prime.glb',
};

interface CachedGltf {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

const sharedLoader = new GLTFLoader();
sharedLoader.setMeshoptDecoder(MeshoptDecoder);
const templateCache = new Map<string, Promise<CachedGltf | null>>();

export function stripBlenderSuffix(name: string): string {
  return name.replace(/\.\d+$/, '');
}

function loadGlbTemplate(filename: string): Promise<CachedGltf | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const cached = templateCache.get(filename);
  if (cached) return cached;

  const promise = sharedLoader
    .loadAsync(`${MODEL_BASE}${filename}`)
    .then((gltf) => {
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
      return { scene: gltf.scene, animations: gltf.animations ?? [] };
    })
    .catch((err) => {
      console.warn(`[assetLoader] Failed to load ${filename}, keeping procedural fallback:`, err);
      return null;
    });

  templateCache.set(filename, promise);
  return promise;
}

function cloneWithUniqueMaterials(template: THREE.Object3D): THREE.Group {
  const clone = SkeletonUtils.clone(template) as THREE.Group;
  const matMap = new Map<THREE.Material, THREE.Material>();
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          let c = matMap.get(m);
          if (!c) {
            c = m.clone();
            matMap.set(m, c);
          }
          return c;
        });
      } else if (mesh.material) {
        let c = matMap.get(mesh.material);
        if (!c) {
          c = mesh.material.clone();
          matMap.set(mesh.material, c);
        }
        mesh.material = c;
      }
    }
  });
  return clone;
}

/** Cached geometry/textures remain owned by the template; materials belong to this clone. */
export async function loadWorldArtPart(filename: string, part: string, uniqueMaterials = true): Promise<THREE.Group | null> {
  const tpl = await loadGlbTemplate(filename);
  const source = tpl?.scene.children.find((node) => stripBlenderSuffix(node.name) === part || node.userData.asset_key === part);
  if (!source) return null;
  return uniqueMaterials ? cloneWithUniqueMaterials(source) : source.clone(true) as THREE.Group;
}

export function disposeWorldArt(model: THREE.Object3D, ownsMaterials = true): void {
  if (ownsMaterials) {
    const materials = new Set<THREE.Material>();
    model.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mat = (obj as THREE.Mesh).material;
      for (const m of Array.isArray(mat) ? mat : [mat]) materials.add(m);
    });
    for (const m of materials) m.dispose();
  }
  model.removeFromParent();
}

function replaceGroupChildren(target: THREE.Group, nextChildren: THREE.Object3D[]) {
  while (target.children.length > 0) {
    target.remove(target.children[0]);
  }
  for (const child of nextChildren) {
    target.add(child);
  }
}

export function preloadDungeonEnemyAssets(): void {
  for (const asset of Object.values(ENEMY_MODEL_ASSETS)) void loadGlbTemplate(asset.file);
}

export async function upgradeDungeonEnemyFromGlb(rig: DungeonEnemyRig, enemy: DungeonEnemySnapshot): Promise<void> {
  if (enemy.tier === 'boss' || enemy.archetype === 'boss') return;
  const asset = ENEMY_MODEL_ASSETS[enemy.archetype as EnemyModelId];
  const tpl = await loadGlbTemplate(asset.file);
  if (!tpl || rig.disposed) return;

  const model = cloneWithUniqueMaterials(tpl.scene);
  model.name = `EnemyModel_${enemy.archetype}`;
  const animator = new EnemyAnimationController(model, tpl.animations, rig.lastSnapshot ?? enemy);
  animator.mixer.update(0);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const height = asset.height * (enemy.tier === 'elite' && !['brute', 'warden'].includes(enemy.archetype) ? 1.25 : 1);
  const scale = height / Math.max(0.1, bounds.max.y - bounds.min.y);
  model.scale.multiplyScalar(scale);
  model.position.set(-(bounds.min.x + bounds.max.x) * 0.5 * scale, -bounds.min.y * scale, -(bounds.min.z + bounds.max.z) * 0.5 * scale);
  const materials = new Set<THREE.MeshStandardMaterial>();
  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.name === 'Enemy_Element_Core') {
          mat.color.setHex(ELEMENTS[enemy.element].colorInt);
          mat.emissive.copy(mat.color);
        } else {
          mat.color.lerp(new THREE.Color(ELEMENTS[enemy.element].colorInt), 0.1);
        }
        mat.userData.restEmissive = mat.emissive.clone();
        mat.userData.restOpacity = mat.opacity;
        materials.add(mat);
      }
    }
  });
  // These geometries belong to this procedural placeholder; GLB geometry/textures stay cached.
  rig.bodyGroup.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.geometry.dispose();
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
  });
  replaceGroupChildren(rig.bodyGroup, [model]);
  rig.bodyGroup.position.y = 0;
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.scale.setScalar(1);
  rig.enemyAnimator = animator;
  rig.hitFlashMaterials = [...materials];
  rig.hpBarGroup.position.y = height + 0.5;
  rig.disposeModel = () => {
    animator.dispose();
    for (const mat of materials) mat.dispose();
    model.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) (obj as THREE.SkinnedMesh).skeleton.dispose();
    });
    model.removeFromParent();
  };
}

export function disposeDungeonEnemyRig(rig: DungeonEnemyRig): void {
  if (rig.disposed) return;
  rig.disposed = true;
  rig.disposeModel?.();
  if (rig.bossRig) {
    disposeBossRig(rig.bossRig);
  } else {
    // The imported model has been detached; only owned placeholder/HP/shadow geometry remains.
    rig.root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.geometry.dispose();
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
    });
  }
  rig.root.removeFromParent();
}

function createAnimatorHandle(root: THREE.Object3D, clips: THREE.AnimationClip[]): AnimatorHandle | undefined {
  if (!clips || clips.length === 0) return undefined;
  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};

  for (const clip of clips) {
    const cleanName = stripBlenderSuffix(clip.name);
    if (!actions[cleanName]) {
      actions[cleanName] = mixer.clipAction(clip);
    }
    actions[clip.name] = actions[cleanName];
  }

  let currentAction: THREE.AnimationAction | null = null;
  let currentName = '';
  let lockUntil = 0;
  let clockTime = 0;
  let pendingReturn: string | null = null;

  const findAction = (name: string): THREE.AnimationAction | undefined => {
    return actions[name] ?? actions[stripBlenderSuffix(name)];
  };

  const playLoop = (name: string, fadeSec = 0.22) => {
    if (clockTime < lockUntil) return;
    const next = findAction(name) ?? findAction('Idle');
    if (!next || next === currentAction) return;
    next.enabled = true;
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.reset().play();
    if (currentAction && currentAction !== next) {
      currentAction.crossFadeTo(next, fadeSec, false);
    }
    currentAction = next;
    currentName = name;
  };

  const playOnce = (name: string, fallbackLoop = 'Idle', fadeSec = 0.14, clampEnd = false) => {
    const next = findAction(name);
    if (!next) return;
    const dur = Math.max(0.25, next.getClip().duration);
    lockUntil = clockTime + (clampEnd ? 9999 : dur * 0.78);
    pendingReturn = clampEnd ? null : fallbackLoop;

    next.enabled = true;
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = clampEnd;
    next.reset().play();
    if (currentAction && currentAction !== next) {
      currentAction.crossFadeTo(next, fadeSec, false);
    }
    currentAction = next;
    currentName = name;
  };

  mixer.addEventListener('finished', () => {
    if (pendingReturn) {
      const target = pendingReturn;
      pendingReturn = null;
      lockUntil = 0;
      playLoop(target, 0.2);
    }
  });

  // Start immediately in Idle if present
  if (findAction('Idle')) {
    playLoop('Idle', 0.05);
  }

  return {
    mixer,
    actions,
    get currentName() {
      return currentName;
    },
    get lockUntil() {
      return lockUntil;
    },
    playLoop,
    playOnce,
    update(dt: number) {
      clockTime += dt;
      mixer.update(dt);
    },
  };
}

export async function upgradeMageFromGlb(rig: MageRig): Promise<void> {
  const tpl = await loadGlbTemplate('mage.glb');
  if (!tpl) return;

  const model = cloneWithUniqueMaterials(tpl.scene);
  let staffCrystalMesh: THREE.Mesh | null = null;
  let crystalMat: THREE.MeshStandardMaterial | null = null;
  let tomeGroup: THREE.Group | null = null;

  model.traverse((obj) => {
    const base = stripBlenderSuffix(obj.name);
    if (base === 'Staff_Crystal' && (obj as THREE.Mesh).isMesh) {
      staffCrystalMesh = obj as THREE.Mesh;
      if (staffCrystalMesh.material instanceof THREE.MeshStandardMaterial) {
        crystalMat = staffCrystalMesh.material;
      }
    } else if (base === 'Spellbook_open' || base === 'Tome') {
      tomeGroup = obj as THREE.Group;
    }
  });

  replaceGroupChildren(rig.bodyGroup, [model]);

  if (staffCrystalMesh) {
    rig.staffCrystal = staffCrystalMesh;
  }
  if (tomeGroup) {
    const tg = tomeGroup as THREE.Group;
    tg.userData.baseY = tg.position.y;
    tg.userData.isRigDriven = true;
    rig.floatingTome = tg;
  }

  rig.animator = createAnimatorHandle(model, tpl.animations);

  if (crystalMat) {
    const cMat = crystalMat as THREE.MeshStandardMaterial;
    const prevSet = rig.setStaffElement;
    rig.setStaffElement = (el: ElementId) => {
      prevSet(el);
      const def = ELEMENTS[el];
      cMat.color.setHex(def.colorInt);
      cMat.emissive.setHex(def.colorInt);
    };
  }
}

export async function upgradeBossFromGlb(
  rig: BossRig,
  bossId: string,
  archetype: BossArchetype,
  element: ElementId,
): Promise<void> {
  const filename = BOSS_ID_MAP[bossId] ?? BOSS_ARCHETYPE_MAP[archetype];
  const expectedKey = `${bossId}_${element}`;
  rig.root.userData.bossKey = expectedKey;

  const tpl = await loadGlbTemplate(filename);
  if (!tpl || rig.disposed || rig.root.userData.bossKey !== expectedKey) return;

  const model = cloneWithUniqueMaterials(tpl.scene);
  const hitFlashMaterials = new Set<THREE.MeshStandardMaterial>();
  model.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const materials = (obj as THREE.Mesh).material;
      for (const m of Array.isArray(materials) ? materials : [materials]) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.userData.restEmissive = m.emissive.clone();
          m.userData.restOpacity = m.opacity;
          hitFlashMaterials.add(m);
        }
      }
    }
  });
  // Release only placeholder-owned geometry. Imported geometry/textures stay in the cache.
  rig.bodyGroup.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
  });
  replaceGroupChildren(rig.bodyGroup, [model]);
  rig.bodyGroup.position.set(0, 0, 0);
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.scale.setScalar(1);
  rig.hitFlashMaterials = [...hitFlashMaterials];
  const initial = rig.lastVisualState ?? { x: rig.root.position.x, z: rig.root.position.z, facing: rig.root.rotation.y, hp: 1, isAlive: true, stunned: 0, telegraph: null };
  const animator = new BossAnimationController(model, tpl.animations, initial, bossId);
  // Measure in model space; its actor may already stand far from the origin.
  model.removeFromParent();
  animator.mixer.update(0);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  model.traverse(obj => {
    // Size and foot placement follow the body, rather than a swinging weapon or crest.
    if ((obj as THREE.Mesh).isMesh && !/Trident|_Crest_|^Mushroom\d/.test(obj.name)) bounds.union(new THREE.Box3().setFromObject(obj));
  });
  const asset = BOSS_MODEL_ASSETS[bossId as keyof typeof BOSS_MODEL_ASSETS];
  if (asset) {
    const scale = asset.height / Math.max(.1, bounds.max.y - bounds.min.y);
    model.scale.multiplyScalar(scale);
    model.position.set(-(bounds.min.x + bounds.max.x) * scale / 2, -bounds.min.y * scale + (asset.floating ? .22 : 0), -(bounds.min.z + bounds.max.z) * scale / 2);
  }
  rig.bodyGroup.add(model);
  model.userData.restY = model.position.y;
  animator.update(initial, 0);
  rig.visualAnimator = animator;
  rig.disposeModel = () => {
    animator.dispose();
    for (const mat of hitFlashMaterials) mat.dispose();
    model.traverse(obj => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) (obj as THREE.SkinnedMesh).skeleton.dispose();
    });
    model.removeFromParent();
  };
}

export function disposeBossRig(rig: BossRig): void {
  if (rig.disposed) return;
  rig.disposed = true;
  rig.root.userData.bossKey = '';
  rig.disposeModel?.();
  rig.animator?.mixer.stopAllAction();
  rig.root.traverse(obj => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.geometry.dispose();
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
  });
  rig.root.removeFromParent();
}

export async function upgradeThermalCoreFromGlb(group: THREE.Group): Promise<void> {
  const tpl = await loadGlbTemplate('thermal_core.glb');
  if (!tpl) return;
  const model = cloneWithUniqueMaterials(tpl.scene);
  const shadows = group.children.filter((c) => c.userData.isContactShadow);
  replaceGroupChildren(group, [...shadows, model]);
}

export async function upgradeArenaPylonsFromGlb(
  arenaRoot: THREE.Group,
  accentColorHex: string,
): Promise<void> {
  const pylonSlots = arenaRoot.userData.pylonSlots as THREE.Group[] | undefined;
  if (!pylonSlots || pylonSlots.length === 0) return;

  const tpl = await loadGlbTemplate('arena_pylon.glb');
  if (!tpl) return;

  const accentColor = new THREE.Color(accentColorHex);
  for (const slot of pylonSlots) {
    const model = cloneWithUniqueMaterials(tpl.scene);
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        if (mat instanceof THREE.MeshStandardMaterial && stripBlenderSuffix(mat.name) === 'M_Nexus_Crystal') {
          mat.color.copy(accentColor);
          mat.emissive.copy(accentColor);
        }
      }
    });
    replaceGroupChildren(slot, [model]);
  }
}

export async function upgradeSanctumFromGlb(rig: SanctumWorldRig): Promise<void> {
  const monuments = rig.monuments;
  if (!monuments) return;

  const [nexusTpl, portalTpl, libTpl, labTpl, forgeTpl, shrineTpl, questTpl] = await Promise.all([
    loadGlbTemplate('hub_nexus.glb'),
    loadGlbTemplate('hub_portal.glb'),
    loadGlbTemplate('hub_library.glb'),
    loadGlbTemplate('hub_lab.glb'),
    loadGlbTemplate('hub_forge.glb'),
    loadGlbTemplate('hub_shrine.glb'),
    loadGlbTemplate('hub_quest_board.glb'),
  ]);

  const mixers: THREE.AnimationMixer[] = [];
  const registerAnim = (model: THREE.Group, clips: THREE.AnimationClip[]) => {
    if (!clips || clips.length === 0) return;
    const mixer = new THREE.AnimationMixer(model);
    const clip = clips.find((c) => stripBlenderSuffix(c.name) === 'Idle') ?? clips[0];
    if (clip) {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
      mixers.push(mixer);
    }
  };

  const swapKeepShadow = (slot: THREE.Group, tpl: CachedGltf | null): THREE.Group | null => {
    if (!tpl) return null;
    const model = cloneWithUniqueMaterials(tpl.scene);
    const keep = slot.children.filter((c) => c.userData.isContactShadow || c.userData.isGroundAura);
    replaceGroupChildren(slot, [...keep, model]);
    registerAnim(model, tpl.animations);
    return model;
  };

  const nexusModel = swapKeepShadow(monuments.nexus, nexusTpl);
  if (nexusModel) {
    const rings: THREE.Mesh[] = [];
    nexusModel.traverse((obj) => {
      const base = stripBlenderSuffix(obj.name);
      if (base === 'NexusCrystal' && (obj as THREE.Mesh).isMesh) {
        obj.userData.baseY = obj.position.y;
        rig.nexusCrystal = obj as THREE.Mesh;
      } else if (base.startsWith('NexusRing_') && (obj as THREE.Mesh).isMesh) {
        rings.push(obj as THREE.Mesh);
      }
    });
    if (rings.length >= 2) rig.nexusRings = rings;
  }

  const portalModel = swapKeepShadow(monuments.portal, portalTpl);
  if (portalModel) {
    portalModel.traverse((obj) => {
      if (stripBlenderSuffix(obj.name) === 'PortalVortex' && (obj as THREE.Mesh).isMesh) {
        const parent = obj.parent;
        if (parent) {
          const pivot = new THREE.Group();
          pivot.position.copy(obj.position);
          obj.position.set(0, 0, 0);
          parent.add(pivot);
          pivot.add(obj);
          rig.portalVortex = pivot as unknown as THREE.Mesh;
        }
      }
    });
  }

  const libModel = swapKeepShadow(monuments.library, libTpl);
  if (libModel) {
    const books: THREE.Group[] = [];
    libModel.traverse((obj) => {
      const base = stripBlenderSuffix(obj.name);
      if (/^FloatingBook_\d+$/.test(base)) {
        obj.userData.baseY = obj.position.y;
        obj.userData.isRigDriven = true;
        books.push(obj as THREE.Group);
      }
    });
    if (books.length > 0) rig.floatingBooks = books;
  }

  const labModel = swapKeepShadow(monuments.lab, labTpl);
  if (labModel) {
    const rings: THREE.Mesh[] = [];
    labModel.traverse((obj) => {
      if (stripBlenderSuffix(obj.name).startsWith('LabRing_') && (obj as THREE.Mesh).isMesh) {
        obj.userData.isRigDriven = true;
        rings.push(obj as THREE.Mesh);
      }
    });
    if (rings.length > 0) rig.labRings = rings;
  }

  const forgeModel = swapKeepShadow(monuments.forge, forgeTpl);
  if (forgeModel) {
    forgeModel.traverse((obj) => {
      if (stripBlenderSuffix(obj.name) === 'ForgeFlame' && (obj as THREE.Mesh).isMesh) {
        obj.userData.isRigDriven = true;
        rig.forgeFlame = obj as THREE.Mesh;
      }
    });
  }

  const shrineModel = swapKeepShadow(monuments.shrine, shrineTpl);
  if (shrineModel) {
    shrineModel.traverse((obj) => {
      if (stripBlenderSuffix(obj.name) === 'RelicCrystal' && (obj as THREE.Mesh).isMesh) {
        obj.userData.baseY = obj.position.y;
        obj.userData.isRigDriven = true;
        rig.relicCrystal = obj as THREE.Mesh;
      }
    });
  }

  swapKeepShadow(monuments.questBoard, questTpl);
  rig.mixers = mixers;
}

const vfxPartCache = new Map<string, THREE.Object3D>();
let vfxPreloadStarted = false;

export function preloadVfxAssets(): void {
  if (typeof window === 'undefined' || vfxPreloadStarted) return;
  vfxPreloadStarted = true;

  for (const file of ['vfx_spells.glb', 'vfx_reactions.glb']) {
    void loadGlbTemplate(file).then((tpl) => {
      if (!tpl) return;
      for (const child of tpl.scene.children) {
        const key = stripBlenderSuffix(child.name);
        if (key) vfxPartCache.set(key, child);
      }
    });
  }
}

export function cloneVfxPart(partName: string, tintHex?: number, skipMaterialTint = false): THREE.Group | null {
  const src = vfxPartCache.get(partName);
  if (!src) return null;
  const clone = cloneWithUniqueMaterials(src);
  if (tintHex !== undefined && !skipMaterialTint) {
    const col = new THREE.Color(tintHex);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        if (mat instanceof THREE.MeshStandardMaterial && stripBlenderSuffix(mat.name) !== 'M_VFX_Gold' && stripBlenderSuffix(mat.name) !== 'M_VFX_VoidCore') {
          mat.color.copy(col);
          mat.emissive.copy(col);
        }
      }
    });
  }
  return clone;
}

