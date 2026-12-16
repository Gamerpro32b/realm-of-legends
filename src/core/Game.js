import * as THREE from 'three';

/**
 * Game — the core engine.
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;

    // --- Scene ---
    this.scene = new THREE.Scene();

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

    // --- HDR color pipeline (required for Sky shader to render correctly) ---
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.5;

    // --- Timing ---
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.delta = 0;

    // --- Systems registry ---
    this.systems = [];

    // --- Resize handling ---
    window.addEventListener('resize', () => this.handleResize());

    // --- Start loop ---
    this.renderer.setAnimationLoop(() => this.tick());
  }

  addSystem(system) {
    this.systems.push(system);
  }

  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  tick() {
    this.delta = this.clock.getDelta();
    this.elapsed += this.delta;

    for (const system of this.systems) {
      if (typeof system.update === 'function') {
        system.update(this.delta, this.elapsed);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  start() {
    const loading = document.getElementById('loading');
    if (loading) loading.style.display = 'none';
  }
}