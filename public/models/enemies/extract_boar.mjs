import fs from 'fs';

const src = fs.readFileSync('grimlight_kit.glb');
const jl = src.readUInt32LE(12);
const j = JSON.parse(src.slice(20, 20 + jl).toString('utf8'));

const keepNode = new Set();
function collect(i) {
  if (keepNode.has(i)) return;
  keepNode.add(i);
  const n = j.nodes[i];
  if (n.children) n.children.forEach(collect);
}
collect(722);

const keepMesh = new Set(), keepSkin = new Set(), keepAccessor = new Set(),
      keepMat = new Set(), keepTex = new Set(), keepSampler = new Set(), keepImage = new Set();

for (const i of keepNode) {
  const n = j.nodes[i];
  if (n.mesh !== undefined) keepMesh.add(n.mesh);
  if (n.skin !== undefined) keepSkin.add(n.skin);
}

const addAcc = (a) => { if (a !== undefined) keepAccessor.add(a); };
for (const m of keepMesh) {
  for (const p of j.meshes[m].primitives || []) {
    addAcc(p.indices);
    for (const k in (p.attributes || {})) addAcc(p.attributes[k]);
    if (p.material !== undefined) keepMat.add(p.material);
  }
}
for (const s of keepSkin) {
  const sk = j.skins[s];
  if (sk.joints) sk.joints.forEach(collect);
  addAcc(sk.inverseBindMatrices);
  if (sk.skeleton !== undefined) collect(sk.skeleton);
}
for (const mt of keepMat) {
  const m = j.materials[mt];
  const addTex = (t) => { if (t !== undefined) keepTex.add(t); };
  if (m.pbrMetallicRoughness) {
    addTex(m.pbrMetallicRoughness.baseColorTexture?.index);
    addTex(m.pbrMetallicRoughness.metallicRoughnessTexture?.index);
  }
  addTex(m.normalTexture?.index);
  addTex(m.emissiveTexture?.index);
  addTex(m.occlusionTexture?.index);
}
for (const t of keepTex) {
  const tx = j.textures[t];
  if (tx.source !== undefined) keepImage.add(tx.source);
  if (tx.sampler !== undefined) keepSampler.add(tx.sampler);
}

const mkMap = (set) => { const m = new Map(); let k = 0; for (const v of set) m.set(v, k++); return m; };
const mapNode = mkMap(keepNode), mapMesh = mkMap(keepMesh), mapSkin = mkMap(keepSkin),
      mapMat  = mkMap(keepMat),  mapTex = mkMap(keepTex), mapImg = mkMap(keepImage),
      mapSamp = mkMap(keepSampler);

const out = {
  asset: j.asset || { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [mapNode.get(722)] }],
  nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
  materials: [], textures: [], images: [], samplers: [], skins: [],
};

const mapBV = new Map();
for (const v of keepAccessor) {
  const a = JSON.parse(JSON.stringify(j.accessors[v]));
  if (a.bufferView !== undefined) {
    if (!mapBV.has(a.bufferView)) mapBV.set(a.bufferView, mapBV.size);
    a.bufferView = mapBV.get(a.bufferView);
  }
  out.accessors.push(a);
}

for (const v of mapBV.keys()) out.bufferViews.push(j.bufferViews[v]);
for (const v of keepImage) out.images.push(j.images[v]);
for (const v of keepSampler) out.samplers.push(j.samplers[v]);
for (const v of keepTex) out.textures.push(j.textures[v]);
for (const v of keepMat) out.materials.push(j.materials[v]);

for (const v of keepMesh) {
  const m = JSON.parse(JSON.stringify(j.meshes[v]));
  for (const p of m.primitives || []) p.material = mapMat.get(p.material);
  out.meshes.push(m);
}
for (const v of keepSkin) {
  const s = JSON.parse(JSON.stringify(j.skins[v]));
  s.joints = s.joints.map(x => mapNode.get(x));
  if (s.skeleton !== undefined) s.skeleton = mapNode.get(s.skeleton);
  out.skins.push(s);
}
for (const i of keepNode) {
  const n = JSON.parse(JSON.stringify(j.nodes[i]));
  if (n.mesh !== undefined) n.mesh = mapMesh.get(n.mesh);
  if (n.skin !== undefined) n.skin = mapSkin.get(n.skin);
  if (n.children) n.children = n.children.map(c => mapNode.get(c));
  out.nodes.push(n);
}

const oldBuf = Buffer.from(src.buffer, 20 + jl + 8);
const newParts = [], newBVs = [];
let offset = 0;
for (const oldBV of out.bufferViews) {
  const start = oldBV.byteOffset || 0;
  const len = oldBV.byteLength;
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { newParts.push(Buffer.alloc(pad)); offset += pad; }
  newParts.push(oldBuf.slice(start, start + len));
  newBVs.push({ buffer: 0, byteOffset: offset, byteLength: len });
  offset += len;
}
out.bufferViews = newBVs;
const newBuf = Buffer.concat(newParts);
out.buffers = [{ byteLength: newBuf.length }];

const jsonBuf = Buffer.from(JSON.stringify(out));
const padJ = (4 - (jsonBuf.length % 4)) % 4;
const paddedJson = Buffer.concat([jsonBuf, Buffer.alloc(padJ, 0x20)]);
const padB = (4 - (newBuf.length % 4)) % 4;
const paddedBuf = Buffer.concat([newBuf, Buffer.alloc(padB, 0)]);
const total = 12 + 8 + paddedJson.length + 8 + paddedBuf.length;
const outBuf = Buffer.alloc(total);
outBuf.writeUInt32LE(0x46546C67, 0);
outBuf.writeUInt32LE(2, 4);
outBuf.writeUInt32LE(total, 8);
outBuf.writeUInt32LE(paddedJson.length, 12);
outBuf.writeUInt32LE(0x4E4F534A, 16);
paddedJson.copy(outBuf, 20);
outBuf.writeUInt32LE(paddedBuf.length, 20 + paddedJson.length);
outBuf.writeUInt32LE(0x004E4942, 24 + paddedJson.length);
paddedBuf.copy(outBuf, 28 + paddedJson.length);

fs.writeFileSync('boar_raw.glb', outBuf);
console.log('WROTE boar_raw.glb:', Math.round(outBuf.length / 1024), 'KB | nodes:', out.nodes.length, '| meshes:', out.meshes.length, '| mats:', out.materials.length, '| skins:', out.skins.length);