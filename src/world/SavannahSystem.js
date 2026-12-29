import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import {
  ROCK_POSITIONS, HUNTER_CAMP, CAVE_ENTRANCE, TERMITE_MOUNDS,
  STRANGER_POS, CACTUS_POSITIONS, BOUNDARY_BOULDERS, MOUNTAIN_SILHOUETTES,
} from '../data/savannahLayout.js';

const STRANGER_LINES = [
  "You have travelled far to reach this place.",
  "But the desert does not welcome every traveller.",
];

export class SavannahSystem {
  constructor(game, terrainSystem, collisionsSystem) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.group = new THREE.Group();
    this.game.scene.add(this.group);

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/models/ktx2/');
    ktx2.detectSupport(game.renderer);
    this._loader.setKTX2Loader(ktx2);

    this._player = null;
    this._camera = null;

    // Stranger state
    this.stranger = null;
    this._strangerModel = null;
    this._strangerMixer = null;
    this._inDialog = false;
    this._lineIndex = 0;
    this._talkBtn = null;
    this._dialogWrap = null;
    this._dialogText = null;
    this._vignette = null;
    this._talkCheckTimer = 0;

    // Dust particles
    this._dust = null;

    this._buildStrangerUI();
    this._buildDust();
    this._load();
  }

  async _load() {
    try {
      const [rockGltf, campGltf, caveGltf, termiteGltf, boulderGltf, mountainGltf, cactusGltf, npcGltf] = await Promise.all([
        this._loader.loadAsync('/models/savannah/rock.glb'),
        this._loader.loadAsync('/models/savannah/camp.glb'),
        this._loader.loadAsync('/models/savannah/cave.glb'),
        this._loader.loadAsync('/models/savannah/termite_mound.glb'),
        this._loader.loadAsync('/models/savannah/boulder.glb'),
        this._loader.loadAsync('/models/savannah/mountain.glb'),
        this._loader.loadAsync('/models/savannah/cactus.glb'),
        this._loader.loadAsync('/models/player_lite.glb'),
      ]);

      // Existing rocks
      rockGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of ROCK_POSITIONS) {
        const c = rockGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = Math.random() * Math.PI * 2;
        const s = p.scale ?? 1;
        c.scale.setScalar(s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 1.0 * s, 'sav_rock');
      }

      // Abandoned tent / Hunter's Camp
      campGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      {
        const c = campGltf.scene.clone(true);
        const y = this.terrain.heightAt(HUNTER_CAMP.x, HUNTER_CAMP.z);
        c.position.set(HUNTER_CAMP.x, y, HUNTER_CAMP.z);
        c.rotation.y = HUNTER_CAMP.rotationY;
        c.scale.setScalar(3.5);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(HUNTER_CAMP.x, HUNTER_CAMP.z, 3.5, 'camp');
      }

      // Cave entrance
      caveGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      {
        const c = caveGltf.scene.clone(true);
        const y = this.terrain.heightAt(CAVE_ENTRANCE.x, CAVE_ENTRANCE.z);
        c.position.set(CAVE_ENTRANCE.x, y, CAVE_ENTRANCE.z);
        c.rotation.y = CAVE_ENTRANCE.rotationY;
        c.scale.setScalar(1.0);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(CAVE_ENTRANCE.x, CAVE_ENTRANCE.z, 2.2, 'cave');
      }

      // Termite mounds
      termiteGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of TERMITE_MOUNDS) {
        const c = termiteGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = p.rotationY ?? Math.random() * Math.PI * 2;
        const s = p.scale ?? 1;
        c.scale.setScalar(s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 1.0 * s, 'termite_mound');
      }

      // Natural Boundary Boulders (North, East with road gap, West, South corners)
      boulderGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of BOUNDARY_BOULDERS) {
        const c = boulderGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z) - 0.5;
        c.position.set(p.x, y, p.z);
        c.rotation.y = p.rotationY ?? 0;
        const s = p.scale ?? 4.0;
        c.scale.set(s, s * 1.6, s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, s * 0.75, 'boundary_rock');
      }

      // Invisible collision barriers behind scenery to prevent escape
      if (this.collisions) {
        // North barrier
        for (let x = -392; x <= -208; x += 8) this.collisions.addObstacle(x, -97, 4.5, 'bound_n');
        // West barrier
        for (let z = -94; z <= 94; z += 8) this.collisions.addObstacle(-401, z, 4.5, 'bound_w');
        // East barrier (leaving road gap z in [-5, 5])
        for (let z = -94; z <= 94; z += 8) {
          if (z > -6 && z < 6) continue;
          this.collisions.addObstacle(-201, z, 4.5, 'bound_e');
        }
        // South barrier (leaving exit road gap x in [-306, -294])
        for (let x = -392; x <= -208; x += 8) {
          if (x > -308 && x < -292) continue;
          this.collisions.addObstacle(x, 97, 4.5, 'bound_s');
        }
      }

      // Distant Mountain Silhouettes (Terrain mesh only for performance)
      let mountainMesh = null;
      mountainGltf.scene.traverse(o => {
        if (o.isMesh && o.name.toLowerCase().includes('terrain')) {
          mountainMesh = o;
        }
      });
      if (!mountainMesh) {
        mountainGltf.scene.traverse(o => { if (o.isMesh && !mountainMesh) mountainMesh = o; });
      }
      if (mountainMesh) {
        mountainMesh.castShadow = false;
        mountainMesh.receiveShadow = false;
        mountainMesh.frustumCulled = false;
        for (const m of MOUNTAIN_SILHOUETTES) {
          const c = new THREE.Mesh(mountainMesh.geometry, mountainMesh.material);
          const y = this.terrain.heightAt(m.x, m.z) - 4;
          c.position.set(m.x, y, m.z);
          c.rotation.y = m.rotationY ?? 0;
          c.scale.set(m.scaleX, m.scaleY, m.scaleZ);
          this.group.add(c);
        }
      }

      // Scattered Cacti
      cactusGltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
      for (const p of CACTUS_POSITIONS) {
        const c = cactusGltf.scene.clone(true);
        const y = this.terrain.heightAt(p.x, p.z);
        c.position.set(p.x, y, p.z);
        c.rotation.y = p.rotationY ?? Math.random() * Math.PI * 2;
        const s = p.scale ?? 1.2;
        c.scale.setScalar(s);
        this.group.add(c);
        if (this.collisions) this.collisions.addObstacle(p.x, p.z, 0.5 * s, 'cactus');
      }

      // Mysterious Desert Stranger outside the front of the tent
      this._spawnStranger(npcGltf);

      console.log('[SavannahSystem] loaded: rocks, tent, cave, termites, boundaries, mountains, cacti, stranger');
    } catch (err) {
      console.warn('[SavannahSystem] load failed', err);
    }
  }

  _spawnStranger(npcGltf) {
    const model = skeletonClone(npcGltf.scene);
    const y = this.terrain.heightAt(STRANGER_POS.x, STRANGER_POS.z);
    model.position.set(STRANGER_POS.x, y, STRANGER_POS.z);
    model.rotation.y = STRANGER_POS.rotationY;

    const tint = new THREE.Color(0x3a2f28);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.frustumCulled = true;
        if (o.material) {
          const mat = o.material.clone();
          if (mat.color) mat.color.multiply(tint);
          o.material = mat;
        }
      }
    });
    this.group.add(model);
    this._strangerModel = model;

    const clips = npcGltf.animations || [];
    const idleClip = clips.find(c => c.name.toLowerCase() === 'idle') || clips[0];
    if (idleClip) {
      this._strangerMixer = new THREE.AnimationMixer(model);
      const action = this._strangerMixer.clipAction(idleClip);
      action.play();
      this._strangerMixer.update(0);
    }

    if (this.collisions) this.collisions.addObstacle(STRANGER_POS.x, STRANGER_POS.z, 0.4, 'stranger');

    this.stranger = {
      worldX: STRANGER_POS.x,
      worldZ: STRANGER_POS.z,
      worldY: y,
      rotationY: STRANGER_POS.rotationY,
    };
  }

  _buildStrangerUI() {
    this._talkBtn = document.createElement('button');
    this._talkBtn.id = 'stranger-talk-button';
    this._talkBtn.innerHTML = '💬';
    Object.assign(this._talkBtn.style, {
      position: 'fixed', right: '20px', bottom: '250px',
      width: '64px', height: '64px', borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #8a8a7a, #3a3a30)',
      border: '3px solid #d8c89a', color: '#fff', fontSize: '28px',
      lineHeight: '58px', textAlign: 'center', cursor: 'pointer',
      zIndex: '1050', display: 'none', boxShadow: '0 0 12px rgba(0,0,0,0.6)',
      touchAction: 'manipulation',
    });
    this._talkBtn.addEventListener('click', () => {
      if (this.stranger && !this._inDialog && this.group.visible) this._startDialog();
    });
    document.body.appendChild(this._talkBtn);

    this._dialogWrap = document.createElement('div');
    Object.assign(this._dialogWrap.style, {
      position: 'fixed', left: '5%', right: '5%', bottom: '20px',
      zIndex: '1100', display: 'none', cursor: 'pointer', userSelect: 'none',
    });
    const frame = document.createElement('div');
    Object.assign(frame.style, {
      background: 'linear-gradient(180deg, #171614 0%, #0b0a08 100%)',
      border: '4px solid #70402B',
      boxShadow: 'inset 0 0 12px rgba(184,138,56,0.25), 0 4px 16px rgba(0,0,0,0.8)',
      borderRadius: '6px', padding: '18px 22px 14px 22px', position: 'relative',
    });
    const nameEl = document.createElement('div');
    nameEl.textContent = '???';
    Object.assign(nameEl.style, {
      position: 'absolute', top: '-14px', left: '18px',
      background: '#171614', border: '2px solid #70402B',
      color: '#B88A38', fontFamily: 'Georgia, serif', fontSize: '13px',
      padding: '2px 10px', borderRadius: '4px', letterSpacing: '1px',
    });
    this._dialogText = document.createElement('div');
    Object.assign(this._dialogText.style, {
      color: '#f2e6c8', fontFamily: 'Georgia, serif', fontSize: '16px',
      lineHeight: '1.45', minHeight: '52px', paddingTop: '6px',
    });
    const hint = document.createElement('div');
    hint.textContent = '▸ tap to continue';
    Object.assign(hint.style, {
      textAlign: 'right', color: '#B88A38',
      fontFamily: 'Georgia, serif', fontSize: '11px', marginTop: '8px', opacity: '0.75',
    });
    frame.appendChild(nameEl);
    frame.appendChild(this._dialogText);
    frame.appendChild(hint);
    this._dialogWrap.appendChild(frame);
    this._dialogWrap.addEventListener('click', () => this._nextLine());
    document.body.appendChild(this._dialogWrap);

    this._vignette = document.createElement('div');
    Object.assign(this._vignette.style, {
      position: 'fixed', inset: '0',
      background: 'radial-gradient(circle at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.65) 100%)',
      zIndex: '1080', pointerEvents: 'none', display: 'none',
    });
    document.body.appendChild(this._vignette);
  }

  _startDialog() {
    this._inDialog = true;
    this._lineIndex = 0;
    if (this._player) { this._player.input.x = 0; this._player.input.y = 0; }
    if (!this._camera) {
      this._camera = this.game.systems.find(s => s.__isCameraSystem === true || (s.focusOn && s.release));
    }
    if (this._camera && this._camera.focusOn && this.stranger) {
      const facePos = new THREE.Vector3(this.stranger.worldX, this.stranger.worldY + 1.55, this.stranger.worldZ);
      const fwd = new THREE.Vector3(Math.sin(this.stranger.rotationY), 0, Math.cos(this.stranger.rotationY));
      const offset = fwd.clone().multiplyScalar(2.4);
      offset.y = 0.05;
      this._camera.focusOn(facePos, offset);
    }
    this._dialogText.textContent = STRANGER_LINES[0];
    this._dialogWrap.style.display = 'block';
    this._vignette.style.display = 'block';
    this._talkBtn.style.display = 'none';
  }

  _nextLine() {
    if (!this._inDialog) return;
    this._lineIndex++;
    if (this._lineIndex >= STRANGER_LINES.length) { this._endDialog(); return; }
    this._dialogText.textContent = STRANGER_LINES[this._lineIndex];
  }

  _endDialog() {
    this._inDialog = false;
    this._lineIndex = 0;
    this._dialogWrap.style.display = 'none';
    this._vignette.style.display = 'none';
    if (this._camera && this._camera.release) this._camera.release();
  }

  _buildDust() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = Math.random() * 4 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8c496, size: 0.18, transparent: true, opacity: 0.35,
      depthWrite: false, sizeAttenuation: true,
    });
    this._dust = new THREE.Points(geo, mat);
    this._dust.frustumCulled = false;
    this.group.add(this._dust);
  }

  setActive(active) {
    this.group.visible = active;
    if (!active) {
      if (this._inDialog) this._endDialog();
      this._talkBtn.style.display = 'none';
    }
  }

  update(delta, elapsed = 0) {
    if (!this.group.visible) return;

    // Animate Stranger idle
    if (this._strangerMixer) this._strangerMixer.update(delta);

    // Subtle dust drift
    if (this._dust) {
      const pos = this._dust.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + delta * 0.8;
        if (x > 30) x = -30;
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
    }

    // Check talk button proximity
    if (!this._player) {
      this._player = this.game.systems.find(s => s.__isPlayerSystem === true);
    }
    if (!this._player || !this.stranger) return;

    const dx = this.stranger.worldX - this._player.position.x;
    const dz = this.stranger.worldZ - this._player.position.z;
    const near = (dx * dx + dz * dz) <= 3.2 * 3.2;

    if (!this._inDialog) {
      this._talkBtn.style.display = near ? 'block' : 'none';
    }
  }
}