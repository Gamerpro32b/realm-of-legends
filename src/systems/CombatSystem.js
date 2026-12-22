import * as THREE from 'three';
import { getWeapon } from '../data/weapons.js';

/**
 * CombatSystem — basic attack action for Stage A.
 * - Attack range = 2.2 units.
 * - Damage comes from PlayerData.stats.attackMin..attackMax (includes level + strength + weapon + buffs).
 * - Attack speed determines cooldown.
 * - Stamina cost: 5 per swing (fails if below).
 */
export class CombatSystem {
  constructor(game, playerSystem, playerData, dummies = []) {
    this.game = game;
    this.player = playerSystem;
    this.data = playerData;
    this.dummies = dummies;

    this._cooldown = 0;
    this._swingTime = 0;
    this._hintText = '';
    this._hintTimer = 0;

    this.attackRange = 2.2;
    this.staminaPerAttack = 5;

    this._buildButton();
  }

  _buildButton() {
    this.btn = document.createElement('button');
    this.btn.id = 'attack-button';
    this.btn.textContent = '⚔';
    Object.assign(this.btn.style, {
      position: 'fixed',
      right: '20px',
      bottom: '170px',
      width: '64px',
      height: '64px',
      borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #d9664a, #8a2a2a)',
      border: '3px solid #ffe4b5',
      color: '#fff',
      fontSize: '28px',
      lineHeight: '58px',
      textAlign: 'center',
      cursor: 'pointer',
      zIndex: '1050',
      boxShadow: '0 0 12px rgba(0,0,0,0.6)',
      touchAction: 'manipulation',
    });
    this.btn.addEventListener('click', () => this.tryAttack());
    document.body.appendChild(this.btn);
  }

  tryAttack() {
    if (this._cooldown > 0) return;
    if (this.data.stamina < this.staminaPerAttack) {
      this._showHint('Not enough stamina.', '#e06060');
      return;
    }

    const st = this.data.stats;
    const dmg = Math.round(
      st.attackMin + Math.random() * (st.attackMax - st.attackMin)
    );

    this.data.stamina = Math.max(0, this.data.stamina - this.staminaPerAttack);
    this.data._emit();

    const speedFactor = st.attackSpeed || 1.0;
    this._cooldown = 0.6 / speedFactor;
    this._swingTime = 0.25;

    // Hit check — find dummies within attackRange, in front-ish
    let hit = 0;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const fx = Math.sin(this.player.rotationY);
    const fz = Math.cos(this.player.rotationY);

    for (const d of this.dummies) {
      if (!d.alive) continue;
      const dx = d.position.x - px;
      const dz = d.position.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > this.attackRange) continue;
      // Front arc: dot product with facing direction > -0.2 (wide tolerance)
      const dot = (dx * fx + dz * fz) / Math.max(dist, 0.001);
      if (dot < -0.2) continue;

      d.takeDamage(dmg);
      hit++;
    }

    if (hit > 0) {
      this._showHint(`Hit! ${dmg} damage.`, '#8adf8a');
    } else {
      this._showHint('Swing!', '#b89a6a');
    }
  }

  _showHint(text, color) {
    this._hintText = text;
    this._hintTimer = 1.2;
    if (!this.hintEl) {
      this.hintEl = document.createElement('div');
      Object.assign(this.hintEl.style, {
        position: 'fixed',
        left: '50%',
        bottom: '120px',
        transform: 'translateX(-50%)',
        padding: '6px 14px',
        background: 'rgba(0,0,0,0.75)',
        border: '1px solid #B88A38',
        borderRadius: '6px',
        color: '#e9c76a',
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        zIndex: '1051',
        pointerEvents: 'none',
        opacity: '0',
        transition: 'opacity 0.15s',
      });
      document.body.appendChild(this.hintEl);
    }
    this.hintEl.textContent = text;
    this.hintEl.style.color = color;
    this.hintEl.style.opacity = '1';
  }

  update(delta) {
    if (this._cooldown > 0) this._cooldown -= delta;
    if (this._swingTime > 0) this._swingTime -= delta;
    if (this._hintTimer > 0) {
      this._hintTimer -= delta;
      if (this._hintTimer <= 0 && this.hintEl) this.hintEl.style.opacity = '0';
    }

    // Simple swing pose on right hand while swinging (placeholder)
    if (this.player && this.player.rightHand) {
      if (this._swingTime > 0) {
        this.player.rightHand.rotation.x = -1.2 * (this._swingTime / 0.25);
      } else {
        this.player.rightHand.rotation.x = 0;
      }
    }
  }
}