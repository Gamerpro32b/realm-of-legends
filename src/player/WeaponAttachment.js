import * as THREE from 'three';

/**
 * WeaponAttachment — builds a lightweight procedural 3D weapon mesh per category
 * and attaches it to the player's right hand bone. Replaces the mesh when the
 * equipped weapon changes. No GLB needed for v1 — 3 small geometries per weapon.
 */
export class WeaponAttachment {
  constructor(playerSystem, playerData) {
    this.player = playerSystem;
    this.data = playerData;
    this.currentId = null;
    this.mesh = null;
    this._lastHand = null;

    // Listen for equipment changes (equip/unequip calls _emit)
    this.data.onChange(() => this.refresh());
  }

  refresh() {
    const equipped = this.data.equipment.mainHand || null;
    if (equipped === this.currentId) {
      this._attachIfNeeded();
      return;
    }
    this.currentId = equipped;
    this._removeMesh();
    if (equipped) {
      this.mesh = this._buildWeapon(equipped);
      this._attachIfNeeded();
    }
  }

  _attachIfNeeded() {
    if (!this.mesh) return;
    if (!this.player.rightHand) return; // bone not ready yet
    if (this.mesh.parent === this.player.rightHand) return;
    this.player.rightHand.add(this.mesh);
    // Grip pose — adjust once if it looks off
    this.mesh.position.set(0, 0.02, 0);
    this.mesh.rotation.set(Math.PI / 2, 0, 0);
    this.mesh.scale.setScalar(1);
  }

  _removeMesh() {
    if (!this.mesh) return;
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.mesh = null;
  }

  _buildWeapon(id) {
    // Simple colour coding by category
    if (id.startsWith('sword_')) return this._makeSword();
    if (id.startsWith('hammer_')) return this._makeHammer();
    if (id.startsWith('axe_')) return this._makeAxe();
    return this._makeSword();
  }

  _metalMat() { return new THREE.MeshStandardMaterial({ color: 0xb0b0b0, metalness: 0.8, roughness: 0.4 }); }
  _woodMat()  { return new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.9 }); }

  _makeSword() {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.015), this._metalMat());
    blade.position.y = 0.65;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), this._metalMat());
    guard.position.y = 0.1;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), this._woodMat());
    grip.position.y = 0;
    g.add(blade, guard, grip);
    return g;
  }

  _makeHammer() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), this._woodMat());
    handle.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.18), this._metalMat());
    head.position.y = 0.95;
    g.add(handle, head);
    return g;
  }

  _makeAxe() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), this._woodMat());
    handle.position.y = 0.48;
    // Blade — a wedge shape
    const shape = new THREE.Shape();
    shape.moveTo(0.0, 0.0);
    shape.lineTo(0.28, 0.12);
    shape.lineTo(0.28, -0.12);
    shape.lineTo(0.0, -0.05);
    shape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false });
    const blade = new THREE.Mesh(bladeGeo, this._metalMat());
    blade.position.set(0.02, 0.85, -0.01);
    blade.rotation.z = -Math.PI / 2;
    g.add(handle, blade);
    return g;
  }

  update() {
    // re-attach if the hand bone loaded late
    if (this.mesh && this.mesh.parent !== this.player.rightHand && this.player.rightHand) {
      this._attachIfNeeded();
    }
  }
}