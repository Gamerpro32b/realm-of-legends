import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

const SHOP_DEFS = [
  { id: 'blacksmith', name: 'Keth',     color: 0x9b6b3f, lines: [
    "Ahh... so you have come to join the fight?",
    "Welcome, I am Keth, the town's blacksmith.",
    "Bring me iron and I'll forge you a blade."
  ]},
  { id: 'alchemist',  name: 'Amara',    color: 0x5a8a5a, lines: [
    "Herbs, roots, and rare dusts — I have them all.",
    "Careful with the glowing one, traveller."
  ]},
  { id: 'trader',     name: 'Tunde',    color: 0x8a6a3a, lines: [
    "Tools, rope, torches. Everything a traveller needs.",
    "What are you buying today?"
  ]},
  { id: 'questhall',  name: 'Elder Ade', color: 0x6a6a8a, lines: [
    "The old roads are not safe anymore.",
    "There is a task for one with your courage."
  ]},
  { id: 'food',       name: 'Mama Ngozi', color: 0xc07a3a, lines: [
    "Warm food for the road, traveller.",
    "The jollof is fresh from the pot today."
  ]},
];

export class NPCSystem {
  constructor(game, terrainSystem, collisionsSystem, villageSystem, shopUI = null, traderUI = null, foodMarketUI = null) {
    this.game = game;
    this.terrain = terrainSystem;
    this.collisions = collisionsSystem;
    this.village = villageSystem;
    this.shopUI = shopUI;
    this.traderUI = traderUI;
    this.foodMarketUI = foodMarketUI;

    this.npcs = [];
    this._player = null;
    this._camera = null;
    this._nearest = null;
    this._talkTimer = 0;
    this._talkCheckInterval = 0.2;
    this._playerPos = new THREE.Vector3();

    this._loader = new GLTFLoader();
    this._loader.setMeshoptDecoder(MeshoptDecoder);
    this._modelReady = false;

    this._inDialog = false;
    this._currentNpc = null;
    this._lineIndex = 0;

    this._buildTalkButton();
    this._buildDialogue();
    this._buildVignette();
    this._loadBaseModel();
  }

  _buildTalkButton() {
    this.talkBtn = document.createElement('button');
    this.talkBtn.id = 'talk-button';
    this.talkBtn.innerHTML = '💬';
    Object.assign(this.talkBtn.style, {
      position: 'fixed',
      right: '20px',
      bottom: '170px',
      width: '64px',
      height: '64px',
      borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #66d966, #2a8a2a)',
      border: '3px solid #ffe4b5',
      color: '#fff',
      fontSize: '28px',
      lineHeight: '58px',
      textAlign: 'center',
      cursor: 'pointer',
      zIndex: '1050',
      display: 'none',
      boxShadow: '0 0 12px rgba(0,0,0,0.6)',
      touchAction: 'manipulation',
    });
    this.talkBtn.addEventListener('click', () => {
      if (this._nearest && !this._inDialog) {
        this._startDialog(this._nearest);
      }
    });
    document.body.appendChild(this.talkBtn);
  }

  _buildDialogue() {
    this.dialogWrap = document.createElement('div');
    Object.assign(this.dialogWrap.style, {
      position: 'fixed',
      left: '5%',
      right: '5%',
      bottom: '20px',
      zIndex: '1100',
      display: 'none',
      cursor: 'pointer',
      userSelect: 'none',
    });

    const frame = document.createElement('div');
    Object.assign(frame.style, {
      background: 'linear-gradient(180deg, #1a1410 0%, #0e0b08 100%)',
      border: '4px solid #8a6a3a',
      boxShadow: 'inset 0 0 12px rgba(212,175,55,0.25), 0 4px 16px rgba(0,0,0,0.8)',
      borderRadius: '6px',
      padding: '18px 22px 14px 22px',
      position: 'relative',
    });

    this.dialogName = document.createElement('div');
    Object.assign(this.dialogName.style, {
      position: 'absolute',
      top: '-14px',
      left: '18px',
      background: '#1a1410',
      border: '2px solid #8a6a3a',
      color: '#e9c76a',
      fontFamily: 'Georgia, serif',
      fontSize: '13px',
      padding: '2px 10px',
      borderRadius: '4px',
      letterSpacing: '1px',
    });

    this.dialogText = document.createElement('div');
    Object.assign(this.dialogText.style, {
      color: '#f2e6c8',
      fontFamily: 'Georgia, serif',
      fontSize: '16px',
      lineHeight: '1.45',
      minHeight: '52px',
      paddingTop: '6px',
    });

    const hint = document.createElement('div');
    hint.textContent = '▸ tap to continue';
    Object.assign(hint.style, {
      textAlign: 'right',
      color: '#c9a24a',
      fontFamily: 'Georgia, serif',
      fontSize: '11px',
      marginTop: '8px',
      opacity: '0.75',
    });

    frame.appendChild(this.dialogName);
    frame.appendChild(this.dialogText);
    frame.appendChild(hint);
    this.dialogWrap.appendChild(frame);

    this.dialogWrap.addEventListener('click', () => this._nextLine());
    document.body.appendChild(this.dialogWrap);
  }

  _buildVignette() {
    this.vignette = document.createElement('div');
    Object.assign(this.vignette.style, {
      position: 'fixed',
      inset: '0',
      background: 'radial-gradient(circle at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.65) 100%)',
      zIndex: '1080',
      pointerEvents: 'none',
      display: 'none',
    });
    document.body.appendChild(this.vignette);
  }

  _loadBaseModel() {
    this._loader.loadAsync('/models/player_lite.glb').then((gltf) => {
      this._baseGltf = gltf;
      this._baseClips = gltf.animations || [];
      this._modelReady = true;
      this._spawnAll();
      this._spawnFoodMerchant();
    }).catch((err) => {
      console.warn('[NPCSystem] player_lite.glb load failed, NPCs skipped:', err);
    });
  }

  _spawnAll() {
    const shops = this.village?.buildings?.shops || [];
    for (const shop of shops) {
      const def = SHOP_DEFS.find((d) => d.id === shop.id);
      if (!def) continue;
      this._spawnNPC(def, shop);
    }
  }

  _spawnFoodMerchant() {
    const def = SHOP_DEFS.find((d) => d.id === 'food');
    if (!def) return;
    const pos = this.village?.POS?.foodMerchant;
    if (!pos) return;

    const x = pos.x + 2.4;
    const z = pos.z + 0.6;
    const baseY = this.terrain.heightAt(x, z);
    const R = Math.atan2(-x, -z);

    const model = skeletonClone(this._baseGltf.scene);
    model.position.set(x, baseY, z);
    model.rotation.y = R;

    const tint = new THREE.Color(def.color);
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
    this.game.scene.add(model);

    let mixer = null;
    let idleAction = null;
    const idleClip = (this._baseClips || []).find(c => c.name.toLowerCase() === 'idle') || this._baseClips[0];
    if (idleClip) {
      mixer = new THREE.AnimationMixer(model);
      idleAction = mixer.clipAction(idleClip);
      idleAction.play();
      mixer.update(0);
    }

    if (this.collisions) {
      this.collisions.addObstacle(x, z, 0.35, 'npc_food');
    }

    this.npcs.push({
      def, shop: null, model, mixer, idleAction,
      position: new THREE.Vector3(x, baseY, z),
      worldX: x, worldZ: z, worldY: baseY, rotationY: R,
    });
  }

  _spawnNPC(def, shop) {
    if (!shop.roof) return;

    const roofPos = shop.roof.position;
    const x = roofPos.x;
    const z = roofPos.z;
    const baseY = this.terrain.heightAt(x, z);
    const R = Math.atan2(-x, -z);
    const cos = Math.cos(R), sin = Math.sin(R);

    const d = 6;
    const lx = 0;
    const lz = -d / 2 + 1.0;
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;

    const model = skeletonClone(this._baseGltf.scene);
    model.position.set(wx, baseY, wz);
    model.rotation.y = R;

    const tint = new THREE.Color(def.color);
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
    this.game.scene.add(model);

    let mixer = null;
    let idleAction = null;
    const idleClip = (this._baseClips || []).find(c => c.name.toLowerCase() === 'idle') || this._baseClips[0];
    if (idleClip) {
      mixer = new THREE.AnimationMixer(model);
      idleAction = mixer.clipAction(idleClip);
      idleAction.play();
      mixer.update(0);
    }

    if (this.collisions) {
      this.collisions.addObstacle(wx, wz, 0.35, 'npc_' + def.id);
    }

    this.npcs.push({
      def, shop, model, mixer, idleAction,
      position: new THREE.Vector3(wx, baseY, wz),
      worldX: wx, worldZ: wz, worldY: baseY, rotationY: R,
    });
  }

  _startDialog(npc) {
    this._inDialog = true;
    this._currentNpc = npc;
    this._lineIndex = 0;

    if (this._player) {
      this._player.input.x = 0;
      this._player.input.y = 0;
    }

    if (!this._camera) {
      this._camera = this.game.systems.find(
        (s) => s.constructor && s.constructor.name === 'CameraSystem'
      );
    }
    if (this._camera && this._camera.focusOn) {
      const facePos = new THREE.Vector3(npc.worldX, npc.worldY + 1.55, npc.worldZ);
      const fwd = new THREE.Vector3(Math.sin(npc.rotationY), 0, Math.cos(npc.rotationY));
      const offset = fwd.clone().multiplyScalar(2.4);
      offset.y = 0.05;
      this._camera.focusOn(facePos, offset);
    }

    this.dialogName.textContent = npc.def.name;
    this.dialogText.textContent = npc.def.lines[0] || '...';
    this.dialogWrap.style.display = 'block';
    this.vignette.style.display = 'block';
  }

  _nextLine() {
    if (!this._inDialog || !this._currentNpc) return;
    this._lineIndex++;
    const lines = this._currentNpc.def.lines;
    if (this._lineIndex >= lines.length) {
      this._endDialog();
      return;
    }
    this.dialogText.textContent = lines[this._lineIndex];
  }

  _endDialog() {
    const npcId = this._currentNpc ? this._currentNpc.def.id : null;

    this._inDialog = false;
    this._currentNpc = null;
    this._lineIndex = 0;
    this.dialogWrap.style.display = 'none';
    this.vignette.style.display = 'none';
    if (this._camera && this._camera.release) this._camera.release();

    if (npcId === 'blacksmith' && this.shopUI && this.shopUI.show) {
      this.shopUI.show();
    } else if (npcId === 'trader' && this.traderUI && this.traderUI.show) {
      this.traderUI.show();
    } else if (npcId === 'food' && this.foodMarketUI && this.foodMarketUI.show) {
      this.foodMarketUI.show();
    }
  }

  update(delta) {
    if (!this._player) {
      this._player = this.game.systems.find(
        (s) => s.position && s.input && s.constructor.name === 'PlayerSystem'
      );
    }
    if (!this._player || this.npcs.length === 0) return;

    this._playerPos.copy(this._player.position);

    this._talkTimer += delta;
    if (this._talkTimer >= this._talkCheckInterval) {
      this._talkTimer = 0;
      this._checkNearest();
    }

    if (this._nearest && this._nearest.mixer) {
      const dx = this._nearest.worldX - this._playerPos.x;
      const dz = this._nearest.worldZ - this._playerPos.z;
      if (dx * dx + dz * dz <= 25 * 25) {
        this._nearest.mixer.update(delta);
      }
    }
  }

  _checkNearest() {
    const interactSq = 3 * 3;
    let nearest = null;
    let bestSq = Infinity;
    for (const npc of this.npcs) {
      const dx = npc.worldX - this._playerPos.x;
      const dz = npc.worldZ - this._playerPos.z;
      const d2 = dx * dx + dz * dz;
      npc.model.visible = d2 < 60 * 60;
      if (d2 <= interactSq && d2 < bestSq) {
        bestSq = d2;
        nearest = npc;
      }
    }
    if (nearest !== this._nearest) {
      this._nearest = nearest;
      this.talkBtn.style.display = (nearest && !this._inDialog) ? 'block' : 'none';
    }
  }
}