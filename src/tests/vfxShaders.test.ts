import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { VfxShaderBank } from '../scene/vfxShaders';

test('VFX materials use loaded image textures without mutating their data fallbacks', (t) => {
  const pending = new Map<string, { texture: THREE.Texture; finish: () => void }>();
  t.mock.method(THREE.TextureLoader.prototype, 'load', (
    url: string,
    onLoad?: (texture: THREE.Texture) => void,
  ) => {
    const texture = new THREE.Texture({ width: 256, height: 256 });
    pending.set(url, { texture, finish: () => onLoad?.(texture) });
    return texture;
  });

  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  let bank: VfxShaderBank;
  try {
    bank = new VfxShaderBank(8);
  } finally {
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
  t.after(() => bank.dispose());

  const core = bank.createCoreMaterial('fire');
  const ribbon = bank.createRibbonMaterial('fire');
  const particles = bank.createParticleMaterial();
  const fallback = core.uniforms.uFbmTex.value;
  assert.ok(fallback instanceof THREE.DataTexture);
  assert.ok(fallback.image.data instanceof Uint8Array);
  assert.equal(core.uniforms.uFbmTex, ribbon.uniforms.uFbmTex);
  const fallbackDisposed = t.mock.fn();
  fallback.addEventListener('dispose', fallbackDisposed);

  const fbm = pending.get('/assets/vfx/vfx_noise_fbm.png')!;
  fbm.finish();
  assert.equal(core.uniforms.uFbmTex.value, fbm.texture);
  assert.equal(ribbon.uniforms.uFbmTex.value, fbm.texture);
  assert.equal(bank.createShockwaveMaterial(0xffffff).uniforms.uFbmTex.value, fbm.texture);
  assert.equal(fbm.texture.wrapS, THREE.RepeatWrapping);
  assert.equal(fbm.texture.anisotropy, 4);
  assert.equal(fbm.texture instanceof THREE.DataTexture, false);
  assert.equal(fallback.image.width, 1);
  assert.equal(fallbackDisposed.mock.callCount(), 1);

  const glow = pending.get('/assets/vfx/vfx_soft_glow.png')!;
  glow.finish();
  assert.equal(particles.uniforms.uGlowTex.value, glow.texture);
  assert.equal(glow.texture.wrapS, THREE.ClampToEdgeWrapping);

  const late = pending.get('/assets/vfx/vfx_noise_voronoi.png')!;
  const lateDisposed = t.mock.fn();
  const loadedDisposed = t.mock.fn();
  late.texture.addEventListener('dispose', lateDisposed);
  fbm.texture.addEventListener('dispose', loadedDisposed);
  bank.dispose();
  late.finish();
  assert.equal(loadedDisposed.mock.callCount(), 1);
  assert.equal(lateDisposed.mock.callCount(), 1);
  assert.ok(core.uniforms.uVoronoiTex.value instanceof THREE.DataTexture);
});
