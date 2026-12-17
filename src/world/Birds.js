import * as THREE from 'three';
import { assetManager } from '../assets/AssetManager.js';

/**
 * BirdSystem — flying birds circling the player.
 * Uses the optimized bird GLB with real instancing for performance.
 * Birds glide in circular/wandering paths at varied heights.
 */
export class BirdSystem {
  constructor(game, options = {}) {
    this.game = game;

    this.count = options.count ?? 15;
    this.modelPath = options.modelPath ?? '/models/bird_opt.glb';

    this.minRadius = options.minRadius ?? 25;
    this.maxRadius = options.maxRadius ?? 80;
    this.minHeight = options.minHeight ?? 15;
    this.maxHeight = options.maxHeight ?? 40;
    this.speed = options.speed ?? 6;

    this.template = null;
    this._instances = [];
    this._birds = [];      // per-bird state
    this._dummy = new THREE.Object3D();
    this._cullTimer = 0;
  }

  async load() {
    try {
      const gltf = await assetManager.load(this.modelPath);
      this.template = gltf.scene;

      this.template.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });

      this._spawnBirds();
      this._buildInstances();
    } catch (err) {
      console.error('[BirdSystem] Failed:', this.modelPath, err);
    }
  }

  _spawnBirds() {
    for (let i = 0; i < this.count; i++) {
      this._birds.push({
        // Current position around the player
        angle: Math.random() * Math.PI * 2,          // current angle in orbit
        radius: this.minRadius + Math.random() * (this.maxRadius - this.minRadius),
        height: this.minHeight + Math.random() * (this.maxHeight - this.minHeight),
        // Movement
        angularSpeed: (0.15 + Math.random() * 0.15) * (Math.random() < 0.5 ? 1 : -1),  // rad/sec
        bobPhase: Math.random() * Math.PI * 2,       // vertical bobbing
        bobAmount: 0.5 + Math.random() * 1.5,
        bobSpeed: 1.0 + Math.random() * 1.0,
        // Scale
        scale: 0.8 + Math.random() * 0.7,
        // Facing direction
        tilt: (Math.random() - 0.5) * 0.3,           // slight bank
      });
    }
  }

  _buildInstances() {
    const meshes = [];
    this.template.updateMatrixWorld(true);
    this.template.traverse((o) => { if (o.isMesh) meshes.push(o); });
    if (meshes.length === 0) return;

    for (const mesh of meshes) {
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, this.count);
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = false;
      inst.count = 0;
      this.game.scene.add(inst);
      this._instances.push(inst);
    }
  }

  update(delta, elapsed) {
    if (this._instances.length === 0) return;

    const player = this.game.systems.find(s => s.position && s.input && s.constructor.name === 'PlayerSystem');
    const px = player ? player.position.x : 0;
    const pz = player ? player.position.z : 0;

    // Update each bird
    for (let i = 0; i < this._birds.length; i++) {
      const b = this._birds[i];

      // Advance around the player's orbit
      b.angle += b.angularSpeed * delta;

      // Position on the orbit circle + vertical bobbing
      const bx = px + Math.cos(b.angle) * b.radius;
      const bz = pz + Math.sin(b.angle) * b.radius;
      const by = b.height + Math.sin(elapsed * b.bobSpeed + b.bobPhase) * b.bobAmount;

      // Face direction of travel (perpendicular to radius, in the orbit direction)
      // For a bird going +angle direction, the tangent is (-sin, cos)
      const facing = Math.atan2(
        -Math.sin(b.angle) * b.angularSpeed,
        Math.cos(b.angle) * b.angularSpeed
      );

      this._dummy.position.set(bx, by, bz);
      this._dummy.rotation.set(b.tilt, facing, 0);
      this._dummy.scale.setScalar(b.scale);
      this._dummy.updateMatrix();

      for (const inst of this._instances) {
        inst.setMatrixAt(i, this._dummy.matrix);
      }
    }

    for (const inst of this._instances) {
      inst.count = this._birds.length;
      inst.instanceMatrix.needsUpdate = true;
    }
  }
}