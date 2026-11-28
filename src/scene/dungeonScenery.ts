import * as THREE from 'three';
import type { AreaDef, DungeonFloorLayout } from '../core/types';
import { getDungeonVisualTheme, type SceneryPart } from '../content/worldVisualAssets';
import { SeededRandom } from '../core/random';
import { disposeWorldArt, loadWorldArtPart } from './assetLoader';

export interface SceneryPlacement { part: SceneryPart; x: number; z: number; scale: number; rotation: number; floating: boolean }

/** Keep complete decorative footprints outside the walkable rectangles, including doorways. */
export function planDungeonScenery(layout: DungeonFloorLayout, area: AreaDef): SceneryPlacement[] {
  const theme = getDungeonVisualTheme(area);
  const rng = new SeededRandom(layout.floor * 4099 + area.index * 131);
  const placements: SceneryPlacement[] = [];
  const clear = (x: number, z: number) => layout.rooms.every((r) => Math.abs(x - r.x) > r.w / 2 + 1.6 || Math.abs(z - r.z) > r.d / 2 + 1.6);
  for (const room of layout.rooms) {
    if (room.role === 'corridor') continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = room.x + sx * (room.w / 2 + 2.0);
      const z = room.z + sz * (room.d / 2 + 2.0);
      if (!clear(x, z)) continue;
      const lowParts = theme.parts.filter((p) => ['Rocks', 'Rubble', 'Fern', 'Mushrooms', 'Coral', 'Basalt', 'Ice', 'BonePile', 'FloatingRock'].includes(p));
      const part = sz > 0
        ? rng.pick(lowParts.length ? lowParts : ['Rocks'] as SceneryPart[])
        : rng.chance(0.5) ? theme.parts[0] : rng.pick(theme.parts);
      placements.push({ part, x, z, scale: sz > 0 ? 0.55 : rng.range(0.85, 1.15), rotation: rng.range(-Math.PI, Math.PI), floating: Boolean(theme.floating && sz < 0) });
    }
  }
  // A skyline landmark behind the guardian chamber; it never covers a usable portal.
  const sanctum = layout.rooms.find((r) => r.role === 'sanctum');
  if (sanctum && clear(sanctum.x, sanctum.z - sanctum.d / 2 - 2.8)) placements.push({ part: 'Arch', x: sanctum.x, z: sanctum.z - sanctum.d / 2 - 2.8, scale: 1.1, rotation: 0, floating: false });
  return placements;
}

export class DungeonScenery {
  readonly root = new THREE.Group();
  readonly placements: SceneryPlacement[];
  private disposed = false;
  private art: THREE.Group[] = [];
  private batches: THREE.InstancedMesh[] = [];
  private floating: { obj: THREE.Object3D; y: number; phase: number }[] = [];
  private ownGeometries = new Set<THREE.BufferGeometry>();
  private ownMaterials = new Set<THREE.Material>();
  private ambient: THREE.Points;
  private underglow: THREE.ShaderMaterial;

  constructor(layout: DungeonFloorLayout, area: AreaDef) {
    this.root.name = `Scenery_${area.id}`;
    this.placements = planDungeonScenery(layout, area);
    const theme = getDungeonVisualTheme(area);
    const islandGeo = new THREE.CylinderGeometry(1.5, 0.95, 1.7, 7);
    const islandMat = new THREE.MeshStandardMaterial({ color: theme.floor, roughness: 0.95 });
    this.ownGeometries.add(islandGeo); this.ownMaterials.add(islandMat);
    for (const [i, p] of this.placements.entries()) {
      const anchor = new THREE.Group();
      anchor.position.set(p.x, p.floating ? 0.15 : 0, p.z);
      anchor.rotation.y = p.rotation;
      anchor.scale.setScalar(p.scale);
      const island = new THREE.Mesh(islandGeo, islandMat);
      island.position.y = -0.88; island.receiveShadow = true;
      anchor.add(island);
      this.root.add(anchor);
      if (p.floating) this.floating.push({ obj: anchor, y: anchor.position.y, phase: i });
      void loadWorldArtPart('dungeon_scenery.glb', `Scenery_${p.part}`, false).then((model) => {
        if (!model) return;
        if (this.disposed) { disposeWorldArt(model, false); return; }
        model.name = `Scenery_${p.part}`;
        anchor.add(model); this.art.push(model);
        model.userData.floating = p.floating;
        if (this.art.length === this.placements.length) this.batchStaticProps();
      });
    }

    // Low-lying color in the void makes water/lava/sky biomes distinct without adding walkable land.
    const spanX = layout.maxX - layout.minX + 50;
    const spanZ = layout.maxZ - layout.minZ + 50;
    const underGeo = new THREE.PlaneGeometry(spanX, spanZ);
    underGeo.rotateX(-Math.PI / 2);
    this.underglow = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(theme.underglow) }, uTime: { value: 0 }, uMode: { value: area.element === 'fire' ? 1 : area.element === 'water' ? 2 : 0 }, uSpan: { value: new THREE.Vector2(spanX, spanZ) } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 uColor; uniform float uTime,uMode; uniform vec2 uSpan; varying vec2 vUv;
        void main(){vec2 p=(vUv-.5)*uSpan;
          float n=sin(p.x*.65+sin(p.y*.55+uTime*.12))*sin(p.y*.7+sin(p.x*.5));
          float veins=pow(1.-abs(n),12.);
          vec3 c=uColor*.32;
          if(uMode>.5&&uMode<1.5)c+=uColor*veins*.65;
          if(uMode>1.5)c+=vec3(.13,.32,.38)*pow(.5+.5*sin(p.x*.8+p.y*.5+uTime*.5+n),7.);
          float alpha=.6*(1.-smoothstep(.32,.57,length(vUv-.5)));
          gl_FragColor=vec4(c,alpha);}`,
      transparent: true, depthWrite: false,
    });
    const under = new THREE.Mesh(underGeo, this.underglow);
    under.position.set((layout.minX + layout.maxX) / 2, -2.08, (layout.minZ + layout.maxZ) / 2);
    this.root.add(under);
    this.ownGeometries.add(underGeo); this.ownMaterials.add(this.underglow);

    const rng = new SeededRandom(layout.floor * 997 + area.index);
    const positions = new Float32Array(72 * 3);
    for (let i = 0; i < 72; i++) {
      positions[i * 3] = rng.range(layout.minX, layout.maxX);
      positions[i * 3 + 1] = rng.range(0.5, 5.5);
      positions[i * 3 + 2] = rng.range(layout.minZ, layout.maxZ);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: theme.ambient, size: 0.065, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ambient = new THREE.Points(geo, mat);
    this.root.add(this.ambient);
    this.ownGeometries.add(geo); this.ownMaterials.add(mat);
  }

  private batchStaticProps() {
    this.root.updateWorldMatrix(true, true);
    const inverse = this.root.matrixWorld.clone().invert();
    const buckets = new Map<string, { source: THREE.Mesh; matrices: THREE.Matrix4[] }>();
    for (const model of this.art) {
      if (model.userData.floating) continue;
      model.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const key = `${mesh.geometry.id}:${materials.map(m => m.id).join(',')}`;
        let bucket = buckets.get(key);
        if (!bucket) { bucket = { source: mesh, matrices: [] }; buckets.set(key, bucket); }
        bucket.matrices.push(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
      });
      model.visible = false;
    }
    for (const { source, matrices } of buckets.values()) {
      const batch = new THREE.InstancedMesh(source.geometry, source.material, matrices.length);
      batch.name = 'SceneryBatch';
      batch.castShadow = source.castShadow; batch.receiveShadow = true;
      matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingSphere();
      this.root.add(batch); this.batches.push(batch);
    }
  }

  update(elapsed: number, performanceMode: boolean) {
    this.ambient.visible = !performanceMode;
    for (const batch of this.batches) batch.count = performanceMode ? Math.ceil(batch.instanceMatrix.count * 0.6) : batch.instanceMatrix.count;
    this.ambient.position.y = Math.sin(elapsed * 0.22) * 0.35;
    this.underglow.uniforms.uTime.value = elapsed;
    for (const part of this.floating) part.obj.position.y = part.y + Math.sin(elapsed * 0.7 + part.phase) * 0.18;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const art of this.art) disposeWorldArt(art, false);
    for (const batch of this.batches) batch.dispose();
    for (const geometry of this.ownGeometries) geometry.dispose();
    for (const material of this.ownMaterials) material.dispose();
    this.root.removeFromParent();
  }
}
