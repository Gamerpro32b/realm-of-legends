import * as THREE from 'three';

/**
 * VillageSystem — builds Starting Village buildings/props directly from
 * public/assets/zones/starting_village/zone.json data.
 * Instanced huts (low draw calls), fire pit, dirt plaza ring, wooden south gate.
 */
export class VillageSystem {
  constructor(game, terrainSystem, collisionsSystem, zoneConfig) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.zoneConfig = zoneConfig;

    this._fires = [];
    this._group = new THREE.Group();
    this._built = false;
  }

  load() {
    if (this._built || !this.zoneConfig) return;
    const cfg = this.zoneConfig;
    const cx = cfg.spawn.x;
    const cz = cfg.spawn.z;

    this._buildDirtPlaza(cx, cz);
    this._buildHuts(cfg.buildings || []);
    this._buildProps(cfg.props || [], cx, cz);
    this._buildDirtPaths(cx, cz);

    this._built = true;
    console.log('[VillageSystem] Built village with', (cfg.buildings || []).length, 'buildings');
  }

  _buildDirtPlaza(cx, cz) {
    // Darker packed-earth village ground + inner ring
    const plazaGeo = new THREE.CircleGeometry(18, 24);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0x6b3e1a,
      roughness: 1.0,
      metalness: 0.0,
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    const y = this.terrain.heightAt(cx, cz);
    plaza.position.set(cx, y + 0.06, cz);
    plaza.receiveShadow = true;
    this.game.scene.add(plaza);

    // Ring border around plaza
    const ringGeo = new THREE.RingGeometry(17.5, 19.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x8c5a2b,
      roughness: 1.0,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(cx, y + 0.09, cz);
    ring.receiveShadow = true;
    this.game.scene.add(ring);
  }

  _buildHuts(buildings) {
    const huts = buildings.filter(b => b.type === 'hut');
    if (huts.length === 0) return;

    // Slightly wider, realistic African round hut proportions
    const bodyGeo = new THREE.CylinderGeometry(1.9, 2.1, 2.5, 12);
    const roofGeo = new THREE.ConeGeometry(2.8, 2.1, 12);
    const doorGeo = new THREE.BoxGeometry(0.9, 1.6, 0.15);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x9b6b3f, // mud-brick / clay wall
      roughness: 0.95,
      metalness: 0.0,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xc9a24b, // thatch roof
      roughness: 1.0,
      metalness: 0.0,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x2b1608, // dark wood opening
      roughness: 1.0,
    });

    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, huts.length);
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, huts.length);
    const doors = new THREE.InstancedMesh(doorGeo, doorMat, huts.length);

    bodies.castShadow = true;
    bodies.receiveShadow = true;
    roofs.castShadow = true;
    roofs.receiveShadow = true;
    doors.castShadow = false;

    const dummy = new THREE.Object3D();

    huts.forEach((h, i) => {
      const x = h.x;
      const z = h.z;
      const y = this.terrain.heightAt(x, z);
      const rotY = h.rotY ?? 0;
      const scale = h.scale ?? 1.0;

      // Body (sunk slightly into ground: y + 1.2*scale)
      dummy.position.set(x, y + 1.2 * scale, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);

      // Roof sits on top of body: body height 2.5 → top at y + 2.5*scale, roof center +1.05*scale
      dummy.position.set(x, y + (2.5 + 1.05) * scale, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);

      // Door faces inward toward village center (0,0)
      const dirX = -x;
      const dirZ = -z;
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      dummy.position.set(x + nx * 2.05 * scale, y + 0.85 * scale, z + nz * 2.05 * scale);
      dummy.rotation.set(0, Math.atan2(nx, nz), 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      doors.setMatrixAt(i, dummy.matrix);

      if (this.collisions) {
        this.collisions.addObstacle(x, z, 2.2 * scale);
      }
    });

    bodies.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    doors.instanceMatrix.needsUpdate = true;

    this.game.scene.add(bodies);
    this.game.scene.add(roofs);
    this.game.scene.add(doors);
  }

  _buildProps(props, cx, cz) {
    for (const p of props) {
      if (p.type === 'fire_pit') {
        this._buildFirePit(p.x, p.z);
      } else if (p.type === 'gate') {
        this._buildGate(p.x, p.z, p.rotY ?? 0);
      }
    }
  }

  _buildFirePit(x, z) {
    const y = this.terrain.heightAt(x, z);

    const stoneGeo = new THREE.TorusGeometry(1.0, 0.2, 6, 12);
    stoneGeo.rotateX(Math.PI / 2);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 1.0 });
    const stones = new THREE.Mesh(stoneGeo, stoneMat);
    stones.position.set(x, y + 0.15, z);
    stones.receiveShadow = true;
    this.game.scene.add(stones);

    const emberGeo = new THREE.CircleGeometry(0.65, 12);
    emberGeo.rotateX(-Math.PI / 2);
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7722 });
    const embers = new THREE.Mesh(emberGeo, emberMat);
    embers.position.set(x, y + 0.08, z);
    this.game.scene.add(embers);

    const fireLight = new THREE.PointLight(0xff8833, 1.4, 12, 2);
    fireLight.position.set(x, y + 1.1, z);
    this.game.scene.add(fireLight);

    this._fires.push({ light: fireLight, embers });
    if (this.collisions) this.collisions.addObstacle(x, z, 1.2);
  }

  _buildGate(x, z, rotY) {
    const y = this.terrain.heightAt(x, z);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });

    const postGeo = new THREE.CylinderGeometry(0.25, 0.3, 4.8, 6);
    const leftPost = new THREE.Mesh(postGeo, woodMat);
    leftPost.position.set(x - 2.4, y + 2.4, z);
    leftPost.rotation.y = rotY;
    leftPost.castShadow = true;
    this.game.scene.add(leftPost);

    const rightPost = new THREE.Mesh(postGeo, woodMat);
    rightPost.position.set(x + 2.4, y + 2.4, z);
    rightPost.rotation.y = rotY;
    rightPost.castShadow = true;
    this.game.scene.add(rightPost);

    const lintelGeo = new THREE.BoxGeometry(5.6, 0.45, 0.45);
    const lintel = new THREE.Mesh(lintelGeo, woodMat);
    lintel.position.set(x, y + 4.8, z);
    lintel.rotation.y = rotY;
    lintel.castShadow = true;
    this.game.scene.add(lintel);

    if (this.collisions) {
      this.collisions.addObstacle(x - 2.4, z, 0.4);
      this.collisions.addObstacle(x + 2.4, z, 0.4);
    }
  }

  _buildDirtPaths(cx, cz) {
    // Simple dirt path strips going out west/east/south from village
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0x7a4a21,
      roughness: 1.0,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    const makePath = (x1, z1, x2, z2, width = 3.0) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const geo = new THREE.PlaneGeometry(width, len);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, pathMat);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const y = this.terrain.heightAt(mx, mz);
      mesh.position.set(mx, y + 0.07, mz);
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.receiveShadow = true;
      this.game.scene.add(mesh);
    };

    // West path toward savannah, South path toward gate, East path
    makePath(cx - 18, cz, cx - 85, cz, 3.2);
    makePath(cx, cz + 18, cx, cz + 85, 3.2);
    makePath(cx + 18, cz, cx + 85, cz, 3.2);
  }

  update(_delta, elapsed) {
    for (const f of this._fires) {
      const flicker = 1.0 + Math.sin(elapsed * 9.0) * 0.15 + Math.sin(elapsed * 17.0) * 0.08;
      f.light.intensity = 1.4 * flicker;
    }
  }
}