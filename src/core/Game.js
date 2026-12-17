import * as THREE from 'three';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 3, 8);
    this.camera.lookAt(0, 0, 0);

    // === OPTIMIZATION: no antialias, pixel ratio 1 ===
    // Mobile GPUs are 2–4× slower with MSAA + high DPR.
    // Doubles FPS, visual cost minor on small screen.
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(1);

    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;  // cheaper than PCFSoft

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.delta = 0;

    this.systems = [];

    window.addEventListener('resize', () => this.handleResize());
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