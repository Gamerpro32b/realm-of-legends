import * as THREE from 'three';
import { getWeapon } from '../data/weapons.js';

export class CombatSystem {
  constructor(game, playerSystem, playerData, dummies = []) {
    this.game = game;
    this.player = playerSystem;
    this.data = playerData;
    this.dummies = dummies;

    this._cooldown = 0;
    this._swingTime = 0;
    this._swingDuration = 0.25;
    this._hintText = '';
    this._hintTimer = 0;

    this.attackRange = 2.2;
    this.staminaPerAttack = 5;

    this._baseArmX = 0;
    this._hasCapturedArm = false;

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

  _weaponCategory() {
    const id = this.data.equipment.mainHand;
    if (!id) return 'unarmed';
    if (id.startsWith('hammer_')) return 'hammer';
    if (id.startsWith('axe_'))    return 'axe';
    if (id.startsWith('sword_'))  return 'sword';
    return 'sword';
  }

  tryAttack() {
    if (this._cooldown > 0) return;
    if (this.data.stamina < this.staminaPerAttack) {
      this._showHint('Not enough stamina.', '#e06060');
      return;
    }

    const st = this.data.stats;
    const cat = this._weaponCategory();

    // Damage — base range from PlayerData.stats (includes level + strength + weapon + buffs)
    const dmg = Math.round(st.attackMin + Math.random() * (st.attackMax - st.attackMin));

    this.data.stamina = Math.max(0, this.data.stamina - this.staminaPerAttack);
    this.data._emit();

    // Timing — heavier weapons are slower
    const weaponSpeedMod = cat === 'hammer' ? 0.8 : cat === 'axe' ? 0.9 : 1.0;
    const speedFactor = (st.attackSpeed || 1.0) * weaponSpeedMod;
    this._swingDuration = cat === 'hammer' ? 0.35 : cat === 'axe' ? 0.30 : 0.22;
    this._cooldown = (0.6 / speedFactor) * (cat === 'hammer' ? 1.2 : cat === 'axe' ? 1.1 : 1.0);
    this._swingTime = this._swingDuration;

    // Range — swords slightly longer reach
    const range = cat === 'sword' ? 2.4 : cat === 'axe' ? 2.2 : 2.1;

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
      if (dist > range) continue;
      const dot = (dx * fx + dz * fz) / Math.max(dist, 0.001);
      if (dot < -0.2) continue;

      d.takeDamage(dmg);
      this._showDamageNumber(d.position, dmg);
      hit++;
    }

    if (hit > 0) {
      this._showHint(`Hit! ${dmg} damage.`, '#8adf8a');
    } else {
      this._showHint('Swing!', '#b89a6a');
    }
  }

  _showDamageNumber(pos, dmg) {
    // Simple floating text (billboarded via absolute screen position)
    const el = document.createElement('div');
    el.textContent = '-' + dmg;
    Object.assign(el.style, {
      position: 'fixed',
      left: '50%', top: '40%',
      transform: 'translate(-50%, -50%)',
      color: '#ffcc44',
      fontFamily: 'Georgia, serif',
      fontSize: '22px',
      fontWeight: 'bold',
      textShadow: '0 0 6px #000, 0 0 12px #ff8800',
      pointerEvents: 'none',
      zIndex: '1500',
      opacity: '1',
      transition: 'opacity 0.6s ease-out, transform 0.6s ease-out',
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => {
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%, -90%)';
    });
    setTimeout(() => el.remove(), 700);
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

    // Swing pose — rotate the right arm
    const arm = this.player.rightHand ? this.player.rightHand.parent : null;
    if (arm) {
      const cat = this._weaponCategory();
      if (this._swingTime > 0) {
        const t = 1 - (this._swingTime / this._swingDuration);
        // Faster arc at the peak
        const swing = Math.sin(t * Math.PI);
        let angle = -1.6 * swing;
        if (cat === 'hammer') {
          angle = -2.0 * Math.sin(t * Math.PI); // overhead hammer swing
          arm.rotation.x = angle;
          arm.rotation.z = 0;
        } else if (cat === 'axe') {
          arm.rotation.x = -1.4 * swing;
          arm.rotation.z = 0.5 * Math.sin(t * Math.PI); // diagonal chop
        } else {
          arm.rotation.x = angle; // horizontal-ish sword
          arm.rotation.z = 0;
        }
      } else {
        // Reset to neutral (approximate — mixer will override next frame for idle)
        arm.rotation.x = 0;
        arm.rotation.z = 0;
      }
    }
  }
}