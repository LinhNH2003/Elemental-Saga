import * as THREE from 'three';
import type { AnimationQuality, HazardZone } from '../core/types';
import { FIELD_ART } from '../content/worldVisualAssets';
import { ELEMENTS } from '../content/elements';
import { disposeWorldArt, loadWorldArtPart } from './assetLoader';

const surfaceGeometry = new THREE.PlaneGeometry(2, 2);
surfaceGeometry.rotateX(-Math.PI / 2);
const edgeGeometry = new THREE.RingGeometry(0.975, 1, 64);
edgeGeometry.rotateX(-Math.PI / 2);

const fragmentShader = `
uniform float uTime, uLife, uMode;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - .5) * 2.;
  float r = length(p);
  if (r > 1.) discard;
  float a = atan(p.y, p.x);
  float n = sin(p.x * 17. + sin(p.y * 12. + uTime)) * sin(p.y * 15. - uTime * 1.3);
  float flow = .5 + .5 * sin(r * 28. - uTime * 3. + sin(a * 4.) * .6);
  if (uMode < .5) flow = pow(max(0., n), 2.) * .8 + .12;
  else if (uMode > 7.5) flow = pow(.5+.5*sin(a*4.+r*22.-uTime*4.), 5.);
  else if (uMode > 5.5 && uMode < 6.5) flow = pow(.5+.5*sin(a*9.+r*10.), 7.);
  else if (uMode > 1.5 && uMode < 2.5) flow = pow(.5+.5*cos(a*6.), 12.) * smoothstep(.2,.9,r);
  float edge = 1. - smoothstep(.82, 1., r);
  float alpha = (.05 + flow * .20) * edge * uLife;
  gl_FragColor = vec4(uColor * (1. + flow * .3), alpha);
}`;

/** Decorative unit-radius volume. The simulation's circle remains the gameplay boundary. */
export class EnvironmentFieldVisual {
  readonly root = new THREE.Group();
  readonly kind: NonNullable<HazardZone['fieldKind']>;
  private surface: THREE.ShaderMaterial;
  private edgeMaterial: THREE.MeshBasicMaterial;
  private model: THREE.Group | null = null;
  private disposed = false;
  private moving: { obj: THREE.Object3D; y: number; scale: THREE.Vector3; kind: string; phase: number }[] = [];
  private materials: THREE.MeshStandardMaterial[] = [];

  constructor(hazard: HazardZone) {
    this.kind = hazard.fieldKind!;
    this.root.name = `Environment_${this.kind}`;
    this.surface = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLife: { value: 1 }, uMode: { value: FIELD_ART[this.kind].mode }, uColor: { value: new THREE.Color(ELEMENTS[hazard.element].colorInt) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const surface = new THREE.Mesh(surfaceGeometry, this.surface);
    surface.position.y = 0.012;
    surface.renderOrder = 3;
    this.root.add(surface);
    this.edgeMaterial = new THREE.MeshBasicMaterial({ color: hazard.friendly ? 0x86efac : hazard.isPlayerOwned ? ELEMENTS[hazard.element].colorInt : 0xfb7185, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.Mesh(edgeGeometry, this.edgeMaterial);
    edge.position.y = 0.02; edge.renderOrder = 4;
    this.root.add(edge);
    void loadWorldArtPart('vfx_fields.glb', `Field_${this.kind}`).then((model) => {
      if (!model) return;
      if (this.disposed) { disposeWorldArt(model); return; }
      this.model = model;
      const materials = new Set<THREE.MeshStandardMaterial>();
      model.traverse((obj) => {
        if (/^(Spin_|Float_|Pulse_)/.test(obj.name)) this.moving.push({ obj, y: obj.position.y, scale: obj.scale.clone(), kind: obj.name.split('_')[0], phase: this.moving.length * 0.8 });
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 4;
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (mat instanceof THREE.MeshStandardMaterial) {
          mat.transparent = true; mat.depthWrite = false; mat.opacity = 0.8;
          mat.userData.originalColor = mat.color.clone();
          materials.add(mat);
        }
      });
      this.materials = [...materials];
      this.root.add(model);
    });
  }

  update(hazard: HazardZone, elapsed: number, quality: AnimationQuality) {
    const age = hazard.maxDuration - hazard.remaining;
    const life = Math.max(0, Math.min(1, age / 0.18, hazard.remaining / 0.45));
    this.surface.uniforms.uTime.value = elapsed;
    this.surface.uniforms.uLife.value = life;
    const color = this.surface.uniforms.uColor.value as THREE.Color;
    color.set(hazard.mutation?.color ?? ELEMENTS[hazard.element].colorHex);
    this.edgeMaterial.opacity = (0.68 + Math.sin(elapsed * 3) * 0.1) * life;
    this.root.scale.set(1, Math.max(0.04, life), 1);
    if (this.model) this.model.visible = quality !== 'performance';
    for (const mat of this.materials) {
      mat.opacity = 0.75 * life;
      mat.color.copy(mat.userData.originalColor as THREE.Color);
      if (hazard.mutation?.color) mat.color.lerp(color, 0.45);
    }
    for (const part of this.moving) {
      if (part.kind === 'Spin') part.obj.rotation.y = elapsed * (this.kind === 'gravity' ? -0.7 : 0.4) + part.phase;
      if (part.kind === 'Float') part.obj.position.y = part.y + Math.sin(elapsed * 2.6 + part.phase) * 0.035;
      if (part.kind === 'Pulse') part.obj.scale.copy(part.scale).multiplyScalar(0.96 + Math.sin(elapsed * 3.2 + part.phase) * 0.05);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.model) disposeWorldArt(this.model);
    this.surface.dispose(); this.edgeMaterial.dispose();
    this.root.removeFromParent();
  }
}
