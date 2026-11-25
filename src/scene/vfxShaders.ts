import * as THREE from 'three';
import { ELEMENTS } from '../content/elements';
import { ElementId } from '../core/types';
import { stripBlenderSuffix } from './assetLoader';

export interface VfxElementStyle {
  deep: number;
  mid: number;
  rim: number;
  scrollU: number;
  scrollV: number;
  noiseScale: number;
  displaceAmp: number;
  displaceFreq: number;
  voronoiMix: number;
  erosion: number;
}

const ELEMENT_STYLES: Record<ElementId, VfxElementStyle> = {
  fire: {
    deep: 0x991b1b,
    mid: 0xf97316,
    rim: 0xfef08a,
    scrollU: 0.25,
    scrollV: -1.65,
    noiseScale: 1.6,
    displaceAmp: 0.085,
    displaceFreq: 4.5,
    voronoiMix: 0.22,
    erosion: 0.34,
  },
  water: {
    deep: 0x0369a1,
    mid: 0x38bdf8,
    rim: 0xe0f2fe,
    scrollU: 0.65,
    scrollV: -0.95,
    noiseScale: 1.85,
    displaceAmp: 0.065,
    displaceFreq: 3.4,
    voronoiMix: 0.72,
    erosion: 0.28,
  },
  ice: {
    deep: 0x0e7490,
    mid: 0x67e8f9,
    rim: 0xffffff,
    scrollU: 0.18,
    scrollV: -0.35,
    noiseScale: 2.2,
    displaceAmp: 0.015,
    displaceFreq: 5.0,
    voronoiMix: 0.85,
    erosion: 0.22,
  },
  lightning: {
    deep: 0x5b21b6,
    mid: 0xc084fc,
    rim: 0xf5f3ff,
    scrollU: 1.9,
    scrollV: -2.6,
    noiseScale: 2.4,
    displaceAmp: 0.075,
    displaceFreq: 9.0,
    voronoiMix: 0.78,
    erosion: 0.38,
  },
  wind: {
    deep: 0x047857,
    mid: 0x6ee7b7,
    rim: 0xecfdf5,
    scrollU: 1.45,
    scrollV: -1.1,
    noiseScale: 1.35,
    displaceAmp: 0.08,
    displaceFreq: 3.8,
    voronoiMix: 0.15,
    erosion: 0.36,
  },
  earth: {
    deep: 0x78350f,
    mid: 0xd97706,
    rim: 0xfde68a,
    scrollU: 0.12,
    scrollV: -0.25,
    noiseScale: 1.9,
    displaceAmp: 0.025,
    displaceFreq: 3.0,
    voronoiMix: 0.55,
    erosion: 0.2,
  },
  nature: {
    deep: 0x15803d,
    mid: 0x4ade80,
    rim: 0xd9f99d,
    scrollU: 0.38,
    scrollV: -0.68,
    noiseScale: 1.5,
    displaceAmp: 0.045,
    displaceFreq: 3.2,
    voronoiMix: 0.32,
    erosion: 0.28,
  },
  light: {
    deep: 0xb45309,
    mid: 0xfde047,
    rim: 0xffffff,
    scrollU: 0.32,
    scrollV: -0.75,
    noiseScale: 1.75,
    displaceAmp: 0.03,
    displaceFreq: 4.0,
    voronoiMix: 0.6,
    erosion: 0.22,
  },
  dark: {
    deep: 0x1e1b4b,
    mid: 0x7c3aed,
    rim: 0xe879f9,
    scrollU: -0.85,
    scrollV: 0.95,
    noiseScale: 1.7,
    displaceAmp: 0.07,
    displaceFreq: 4.2,
    voronoiMix: 0.45,
    erosion: 0.32,
  },
};

function makeFallbackTexture(fillByte: number): THREE.DataTexture {
  const data = new Uint8Array([fillByte, fillByte, fillByte, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeSoftGlowFallback(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const ny = (y + 0.5) / size * 2 - 1;
      const d = Math.min(1, Math.hypot(nx, ny));
      const a = Math.pow(1 - d, 2.2);
      const byte = Math.round(a * 255);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = byte;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

const CORE_VERTEX_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uDisplaceAmp;
uniform float uDisplaceFreq;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;

  float phase = uTime * 3.2;
  float wave =
    sin(position.x * uDisplaceFreq + phase) *
    cos(position.y * uDisplaceFreq - phase * 0.85) +
    0.5 * sin(position.z * (uDisplaceFreq * 1.3) + phase * 1.25);

  vec3 displaced = position + normal * (wave * uDisplaceAmp);
  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);

  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const CORE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uFbmTex;
uniform sampler2D uVoronoiTex;
uniform float uTime;
uniform float uAlpha;
uniform float uNoiseScale;
uniform float uVoronoiMix;
uniform float uErosion;
uniform vec2 uScroll;
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorRim;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.2);

  vec2 uv1 = vUv * uNoiseScale + uScroll * uTime;
  vec2 uv2 = vUv * (uNoiseScale * 1.45) - vec2(uScroll.x * 0.65, -uScroll.y * 0.55) * uTime;

  float fbmA = texture2D(uFbmTex, uv1).r;
  float fbmB = texture2D(uFbmTex, uv2).r;
  float vor = texture2D(uVoronoiTex, uv1 * 1.15).r;

  float flow = mix(fbmA * 0.6 + fbmB * 0.4, vor, uVoronoiMix);
  float energy = clamp(flow * 0.8 + fresnel * 0.72, 0.0, 1.0);

  vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.14, 0.66, energy));
  col = mix(col, uColorRim, smoothstep(0.55, 0.96, energy + fresnel * 0.38));

  // Subtle plasma bloom boost while staying balanced in ACESFilmic tone mapping
  col *= (1.15 + fresnel * 0.95);

  float edgeAlpha = smoothstep(uErosion * 0.45, uErosion * 0.45 + 0.5, flow + fresnel * 0.55 + 0.25);
  float finalAlpha = clamp(edgeAlpha * uAlpha, 0.0, 1.0);
  if (finalAlpha < 0.01) discard;

  gl_FragColor = vec4(col, finalAlpha);
}
`;

const RIBBON_VERTEX_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uDisplaceAmp;
uniform float uDisplaceFreq;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;

  float wave = sin(uv.x * 9.0 - uTime * 5.2 + position.y * uDisplaceFreq) * (uDisplaceAmp * 0.65);
  vec3 displaced = position + normal * wave;
  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);

  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uFbmTex;
uniform sampler2D uVoronoiTex;
uniform sampler2D uStreakTex;
uniform float uTime;
uniform float uAlpha;
uniform float uNoiseScale;
uniform float uVoronoiMix;
uniform float uErosion;
uniform vec2 uScroll;
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorRim;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 1.6);

  vec2 streakUv = vec2(vUv.x * 1.4 + uScroll.x * uTime * 1.2, vUv.y + uScroll.y * uTime * 0.35);
  float streak = texture2D(uStreakTex, streakUv).r;

  vec2 noiseUv = vUv * (uNoiseScale * 1.2) + uScroll * (uTime * 1.15);
  float fbm = texture2D(uFbmTex, noiseUv).r;
  float vor = texture2D(uVoronoiTex, noiseUv * 1.25).r;
  float noise = mix(fbm, vor, uVoronoiMix);

  // Soft fade at start and tip along UV.x so ribbons never show hard geometric caps
  float tipMask = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
  float mask = streak * (0.45 + 0.75 * noise) * (0.45 + 0.55 * tipMask);
  float dissolved = smoothstep(uErosion * 0.55, uErosion * 0.55 + 0.45, mask + fresnel * 0.22);

  vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.1, 0.58, mask));
  col = mix(col, uColorRim, smoothstep(0.52, 0.94, mask + fresnel * 0.42));
  col *= (1.25 + fresnel * 0.65);

  float finalAlpha = clamp(dissolved * uAlpha * 0.92, 0.0, 1.0);
  if (finalAlpha < 0.01) discard;

  gl_FragColor = vec4(col, finalAlpha);
}
`;

const SHOCKWAVE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uFbmTex;
uniform float uTime;
uniform float uAlpha;
uniform vec3 uColorMid;
uniform vec3 uColorRim;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 1.8);

  float noise = texture2D(uFbmTex, vec2(vUv.x * 3.0 + uTime * 1.1, vUv.y * 1.5 - uTime * 0.8)).r;
  float energy = clamp(noise * 0.72 + fresnel * 0.55, 0.0, 1.0);

  vec3 col = mix(uColorMid, uColorRim, smoothstep(0.35, 0.9, energy));
  float alpha = smoothstep(0.18, 0.82, energy) * uAlpha;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col * 1.35, alpha);
}
`;

const PARTICLE_VERTEX_SHADER = /* glsl */ `
precision highp float;

attribute float aSize;
attribute float aAlpha;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = color;
  vAlpha = aAlpha;

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mvPosition.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 2.0, 88.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uGlowTex;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 tex = texture2D(uGlowTex, gl_PointCoord);
  float glow = tex.a * tex.r;
  float alpha = glow * vAlpha;
  if (alpha < 0.01) discard;

  // Hot luminous core transitioning smoothly into colored aura
  float distFromCenter = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float hotCore = pow(clamp(1.0 - distFromCenter, 0.0, 1.0), 2.4);
  vec3 finalCol = mix(vColor * 1.3, vec3(1.0), hotCore * 0.42);

  gl_FragColor = vec4(finalCol, alpha);
}
`;

/**
 * Shared loader and material factory for procedural-noise GLSL elemental VFX shaders.
 */
export class VfxShaderBank {
  public readonly fbmTex: THREE.Texture;
  public readonly voronoiTex: THREE.Texture;
  public readonly streakTex: THREE.Texture;
  public readonly glowTex: THREE.Texture;

  private loadedTextures: THREE.Texture[] = [];

  constructor(maxAnisotropy: number) {
    this.fbmTex = makeFallbackTexture(160);
    this.voronoiTex = makeFallbackTexture(180);
    this.streakTex = makeFallbackTexture(210);
    this.glowTex = makeSoftGlowFallback();

    if (typeof window !== 'undefined') {
      const loader = new THREE.TextureLoader();
      this.loadNoiseTexture(loader, '/assets/vfx/vfx_noise_fbm.png', this.fbmTex, maxAnisotropy, true);
      this.loadNoiseTexture(loader, '/assets/vfx/vfx_noise_voronoi.png', this.voronoiTex, maxAnisotropy, true);
      this.loadNoiseTexture(loader, '/assets/vfx/vfx_streak.png', this.streakTex, maxAnisotropy, true);
      this.loadNoiseTexture(loader, '/assets/vfx/vfx_soft_glow.png', this.glowTex, maxAnisotropy, false);
    }
  }

  private loadNoiseTexture(
    loader: THREE.TextureLoader,
    url: string,
    target: THREE.Texture,
    maxAnisotropy: number,
    repeat: boolean,
  ) {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        tex.anisotropy = Math.min(4, maxAnisotropy);
        tex.colorSpace = THREE.NoColorSpace;
        // Swap underlying image onto the already-bound Texture instance so all ShaderMaterials see it immediately
        target.image = tex.image;
        target.wrapS = tex.wrapS;
        target.wrapT = tex.wrapT;
        target.anisotropy = tex.anisotropy;
        target.needsUpdate = true;
        this.loadedTextures.push(tex);
      },
      undefined,
      () => {
        // Keep procedural DataTexture fallback silently
      },
    );
  }

  public getStyle(element: ElementId, tintHex?: number): {
    deep: THREE.Color;
    mid: THREE.Color;
    rim: THREE.Color;
    cfg: VfxElementStyle;
  } {
    const cfg = ELEMENT_STYLES[element] ?? ELEMENT_STYLES.fire;
    const deep = new THREE.Color(cfg.deep);
    const mid = new THREE.Color(tintHex ?? ELEMENTS[element]?.colorInt ?? cfg.mid);
    const rim = new THREE.Color(cfg.rim);
    return { deep, mid, rim, cfg };
  }

  public createCoreMaterial(
    element: ElementId,
    tintHex?: number,
    specialKind?: 'void' | 'gold',
  ): THREE.ShaderMaterial {
    const { deep, mid, rim, cfg } = this.getStyle(element, tintHex);

    if (specialKind === 'void') {
      deep.setHex(0x090414);
      mid.setHex(0x2e1065);
      rim.setHex(0xc084fc);
    } else if (specialKind === 'gold') {
      deep.setHex(0xb45309);
      mid.setHex(0xfacc15);
      rim.setHex(0xffffff);
    }

    return new THREE.ShaderMaterial({
      uniforms: {
        uFbmTex: { value: this.fbmTex },
        uVoronoiTex: { value: this.voronoiTex },
        uTime: { value: 0 },
        uAlpha: { value: 1 },
        uNoiseScale: { value: cfg.noiseScale },
        uVoronoiMix: { value: cfg.voronoiMix },
        uErosion: { value: cfg.erosion },
        uDisplaceAmp: { value: specialKind === 'void' ? 0.045 : cfg.displaceAmp },
        uDisplaceFreq: { value: cfg.displaceFreq },
        uScroll: { value: new THREE.Vector2(cfg.scrollU, cfg.scrollV) },
        uColorDeep: { value: deep },
        uColorMid: { value: mid },
        uColorRim: { value: rim },
      },
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: specialKind === 'void' ? THREE.NormalBlending : THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  public createRibbonMaterial(
    element: ElementId,
    tintHex?: number,
    specialKind?: 'void' | 'gold',
  ): THREE.ShaderMaterial {
    const { deep, mid, rim, cfg } = this.getStyle(element, tintHex);
    if (specialKind === 'gold') {
      deep.setHex(0xd97706);
      mid.setHex(0xfde047);
      rim.setHex(0xffffff);
    }

    return new THREE.ShaderMaterial({
      uniforms: {
        uFbmTex: { value: this.fbmTex },
        uVoronoiTex: { value: this.voronoiTex },
        uStreakTex: { value: this.streakTex },
        uTime: { value: 0 },
        uAlpha: { value: 1 },
        uNoiseScale: { value: cfg.noiseScale },
        uVoronoiMix: { value: cfg.voronoiMix },
        uErosion: { value: cfg.erosion },
        uDisplaceAmp: { value: cfg.displaceAmp * 0.7 },
        uDisplaceFreq: { value: cfg.displaceFreq },
        uScroll: { value: new THREE.Vector2(cfg.scrollU, cfg.scrollV) },
        uColorDeep: { value: deep },
        uColorMid: { value: mid },
        uColorRim: { value: rim },
      },
      vertexShader: RIBBON_VERTEX_SHADER,
      fragmentShader: RIBBON_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  public createShockwaveMaterial(colorHex: number): THREE.ShaderMaterial {
    const mid = new THREE.Color(colorHex);
    const rim = mid.clone().lerp(new THREE.Color(0xffffff), 0.65);

    return new THREE.ShaderMaterial({
      uniforms: {
        uFbmTex: { value: this.fbmTex },
        uTime: { value: 0 },
        uAlpha: { value: 0.88 },
        uColorMid: { value: mid },
        uColorRim: { value: rim },
      },
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: SHOCKWAVE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  public createParticleMaterial(pixelRatio = 1): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uGlowTex: { value: this.glowTex },
        uPixelRatio: { value: Math.min(2, pixelRatio) },
      },
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
  }

  /**
   * Traverses a cloned VFX GLB object, replacing static Blender PBR materials with smooth,
   * animated elemental ShaderMaterials based on node & material naming conventions.
   */
  public applyElementShaderToVfxGroup(
    group: THREE.Object3D,
    element: ElementId,
    tintHex?: number,
  ): THREE.ShaderMaterial[] {
    const materials: THREE.ShaderMaterial[] = [];

    group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const nodeName = stripBlenderSuffix(mesh.name).toLowerCase();
      const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const matName = origMat ? stripBlenderSuffix(origMat.name) : '';

      let specialKind: 'void' | 'gold' | undefined;
      if (matName === 'M_VFX_VoidCore') specialKind = 'void';
      else if (matName === 'M_VFX_Gold') specialKind = 'gold';

      const isRibbon =
        nodeName.includes('ribbon') ||
        nodeName.includes('curve') ||
        nodeName.includes('trail') ||
        nodeName.includes('arc');

      const shaderMat = isRibbon
        ? this.createRibbonMaterial(element, tintHex, specialKind)
        : this.createCoreMaterial(element, tintHex, specialKind);

      // Dispose cloned Blender placeholder material before attaching custom shader
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else if (mesh.material) mesh.material.dispose();

      mesh.material = shaderMat;
      materials.push(shaderMat);
    });

    return materials;
  }

  public dispose() {
    this.fbmTex.dispose();
    this.voronoiTex.dispose();
    this.streakTex.dispose();
    this.glowTex.dispose();
    for (const tex of this.loadedTextures) tex.dispose();
    this.loadedTextures = [];
  }
}
