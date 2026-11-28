// Rebuild the small runtime GLBs from the unmodified CC0 sources. No network access.
// Run from the repository root: node art/scripts/build-enemy-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { IcosahedronGeometry, TorusGeometry, Matrix4, Vector3, Quaternion } from 'three';

const sourceDir = 'art/cc0_sources';
const outputDir = 'public/assets/models';
const copy = (value) => structuredClone(value);
const groundingPath = 'art/enemy-grounding.json';
const grounding = !process.argv.includes('--raw') && fs.existsSync(groundingPath) ? JSON.parse(fs.readFileSync(groundingPath, 'utf8')) : {};

function readAsset(filename) {
  const bytes = fs.readFileSync(filename);
  if (filename.endsWith('.gltf')) {
    const json = JSON.parse(bytes.toString());
    return { json, buffers: json.buffers.map((b) => fs.readFileSync(path.join(path.dirname(filename), b.uri))), dir: path.dirname(filename) };
  }
  let json, binary;
  for (let p = 12; p < bytes.length;) {
    const length = bytes.readUInt32LE(p);
    const type = bytes.readUInt32LE(p + 4);
    if (type === 0x4e4f534a) json = JSON.parse(bytes.toString('utf8', p + 8, p + 8 + length));
    if (type === 0x004e4942) binary = bytes.subarray(p + 8, p + 8 + length);
    p += length + 8;
  }
  return { json, buffers: [binary], dir: path.dirname(filename) };
}

export function buildEnemy(def) {
  const base = readAsset(path.join(sourceDir, def.source));
  const doc = copy(base.json);
  const chunks = [];
  let byteLength = 0;
  const views = [], accessors = [];
  const accessorCache = new Map(), viewCache = new Map();
  function addBytes(bytes, extra = {}) {
    const padding = (4 - byteLength % 4) % 4;
    if (padding) { chunks.push(Buffer.alloc(padding)); byteLength += padding; }
    const index = views.length;
    views.push({ ...extra, buffer: 0, byteOffset: byteLength, byteLength: bytes.length });
    chunks.push(bytes);
    byteLength += bytes.length;
    return index;
  }
  function copyView(asset, index) {
    let cache = viewCache.get(asset);
    if (!cache) { cache = new Map(); viewCache.set(asset, cache); }
    if (cache.has(index)) return cache.get(index);
    const v = asset.json.bufferViews[index];
    const bytes = asset.buffers[v.buffer].subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    const next = addBytes(bytes, v.byteStride ? { byteStride: v.byteStride } : {});
    cache.set(index, next);
    return next;
  }
  function copyAccessor(asset, index) {
    let cache = accessorCache.get(asset);
    if (!cache) { cache = new Map(); accessorCache.set(asset, cache); }
    if (cache.has(index)) return cache.get(index);
    const a = copy(asset.json.accessors[index]);
    if (a.sparse) throw new Error('Sparse accessors require an explicit conversion');
    a.bufferView = copyView(asset, a.bufferView);
    const next = accessors.push(a) - 1;
    cache.set(index, next);
    return next;
  }
  function copyMesh(asset, mesh) {
    const m = copy(mesh);
    for (const p of m.primitives) {
      if (p.indices !== undefined) p.indices = copyAccessor(asset, p.indices);
      for (const k of Object.keys(p.attributes)) p.attributes[k] = copyAccessor(asset, p.attributes[k]);
      for (const target of p.targets ?? []) for (const k of Object.keys(target)) target[k] = copyAccessor(asset, target[k]);
    }
    return m;
  }
  function copyImages(asset) {
    return (asset.json.images ?? []).map((image) => {
      if (image.bufferView !== undefined) return { ...image, bufferView: copyView(asset, image.bufferView) };
      return { name: image.name, mimeType: 'image/png', bufferView: addBytes(fs.readFileSync(path.join(asset.dir, image.uri))) };
    });
  }
  doc.meshes = doc.meshes.map((m) => copyMesh(base, m));
  for (const skin of doc.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = copyAccessor(base, skin.inverseBindMatrices);
  doc.images = copyImages(base);
  const nodeByName = new Map(doc.nodes.map((n, i) => [n.name, i]));
  const assetCache = new Map();
  function source(filename) {
    if (!filename) return base;
    if (!assetCache.has(filename)) assetCache.set(filename, readAsset(path.join(sourceDir, filename)));
    return assetCache.get(filename);
  }
  doc.animations = Object.entries(def.clips).map(([name, [filename, originalName]]) => {
    const asset = source(filename);
    const anim = asset.json.animations.find((a) => a.name === originalName);
    if (!anim) throw new Error(`${def.id}: missing ${originalName}`);
    const channels = anim.channels.filter((c) => nodeByName.has(asset.json.nodes[c.target.node]?.name));
    const samplerMap = new Map(), samplers = [];
    return {
      name,
      channels: channels.map((c) => {
        if (!samplerMap.has(c.sampler)) {
          const sampler = anim.samplers[c.sampler];
          samplerMap.set(c.sampler, samplers.length);
          samplers.push({ ...sampler, input: copyAccessor(asset, sampler.input), output: copyAccessor(asset, sampler.output) });
        }
        return { sampler: samplerMap.get(c.sampler), target: { ...c.target, node: nodeByName.get(asset.json.nodes[c.target.node].name) } };
      }),
      samplers,
    };
  });

  // Sparse source actions must reset unkeyed joints when Blender switches NLA tracks.
  if (def.completePose) {
    const joints = new Set((doc.skins ?? []).flatMap(s => s.joints));
    function floatAccessor(values, size) {
      const index = accessors.length;
      accessors.push({ bufferView:addBytes(Buffer.from(new Float32Array(values).buffer)), componentType:5126, count:values.length/size, type:size===1?'SCALAR':size===4?'VEC4':'VEC3', ...(size===1?{min:[values[0]],max:[values.at(-1)]}:{}) });
      return index;
    }
    for (const node of joints) {
      const n=doc.nodes[node];
      if(n.matrix) {
        const p=new Vector3(),q=new Quaternion(),s=new Vector3();new Matrix4().fromArray(n.matrix).decompose(p,q,s);
        n.translation=p.toArray();n.rotation=q.toArray();n.scale=s.toArray();delete n.matrix;
      }
    }
    for (const clip of doc.animations) {
      const duration=Math.max(...clip.samplers.map(s=>accessors[s.input].max?.[0]??0));
      const input=floatAccessor([0,duration],1);
      for (const node of joints) for (const [path,fallback] of [['translation',[0,0,0]],['rotation',[0,0,0,1]],['scale',[1,1,1]]]) {
        if(clip.channels.some(c=>c.target.node===node && c.target.path===path))continue;
        const v=doc.nodes[node][path]??fallback;
        const sampler=clip.samplers.push({input,output:floatAccessor([...v,...v],v.length),interpolation:'LINEAR'})-1;
        clip.channels.push({sampler,target:{node,path}});
      }
    }
  }
  // Blender samples evaluated skinned foot vertices. Correct root height without altering
  // limb poses, horizontal movement or the airborne part of an attack. Death may reach the floor.
  for (const clip of doc.animations) {
    const curve = grounding[def.id]?.[clip.name];
    if (!curve) continue;
    const channel = clip.channels.find((c) => c.target.node === nodeByName.get('root') && c.target.path === 'translation');
    if (!channel) throw new Error(`No root translation in ${def.id}/${clip.name}`);
    const sampler = clip.samplers[channel.sampler];
    function floats(index, components) {
      const a = accessors[index], v = views[a.bufferView];
      const packed = Buffer.concat(chunks);
      const stride = v.byteStride ?? components * 4;
      return Array.from({ length: a.count }, (_, i) => Array.from({ length: components }, (_, k) => packed.readFloatLE(v.byteOffset + (a.byteOffset ?? 0) + i * stride + k * 4)));
    }
    const times = floats(sampler.input, 1).map((v) => v[0]);
    const values = floats(sampler.output, 3);
    const sample = (time) => {
      let i = 0;
      while (i < times.length - 2 && time > times[i + 1]) i++;
      const next = Math.min(i + 1, times.length - 1);
      const t = Math.max(0, Math.min(1, (time - times[i]) / (times[next] - times[i] || 1)));
      return values[i].map((v, k) => v + (values[next][k] - v) * t);
    };
    function addFloatAccessor(array, components) {
      const floats = new Float32Array(array);
      const a = { bufferView: addBytes(Buffer.from(floats.buffer)), componentType: 5126, count: array.length / components, type: components === 1 ? 'SCALAR' : 'VEC3' };
      if (components === 1) { a.min = [array[0]]; a.max = [array[array.length - 1]]; }
      return accessors.push(a) - 1;
    }
    sampler.input = addFloatAccessor(curve.map((p) => p[0]), 1);
    sampler.output = addFloatAccessor(curve.flatMap(([t, correction]) => { const v = sample(t); v[1] += correction; return v; }), 3);
    sampler.interpolation = 'LINEAR';
  }

  // KayKit accessories use the same hand-slot coordinate convention as their rigs.
  for (const [filename, boneName, transform] of def.gear ?? []) {
    const gear = source(`enemies/${filename}.gltf`);
    const materialOffset = doc.materials.length;
    const textureOffset = (doc.textures ??= []).length;
    const imageOffset = doc.images.length;
    const samplerOffset = (doc.samplers ??= []).length;
    doc.images.push(...copyImages(gear));
    doc.samplers.push(...copy(gear.json.samplers ?? []));
    doc.textures.push(...(gear.json.textures ?? []).map((t) => ({ ...t, source: t.source + imageOffset, ...(t.sampler !== undefined ? { sampler: t.sampler + samplerOffset } : {}) })));
    for (const material of gear.json.materials ?? []) {
      const m = copy(material);
      if (m.pbrMetallicRoughness?.baseColorTexture) m.pbrMetallicRoughness.baseColorTexture.index += textureOffset;
      doc.materials.push(m);
    }
    const meshOffset = doc.meshes.length;
    doc.meshes.push(...gear.json.meshes.map((m) => {
      const next = copyMesh(gear, m);
      for (const p of next.primitives) p.material += materialOffset;
      return next;
    }));
    const nodeOffset = doc.nodes.length;
    doc.nodes.push(...gear.json.nodes.map((n) => ({ ...copy(n), ...(n.mesh !== undefined ? { mesh: n.mesh + meshOffset } : {}), ...(n.children ? { children: n.children.map((i) => i + nodeOffset) } : {}) })));
    if (transform) for (const index of gear.json.scenes[gear.json.scene ?? 0].nodes) Object.assign(doc.nodes[index + nodeOffset], transform);
    const bone = doc.nodes[nodeByName.get(boneName)];
    if (!bone) throw new Error(`Missing gear attachment ${boneName}`);
    (bone.children ??= []).push(...gear.json.scenes[gear.json.scene ?? 0].nodes.map((i) => i + nodeOffset));
  }
  if (def.bomb) {
    const material = doc.materials.push({ name: 'Enemy_Element_Core', pbrMetallicRoughness: { baseColorFactor: [0.7, 0.09, 0.02, 1], metallicFactor: 0.35, roughnessFactor: 0.32 }, emissiveFactor: [0.6, 0.05, 0.01] }) - 1;
    const gold = doc.materials.push({ name: 'Bomb_Brass', pbrMetallicRoughness: { baseColorFactor: [0.58, 0.34, 0.08, 1], metallicFactor: 0.7, roughnessFactor: 0.35 } }) - 1;
    const bomb = doc.nodes.push({ name: 'Arcane_Bomb', translation: [0, 0.12, 0], children: [] }) - 1;
    (doc.nodes[nodeByName.get('handslot.r')].children ??= []).push(bomb);
    for (const [geometry, mat] of [[new IcosahedronGeometry(0.23, 1), material], [new TorusGeometry(0.24, 0.025, 6, 12), gold]]) {
      const attrs = {};
      for (const [key, attribute] of Object.entries(geometry.attributes)) {
        if (!['position', 'normal'].includes(key)) continue;
        const values = attribute.array;
        const a = { componentType: 5126, count: attribute.count, type: 'VEC3', bufferView: addBytes(Buffer.from(values.buffer, values.byteOffset, values.byteLength)) };
        if (key === 'position') {
          geometry.computeBoundingBox();
          a.min = geometry.boundingBox.min.toArray(); a.max = geometry.boundingBox.max.toArray();
        }
        attrs[key.toUpperCase()] = accessors.push(a) - 1;
      }
      const primitive = { attributes: attrs, material: mat };
      if (geometry.index) {
        const values = geometry.index.array;
        primitive.indices = accessors.push({ bufferView: addBytes(Buffer.from(values.buffer, values.byteOffset, values.byteLength)), componentType: values.BYTES_PER_ELEMENT === 2 ? 5123 : 5125, count: values.length, type: 'SCALAR' }) - 1;
      }
      const mesh = doc.meshes.push({ name: 'Bomb_Component', primitives: [primitive] }) - 1;
      doc.nodes[bomb].children.push(doc.nodes.push({ name: `Bomb_Part_${mesh}`, mesh }) - 1);
      geometry.dispose();
    }
  }
  doc.accessors = accessors;
  doc.bufferViews = views;
  const pad = (4 - byteLength % 4) % 4;
  if (pad) chunks.push(Buffer.alloc(pad));
  const bin = Buffer.concat(chunks);
  doc.buffers = [{ byteLength: bin.length }];
  doc.asset.generator = 'Elemental Saga CC0 enemy compiler';
  doc.extras = { source: def.source, license: 'CC0-1.0', forward: '+Z', animations: 'Skeletal; simulation owns translation' };
  const jsonBytes = Buffer.from(JSON.stringify(doc));
  const json = Buffer.concat([jsonBytes, Buffer.alloc((4 - jsonBytes.length % 4) % 4, 0x20)]);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + bin.length, 8);
  header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(bin.length, 0); binHeader.writeUInt32LE(0x004e4942, 4);
  const targetDir = def.outputDirectory ?? outputDir;
  fs.mkdirSync(targetDir, { recursive: true });
  const filename = path.join(targetDir, def.outputFile ?? `enemy_${def.id}.glb`);
  fs.writeFileSync(filename, Buffer.concat([header, json, binHeader, bin]));
  console.log(`${filename}: ${fs.statSync(filename).size} bytes, ${doc.animations.length} skeletal clips`);
}

const skeletonClips = (attack) => ({ Idle: ['', 'Idle'], Walk: ['', 'Walking_A'], Attack: ['', attack], Hit: ['', 'Hit_A'], Death: ['', 'Death_A'] });
const largeClips = {
  Idle: ['Rig_Large_General.glb', 'Idle_A'], Walk: ['Rig_Large_MovementBasic.glb', 'Walking_A'],
  Attack: ['Rig_Large_CombatMelee.glb', 'Melee_Unarmed_Smash'], Hit: ['Rig_Large_General.glb', 'Hit_A'], Death: ['Rig_Large_General.glb', 'Death_A'],
};
const mediumClips = {
  Idle: ['Rig_Medium_General.glb', 'Idle_A'], Walk: ['Rig_Medium_MovementBasic.glb', 'Walking_A'],
  Attack: ['Rig_Medium_CombatRanged.glb', 'Ranged_Magic_Raise'], Hit: ['Rig_Medium_General.glb', 'Hit_A'], Death: ['Rig_Medium_General.glb', 'Death_A'],
};
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/build-enemy-assets.mjs')) for (const def of [
  { id: 'swarmer', source: 'enemies/Skeleton_Minion.glb', clips: skeletonClips('Unarmed_Melee_Attack_Punch_A') },
  { id: 'ranged', source: 'kaykit_skel_mage.glb', clips: skeletonClips('Spellcast_Shoot'), gear: [['Skeleton_Staff', 'handslot.r', { rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2], translation: [-0.25, 0, 0] }]] },
  { id: 'brute', source: 'kaykit_monstrosity.glb', clips: largeClips },
  { id: 'warden', source: 'kaykit_4gtn_forgotten.glb', clips: largeClips },
  { id: 'shielder', source: 'enemies/Skeleton_Warrior.glb', clips: skeletonClips('1H_Melee_Attack_Slice_Horizontal'), gear: [['Skeleton_Shield_Large_A', 'handslot.l'], ['Skeleton_Blade', 'handslot.r']] },
  { id: 'trapper', source: 'enemies/Skeleton_Rogue.glb', clips: skeletonClips('1H_Ranged_Shoot'), gear: [['Skeleton_Crossbow', 'handslot.r']] },
  { id: 'bomber', source: 'kaykit_tiefling.glb', clips: mediumClips, bomb: true },
]) buildEnemy(def);
