import * as THREE from 'three';

/**
 * Game — core loop, renderer, scene, and system registration.
 * Landscape orientation — pixel ratio 0.75 for FPS on Android.
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(0.75);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 6, 12);
    this.camera.lookAt(0, 2, 0);

    this.systems = [];
    this.clock = new THREE.Clock();
    this._running = false;

    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', () => {
      // Let the OS finish rotating, then resize
      setTimeout(() => this.handleResize(), 150);
    });
  }

  addSystem(system) {
    this.systems.push(system);
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._loop();
  }

  _loop() {
    if (!this._running) return;
    requestAnimationFrame(() => this._loop());

    const delta = this.clock.getDelta();
    const elapsed = this.clock.elapsedTime;

    for (const system of this.systems) {
      if (!system || typeof system.update !== 'function') continue;
      try {
        system.update(delta, elapsed);
      } catch (err) {
        if (!system._errored) {
          system._errored = true;
          console.error('[Game] System update error:', system.constructor?.name, err);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}