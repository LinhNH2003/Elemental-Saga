import * as THREE from 'three';
import type { EnemyAnimationController } from './enemyAnimation';
import type { BossAnimationController, BossVisualState } from './bossAnimation';
import { ELEMENTS } from '../content/elements';
import { getDungeonVisualTheme } from '../content/worldVisualAssets';
import {
  AreaDef,
  BossArchetype,
  DungeonEnemySnapshot,
  DungeonFloorLayout,
  ElementId,
  EnemyTier,
  HubPanelId,
  WorldLootDrop,
} from '../core/types';
import {
  createContactShadowTexture,
  createMagicCircleTexture,
  createPortalSwirlTexture,
  createRuneMasonryTextures,
  createStoneCourtyardTextures,
} from './materials';

export interface AnimatorHandle {
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  currentName: string;
  lockUntil: number;
  playLoop: (name: string, fadeSec?: number) => void;
  playOnce: (name: string, fallbackLoop?: string, fadeSec?: number, clampEnd?: boolean) => void;
  update: (dt: number) => void;
}

export interface MageRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  staffGroup: THREE.Group;
  staffCrystal: THREE.Mesh;
  staffHalo: THREE.Mesh;
  floatingTome: THREE.Group;
  setStaffElement: (el: ElementId) => void;
  animator?: AnimatorHandle;
}

export interface BossRig {
  visualAnimator?: BossAnimationController;
  lastVisualState?: BossVisualState;
  disposeModel?: () => void;
  disposed?: boolean;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  auraRing: THREE.Mesh;
  orbitParts: THREE.Object3D[];
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  animator?: AnimatorHandle;
}

export interface SanctumWorldRig {
  root: THREE.Group;
  nexusCrystal: THREE.Mesh;
  nexusRings: THREE.Mesh[];
  portalVortex: THREE.Mesh;
  labRings: THREE.Mesh[];
  floatingBooks: THREE.Group[];
  relicCrystal: THREE.Mesh;
  forgeFlame: THREE.Mesh;
  ambientMotes: THREE.InstancedMesh;
  moteBase: { x: number; y: number; z: number; speed: number; phase: number; scale: number }[];
  interactables: THREE.Object3D[];
  mixers?: THREE.AnimationMixer[];
  monuments?: {
    nexus: THREE.Group;
    portal: THREE.Group;
    library: THREE.Group;
    lab: THREE.Group;
    forge: THREE.Group;
    shrine: THREE.Group;
    questBoard: THREE.Group;
  };
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedAuraTex: THREE.CanvasTexture | null = null;

function getContactShadowDisc(radius: number, opacity = 0.68): THREE.Mesh {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: sharedShadowTex,
    transparent: true,
    depthWrite: false,
    opacity,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.userData.isContactShadow = true;
  return mesh;
}

function getGroundAuraDisc(radius: number, colorHex: number, maxAnisotropy: number): THREE.Mesh {
  if (!sharedAuraTex) sharedAuraTex = createMagicCircleTexture(maxAnisotropy);
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: sharedAuraTex,
    color: colorHex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.036;
  mesh.userData.isGroundAura = true;
  return mesh;
}

function createHeroCrystalMaterial(
  colorHex: number,
  emissiveHex: number,
  emissiveIntensity: number,
  isSoftwareGl: boolean,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.6,
    transmission: isSoftwareGl ? 0 : 0.42,
    thickness: 0.65,
  });
}

function createBrushedGoldMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xe8be62,
    roughness: 0.24,
    metalness: 0.9,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
  });
}

/**
 * Stylized 3D Fantasy Archmage (14-part composite THREE.Group, grounded bottom-center).
 */
export function buildMageMesh(isSoftwareGl = false): MageRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(getContactShadowDisc(1.05, 0.72));

  // Materials with strong roughness/metalness contrast (>= 0.35 diff)
  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x22386c,
    roughness: 0.86,
    metalness: 0.05,
  });
  const mantleMat = new THREE.MeshStandardMaterial({
    color: 0x3f2363,
    roughness: 0.76,
    metalness: 0.12,
  });
  const tabardMat = new THREE.MeshStandardMaterial({
    color: 0xf2e8cf,
    roughness: 0.88,
    metalness: 0.02,
  });
  const goldTrimMat = createBrushedGoldMaterial();
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf4d2b8,
    roughness: 0.68,
    metalness: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
    roughness: 0.14,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3621,
    roughness: 0.82,
    metalness: 0.06,
  });
  const crystalMat = createHeroCrystalMaterial(0xff8a3d, 0xff5a2f, 1.45, isSoftwareGl);

  // 1. Sculpted Flared Archmage Robe (LatheGeometry)
  const robePts = [
    new THREE.Vector2(0.58, 0.03),
    new THREE.Vector2(0.54, 0.16),
    new THREE.Vector2(0.45, 0.5),
    new THREE.Vector2(0.32, 0.92),
    new THREE.Vector2(0.37, 1.18),
    new THREE.Vector2(0.24, 1.34),
  ];
  const robeMesh = new THREE.Mesh(new THREE.LatheGeometry(robePts, 20), robeMat);
  robeMesh.castShadow = true;
  robeMesh.receiveShadow = true;
  bodyGroup.add(robeMesh);

  // 2. Front Tabard Sash + Back Cloak Drape
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.06), tabardMat);
  tabard.position.set(0, 0.48, 0.36);
  tabard.rotation.x = -0.18;
  bodyGroup.add(tabard);

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 1.12, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76), mantleMat);
  cloak.material.side = THREE.DoubleSide;
  cloak.position.set(0, 0.64, -0.05);
  cloak.castShadow = true;
  bodyGroup.add(cloak);

  // 3. Golden Hem, Belt Sash & Buckle Gem
  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.044, 10, 26), goldTrimMat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.y = 0.07;
  bodyGroup.add(hemRing);

  const beltRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.044, 10, 22), goldTrimMat);
  beltRing.rotation.x = Math.PI / 2;
  beltRing.position.y = 0.88;
  bodyGroup.add(beltRing);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), crystalMat);
  buckle.position.set(0, 0.88, 0.37);
  bodyGroup.add(buckle);

  // 4. Layered Shoulder Mantle, Collar Gorget & Ornate Pauldrons
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.5, 0.36, 16), mantleMat);
  mantle.position.y = 1.18;
  mantle.castShadow = true;
  bodyGroup.add(mantle);

  const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 8, 18), goldTrimMat);
  gorget.rotation.x = Math.PI / 2;
  gorget.position.y = 1.35;
  bodyGroup.add(gorget);

  [-0.39, 0.39].forEach((x) => {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), goldTrimMat);
    pauldron.position.set(x, 1.24, 0);
    pauldron.scale.set(1.18, 0.72, 1.05);
    pauldron.castShadow = true;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.44, 10), robeMat);
    sleeve.position.set(x * 1.12, 0.96, 0.12);
    sleeve.rotation.z = x > 0 ? -0.25 : 0.25;
    sleeve.rotation.x = -0.35;
    bodyGroup.add(pauldron, sleeve);
  });

  // 5. Head + Luminous Arcane Eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  bodyGroup.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.046, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.1, 1.58, 0.25);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.1, 1.58, 0.25);
  bodyGroup.add(eyeL, eyeR);

  // 6. Sculpted Pointed Archmage Hat (Curved Brim + Two-Stage Tilted Cone + Gold Band & Crest)
  const hatGroup = new THREE.Group();
  hatGroup.position.y = 1.75;
  hatGroup.rotation.x = -0.07;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.06, 22), robeMat);
  brim.castShadow = true;
  const brimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.025, 8, 26), goldTrimMat);
  brimTrim.rotation.x = Math.PI / 2;
  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.044, 8, 20), goldTrimMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.y = 0.06;
  const hatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.42, 16), robeMat);
  hatLower.position.set(0, 0.26, -0.02);
  hatLower.rotation.x = -0.14;
  hatLower.castShadow = true;
  const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 14), robeMat);
  hatTip.position.set(0, 0.62, -0.14);
  hatTip.rotation.x = -0.45;
  hatTip.castShadow = true;
  hatGroup.add(brim, brimTrim, hatBand, hatLower, hatTip);
  bodyGroup.add(hatGroup);

  // 7. Composite Elemental Staff (Shaft + Gold Collar + Twin Crescent Prongs + Focal Crystal + Orbiting Rune Halo)
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.58, 0.96, 0.24);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 2.08, 12), woodMat);
  shaft.position.y = 0.04;
  shaft.castShadow = true;
  const staffCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.052, 0.22, 10), goldTrimMat);
  staffCollar.position.y = 0.92;
  const finialRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.034, 10, 22), goldTrimMat);
  finialRing.position.y = 1.22;
  const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), crystalMat);
  staffCrystal.position.y = 1.22;
  staffCrystal.scale.set(0.85, 1.35, 0.85);
  const staffHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.016, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb366, transparent: true, opacity: 0.78 }),
  );
  staffHalo.position.y = 1.22;
  staffHalo.rotation.x = Math.PI / 2.6;
  staffGroup.add(shaft, staffCollar, finialRing, staffCrystal, staffHalo);
  bodyGroup.add(staffGroup);

  // 8. Open Floating Arcane Grimoire on left side
  const floatingTome = new THREE.Group();
  floatingTome.position.set(-0.7, 1.2, 0.28);
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd5, roughness: 0.92 });
  const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.035), mantleMat);
  leftCover.position.set(-0.1, 0, 0);
  leftCover.rotation.y = 0.35;
  const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.035), mantleMat);
  rightCover.position.set(0.1, 0, 0);
  rightCover.rotation.y = -0.35;
  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.02), pageMat);
  leftPage.position.set(-0.095, 0, 0.025);
  leftPage.rotation.y = 0.35;
  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.02), pageMat);
  rightPage.position.set(0.095, 0, 0.025);
  rightPage.rotation.y = -0.35;
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.33, 8), goldTrimMat);
  floatingTome.add(leftCover, rightCover, leftPage, rightPage, spine);
  bodyGroup.add(floatingTome);

  return {
    root,
    bodyGroup,
    staffGroup,
    staffCrystal,
    staffHalo,
    floatingTome,
    setStaffElement(el: ElementId) {
      const def = ELEMENTS[el];
      crystalMat.color.setHex(def.colorInt);
      crystalMat.emissive.setHex(def.colorInt);
      (staffHalo.material as THREE.MeshBasicMaterial).color.setHex(def.colorInt);
    },
  };
}

/**
 * Builds all 5 Boss Archetypes (Golem, Serpent, Prism, Archon, Monolith) as 10–14 part composite sculptures
 * with elemental ground aura rings, varied PBR roughness/metalness, and grounded contact shadows.
 */
export function buildBossMesh(
  archetype: BossArchetype,
  element: ElementId,
  maxAnisotropy = 4,
  isSoftwareGl = false,
): BossRig {
  const elDef = ELEMENTS[element];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(getContactShadowDisc(2.45, 0.78));
  const auraRing = getGroundAuraDisc(2.55, elDef.colorInt, maxAnisotropy);
  root.add(auraRing);

  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(elDef.colorInt).lerp(new THREE.Color(0x1b2030), 0.66),
    roughness: 0.78,
    metalness: 0.24,
  });
  const metalMat = new THREE.MeshPhysicalMaterial({
    color: 0x414962,
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.35,
  });
  const goldMat = createBrushedGoldMaterial();
  const coreMat = createHeroCrystalMaterial(elDef.colorInt, elDef.colorInt, 1.85, isSoftwareGl);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [armorMat, metalMat];
  const orbitParts: THREE.Object3D[] = [];
  let coreMesh: THREE.Mesh;

  if (archetype === 'golem') {
    // Volcanic Titan / Ancient Golem (IGNIS, SYLVANUS) — 14 parts
    [-0.7, 0.7].forEach((x) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.35, 8), metalMat);
      foot.position.set(x, 0.18, 0.1);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.15, 8), armorMat);
      leg.position.set(x, 0.82, 0);
      leg.castShadow = true;
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
      knee.position.set(x, 0.92, 0.38);
      bodyGroup.add(foot, leg, knee);
    });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.22, 0), armorMat);
    torso.position.y = 2.18;
    torso.scale.set(1.2, 1.08, 0.94);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chestCollar = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 16), goldMat);
    chestCollar.rotation.x = Math.PI / 2;
    chestCollar.position.y = 2.95;
    bodyGroup.add(chestCollar);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), coreMat);
    coreMesh.position.set(0, 2.22, 0.85);
    bodyGroup.add(coreMesh);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.76), metalMat);
    head.position.set(0, 3.35, 0.14);
    head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.14), coreMat);
    visor.position.set(0, 3.38, 0.5);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.72, 6), goldMat);
    hornL.position.set(-0.48, 3.76, 0.08);
    hornL.rotation.z = 0.48;
    const hornR = hornL.clone();
    hornR.position.x = 0.48;
    hornR.rotation.z = -0.48;
    bodyGroup.add(head, visor, hornL, hornR);

    [-1.58, 1.58].forEach((x) => {
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), metalMat);
      shoulder.position.set(x, 2.75, 0);
      shoulder.castShadow = true;
      const shoulderSpike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 6), coreMat);
      shoulderSpike.position.set(x * 1.12, 3.35, 0);
      shoulderSpike.rotation.z = x > 0 ? -0.35 : 0.35;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 1.48, 8), armorMat);
      forearm.position.set(x * 1.14, 1.58, 0.28);
      forearm.rotation.z = x > 0 ? -0.18 : 0.18;
      forearm.castShadow = true;
      const fistGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), coreMat);
      fistGlow.position.set(x * 1.2, 0.85, 0.38);
      bodyGroup.add(shoulder, shoulderSpike, forearm, fistGlow);
      orbitParts.push(fistGlow);
    });
  } else if (archetype === 'serpent') {
    // Leviatha / Zephyra — Sculpted Coiled Dragon-Serpent using TubeGeometry + fins + glowing spine
    const curvePts = [
      new THREE.Vector3(-1.25, 0.45, -1.1),
      new THREE.Vector3(1.25, 0.85, -0.55),
      new THREE.Vector3(-0.95, 1.65, 0.25),
      new THREE.Vector3(0.75, 2.45, -0.15),
      new THREE.Vector3(0, 3.25, 0.45),
    ];
    const spineCurve = new THREE.CatmullRomCurve3(curvePts);
    const bodyTube = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 36, 0.46, 12, false), armorMat);
    bodyTube.castShadow = true;
    bodyGroup.add(bodyTube);

    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const pt = spineCurve.getPoint(t);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5 - t * 0.12, 0.075, 8, 16), i % 2 === 0 ? metalMat : goldMat);
      ring.position.copy(pt);
      ring.rotation.x = Math.PI / 2.2;
      bodyGroup.add(ring);
      orbitParts.push(ring);
    }

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.38, 8), armorMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 3.3, 0.72);
    head.castShadow = true;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.78), metalMat);
    jaw.position.set(0, 3.0, 0.68);
    const crest = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.085, 8, 24, Math.PI), coreMat);
    crest.position.set(0, 3.35, 0.25);
    const whiskerL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 6), goldMat);
    whiskerL.position.set(-0.68, 3.35, 0.52);
    whiskerL.rotation.z = 1.1;
    const whiskerR = whiskerL.clone();
    whiskerR.position.x = 0.68;
    whiskerR.rotation.z = -1.1;
    bodyGroup.add(head, jaw, crest, whiskerL, whiskerR);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), coreMat);
    coreMesh.position.set(0, 2.55, 0.78);
    bodyGroup.add(coreMesh);
  } else if (archetype === 'prism') {
    // Glacieris / Solumbra — Levitating Multi-Ring Crystalline Prism
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.32, 0.48, 8), metalMat);
    basePlinth.position.y = 0.24;
    const plinthTrim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.07, 8, 24), goldMat);
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = 0.48;
    bodyGroup.add(basePlinth, plinthTrim);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.02, 0), coreMat);
    coreMesh.position.y = 2.38;
    coreMesh.scale.set(0.86, 1.55, 0.86);
    coreMesh.castShadow = true;
    bodyGroup.add(coreMesh);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.1, 10, 32), goldMat);
    outerRing.position.y = 2.38;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.075, 10, 28), metalMat);
    innerRing.position.y = 2.38;
    innerRing.rotation.x = Math.PI / 3;
    bodyGroup.add(outerRing, innerRing);
    orbitParts.push(outerRing, innerRing);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 5), i % 2 === 0 ? armorMat : coreMat);
      shard.position.set(Math.cos(a) * 1.62, 2.38 + (i % 2 === 0 ? 0.25 : -0.25), Math.sin(a) * 1.62);
      shard.castShadow = true;
      bodyGroup.add(shard);
      orbitParts.push(shard);
    }
  } else if (archetype === 'archon') {
    // Voltaris / Chaos Prime — Armored Floating Archon with Sculpted Wings & Crown
    const robePts = [
      new THREE.Vector2(1.12, 0.28),
      new THREE.Vector2(0.82, 1.25),
      new THREE.Vector2(0.56, 2.15),
      new THREE.Vector2(0.68, 2.55),
    ];
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 14), armorMat);
    robe.castShadow = true;
    bodyGroup.add(robe);

    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), metalMat);
    chest.position.y = 2.55;
    bodyGroup.add(chest);

    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 16), coreMat);
    coreMesh.position.set(0, 2.55, 0.6);
    bodyGroup.add(coreMesh);

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.92, 6), metalMat);
    helm.position.set(0, 3.42, 0);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 22), goldMat);
    crown.position.set(0, 3.38, 0);
    crown.rotation.x = Math.PI / 2;
    bodyGroup.add(helm, crown);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.095, 10, 28), coreMat);
    halo.position.set(0, 2.8, -0.45);
    bodyGroup.add(halo);
    orbitParts.push(halo);

    [-1, 1].forEach((dir) => {
      const wingUpper = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.14), goldMat);
      wingUpper.position.set(dir * 1.32, 3.05, -0.35);
      wingUpper.rotation.z = dir * 0.42;
      const wingLower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.14), metalMat);
      wingLower.position.set(dir * 1.35, 2.35, -0.4);
      wingLower.rotation.z = dir * -0.28;
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 5), coreMat);
      bladeTip.position.set(dir * 1.85, 3.25, -0.35);
      bladeTip.rotation.z = dir * -0.7;
      bodyGroup.add(wingUpper, wingLower, bladeTip);
      orbitParts.push(wingLower);
    });
  } else {
    // Monolith (Aetherion / Ancient Obelisk Guardian) — 12 parts
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.48, 0.5, 8), metalMat);
    plinth.position.y = 0.25;
    const plinthBand = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.075, 8, 24), goldMat);
    plinthBand.rotation.x = Math.PI / 2;
    plinthBand.position.y = 0.5;
    bodyGroup.add(plinth, plinthBand);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.96, 2.95, 6), armorMat);
    spire.position.y = 2.02;
    spire.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.96, 6), goldMat);
    cap.position.y = 3.92;
    bodyGroup.add(spire, cap);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), coreMat);
    coreMesh.position.set(0, 2.25, 0.78);
    bodyGroup.add(coreMesh);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.095, 10, 28), coreMat);
    ring1.position.y = 2.15;
    ring1.rotation.x = Math.PI / 2.4;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.065, 8, 28), goldMat);
    ring2.position.y = 2.15;
    ring2.rotation.x = -Math.PI / 3;
    bodyGroup.add(ring1, ring2);
    orbitParts.push(ring1, ring2);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const runePill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), metalMat);
      runePill.position.set(Math.cos(a) * 1.18, 1.75, Math.sin(a) * 1.18);
      bodyGroup.add(runePill);
    }
  }

  return {
    root,
    bodyGroup,
    coreMesh,
    auraRing,
    orbitParts,
    hitFlashMaterials,
  };
}

export function buildThermalCoreMesh(isSoftwareGl = false): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.76, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c1b18, roughness: 0.86, metalness: 0.22 }),
  );
  base.position.y = 0.22;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 0),
    createHeroCrystalMaterial(0xff5a2f, 0xff7733, 2.1, isSoftwareGl),
  );
  crystal.position.y = 1.1;
  crystal.scale.set(0.8, 1.4, 0.8);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.065, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xff8a3d, emissiveIntensity: 1.5 }),
  );
  ring.position.y = 1.1;
  ring.rotation.x = Math.PI / 2;
  g.add(base, crystal, ring, getContactShadowDisc(0.88));
  return g;
}

/**
 * Floating Sky-Island Thánh Điện Khởi Nguyên (Central Hub) with 6 rich composite architectural monuments,
 * sculpted floating rock strata, glowing perimeter braziers, and instanced ambient magic motes.
 */
export function buildSanctumWorld(maxAnisotropy: number, isSoftwareGl = false): SanctumWorldRig {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];

  const { map, bumpMap, roughnessMap } = createStoneCourtyardTextures('#2f3d5d', '#e8be62', maxAnisotropy);
  const masonryTex = createRuneMasonryTextures('#425072', '#e8be62', maxAnisotropy);
  const portalTex = createPortalSwirlTexture(maxAnisotropy);

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: masonryTex.map,
    bumpMap: masonryTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.14,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x2a3148,
    roughness: 0.88,
    metalness: 0.12,
    flatShading: true,
  });
  const goldMat = createBrushedGoldMaterial();

  // 1. Main Floating Island Courtyard Deck + Stepped Beveled Gold Rim
  const deckGeo = new THREE.CylinderGeometry(14.6, 13.9, 1.25, 36);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.09,
    roughnessMap,
    roughness: 0.88,
    metalness: 0.14,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.625;
  deck.receiveShadow = true;
  root.add(deck);

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(14.55, 0.2, 10, 48), goldMat);
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.02;
  root.add(outerRim);

  // Sculpted Multi-Tier Floating Island Rocky Underside (LatheGeometry + jagged outer rock fangs)
  const islandProfile = [
    new THREE.Vector2(0.0, -12.6),
    new THREE.Vector2(2.6, -9.8),
    new THREE.Vector2(5.4, -7.2),
    new THREE.Vector2(9.6, -4.6),
    new THREE.Vector2(12.8, -2.4),
    new THREE.Vector2(13.9, -1.2),
  ];
  const underside = new THREE.Mesh(new THREE.LatheGeometry(islandProfile, 16), darkStoneMat);
  root.add(underside);

  // Suspended glowing leyline crystals protruding beneath the floating island
  const leyMat = createHeroCrystalMaterial(0x38bdf8, 0x2ca8ff, 1.35, isSoftwareGl);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), leyMat);
    crystal.position.set(Math.cos(a) * 11.4, -3.2 - (i % 2) * 1.2, Math.sin(a) * 11.4);
    crystal.scale.set(0.65, 2.2, 0.65);
    crystal.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.25;
    root.add(crystal);
  }

  // Instanced Floating Satellite Boulders with ±15% scale & per-instance tint variation
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rockInstMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.08,
    flatShading: true,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockInstMat, 22);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const dist = 17.4 + (i % 4) * 2.8;
    const scaleVar = 0.72 + ((i * 37) % 10) * 0.095;
    dummy.position.set(Math.cos(a) * dist, -1.5 + Math.sin(i * 1.9) * 2.4, Math.sin(a) * dist);
    dummy.rotation.set(i * 0.55, i * 0.92, i * 0.31);
    dummy.scale.set(scaleVar, scaleVar * (0.85 + (i % 3) * 0.25), scaleVar);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    tmpColor.setHSL(0.62 + (i % 3) * 0.015, 0.24, 0.22 + (i % 4) * 0.035);
    rockInst.setColorAt(i, tmpColor);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // Perimeter Stone Parapet Pillars + Luminous Arcane Braziers
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.42, 2.35, 8);
  const capGeo = new THREE.CylinderGeometry(0.5, 0.36, 0.28, 8);
  const flameGeo = new THREE.OctahedronGeometry(0.24, 0);
  const brazierFlameMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const px = Math.cos(a) * 13.55;
    const pz = Math.sin(a) * 13.55;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(px, 1.18, pz);
    p.castShadow = true;
    const cap = new THREE.Mesh(capGeo, goldMat);
    cap.position.set(px, 2.42, pz);
    root.add(p, cap);
    if (i % 2 === 0) {
      const flame = new THREE.Mesh(flameGeo, brazierFlameMat);
      flame.position.set(px, 2.86, pz);
      flame.scale.set(0.8, 1.45, 0.8);
      root.add(flame);
    }
  }

  // 2. Central Elemental Crystal Nexus Spire (Hero Focal Landmark)
  const spireGroup = new THREE.Group();
  spireGroup.add(getContactShadowDisc(2.8, 0.65));
  spireGroup.add(getGroundAuraDisc(2.9, 0x38bdf8, maxAnisotropy));
  const spireStep1 = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.5, 0.38, 8), pillarMat);
  spireStep1.position.y = 0.19;
  const spireStep2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 0.56, 8), pillarMat);
  spireStep2.position.y = 0.66;
  const spireTrim = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.085, 10, 26), goldMat);
  spireTrim.rotation.x = Math.PI / 2;
  spireTrim.position.y = 0.94;

  // 4 Curved Gold Buttress Ribs framing the Nexus Crystal
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.34), goldMat);
    rib.position.set(Math.cos(a) * 1.38, 1.75, Math.sin(a) * 1.38);
    rib.rotation.y = -a;
    rib.rotation.z = -0.22;
    spireGroup.add(rib);
  }

  const nexusCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.22, 0),
    createHeroCrystalMaterial(0x67e8f9, 0x2ca8ff, 1.6, isSoftwareGl),
  );
  nexusCrystal.position.y = 3.65;
  nexusCrystal.scale.set(0.72, 1.88, 0.72);
  nexusCrystal.castShadow = true;

  const nexusRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.065, 10, 32), goldMat);
  nexusRing1.position.y = 3.65;
  nexusRing1.rotation.x = Math.PI / 2.6;
  const nexusRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.045, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
  );
  nexusRing2.position.y = 3.65;
  nexusRing2.rotation.x = -Math.PI / 3.2;

  spireGroup.add(spireStep1, spireStep2, spireTrim, nexusCrystal, nexusRing1, nexusRing2);
  root.add(spireGroup);

  // Helper to register clickable Hub monuments with contact shadow & invisible raycast proxy
  const addHubLandmark = (
    group: THREE.Group,
    panelId: HubPanelId,
    label: string,
    x: number,
    z: number,
    shadowRadius = 2.6,
  ) => {
    group.add(getContactShadowDisc(shadowRadius, 0.65));
    group.position.set(x, 0, z);
    group.lookAt(0, 0, 0);
    root.add(group);
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 4.8, 3.8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.set(x, 2.3, z);
    proxy.userData = { panelId, label };
    root.add(proxy);
    interactables.push(proxy);
  };

  // MONUMENT 1: Cổng Thám Hiểm (Grand Expedition Portal Gate - North, 10 parts)
  const portalGroup = new THREE.Group();
  const pPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 2.4), pillarMat);
  pPlinth.position.y = 0.22;
  const pStep = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 1.2), pillarMat);
  pStep.position.set(0, 0.12, 1.45);
  const archL = new THREE.Mesh(new THREE.BoxGeometry(0.84, 4.6, 0.92), pillarMat);
  archL.position.set(-1.92, 2.5, 0);
  archL.castShadow = true;
  const archR = archL.clone();
  archR.position.x = 1.92;
  const capL = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 1.12), goldMat);
  capL.position.set(-1.92, 4.78, 0);
  const capR = capL.clone();
  capR.position.x = 1.92;
  const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.34, 10, 28, Math.PI), goldMat);
  archTop.position.set(0, 4.25, 0);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), leyMat);
  keystone.position.set(0, 6.18, 0.12);
  const portalVortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.78, 28),
    new THREE.MeshBasicMaterial({
      map: portalTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    }),
  );
  portalVortex.position.set(0, 2.75, 0);
  portalGroup.add(pPlinth, pStep, archL, archR, capL, capR, archTop, keystone, portalVortex);
  addHubLandmark(portalGroup, 'world', 'Cổng Thám Hiểm', 0, -9.8, 3.2);

  // MONUMENT 2: Thư Viện Pháp Thuật (Arcane Library Spire - Northwest, 10 parts)
  const libGroup = new THREE.Group();
  const libPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.25, 0.45, 8), pillarMat);
  libPlinth.position.y = 0.22;
  const libBase = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.72, 2.85, 8), pillarMat);
  libBase.position.y = 1.85;
  libBase.castShadow = true;
  const libBand = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.1, 8, 24), goldMat);
  libBand.rotation.x = Math.PI / 2;
  libBand.position.y = 3.25;
  const libRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.98, 2.25, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c4282, roughness: 0.58, metalness: 0.28 }),
  );
  libRoof.position.y = 4.38;
  libRoof.castShadow = true;
  const libFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
  libFinial.position.y = 5.65;
  const libWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 1.1, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0xa855f7, emissiveIntensity: 1.6 }),
  );
  libWindow.position.set(0, 1.95, 1.54);

  const floatingBooks: THREE.Group[] = [];
  const bookMat = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0x6b21a8,
    emissiveIntensity: 0.85,
    roughness: 0.42,
  });
  const bookPageMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd4, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.12), bookMat);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.15), bookPageMat);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.16), goldMat);
    spine.position.x = -0.22;
    bg.add(cover, pages, spine);
    const a = (i / 4) * Math.PI * 2;
    bg.position.set(Math.cos(a) * 2.15, 2.7 + (i % 2) * 0.45, Math.sin(a) * 2.15);
    libGroup.add(bg);
    floatingBooks.push(bg);
  }
  libGroup.add(libPlinth, libBase, libBand, libRoof, libFinial, libWindow);
  addHubLandmark(libGroup, 'magic', 'Thư Viện Pháp Thuật', -8.6, -5.2, 2.8);

  // MONUMENT 3: Viện Nghiên Cứu Nguyên Tố (Elemental Observatory Armillary - Northeast, 9 parts)
  const labGroup = new THREE.Group();
  const labStep = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.28, 0.42, 10), pillarMat);
  labStep.position.y = 0.21;
  const labPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.68, 1.15, 10), pillarMat);
  labPedestal.position.y = 0.98;
  labPedestal.castShadow = true;
  const labRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.08, 8, 24), goldMat);
  labRim.rotation.x = Math.PI / 2;
  labRim.position.y = 1.56;
  const labCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 18, 16),
    createHeroCrystalMaterial(0x4ade80, 0x22c55e, 1.55, isSoftwareGl),
  );
  labCore.position.y = 2.95;
  const labRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.08, 10, 28), goldMat);
  labRing1.position.y = 2.95;
  const labRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.065, 10, 28), goldMat);
  labRing2.position.y = 2.95;
  labRing2.rotation.x = Math.PI / 2;
  const labRing3 = new THREE.Mesh(
    new THREE.TorusGeometry(1.88, 0.045, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.1 }),
  );
  labRing3.position.y = 2.95;
  labRing3.rotation.y = Math.PI / 3;
  labGroup.add(labStep, labPedestal, labRim, labCore, labRing1, labRing2, labRing3);
  addHubLandmark(labGroup, 'research', 'Viện Nghiên Cứu Nguyên Tố', 8.6, -5.2, 2.8);

  // MONUMENT 4: Lò Rèn Huyền Thuật (Arcane Forge - West, 11 parts)
  const forgeGroup = new THREE.Group();
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x353144, roughness: 0.86, metalness: 0.16 });
  const forgeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.5, 8), basaltMat);
  forgeBase.position.y = 0.25;
  const forgeFurnace = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.45, 1.9, 8), basaltMat);
  forgeFurnace.position.set(0, 1.45, -0.2);
  forgeFurnace.castShadow = true;
  const forgeChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.82, 1.65, 8), basaltMat);
  forgeChimney.position.set(0, 3.05, -0.2);
  const chimneyBand = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.075, 8, 18), goldMat);
  chimneyBand.rotation.x = Math.PI / 2;
  chimneyBand.position.set(0, 3.35, -0.2);
  const forgeRim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.09, 8, 22), goldMat);
  forgeRim.position.set(0, 1.48, 0.9);
  const forgeFlame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.66, 0),
    createHeroCrystalMaterial(0xff8a3d, 0xff4500, 2.2, isSoftwareGl),
  );
  forgeFlame.position.set(0, 1.48, 0.78);
  const anvilMat = new THREE.MeshPhysicalMaterial({ color: 0x67728c, roughness: 0.28, metalness: 0.88 });
  const anvilStand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.58, 8), basaltMat);
  anvilStand.position.set(0, 0.75, 1.62);
  const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.38, 0.54), anvilMat);
  anvilTop.position.set(0, 1.16, 1.62);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.64, 6), anvilMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.78, 1.18, 1.62);
  const hammerHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8),
    new THREE.MeshStandardMaterial({ color: 0x6c3e24, roughness: 0.84 }),
  );
  hammerHandle.position.set(-0.22, 1.44, 1.62);
  hammerHandle.rotation.z = 0.55;
  const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.2), goldMat);
  hammerHead.position.set(-0.4, 1.72, 1.62);
  hammerHead.rotation.z = 0.55;
  forgeGroup.add(
    forgeBase,
    forgeFurnace,
    forgeChimney,
    chimneyBand,
    forgeRim,
    forgeFlame,
    anvilStand,
    anvilTop,
    anvilHorn,
    hammerHandle,
    hammerHead,
  );
  addHubLandmark(forgeGroup, 'forge', 'Lò Rèn Huyền Thuật', -8.8, 3.2, 2.8);

  // MONUMENT 5: Điện Thờ Cổ Vật (Relic Shrine - East, 9 parts)
  const relicGroup = new THREE.Group();
  const altarBase = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 2.0, 0.42, 6), pillarMat);
  altarBase.position.y = 0.21;
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.48, 0.92, 6), pillarMat);
  altar.position.y = 0.86;
  altar.castShadow = true;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 8), goldMat);
    col.position.set(Math.cos(a) * 1.18, 1.55, Math.sin(a) * 1.18);
    relicGroup.add(col);
  }
  const relicCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.74, 0),
    createHeroCrystalMaterial(0xfde047, 0xf59e0b, 1.7, isSoftwareGl),
  );
  relicCrystal.position.y = 2.65;
  relicCrystal.scale.set(0.82, 1.38, 0.82);
  const altarHalo = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.08, 10, 26), goldMat);
  altarHalo.position.y = 2.65;
  relicGroup.add(altarBase, altar, relicCrystal, altarHalo);
  addHubLandmark(relicGroup, 'inventory', 'Điện Thờ Cổ Vật & Trang Bị', 8.8, 3.2, 2.6);

  // MONUMENT 6: Bảng Nhiệm Vụ (Quest Pavilion - Southeast, 10 parts)
  const questGroup = new THREE.Group();
  const qPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 1.1), pillarMat);
  qPlinth.position.y = 0.16;
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.75, 8), pillarMat);
  postL.position.set(-1.1, 1.5, 0);
  const postR = postL.clone();
  postR.position.x = 1.1;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.08, 1.42, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.85 }),
  );
  board.position.set(0, 1.78, 0);
  const scrollMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd5, roughness: 0.9 });
  [-0.52, 0.04, 0.55].forEach((sx, idx) => {
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.04), scrollMat);
    scroll.position.set(sx, 1.85 + (idx === 1 ? -0.1 : 0.08), 0.11);
    scroll.rotation.z = (idx - 1) * 0.08;
    questGroup.add(scroll);
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 0.84), goldMat);
  canopy.position.set(0, 2.9, 0);
  const roofPeak = new THREE.Mesh(
    new THREE.ConeGeometry(1.52, 0.65, 4),
    new THREE.MeshStandardMaterial({ color: 0x2c4282, roughness: 0.6, metalness: 0.25 }),
  );
  roofPeak.rotation.y = Math.PI / 4;
  roofPeak.position.set(0, 3.3, 0);
  const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
  seal.position.set(0, 3.76, 0);
  questGroup.add(qPlinth, postL, postR, board, canopy, roofPeak, seal);
  addHubLandmark(questGroup, 'quests', 'Bảng Nhiệm Vụ', 5.4, 6.8, 2.2);

  // 3. Instanced Rising Ambient Arcane Motes across the Sky Island
  const moteCount = 56;
  const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
  });
  const ambientMotes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  ambientMotes.frustumCulled = false;
  const moteBase: SanctumWorldRig['moteBase'] = [];
  const motePalette = [0x67e8f9, 0xfde047, 0xc084fc, 0x4ade80];
  for (let i = 0; i < moteCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 2.4 + ((i * 19) % 130) * 0.1;
    const baseY = 0.6 + (i % 7) * 0.85;
    moteBase.push({
      x: Math.cos(a) * rad,
      y: baseY,
      z: Math.sin(a) * rad,
      speed: 0.45 + (i % 5) * 0.18,
      phase: i * 0.7,
      scale: 0.65 + (i % 4) * 0.25,
    });
    dummy.position.set(Math.cos(a) * rad, baseY, Math.sin(a) * rad);
    dummy.scale.setScalar(0.8);
    dummy.updateMatrix();
    ambientMotes.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(motePalette[i % motePalette.length]);
    ambientMotes.setColorAt(i, tmpColor);
  }
  ambientMotes.instanceMatrix.needsUpdate = true;
  if (ambientMotes.instanceColor) ambientMotes.instanceColor.needsUpdate = true;
  root.add(ambientMotes);

  return {
    root,
    nexusCrystal,
    nexusRings: [nexusRing1, nexusRing2],
    portalVortex,
    labRings: [labRing1, labRing2, labRing3],
    floatingBooks,
    relicCrystal,
    forgeFlame,
    ambientMotes,
    moteBase,
    interactables,
    monuments: {
      nexus: spireGroup,
      portal: portalGroup,
      library: libGroup,
      lab: labGroup,
      forge: forgeGroup,
      shrine: relicGroup,
      questBoard: questGroup,
    },
  };
}

/**
 * Builds an elemental Combat Arena for any of the 11 realms (sculpted stone ring + gold trim +
 * cardinal obelisk pylons + natural perimeter crags & tinted crystals fading into fog).
 */
export function buildArenaWorld(
  area: AreaDef,
  maxAnisotropy: number,
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  const { map, bumpMap, roughnessMap } = createStoneCourtyardTextures(
    area.groundColorHex,
    area.accentColorHex,
    maxAnisotropy,
  );

  // Playable carved combat platform + brushed metallic boundary ring
  const floorGeo = new THREE.CylinderGeometry(11.4, 12.4, 0.85, 40);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.09,
    roughnessMap,
    roughness: 0.86,
    metalness: 0.14,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.425;
  floor.receiveShadow = true;
  root.add(floor);

  const arenaRimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(area.accentColorHex).lerp(new THREE.Color(0xe8be62), 0.45),
    roughness: 0.28,
    metalness: 0.82,
    clearcoat: 0.4,
  });
  const arenaRim = new THREE.Mesh(new THREE.TorusGeometry(11.35, 0.18, 10, 48), arenaRimMat);
  arenaRim.rotation.x = Math.PI / 2;
  arenaRim.position.y = 0.02;
  root.add(arenaRim);

  // Extended surrounding terrain plateau fading naturally into horizon fog
  const outerGeo = new THREE.CylinderGeometry(64, 68, 0.65, 32);
  const outerColor = new THREE.Color(area.groundColorHex).multiplyScalar(0.58);
  const outerMat = new THREE.MeshStandardMaterial({
    color: outerColor,
    roughness: 0.94,
    metalness: 0.04,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.y = -1.15;
  outer.receiveShadow = true;
  root.add(outer);

  // 4 Cardinal Elemental Obelisk Pylons marking arena corners
  const masonryTex = createRuneMasonryTextures(area.groundColorHex, area.accentColorHex, maxAnisotropy);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: masonryTex.map,
    bumpMap: masonryTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.8,
    metalness: 0.15,
  });
  const crystalMat = createHeroCrystalMaterial(
    new THREE.Color(area.accentColorHex).getHex(),
    new THREE.Color(area.accentColorHex).getHex(),
    1.45,
    isSoftwareGl,
  );

  const pylonSlots: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 11.75;
    const pz = Math.sin(a) * 11.75;
    const slot = new THREE.Group();
    slot.position.set(px, 0, pz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.85, 0.8, 6), pylonMat);
    base.position.set(0, 0.4, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 2.8, 6), pylonMat);
    shaft.position.set(0, 2.2, 0);
    shaft.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
    beacon.position.set(0, 4.15, 0);
    beacon.scale.set(0.75, 1.4, 0.75);
    slot.add(base, shaft, beacon);
    root.add(slot);
    pylonSlots.push(slot);
  }
  root.userData.pylonSlots = pylonSlots;

  // Natural perimeter formations (InstancedMesh with per-instance color & ±15% scale variation)
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true,
  });
  const baseRockColor = new THREE.Color(area.groundColorHex).lerp(new THREE.Color(0x1b202e), 0.42);
  const rockCount = 28;
  const rockGeo = new THREE.DodecahedronGeometry(1.55, 0);
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);

  const crystalInstMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(area.accentColorHex),
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.2,
  });
  const crystalGeo = new THREE.OctahedronGeometry(0.88, 0);
  const crystalInst = new THREE.InstancedMesh(crystalGeo, crystalInstMat, 14);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2;
    const dist = 14.2 + (i % 4) * 3.6;
    const h = 1.65 + (i % 4) * 1.15;
    const sx = 1.05 + ((i * 19) % 7) * 0.1;
    dummy.position.set(Math.cos(a) * dist, h * 0.42 - 0.65, Math.sin(a) * dist);
    dummy.rotation.set(0.2 * i, a, 0.15 * i);
    dummy.scale.set(sx, h, sx);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    tmpColor.copy(baseRockColor).offsetHSL(0, 0, ((i % 5) - 2) * 0.03);
    rockInst.setColorAt(i, tmpColor);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  const baseCrystalColor = new THREE.Color(area.accentColorHex);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.16;
    const dist = 13.0 + (i % 2) * 2.1;
    dummy.position.set(Math.cos(a) * dist, 1.4 + (i % 3) * 0.55, Math.sin(a) * dist);
    dummy.rotation.set(0.12, a, (i % 2 === 0 ? 1 : -1) * 0.22);
    dummy.scale.set(0.72, 1.9 + (i % 3) * 0.65, 0.72);
    dummy.updateMatrix();
    crystalInst.setMatrixAt(i, dummy.matrix);
    tmpColor.copy(baseCrystalColor).offsetHSL(((i % 3) - 1) * 0.02, 0, 0.04);
    crystalInst.setColorAt(i, tmpColor);
  }
  crystalInst.instanceMatrix.needsUpdate = true;
  if (crystalInst.instanceColor) crystalInst.instanceColor.needsUpdate = true;
  crystalInst.computeBoundingSphere();
  root.add(crystalInst);

  return root;
}

export interface DungeonWorldRig {
  root: THREE.Group;
  portalVortex: THREE.Mesh;
  portalRing: THREE.Mesh;
  portalKeystone: THREE.Mesh;
  brazierFlames: THREE.Mesh[];
  setPortalUnlocked: (unlocked: boolean) => void;
  setGuardianGateOpen: (open: boolean) => void;
  dispose: () => void;
}

export interface DungeonEnemyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  auraRing?: THREE.Mesh;
  orbitParts: THREE.Object3D[];
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  sealMarker?: THREE.Mesh;
  tier: EnemyTier;
  hitFlashTimer: number;
  bossRig?: BossRig;
  enemyAnimator?: EnemyAnimationController;
  disposed?: boolean;
  disposeModel?: () => void;
  lastSnapshot?: DungeonEnemySnapshot;
  deathElapsed?: number;
}

export interface LootDropRig {
  root: THREE.Group;
  visualRoot: THREE.Group;
  gemMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  artModel?: THREE.Group;
  disposed?: boolean;
  pickupElapsed?: number;
}

function isInsideAnyDungeonRoom(x: number, z: number, layout: DungeonFloorLayout): boolean {
  for (const r of layout.rooms) {
    if (
      x >= r.x - r.w * 0.5 &&
      x <= r.x + r.w * 0.5 &&
      z >= r.z - r.d * 0.5 &&
      z <= r.z + r.d * 0.5
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Wide Multi-Chamber 3D Dungeon / Tower Floor World:
 * - Tiled carved stone chambers & wide corridors with biome-tinted masonry
 * - Instanced perimeter fortress walls (lower on south edge so 3/4 camera never clips!)
 * - Glowing corridor braziers, pillars, crystal alcoves, North Sanctum rune circle,
 *   and an unlockable Next-Floor Portal Gate.
 */
export function buildDungeonFloorWorld(
  layout: DungeonFloorLayout,
  area: AreaDef,
  maxAnisotropy: number,
  isSoftwareGl = false,
): DungeonWorldRig {
  const root = new THREE.Group();
  const accentHex = new THREE.Color(area.accentColorHex).getHex();
  const masonryTex = createRuneMasonryTextures(area.groundColorHex, area.accentColorHex, maxAnisotropy);
  const portalTex = createPortalSwirlTexture(maxAnisotropy);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: masonryTex.map,
    bumpMap: masonryTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.16,
  });
function createDungeonFlagstoneTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(baseHex).lerp(new THREE.Color('#182032'), 0.24);
    const mortar = base.clone().multiplyScalar(0.45);
    ctx.fillStyle = `#${mortar.getHexString()}`;
    ctx.fillRect(0, 0, size, size);

    const rows = 4;
    const tileH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const tileW = size / cols;
      const offset = (r % 2) * (tileW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * tileW + offset;
        const y = r * tileH;
        const shade = 0.86 + (((r * 7 + (c + 3) * 13) % 9) / 9) * 0.24;
        const tileCol = base.clone().multiplyScalar(shade);
        ctx.fillStyle = `#${tileCol.getHexString()}`;
        ctx.fillRect(x + 2.5, y + 2.5, tileW - 5, tileH - 5);

        // Subtle beveled top-left highlight & bottom-right shadow
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(x + 2.5, y + 2.5, tileW - 5, 2.5);
        ctx.fillRect(x + 2.5, y + 2.5, 2.5, tileH - 5);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + 2.5, y + tileH - 5, tileW - 5, 2.5);
      }
    }

    // Subtle inlaid arcane seam glow along tile borders
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

  const trimGoldMat = createBrushedGoldMaterial();
  const crystalMat = createHeroCrystalMaterial(accentHex, accentHex, 1.55, isSoftwareGl);
  const flagstoneTex = createDungeonFlagstoneTexture(
    getDungeonVisualTheme(area).floor,
    area.accentColorHex,
    maxAnisotropy,
  );

  // 1. Deep Atmospheric Abyss Floor Plane fading cleanly into fog
  const abyssColor = new THREE.Color('#090d17');
  const abyss = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: abyssColor, roughness: 0.98, metalness: 0.02 }),
  );
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.y = -2.2;
  root.add(abyss);

  // 2. Sculpted Multi-Room Walkable Stone Floor Slabs + Beveled Undersides (corridors recessed slightly to prevent Z-fighting)
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(area.groundColorHex).multiplyScalar(0.55),
    roughness: 0.9,
    metalness: 0.1,
  });

  for (const room of layout.rooms) {
    const mapClone = flagstoneTex.clone();
    mapClone.wrapS = THREE.RepeatWrapping;
    mapClone.wrapT = THREE.RepeatWrapping;
    mapClone.repeat.set(Math.max(1, room.w / 4.5), Math.max(1, room.d / 4.5));
    mapClone.needsUpdate = true;

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mapClone,
      roughness: 0.84,
      metalness: 0.14,
    });
    const slabH = 0.72;
    const yOffset = room.role === 'corridor' ? -0.025 : 0;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(room.w + 0.35, slabH, room.d + 0.35), [
      rimMat,
      rimMat,
      floorMat,
      rimMat,
      rimMat,
      rimMat,
    ]);
    slab.position.set(room.x, -slabH * 0.5 + yOffset, room.z);
    slab.receiveShadow = true;
    root.add(slab);
  }

  // Highlight magic circles in Central Atrium & North Boss Sanctum
  for (const room of layout.rooms) {
    if (room.id !== 'atrium' && room.role !== 'sanctum') continue;
    const circle = getGroundAuraDisc(room.role === 'sanctum' ? 6.2 : 4.4, accentHex, maxAnisotropy);
    circle.position.set(room.x, 0.032, room.z);
    root.add(circle);
  }

  // The mesh footprints share the simulation's terrain bounds.
  const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: '#697486', roughness: 0.95 });
  const sealMaterial = new THREE.MeshStandardMaterial({
    color: '#df9a39', emissive: '#ffae3a', emissiveIntensity: 1.35, roughness: 0.48, metalness: 0.55,
  });
  const block = (parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number,
    width: number, height: number, depth: number) => {
    const mesh = new THREE.Mesh(blockGeometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };
  for (const terrain of layout.terrain) {
    const { x, z, w, d } = terrain;
    if (terrain.kind === 'rubble') {
      block(root, stoneMaterial, x, 0.22, z, w, 0.44, d);
      block(root, wallMat, x - w * 0.16, 0.68, z + d * 0.13, w * 0.52, 1.12, d * 0.55).rotation.y = 0.17;
      block(root, stoneMaterial, x + w * 0.17, 0.55, z - d * 0.21, w * 0.47, 0.95, d * 0.42).rotation.y = -0.26;
      continue;
    }
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
      fragmentShader: `varying vec2 vUv; void main() {
        vec2 edge = min(vUv, 1. - vUv);
        float border = 1. - smoothstep(.012, .029, min(edge.x, edge.y));
        float lines = smoothstep(.82, .96, sin((vUv.y * 9. + vUv.x * 2.) * 6.283));
        gl_FragColor = vec4(.24, .78, .93, .28 + .25 * lines + .42 * border);
      }`,
    }));
    mist.rotation.x = -Math.PI / 2;
    mist.position.set(x, 0.025, z);
    root.add(mist);
  }

  const gate = layout.guardianGate;
  const seal = new THREE.Group();
  seal.position.set(gate.x, 0, gate.z);
  seal.visible = !gate.open;
  for (const side of [-1, 1]) {
    const postX = gate.x + side * (gate.w / 2 + 0.3);
    block(root, wallMat, postX, 1.25, gate.z, 0.68, 2.5, gate.d);
    block(root, trimGoldMat, postX, 2.55, gate.z, 0.8, 0.18, gate.d);
  }
  for (let index = 1; index < 10; index++) {
    const x = (index / 10 - 0.5) * gate.w;
    block(seal, sealMaterial, x, 1.12, 0, 0.16, 2.24, 0.2);
  }
  block(seal, sealMaterial, 0, 0.2, 0, gate.w, 0.16, 0.24);
  block(seal, sealMaterial, 0, 2.18, 0, gate.w, 0.16, 0.24);
  const sealGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.56), sealMaterial);
  sealGem.position.set(0, 1.36, 0.32);
  seal.add(sealGem);
  root.add(seal);

  // 3. Instanced Stone Perimeter Walls along room edges (skipping open doorways & keeping south edges low for clear camera sightlines)
  interface WallSeg {
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
  }
  const wallSegs: WallSeg[] = [];
  const step = 2.6;

  for (const r of layout.rooms) {
    const x0 = r.x - r.w * 0.5;
    const x1 = r.x + r.w * 0.5;
    const z0 = r.z - r.d * 0.5;
    const z1 = r.z + r.d * 0.5;

    // North & South edges
    const cols = Math.max(2, Math.round(r.w / step));
    const segW = r.w / cols;
    for (let i = 0; i < cols; i++) {
      const cx = x0 + (i + 0.5) * segW;
      // North wall (tall dramatic wall)
      if (!isInsideAnyDungeonRoom(cx, z0 - 0.9, layout)) {
        wallSegs.push({ x: cx, z: z0 - 0.42, sx: segW + 0.14, sy: 2.5, sz: 0.85 });
      }
      // South parapet (low rim so 3/4 isometric camera never gets blocked!)
      if (!isInsideAnyDungeonRoom(cx, z1 + 0.9, layout)) {
        wallSegs.push({ x: cx, z: z1 + 0.42, sx: segW + 0.14, sy: 0.72, sz: 0.75 });
      }
    }

    // West & East edges
    const rows = Math.max(2, Math.round(r.d / step));
    const segD = r.d / rows;
    for (let j = 0; j < rows; j++) {
      const cz = z0 + (j + 0.5) * segD;
      if (!isInsideAnyDungeonRoom(x0 - 0.9, cz, layout)) {
        wallSegs.push({ x: x0 - 0.42, z: cz, sx: 0.85, sy: 2.15, sz: segD + 0.14 });
      }
      if (!isInsideAnyDungeonRoom(x1 + 0.9, cz, layout)) {
        wallSegs.push({ x: x1 + 0.42, z: cz, sx: 0.85, sy: 2.15, sz: segD + 0.14 });
      }
    }
  }

  if (wallSegs.length > 0) {
    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallSegs.length);
    wallInst.castShadow = !isSoftwareGl;
    wallInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < wallSegs.length; i++) {
      const w = wallSegs[i];
      dummy.position.set(w.x, w.sy * 0.5, w.z);
      dummy.scale.set(w.sx, w.sy, w.sz);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);
    }
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    root.add(wallInst);
  }

  // 4. Environmental Props (Pillars, Glowing Braziers, Elemental Crystals)
  const brazierFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: accentHex,
    emissiveIntensity: 2.0,
    roughness: 0.18,
  });

  for (const prop of layout.props) {
    if (prop.kind === 'pillar') {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.55, 6), wallMat);
      base.position.y = 0.28;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 2.7, 6), wallMat);
      shaft.position.y = 1.85;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.34, 6), trimGoldMat);
      cap.position.y = 3.35;
      g.add(base, shaft, cap);
      g.position.set(prop.x, 0, prop.z);
      root.add(g);
    } else if (prop.kind === 'brazier') {
      const g = new THREE.Group();
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 1.05, 8), wallMat);
      stand.position.y = 0.52;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.3, 0.32, 8), trimGoldMat);
      bowl.position.y = 1.18;
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), flameMat);
      flame.position.y = 1.65;
      flame.scale.set(0.85, 1.45, 0.85);
      brazierFlames.push(flame);
      g.add(stand, bowl, flame);
      g.position.set(prop.x, 0, prop.z);
      root.add(g);
    } else {
      const g = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), crystalMat);
      c1.position.y = 1.15;
      c1.scale.set(0.68, 1.95, 0.68);
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat);
      c2.position.set(0.45, 0.65, 0.2);
      c2.rotation.z = -0.35;
      c2.scale.set(0.65, 1.5, 0.65);
      g.add(c1, c2);
      g.position.set(prop.x, 0, prop.z);
      root.add(g);
    }
  }

  // 5. Grand North Next-Floor Portal Arch at (portalX, 0, portalZ)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(layout.portalX, 0, layout.portalZ);
  const pBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.42, 2.0), wallMat);
  pBase.position.y = 0.21;
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 0.88), wallMat);
  pLeft.position.set(-1.85, 2.4, 0);
  const pRight = pLeft.clone();
  pRight.position.x = 1.85;
  const pArch = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.32, 10, 26, Math.PI), trimGoldMat);
  pArch.position.set(0, 4.15, 0);
  const keystoneMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x334155,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const portalKeystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), keystoneMat);
  portalKeystone.position.set(0, 6.02, 0.15);

  const vortexMat = new THREE.MeshBasicMaterial({
    map: portalTex,
    color: 0x475569,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  const portalVortex = new THREE.Mesh(new THREE.CircleGeometry(1.68, 28), vortexMat);
  portalVortex.position.set(0, 2.55, 0.04);

  const portalRing = getGroundAuraDisc(2.5, 0x38bdf8, maxAnisotropy);
  portalRing.position.set(0, 0.04, 0.6);
  (portalRing.material as THREE.MeshBasicMaterial).opacity = 0.15;

  portalGroup.add(pBase, pLeft, pRight, pArch, portalKeystone, portalVortex, portalRing);
  root.add(portalGroup);

  const setPortalUnlocked = (unlocked: boolean) => {
    if (unlocked) {
      vortexMat.color.setHex(0x67e8f9);
      vortexMat.opacity = 0.96;
      keystoneMat.color.setHex(0xfde047);
      keystoneMat.emissive.setHex(0x38bdf8);
      keystoneMat.emissiveIntensity = 2.2;
      (portalRing.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
      (portalRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
    } else {
      vortexMat.color.setHex(0x475569);
      vortexMat.opacity = 0.25;
      keystoneMat.color.setHex(0x64748b);
      keystoneMat.emissive.setHex(0x1e293b);
      keystoneMat.emissiveIntensity = 0.35;
      (portalRing.material as THREE.MeshBasicMaterial).color.setHex(0x64748b);
      (portalRing.material as THREE.MeshBasicMaterial).opacity = 0.18;
    }
  };
  setPortalUnlocked(false);

  return {
    root,
    portalVortex,
    portalRing,
    portalKeystone,
    brazierFlames,
    setPortalUnlocked,
    setGuardianGateOpen: (open) => { seal.visible = !open; },
    dispose: () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>([flagstoneTex]);
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (!(obj instanceof THREE.Mesh)) return;
        geometries.add(obj.geometry);
        for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          materials.add(material);
          if (material.map && material.map !== sharedAuraTex) textures.add(material.map);
          if (material.bumpMap) textures.add(material.bumpMap);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      root.removeFromParent();
    },
  };
}

/**
 * Builds distinct 3D composite rigs for Small Mobs (Swarmer / Ranged),
 * Big Elites (Armored Juggernaut with Gold Aura), and Floor Bosses,
 * each with an overhead 3D HP bar for clear multi-enemy combat readability.
 */
export function buildDungeonEnemyRig(
  enemy: DungeonEnemySnapshot,
  maxAnisotropy: number,
  isSoftwareGl = false,
): DungeonEnemyRig {
  const elDef = ELEMENTS[enemy.element];

  // Helper to build overhead 3D HP bar
  const buildHpBar = (width: number, yPos: number, fillHex: number) => {
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.y = yPos;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.1, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x090d18, side: THREE.DoubleSide }),
    );
    const fillGeo = new THREE.PlaneGeometry(width, 0.14);
    fillGeo.translate(width * 0.5, 0, 0);
    const hpBarFill = new THREE.Mesh(
      fillGeo,
      new THREE.MeshBasicMaterial({ color: fillHex, side: THREE.DoubleSide }),
    );
    hpBarFill.position.set(-width * 0.5, 0, 0.02);
    hpBarGroup.add(bg, hpBarFill);
    return { hpBarGroup, hpBarFill };
  };

  if (enemy.tier === 'boss') {
    const bossRig = buildBossMesh(
      enemy.bossArchetype ?? 'monolith',
      enemy.element,
      maxAnisotropy,
      isSoftwareGl,
    );
    const { hpBarGroup, hpBarFill } = buildHpBar(2.9, 4.85, 0xf43f5e);
    bossRig.root.add(hpBarGroup);
    return {
      root: bossRig.root,
      bodyGroup: bossRig.bodyGroup,
      coreMesh: bossRig.coreMesh,
      auraRing: bossRig.auraRing,
      orbitParts: bossRig.orbitParts,
      hitFlashMaterials: bossRig.hitFlashMaterials,
      hpBarGroup,
      hpBarFill,
      tier: 'boss',
      hitFlashTimer: 0,
      bossRig,
    };
  }

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(elDef.colorInt).lerp(new THREE.Color(0x1a2032), 0.62),
    roughness: 0.74,
    metalness: 0.22,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x4b556e,
    roughness: 0.3,
    metalness: 0.82,
  });
  const goldMat = createBrushedGoldMaterial();
  const coreMat = createHeroCrystalMaterial(elDef.colorInt, elDef.colorInt, 1.7, isSoftwareGl);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [armorMat, metalMat];
  const orbitParts: THREE.Object3D[] = [];
  let coreMesh: THREE.Mesh;
  let auraRing: THREE.Mesh | undefined;

  if (enemy.tier === 'elite') {
    // BIG ELITE (Quái To · Tinh Anh): 11-part armored warden/brute with golden pauldrons + elite floor ring
    root.add(getContactShadowDisc(1.65, 0.76));
    auraRing = getGroundAuraDisc(1.85, 0xf59e0b, maxAnisotropy);
    root.add(auraRing);

    [-0.44, 0.44].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.85, 8), armorMat);
      leg.position.set(x, 0.42, 0);
      bodyGroup.add(leg);
    });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 0), armorMat);
    torso.position.y = 1.48;
    torso.scale.set(1.18, 1.1, 0.92);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.1, 8, 18), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.15;
    bodyGroup.add(collar);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), coreMat);
    coreMesh.position.set(0, 1.52, 0.62);
    bodyGroup.add(coreMesh);

    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.56), metalMat);
    helm.position.set(0, 2.52, 0.08);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 6), goldMat);
    hornL.position.set(-0.36, 2.86, 0.05);
    hornL.rotation.z = 0.5;
    const hornR = hornL.clone();
    hornR.position.x = 0.36;
    hornR.rotation.z = -0.5;
    bodyGroup.add(helm, hornL, hornR);

    [-1.12, 1.12].forEach((x) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), goldMat);
      pauldron.position.set(x, 1.92, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.05, 8), armorMat);
      arm.position.set(x * 1.06, 1.08, 0.22);
      const fist = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
      fist.position.set(x * 1.1, 0.56, 0.32);
      bodyGroup.add(pauldron, arm, fist);
      orbitParts.push(fist);
    });

    const { hpBarGroup, hpBarFill } = buildHpBar(2.1, 3.55, 0xc084fc);
    root.add(hpBarGroup);
    return {
      root,
      bodyGroup,
      coreMesh,
      auraRing,
      orbitParts,
      hitFlashMaterials,
      hpBarGroup,
      hpBarFill,
      tier: 'elite',
      hitFlashTimer: 0,
    };
  }

  // SMALL MOBS (Quái Nhỏ): Distinct Swarmer vs Ranged Wisp silhouettes
  root.add(getContactShadowDisc(0.92, 0.68));
  if (enemy.archetype === 'ranged') {
    // Floating Arcane Wisp / Caster Imp (6 parts)
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.25, 8), armorMat);
    cloak.position.y = 0.85;
    cloak.castShadow = true;
    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    coreMesh.position.y = 1.62;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 8, 20), coreMat);
    halo.position.y = 1.62;
    halo.rotation.x = Math.PI / 2.6;
    const shardL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), metalMat);
    shardL.position.set(-0.62, 1.48, 0.15);
    const shardR = shardL.clone();
    shardR.position.x = 0.62;
    bodyGroup.add(cloak, coreMesh, halo, shardL, shardR);
    orbitParts.push(halo, shardL, shardR);
  } else {
    // Agile Elemental Swarmer / Stalker (7 parts)
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), armorMat);
    torso.position.set(0, 0.72, 0);
    torso.scale.set(1.05, 0.88, 1.25);
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.56, 6), metalMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.92, 0.45);
    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
    coreMesh.position.set(0, 1.16, -0.08);
    [-0.44, 0.44].forEach((x) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), coreMat);
      claw.position.set(x, 0.45, 0.36);
      claw.rotation.x = Math.PI / 2.4;
      bodyGroup.add(claw);
    });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.44, 6), armorMat);
    legL.position.set(-0.24, 0.22, -0.05);
    const legR = legL.clone();
    legR.position.x = 0.24;
    bodyGroup.add(torso, head, coreMesh, legL, legR);
  }

  const { hpBarGroup, hpBarFill } = buildHpBar(1.35, 2.25, 0xfb923c);
  root.add(hpBarGroup);

  return {
    root,
    bodyGroup,
    coreMesh,
    orbitParts,
    hitFlashMaterials,
    hpBarGroup,
    hpBarFill,
    tier: 'normal',
    hitFlashTimer: 0,
  };
}

/**
 * 3D World Loot Drop Orb + Rising Translucent Rarity Light Pillar.
 */
export function buildLootDropRig(drop: WorldLootDrop): LootDropRig {
  const root = new THREE.Group();
  const visualRoot = new THREE.Group();
  root.add(visualRoot);
  const colorInt = new THREE.Color(drop.colorHex).getHex();
  const isGear = drop.kind === 'equipment';

  const gemMat = new THREE.MeshStandardMaterial({
    color: colorInt,
    emissive: colorInt,
    emissiveIntensity: isGear ? 2.2 : 1.5,
    roughness: 0.14,
    metalness: 0.35,
  });
  const gemGeo = isGear ? new THREE.OctahedronGeometry(0.36, 0) : new THREE.OctahedronGeometry(0.24, 0);
  const gemMesh = new THREE.Mesh(gemGeo, gemMat);
  gemMesh.scale.set(0.85, 1.35, 0.85);
  visualRoot.position.y = 0.72;
  visualRoot.add(gemMesh);

  const beamHeight = isGear
    ? drop.rarity === 'mythic' || drop.rarity === 'legendary'
      ? 5.2
      : drop.rarity === 'epic'
        ? 4.2
        : 3.2
    : 1.5;
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorInt,
    transparent: true,
    opacity: isGear ? 0.17 : 0.065,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isGear ? 0.07 : 0.04, isGear ? 0.32 : 0.18, beamHeight, 10, 1, true),
    beamMat,
  );
  beamMesh.position.y = beamHeight * 0.5 + 0.06;
  root.add(beamMesh);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(isGear ? 0.35 : 0.22, isGear ? 0.58 : 0.36, 20),
    new THREE.MeshBasicMaterial({
      color: colorInt,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.04;
  root.add(ringMesh);

  return { root, visualRoot, gemMesh, beamMesh, ringMesh };
}

/**
 * Ground Target Lock Reticle orbiting beneath the currently targeted dungeon enemy.
 */
export function buildTargetReticleMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.08, 32), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), mat);
    tick.position.set(Math.cos(a) * 1.24, 0.08, Math.sin(a) * 1.24);
    tick.rotation.z = Math.PI / 2;
    tick.rotation.y = -a;
    g.add(tick);
  }
  g.visible = false;
  return g;
}

