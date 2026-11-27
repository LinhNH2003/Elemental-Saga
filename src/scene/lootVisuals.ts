import * as THREE from 'three';
import type { WorldLootDrop } from '../core/types';
import { getLootArt } from '../content/worldVisualAssets';
import type { LootDropRig } from './meshes';
import { disposeWorldArt, loadWorldArtPart } from './assetLoader';
import { ELEMENTS } from '../content/elements';

export async function upgradeLootArt(rig: LootDropRig, drop: WorldLootDrop): Promise<void> {
  const art = getLootArt(drop);
  const model = await loadWorldArtPart(art.file, art.part);
  if (!model) return;
  if (rig.disposed) { disposeWorldArt(model); return; }
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = (drop.item ? 1.05 : 0.78) / Math.max(0.1, size.x, size.y, size.z);
  const center = bounds.getCenter(new THREE.Vector3());
  model.scale.multiplyScalar(scale);
  model.position.copy(center).multiplyScalar(-scale);
  model.name = art.part;
  const element = drop.coreElement ?? drop.materialElement;
  if (element && art.part === 'Loot_Core') model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mat = (obj as THREE.Mesh).material;
    for (const m of Array.isArray(mat) ? mat : [mat]) if (m instanceof THREE.MeshStandardMaterial && m.name.includes('fire')) {
      m.color.setHex(ELEMENTS[element].colorInt); m.emissive.copy(m.color);
    }
  });
  rig.gemMesh.visible = false;
  rig.visualRoot.add(model);
  rig.artModel = model;
}

export function disposeLootRig(rig: LootDropRig): void {
  if (rig.disposed) return;
  rig.disposed = true;
  if (rig.artModel) disposeWorldArt(rig.artModel);
  rig.root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.geometry.dispose();
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
  });
  rig.root.removeFromParent();
}

export function updateLootRig(rig: LootDropRig, drop: WorldLootDrop, elapsed: number, dt: number): void {
  rig.root.position.set(drop.x, 0, drop.z);
  rig.visualRoot.position.y = 0.72 + Math.sin(elapsed * 2.8 + drop.x) * 0.09;
  rig.visualRoot.rotation.y += dt * (drop.item?.slot === 'robe' ? 0.6 : 1.15);
  const t = Math.min(1, drop.age / 0.3);
  const scale = t < 1 ? Math.max(0.08, 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.13) : 1;
  rig.visualRoot.scale.setScalar(scale);
  rig.ringMesh.rotation.z += dt * 0.65;
}

export function animateLootPickup(rig: LootDropRig, dt: number, playerX: number, playerZ: number): boolean {
  rig.pickupElapsed = (rig.pickupElapsed ?? 0) + dt;
  const t = Math.min(1, rig.pickupElapsed / 0.24);
  rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, playerX, 18, dt);
  rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, playerZ, 18, dt);
  rig.visualRoot.position.y += dt * 2;
  rig.visualRoot.scale.setScalar(Math.max(0.02, 1 - t));
  rig.beamMesh.visible = false; rig.ringMesh.visible = false;
  return t >= 1;
}
