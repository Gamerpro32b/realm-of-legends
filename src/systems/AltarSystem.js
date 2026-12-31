import * as THREE from 'three';
import { ALTARS } from '../data/altarData.js';

export class AltarSystem {
  constructor(game, terrainSystem, playerSystem, playerData) {
    this.game = game;
    this.terrain = terrainSystem;
    this.player = playerSystem;
    this.data = playerData;

    this.altars = [];
    this._nearest = null;
    this._checkTimer = 0;
    this._checkInterval = 0.2;
    this._groundKey = '';

    this._buildPrompt();
    this._buildAll();
  }

  _buildPrompt() {
    this.prompt = document.createElement('div');
    Object.assign(this.prompt.style, {
      position: 'fixed', left: '50%', bottom: '200px', transform: 'translateX(-50%)',
      padding: '10px 20px', background: 'linear-gradient(180deg,#1f1a14,#0e0b08)',
      border: '2px solid #B88A38', borderRadius: '8px', color: '#e9c76a',
      fontFamily: 'Georgia, serif', fontSize: '14px', zIndex: '1500',
      display: 'none', cursor: 'pointer', touchAction: 'manipulation',
      boxShadow: '0 0 16px rgba(184,138,56,0.5)',
    });
    this.prompt.addEventListener('click', () => this._bindNearest());
    document.body.appendChild(this.prompt);

    this.toast = document.createElement('div');
    Object.assign(this.toast.style, {
      position: 'fixed', left: '50%', top: '30%', transform: 'translateX(-50%)',
      padding: '12px 24px', background: 'rgba(20,16,12,0.95)',
      border: '2px solid #B88A38', borderRadius: '8px', color: '#e9c76a',
      fontFamily: 'Georgia, serif', fontSize: '15px', zIndex: '1700',
      display: 'none', pointerEvents: 'none', textAlign: 'center',
      boxShadow: '0 0 20px rgba(184,138,56,0.6)',
    });
    document.body.appendChild(this.toast);
  }

  _showToast(text, ms = 2200) {
    this.toast.textContent = text;
    this.toast.style.display = 'block';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this.toast.style.display = 'none'; }, ms);
  }

  _buildAll() {
    for (const def of ALTARS) {
      const y = this.terrain.heightAt(def.x, def.z);

      const g = new THREE.Group();
      g.position.set(def.x, y, def.z);

      const baseGeo = new THREE.CylinderGeometry(0.9, 1.1, 0.4, 8);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 0.9 });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.2;
      base.receiveShadow = true;
      g.add(base);

      const pilGeo = new THREE.CylinderGeometry(0.35, 0.45, 1.8, 8);
      const pilMat = new THREE.MeshStandardMaterial({ color: 0x70402B, roughness: 0.8 });
      const pillar = new THREE.Mesh(pilGeo, pilMat);
      pillar.position.y = 1.3;
      pillar.castShadow = true;
      g.add(pillar);

      const crysGeo = new THREE.OctahedronGeometry(0.28, 0);
      const crysMat = new THREE.MeshStandardMaterial({
        color: 0x6ab8ff, emissive: 0x4a90d9, emissiveIntensity: 0.9,
        roughness: 0.3, metalness: 0.4,
      });
      const crystal = new THREE.Mesh(crysGeo, crysMat);
      crystal.position.y = 2.5;
      g.add(crystal);

      const ringGeo = new THREE.RingGeometry(0.9, 1.2, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x6ab8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      g.add(ring);

      const light = new THREE.PointLight(0x6ab8ff, 0.8, 6);
      light.position.y = 2.5;
      g.add(light);

      this.game.scene.add(g);

      this.altars.push({
        def, group: g, crystal, ring, light,
        worldX: def.x, worldZ: def.z, worldY: y,
        _pulse: Math.random() * Math.PI * 2,
      });
    }
  }

  // Put altars back on the ground after the terrain changes zone
  _settle() {
    const t = this.terrain;
    const key = `${t.currentZoneId}|${t.centerX}|${t.centerZ}`;
    if (key === this._groundKey) return;
    this._groundKey = key;

    const half = t.size / 2;
    for (const a of this.altars) {
      // only the loaded area has correct heights
      if (Math.abs(a.worldX - t.centerX) > half || Math.abs(a.worldZ - t.centerZ) > half) continue;
      // use the lowest point under the base, so no edge hangs in the air
      let y = t.heightAt(a.worldX, a.worldZ);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        y = Math.min(y, t.heightAt(a.worldX + dx, a.worldZ + dz));
      }
      a.worldY = y;
      a.group.position.y = y;
    }
  }

  _bindNearest() {
    if (!this._nearest) return;
    const a = this._nearest;
    this.data.boundAltarId = a.def.id;
    this.data.boundAltarZoneId = a.def.zoneId;
    a.crystal.material.emissiveIntensity = 2.5;
    setTimeout(() => {
      if (a && a.crystal) a.crystal.material.emissiveIntensity = 0.9;
    }, 800);
    this._showToast(`Altar bound: ${a.def.name}\nYou will respawn here.`);
    this.prompt.style.display = 'none';
    this._nearest = null;
    if (this.data._emit) this.data._emit();
  }

  update(delta) {
    this._settle();

    for (const a of this.altars) {
      a._pulse += delta * 2.4;
      const s = 1 + Math.sin(a._pulse) * 0.08;
      a.crystal.scale.setScalar(s);
      a.crystal.rotation.y += delta * 0.8;
      a.ring.material.opacity = 0.25 + Math.sin(a._pulse) * 0.1;
    }

    this._checkTimer += delta;
    if (this._checkTimer < this._checkInterval) return;
    this._checkTimer = 0;

    const px = this.player.position.x, pz = this.player.position.z;
    let best = null, bestD = 2.2;
    for (const a of this.altars) {
      const d = Math.hypot(a.worldX - px, a.worldZ - pz);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best !== this._nearest) {
      this._nearest = best;
      if (best && best.def.id !== this.data.boundAltarId) {
        this.prompt.textContent = `⚡ Bind ${best.def.name}`;
        this.prompt.style.display = 'block';
      } else if (best && best.def.id === this.data.boundAltarId) {
        this.prompt.textContent = `✓ Bound: ${best.def.name}`;
        this.prompt.style.display = 'block';
      } else {
        this.prompt.style.display = 'none';
      }
    }
  }
}
