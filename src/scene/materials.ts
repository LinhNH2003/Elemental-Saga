import * as THREE from 'three';

export interface StoneSurfaceTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates rich PBR stylized rune-carved fantasy stone courtyard textures
 * (albedo SRGB + bump linear + roughness linear) with max anisotropy.
 */
export function createStoneCourtyardTextures(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
): StoneSurfaceTextures {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  // 1. Albedo Canvas (SRGB)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const baseGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 260);
  baseGrad.addColorStop(0, baseHex);
  baseGrad.addColorStop(1, '#121828');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle multi-layered stone grain flecks
  for (let i = 0; i < 340; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 16 + ((i * 43) % 232);
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(4,8,16,0.09)';
    ctx.beginPath();
    ctx.arc(px, py, 6 + (i % 15), 0, Math.PI * 2);
    ctx.fill();
  }

  // Concentric stone flagstone rings with highlight bevels + deep mortar seams
  for (let r = 48; r <= 240; r += 38) {
    // Bevel highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    // Mortar seam
    ctx.strokeStyle = 'rgba(6, 10, 20, 0.62)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const segs = Math.max(8, Math.floor(r / 11));
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 + (r % 76 === 0 ? 0.14 : 0);
      const innerR = Math.max(18, r - 38);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  }

  // Inscribed golden/elemental arcane courtyard inlays
  ctx.save();
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.68;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 148, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric hexagram + radial compass rays
  ctx.lineWidth = 2.2;
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * Math.PI * 2 + (k * Math.PI) / 3;
      const x = cx + Math.cos(a) * 134;
      const y = cy + Math.sin(a) * 134;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Perimeter rune ticks
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 136, cy + Math.sin(a) * 136);
    ctx.lineTo(cx + Math.cos(a) * 146, cy + Math.sin(a) * 146);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Bump Canvas (linear micro-relief)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#9a9a9a';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 260; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 16 + ((i * 43) % 232);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    bctx.beginPath();
    bctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 8 + (i % 12), 0, Math.PI * 2);
    bctx.fill();
  }

  bctx.strokeStyle = '#252525';
  bctx.lineWidth = 5;
  for (let r = 48; r <= 240; r += 38) {
    bctx.beginPath();
    bctx.arc(cx, cy, r, 0, Math.PI * 2);
    bctx.stroke();
    const segs = Math.max(8, Math.floor(r / 11));
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 + (r % 76 === 0 ? 0.14 : 0);
      bctx.beginPath();
      bctx.moveTo(cx + Math.cos(a) * Math.max(18, r - 38), cy + Math.sin(a) * Math.max(18, r - 38));
      bctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      bctx.stroke();
    }
  }

  // Raised metallic rune inlay in bump
  bctx.strokeStyle = '#ececec';
  bctx.lineWidth = 3.5;
  bctx.beginPath();
  bctx.arc(cx, cy, 134, 0, Math.PI * 2);
  bctx.stroke();
  bctx.beginPath();
  bctx.arc(cx, cy, 148, 0, Math.PI * 2);
  bctx.stroke();

  // 3. Roughness Canvas (linear: darker = smoother polished metal/runes, brighter = matte stone)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#cfcfcf'; // Matte carved stone ~0.81
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 20 + ((i * 51) % 220);
    rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(90,90,90,0.12)';
    rctx.beginPath();
    rctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 14 + (i % 14), 0, Math.PI * 2);
    rctx.fill();
  }

  // Polished metallic rune rings have low roughness (dark)
  rctx.strokeStyle = '#484848';
  rctx.lineWidth = 6;
  rctx.beginPath();
  rctx.arc(cx, cy, 134, 0, Math.PI * 2);
  rctx.stroke();
  rctx.beginPath();
  rctx.arc(cx, cy, 148, 0, Math.PI * 2);
  rctx.stroke();
  rctx.beginPath();
  rctx.arc(cx, cy, 206, 0, Math.PI * 2);
  rctx.stroke();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates carved masonry + glowing rune texture for Sanctum columns, walls, and plinths.
 */
export function createRuneMasonryTextures(
  stoneHex: string,
  runeHex: string,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = stoneHex;
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#9e9e9e';
  bctx.fillRect(0, 0, size, size);

  // Horizontal masonry bands
  ctx.strokeStyle = 'rgba(7,11,22,0.5)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#333333';
  bctx.lineWidth = 4;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();

    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y - 32);
      ctx.lineTo(x, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, y - 32);
      bctx.lineTo(x, y);
      bctx.stroke();
    }
  }

  // Carved ornamental trim band with golden/elemental rune dots
  ctx.strokeStyle = runeHex;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 122);
  ctx.lineTo(size, 122);
  ctx.moveTo(0, 134);
  ctx.lineTo(size, 134);
  ctx.stroke();
  for (let x = 16; x < size; x += 32) {
    ctx.fillStyle = runeHex;
    ctx.beginPath();
    ctx.moveTo(x, 123);
    ctx.lineTo(x + 5, 128);
    ctx.lineTo(x, 133);
    ctx.lineTo(x - 5, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates a luminous swirling portal vortex texture for the Grand Expedition Gate.
 */
export function createPortalSwirlTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 6, half, half, half);
  grad.addColorStop(0, '#e0f2fe');
  grad.addColorStop(0.28, '#38bdf8');
  grad.addColorStop(0.64, '#4f46e5');
  grad.addColorStop(0.92, '#1e1b4b');
  grad.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Spiral arcane energy ribbons
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
  ctx.lineWidth = 3;
  for (let arm = 0; arm < 4; arm++) {
    ctx.beginPath();
    for (let i = 0; i <= 54; i++) {
      const t = i / 54;
      const angle = arm * (Math.PI / 2) + t * Math.PI * 3.1;
      const rad = 10 + t * 108;
      const x = half + Math.cos(angle) * rad;
      const y = half + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an atmospheric gradient twilight / elemental nebula sky-dome texture with starfield.
 * Zero external asset fetches; always matches scene fog seamlessly at the horizon.
 */
export function createSkyDomeTexture(
  zenithHex: string,
  horizonHex: string,
  glowHex: string,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, zenithHex);
  grad.addColorStop(0.42, horizonHex);
  grad.addColorStop(0.54, glowHex);
  grad.addColorStop(0.66, horizonHex);
  grad.addColorStop(1.0, zenithHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft celestial nebula wisps across upper hemisphere
  for (let i = 0; i < 14; i++) {
    const nx = ((i * 89) % w);
    const ny = 24 + ((i * 37) % 86);
    const nr = 32 + (i % 4) * 18;
    const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
    ng.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    ng.addColorStop(0.5, 'rgba(130, 195, 255, 0.06)');
    ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp stars in upper vault
  for (let i = 0; i < 140; i++) {
    const sx = (i * 197.3) % w;
    const sy = 6 + ((i * 73.1) % 108);
    const alpha = 0.25 + ((i * 29) % 70) / 100;
    const r = i % 9 === 0 ? 1.5 : 0.85;
    ctx.fillStyle = `rgba(248, 244, 232, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Sharp geometric magic circle texture for Stage 1 spell casting & Tri-Elemental reactions.
 */
export function createMagicCircleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';

  // Outer double circle
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Inner circle
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 54, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point arcane star
  ctx.lineWidth = 2.5;
  for (let s = 0; s < 2; s++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (s * Math.PI) / 4;
      const x = c + Math.cos(a) * 100;
      const y = c + Math.sin(a) * 100;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Rune notches around perimeter
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 104, c + Math.sin(a) * 104);
    ctx.lineTo(c + Math.cos(a) * 112, c + Math.sin(a) * 112);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Soft radial contact shadow disc for grounding characters, bosses, and props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(4, 6, 14, 0.78)');
  grad.addColorStop(0.52, 'rgba(4, 6, 14, 0.38)');
  grad.addColorStop(1, 'rgba(4, 6, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
