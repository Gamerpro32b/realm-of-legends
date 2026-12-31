import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  WATER_BASIN, RIVER_ROCK_POSITIONS, TREASURE_SPAWNS,
} from '../data/riverlandsLayout.js';

const MODEL_PATH = '/models/riverlands/';
const VIEW_DIST = 55;

// Turn packed (quantized) model data into plain floats so it can be moved and merged
function floatAttr(attr) {
  const out = new Float32Array(attr.count * attr.itemSize);
  const get = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < attr.count; i++) {
    for (let c = 0; c < attr.itemSize; c++) out[i * attr.itemSize + c] = attr[get[c]](i);
  }
  return new THREE.BufferAttribute(out, attr.itemSize);
}

// Merge every mesh in a model into one geometry, sitting on y = 0, `size` metres across
function mergeModel(gltf, size) {
  const geos = [];
  let source = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    source = source || o.material;
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'color']) {
      if (o.geometry.attributes[name]) g.setAttribute(name, floatAttr(o.geometry.attributes[name]));
    }
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(o.matrixWorld);
    geos.push(g);
  });
  const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos);
  if (!geo) return null;

  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const dim = box.getSize(new THREE.Vector3());
  geo.translate(-center.x, -box.min.y, -center.z);
  const s = size / Math.max(dim.x, dim.z);
  geo.scale(s, s, s);
  geo.computeBoundingSphere();

  const mat = new THREE.MeshLambertMaterial({
    map: source.map,
    vertexColors: !!geo.attributes.color,
    side: THREE.DoubleSide,
    alphaTest: source.map ? 0.5 : 0,
  });
  return { geo, mat };
}

// Wrap a whole model so it sits on y = 0 and is `size` metres across
function fitModel(scene, size) {
  const box = new THREE.Box3().setFromObject(scene);
  const center = box.getCenter(new THREE.Vector3());
  const dim = box.getSize(new THREE.Vector3());
  scene.position.x -= center.x;
  scene.position.y -= box.min.y;
  scene.position.z -= center.z;
  const wrap = new THREE.Group();
  wrap.add(scene);
  wrap.scale.setScalar(size / Math.max(dim.x, dim.y, dim.z));
  return wrap;
}

export class RiverlandsSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.game.scene.add(this.group);

    this._ktx2 = new KTX2Loader().setTranscoderPath('/models/ktx2/').detectSupport(game.renderer);
    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._loader.setKTX2Loader(this._ktx2);

    this._timeUniform = { value: 0 };
    this._built = false;
    this._building = false;
    this._wantActive = false;
    this._player = null;
    this._sets = [];       // instanced rocks, reeds, seagrass
    this._props = [];      // chests and canoe
    this._lastX = Infinity;
    this._lastZ = Infinity;
  }

  // A model that fails to load is skipped, so the rest still shows
  _model(file) {
    return this._loader.loadAsync(MODEL_PATH + file).catch((err) => {
      console.error('[RiverlandsSystem] could not load', file, err);
      return null;
    });
  }

  async _build() {
    if (this._built || this._building) return;
    this._building = true;
    try {
      const [normalTex, rock, chest, seagrass, reeds, canoe] = await Promise.all([
        new THREE.TextureLoader().loadAsync('/assets/zones/great_riverlands/water/normal.webp'),
        this._model('river_rock.glb'),
        this._model('chest.glb'),
        this._model('seagrass.glb'),
        this._model('reeds.glb'),
        this._model('canoe_lite.glb'),
      ]);
      normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.colorSpace = THREE.NoColorSpace;

      this._buildWater(normalTex);
      if (rock) this._buildRocks(rock);
      if (reeds) this._buildPlants(reeds, { size: 3, count: 28, minDepth: 0.05, maxDepth: 0.5, seed: 7 });
      if (seagrass) this._buildPlants(seagrass, { size: 1.3, count: 50, minDepth: 1.5, maxDepth: 3.4, seed: 99 });
      if (chest) this._buildChests(chest);
      if (canoe) this._buildCanoe(canoe);
      this._buildCollisions();

      this._built = true;
      this.group.visible = this._wantActive;
      this._lastX = Infinity;
      this._updateVisible();
      console.log('[RiverlandsSystem] BUILT water + props');
    } catch (err) {
      console.error('[RiverlandsSystem] build failed:', err);
    } finally {
      this._building = false;
    }
  }

  _depthAt(x, z) {
    return this.terrain.waterLevelAt(x, z) - this.terrain.heightAt(x, z);
  }

  _buildWater(normalTex) {
    // Grid clipped to the union of WATER_BASIN circles
    const minX = -95, maxX = 95, minZ = 205, maxZ = 395;
    const res = 64;
    const stepX = (maxX - minX) / res;
    const stepZ = (maxZ - minZ) / res;

    const positions = [];
    const uvs = [];
    const depths = [];
    const indices = [];
    const indexMap = new Map();
    const waterY = this.terrain.waterLevelAt(0, 300);

    const insideBasin = (x, z) => WATER_BASIN.some((b) => Math.hypot(x - b.x, z - b.z) <= b.r);

    const getVertex = (x, z) => {
      const key = `${x.toFixed(2)}_${z.toFixed(2)}`;
      let idx = indexMap.get(key);
      if (idx !== undefined) return idx;
      idx = positions.length / 3;
      positions.push(x, waterY, z);
      uvs.push(x * 0.06, z * 0.06);
      depths.push(Math.min(1, Math.max(0, waterY - this.terrain.heightAt(x, z)) / 4.5));
      indexMap.set(key, idx);
      return idx;
    };

    for (let iz = 0; iz < res; iz++) {
      for (let ix = 0; ix < res; ix++) {
        const x0 = minX + ix * stepX, z0 = minZ + iz * stepZ;
        const x1 = x0 + stepX, z1 = z0 + stepZ;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (!insideBasin(cx, cz)) continue;
        if (this.terrain.heightAt(cx, cz) >= waterY) continue;

        const i0 = getVertex(x0, z0);
        const i1 = getVertex(x1, z0);
        const i2 = getVertex(x0, z1);
        const i3 = getVertex(x1, z1);
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
      color: 0x1d4a40,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.92,
      normalMap: normalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      depthWrite: false,
      side: THREE.DoubleSide,   // visible from underneath when diving
    });

    const timeUniform = this._timeUniform;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDepth;\nvarying float vDepth;\nvarying vec2 vRiverUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth;\nvRiverUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vDepth;\nvarying vec2 vRiverUv;')
        .replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          vec2 nUv1 = vRiverUv * 1.5 + vec2(uTime * 0.025, uTime * 0.015);
          vec2 nUv2 = vRiverUv * 2.3 + vec2(-uTime * 0.02, uTime * 0.03);
          vec3 n1 = texture2D(normalMap, nUv1).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(normalMap, nUv2).xyz * 2.0 - 1.0;
          vec3 nMix = normalize(vec3(n1.xy + n2.xy, 1.0));
          normal = normalize(normal + nMix * 0.55);
        `)
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 shallowCol = vec3(0.16, 0.42, 0.40);
          vec3 deepCol = vec3(0.03, 0.12, 0.20);
          vec3 waterCol = mix(shallowCol, deepCol, clamp(vDepth, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, waterCol, 0.85);
          diffuseColor.a = mix(0.55, 0.95, clamp(vDepth, 0.0, 1.0));
        `);
    };

    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    this.group.add(mesh);
  }

  _addSet(parts, spots) {
    const meshes = parts.map(({ geo, mat }) => {
      const inst = new THREE.InstancedMesh(geo, mat, spots.length);
      inst.frustumCulled = false;
      inst.count = 0;
      this.group.add(inst);
      return inst;
    });
    this._sets.push({ meshes, spots });
  }

  _buildRocks(gltf) {
    const parts = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      parts.push({ geo, mat: o.material });
    });
    this._addSet(parts, RIVER_ROCK_POSITIONS);
  }

  // Scatter plants where the water depth suits them (same places every time)
  _buildPlants(gltf, { size, count, minDepth, maxDepth, seed }) {
    const part = mergeModel(gltf, size);
    if (!part) return;
    let n = seed;
    const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    const spots = [];
    for (let i = 0; i < 6000 && spots.length < count; i++) {
      const x = -90 + rnd() * 180;
      const z = 215 + rnd() * 175;
      const d = this._depthAt(x, z);
      if (d < minDepth || d > maxDepth) continue;
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
      spots.push({ x, z, scale: 0.8 + rnd() * 0.4, rotationY: rnd() * Math.PI * 2 });
    }
    this._addSet([part], spots);
  }

  _addProp(obj, x, y, z, rotationY) {
    obj.position.set(x, y, z);
    obj.rotation.y = rotationY;
    this.group.add(obj);
    this._props.push(obj);
  }

  _buildChests(gltf) {
    const chest = fitModel(gltf.scene, 0.9);
    for (const p of TREASURE_SPAWNS) {
      const y = Math.max(
        this.terrain.heightAt(p.x, p.z),
        this.terrain.waterLevelAt(p.x, p.z) - 1.6
      );
      this._addProp(chest.clone(true), p.x, y, p.z, p.rotationY ?? 0);
    }
  }

  _buildCanoe(gltf) {
    // walk from the middle of the lake towards the near shore until it gets shallow
    const x = 14;
    let z = 300;
    while (z > 220 && this._depthAt(x, z) > 0.35) z -= 0.5;
    const canoe = fitModel(gltf.scene, 2.4);
    const y = this.terrain.waterLevelAt(x, z) - 0.25;
    this._addProp(canoe, x, y, z, Math.PI / 2);
  }

  _buildCollisions() {
    if (!this.collisions) return;
    for (const p of RIVER_ROCK_POSITIONS) {
      this.collisions.addObstacle(p.x, p.z, 0.6 * (p.scale ?? 1), 'river_rock');
    }
  }

  // Only draw what is near the player; redo the list after moving a few metres
  _updateVisible() {
    if (!this._player) {
      this._player = this.game.systems.find((s) => s.__isPlayerSystem === true);
    }
    const px = this._player ? this._player.position.x : 0;
    const pz = this._player ? this._player.position.z : 300;
    if (Math.hypot(px - this._lastX, pz - this._lastZ) < 3) return;
    this._lastX = px;
    this._lastZ = pz;

    const near = (x, z) => Math.hypot(x - px, z - pz) <= VIEW_DIST;
    const dummy = new THREE.Object3D();
    for (const { meshes, spots } of this._sets) {
      let n = 0;
      for (const p of spots) {
        if (!near(p.x, p.z)) continue;
        dummy.position.set(p.x, this.terrain.heightAt(p.x, p.z), p.z);
        dummy.rotation.set(0, p.rotationY ?? 0, 0);
        dummy.scale.setScalar(p.scale ?? 1);
        dummy.updateMatrix();
        for (const m of meshes) m.setMatrixAt(n, dummy.matrix);
        n++;
      }
      for (const m of meshes) {
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
      }
    }
    for (const o of this._props) o.visible = near(o.position.x, o.position.z);
  }

  setActive(active) {
    this._wantActive = !!active;
    this.group.visible = this._wantActive && this._built;
    if (this._wantActive && !this._built) this._build();
  }

  update(delta) {
    if (!this.group.visible) return;
    this._timeUniform.value += delta;
    this._updateVisible();
  }
}
