import * as THREE from 'three';
import { BIOME_OBJECT_META } from '../content/pveUpgrades';
import { BiomeInteractiveObject } from '../core/types';

type BiomeRig = {
  root: THREE.Group;
  sculpture: THREE.Group;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  material: THREE.MeshStandardMaterial;
};

function buildRig(object: BiomeInteractiveObject): BiomeRig {
  const { colorHex } = BIOME_OBJECT_META[object.kind];
  const root = new THREE.Group();
  const sculpture = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.65,
    roughness: 0.34,
    metalness: 0.32,
  });
  function add(geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    sculpture.add(part);
    return part;
  }

  switch (object.kind) {
    case 'sulfur_crystal':
    case 'ice_pillar':
      for (let i = -1; i <= 1; i++) {
        const crystal = add(new THREE.OctahedronGeometry(i === 0 ? 0.8 : 0.45), i * 0.48, i === 0 ? 0.95 : 0.46, 0);
        crystal.scale.y = object.kind === 'ice_pillar' ? 2.05 : 1.25;
        crystal.rotation.z = -i * 0.24;
      }
      break;
    case 'lightning_rod':
      add(new THREE.CylinderGeometry(0.14, 0.36, 2.2, 6), 0, 1.1);
      for (let i = 0; i < 3; i++) {
        add(new THREE.TorusGeometry(0.48, 0.055, 6, 18), 0, 1.4 + i * 0.28).rotation.x = Math.PI / 2;
      }
      add(new THREE.OctahedronGeometry(0.22), 0, 2.5);
      break;
    case 'water_pool':
      add(new THREE.CircleGeometry(object.radius * 0.9, 36), 0, 0.025).rotation.x = -Math.PI / 2;
      material.transparent = true;
      material.opacity = 0.24;
      material.depthWrite = false;
      break;
    case 'spore_flower':
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2;
        const dx = Math.cos(angle) * 0.44;
        const dz = Math.sin(angle) * 0.44;
        add(new THREE.CylinderGeometry(0.09, 0.15, 0.62, 6), dx, 0.31, dz);
        add(new THREE.IcosahedronGeometry(0.29, 0), dx, 0.74 + (i % 2) * 0.15, dz);
      }
      break;
    case 'healing_lotus':
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7;
        const petal = add(new THREE.SphereGeometry(0.29, 8, 5), Math.cos(angle) * 0.36, 0.33, Math.sin(angle) * 0.36);
        petal.rotation.y = -angle;
        petal.rotation.z = -0.38;
        petal.scale.set(1.4, 0.48, 0.62);
      }
      add(new THREE.OctahedronGeometry(0.24), 0, 0.52);
      break;
    case 'void_obelisk':
      add(new THREE.BoxGeometry(1.1, 0.25, 1.1), 0, 0.125);
      add(new THREE.CylinderGeometry(0.23, 0.48, 1.65, 4), 0, 1.0).rotation.y = Math.PI / 4;
      add(new THREE.OctahedronGeometry(0.28), 0, 2.05);
      break;
  }

  const ringRadius = object.kind === 'water_pool' ? object.radius : Math.min(1.45, object.radius);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius * 0.92, ringRadius, 30),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(sculpture, ring);
  root.position.set(object.x, 0, object.z);
  return { root, sculpture, ring, material };
}

export class BiomeObjectVisuals {
  private readonly rigs = new Map<string, BiomeRig>();

  sync(scene: THREE.Scene, objects: readonly BiomeInteractiveObject[], elapsed: number, reducedMotion: boolean) {
    const current = new Set<string>();
    for (const object of objects) {
      current.add(object.id);
      let rig = this.rigs.get(object.id);
      if (!rig) {
        rig = buildRig(object);
        this.rigs.set(object.id, rig);
        scene.add(rig.root);
      }
      const pulse = reducedMotion ? 0 : Math.sin(elapsed * 2.9 + object.x) * 0.08;
      rig.material.emissiveIntensity = object.active ? 0.55 + pulse : 0.07;
      rig.sculpture.scale.y = object.active ? 1 : 0.76;
      rig.ring.visible = object.active;
      rig.ring.material.opacity = 0.52 + pulse;
    }
    for (const [id, rig] of this.rigs) {
      if (!current.has(id)) this.dispose(id, rig);
    }
  }

  clear() {
    for (const [id, rig] of this.rigs) this.dispose(id, rig);
  }

  private dispose(id: string, rig: BiomeRig) {
    rig.root.removeFromParent();
    rig.sculpture.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.dispose();
    });
    rig.material.dispose();
    rig.ring.geometry.dispose();
    rig.ring.material.dispose();
    this.rigs.delete(id);
  }
}
