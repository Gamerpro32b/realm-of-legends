import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  WATER_BASIN, RIVER_ROCK_POSITIONS,
} from '../data/riverlandsLayout.js';

export class RiverlandsSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);

    this._timeUniform = { value: 0 };
    this._built = false;
    this._building = false;
    this._wantActive = false;
    this._player = null;
    this._rockInstances = [];
    this._rockPositions = RIVER_ROCK_POSITIONS;
    this._loading = null;
    this._normalTex = null;
    this._rockGltf = null;
  }

  async _load() {
    if (this._loading) return this._loading;
    this._loading = (async () => {
      const [normalTex, rockGltf] = await Promise.all([
        new THREE.TextureLoader().loadAsync('/assets/zones/great_riverlands/water/normal.webp'),
        this._loader.loadAsync('/models/riverlands/river_rock.glb'),
      ]);
      normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.colorSpace = THREE.NoColorSpace;
      normalTex.needsUpdate = true;
      this._normalTex = normalTex;
      this._rockGltf = rockGltf;
    })();
    return this._loading;
  }

  async _build() {
    if (this._built || this._building) return;
    this._building = true;
    try {
      await this._load();
      this._buildWater(this._normalTex);
      this._buildRocks(this._rockGltf);
      this._buildCollisions();
      this._built = true;
      this.group.visible = this._wantActive;
      this._updateRocks();
      console.log('[RiverlandsSystem] BUILT basin water + rocks');
    } catch (err) {
      console.error('[RiverlandsSystem] build failed:', err);
    } finally {
      this._building = false;
    }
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

    const insideBasin = (x, z) => {
      for (const b of WATER_BASIN) {
        const d = Math.hypot(x - b.x, z - b.z);
        if (d <= b.r) return true;
      }
      return false;
    };

    const getVertex = (x, z) => {
      const key = `${x.toFixed(2)}_${z.toFixed(2)}`;
      let idx = indexMap.get(key);
      if (idx !== undefined) return idx;
      idx = positions.length / 3;
      positions.push(x, waterY, z);
      uvs.push(x * 0.06, z * 0.06);
      const h = this.terrain.heightAt(x, z);
      const depth = Math.max(0, waterY - h);
      depths.push(Math.min(1, depth / 4.5));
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
    geo.computeBoundingBox();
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
    mat.needsUpdate = true;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = true;
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);
  }

  _buildRocks(rockGltf) {
    const meshes = [];
    rockGltf.scene.updateMatrixWorld(true);
    rockGltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      const geo = mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const inst = new THREE.InstancedMesh(geo, mesh.material, this._rockPositions.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.count = 0;
      this.group.add(inst);
      this._rockInstances.push(inst);
    }
  }

  _buildCollisions() {
    if (!this.collisions) return;
    for (const p of this._rockPositions) {
      const s = p.scale ?? 1;
      this.collisions.addObstacle(p.x, p.z, 0.6 * s, 'river_rock');
    }
  }

  _updateRocks() {
    if (this._rockInstances.length === 0) return;
    if (!this._player) {
      this._player = this.game.systems.find(s => s.__isPlayerSystem === true);
    }
    const px = this._player ? this._player.position.x : 0;
    const pz = this._player ? this._player.position.z : 300;
    const r2 = 55 * 55;

    let n = 0;
    const dummy = new THREE.Object3D();
    for (const p of this._rockPositions) {
      const dx = p.x - px, dz = p.z - pz;
      if (dx * dx + dz * dz > r2) continue;
      const s = p.scale ?? 1;
      dummy.position.set(p.x, this.terrain.heightAt(p.x, p.z), p.z);
      dummy.rotation.set(0, p.rotationY ?? 0, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      for (const inst of this._rockInstances) inst.setMatrixAt(n, dummy.matrix);
      n++;
    }
    for (const inst of this._rockInstances) {
      inst.count = n;
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  setActive(active) {
    this._wantActive = !!active;
    this.group.visible = this._wantActive && this._built;
    if (this._wantActive && !this._built) {
      this._build();
    }
  }

  update(delta) {
    if (!this.group.visible) return;
    this._timeUniform.value += delta;
    this._updateRocks();
  }
}