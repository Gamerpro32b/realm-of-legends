import * as THREE from 'three';

/**
 * Game — the core engine.
 * Owns the renderer, the scene, the camera, and the main loop.
 * Every future system (world, player, combat, UI) plugs into this.
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;

    // --- Scene ---
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1208);

    // --- Camera ---
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 3, 8);
    this.camera.lookAt(0, 0, 0);

    // --- Renderer ---
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // --- Timing ---
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.delta = 0;

    // --- Systems registry (plugged in later) ---
    this.systems = [];

    // --- Resize handling ---
    window.addEventListener('resize', () => this.handleResize());

    // --- Start the loop ---
    this.renderer.setAnimationLoop(() => this.tick());
  }

  /**
   * Register a system that has an `update(delta, elapsed)` method.
   */
  addSystem(system) {
    this.systems.push(system);
  }

  /**
   * Resize the viewport when the phone rotates or the window changes.
   */
  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /**
   * The main loop — runs every frame.
   */
  tick() {
    this.delta = this.clock.getDelta();
    this.elapsed += this.delta;

    // Update every registered system
    for (const system of this.systems) {
      if (typeof system.update === 'function') {
        system.update(this.delta, this.elapsed);
      }
    }

    // Render the scene
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Show the game (hide the loading overlay).
   */
  start() {
    const loading = document.getElementById('loading');
    if (loading) loading.style.display = 'none';
  }
}