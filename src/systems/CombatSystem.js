import * as THREE from 'three';

export class CombatSystem {
  constructor(game, playerSystem, playerData, dummies = [], enemies = []) {
    this.game = game;
    this.player = playerSystem;
    this.data = playerData;
    this.dummies = dummies;
    this.enemies = enemies;

    this._cooldown = 0;
    this._pendingHit = null;
    this._hintText = '';
    this._hintTimer = 0;

    this.attackRange = 2.4;
    this.staminaPerAttack = 5;
    this.staminaPerBlockTick = 1.5;
    this.blockDamageReduction = 0.6;

    this._buildAttackButton();
    this._buildBlockButton();
  }

  _buildAttackButton() {
    this.btn = document.createElement('button');
    this.btn.id = 'attack-button';
    this.btn.textContent = '⚔';
    Object.assign(this.btn.style, {
      position: 'fixed', right: '20px', bottom: '170px',
      width: '64px', height: '64px', borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #d9664a, #8a2a2a)',
      border: '3px solid #ffe4b5', color: '#fff', fontSize: '28px',
      lineHeight: '58px', textAlign: 'center', cursor: 'pointer',
      zIndex: '1050', boxShadow: '0 0 12px rgba(0,0,0,0.6)', touchAction: 'manipulation',
    });
    this.btn.addEventListener('click', () => this.tryAttack());
    document.body.appendChild(this.btn);
  }

  _buildBlockButton() {
    this.blockBtn = document.createElement('button');
    this.blockBtn.id = 'block-button';
    this.blockBtn.textContent = '🛡';
    Object.assign(this.blockBtn.style, {
      position: 'fixed', right: '100px', bottom: '170px',
      width: '56px', height: '56px', borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #5a8ad9, #2a4a8a)',
      border: '3px solid #ffe4b5', color: '#fff', fontSize: '22px',
      lineHeight: '50px', textAlign: 'center', cursor: 'pointer',
      zIndex: '1050', boxShadow: '0 0 12px rgba(0,0,0,0.6)', touchAction: 'manipulation',
    });

    const start = (e) => { e.preventDefault(); this.startBlock(); };
    const end = (e) => { e.preventDefault(); this.endBlock(); };
    this.blockBtn.addEventListener('touchstart', start, { passive: false });
    this.blockBtn.addEventListener('touchend', end, { passive: false });
    this.blockBtn.addEventListener('mousedown', start);
    this.blockBtn.addEventListener('mouseup', end);
    this.blockBtn.addEventListener('mouseleave', end);
    document.body.appendChild(this.blockBtn);
  }

  _weaponCategory() {
    const id = this.data.equipment.mainHand;
    if (!id) return 'unarmed';
    if (id.startsWith('hammer_')) return 'hammer';
    if (id.startsWith('axe_'))    return 'axe';
    if (id.startsWith('sword_'))  return 'sword';
    return 'sword';
  }

  startBlock() {
    const off = this.data.equipment.offHand;
    if (!off) { this._showHint('No shield equipped.', '#e06060'); return; }
    if (this.data.stamina <= 0) { this._showHint('Too tired to block.', '#e06060'); return; }
    this.data.isBlocking = true;
    this.player.playOneShot('Sword block', 999);
    this.blockBtn.style.boxShadow = '0 0 20px #6ab8ff';
  }

  endBlock() {
    this.data.isBlocking = false;
    this.blockBtn.style.boxShadow = '0 0 12px rgba(0,0,0,0.6)';
    this.player._oneShotTimer = 0.01;
  }

  tryAttack() {
    if (this.data.isBlocking) return;
    if (this._cooldown > 0) return;
    if (this.data.stamina < this.staminaPerAttack) { this._showHint('Not enough stamina.', '#e06060'); return; }

    // Auto-aim: find nearest alive enemy/dummy within 3.5 m and snap toward it
    const px = this.player.position.x, pz = this.player.position.z;
    let best = null, bestD = 3.5;
    for (const e of [...this.enemies, ...this.dummies]) {
      if (!e.alive) continue;
      const d = Math.hypot(e.position.x - px, e.position.z - pz);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) this.player.aimAt(best.position);

    const st = this.data.stats;
    const cat = this._weaponCategory();
    let animName = 'Sword slash 1';
    if (cat === 'axe')    animName = 'Sword slash 3';
    if (cat === 'hammer') animName = 'Sword combo';
    this.player.playOneShot(animName, 0.75);

    const dmg = Math.round(st.attackMin + Math.random() * (st.attackMax - st.attackMin));
    this.data.stamina = Math.max(0, this.data.stamina - this.staminaPerAttack);
    this.data.markCombat();
    this.data._emit();

    const weaponSpeedMod = cat === 'hammer' ? 0.8 : cat === 'axe' ? 0.9 : 1.0;
    const speedFactor = (st.attackSpeed || 1.0) * weaponSpeedMod;
    this._cooldown = (0.75 / speedFactor) * (cat === 'hammer' ? 1.2 : cat === 'axe' ? 1.1 : 1.0);
    const range = cat === 'sword' ? 2.4 : cat === 'axe' ? 2.2 : 2.1;
    this._pendingHit = { delay: 0.22, dmg, range };
  }

  _resolveHit(dmg, range) {
    let hit = 0;
    const px = this.player.position.x, pz = this.player.position.z;
    const fx = Math.sin(this.player.rotationY), fz = Math.cos(this.player.rotationY);

    for (const d of this.dummies) {
      if (!d.alive) continue;
      const dx = d.position.x - px, dz = d.position.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const dot = (dx * fx + dz * fz) / Math.max(dist, 0.001);
      if (dot < -0.2) continue;
      d.takeDamage(dmg);
      hit++;
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.position.x - px, dz = e.position.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const dot = (dx * fx + dz * fz) / Math.max(dist, 0.001);
      if (dot < -0.2) continue;
      e.takeDamage(dmg);
      hit++;
    }

    if (hit > 0) { this._showDamageNumber(dmg); this._showHint(`Hit! ${dmg} damage.`, '#8adf8a'); }
    else this._showHint('Swing!', '#b89a6a');
  }

  enemyHitPlayer(amount) {
    if (this.player.isInvulnerable) { this._showHint('Dodged!', '#6ab8ff'); return { damage: 0, blocked: false }; }
    if (this.data.isBlocking) {
      const def = this.data.stats.defence || 0;
      const reduced = Math.max(1, Math.round(amount * this.blockDamageReduction) - Math.floor(def * 0.5));
      this.data.health = Math.max(0, this.data.health - reduced);
      this.data._emit();
      this._showHint(`Blocked! ${reduced} damage.`, '#6ab8ff');
      return { damage: reduced, blocked: true };
    }
    this.data.health = Math.max(0, this.data.health - amount);
    this.data._emit();
    this._showHint(`Hit! -${amount} HP`, '#e06060');
    return { damage: amount, blocked: false };
  }

  _showDamageNumber(dmg) {
    const el = document.createElement('div');
    el.textContent = '-' + dmg;
    Object.assign(el.style, {
      position: 'fixed', left: '50%', top: '40%', transform: 'translate(-50%, -50%)',
      color: '#ffcc44', fontFamily: 'Georgia, serif', fontSize: '22px', fontWeight: 'bold',
      textShadow: '0 0 6px #000, 0 0 12px #ff8800', pointerEvents: 'none', zIndex: '1500',
      opacity: '1', transition: 'opacity 0.6s ease-out, transform 0.6s ease-out',
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '0'; el.style.transform = 'translate(-50%, -90%)'; });
    setTimeout(() => el.remove(), 700);
  }

  _showHint(text, color) {
    this._hintText = text; this._hintTimer = 1.2;
    if (!this.hintEl) {
      this.hintEl = document.createElement('div');
      Object.assign(this.hintEl.style, {
        position: 'fixed', left: '50%', bottom: '120px', transform: 'translateX(-50%)',
        padding: '6px 14px', background: 'rgba(0,0,0,0.75)', border: '1px solid #B88A38',
        borderRadius: '6px', color: '#e9c76a', fontFamily: 'Georgia, serif', fontSize: '13px',
        zIndex: '1051', pointerEvents: 'none', opacity: '0', transition: 'opacity 0.15s',
      });
      document.body.appendChild(this.hintEl);
    }
    this.hintEl.textContent = text;
    this.hintEl.style.color = color;
    this.hintEl.style.opacity = '1';
  }

  update(delta) {
    if (this._cooldown > 0) this._cooldown -= delta;
    if (this._hintTimer > 0) {
      this._hintTimer -= delta;
      if (this._hintTimer <= 0 && this.hintEl) this.hintEl.style.opacity = '0';
    }
    if (this.data.isBlocking) {
      this.data.stamina = Math.max(0, this.data.stamina - this.staminaPerBlockTick * delta);
      this.data.markCombat();
      if (this.data.stamina <= 0) { this.endBlock(); this._showHint('Guard broken!', '#e06060'); }
    }
    if (this._pendingHit) {
      this._pendingHit.delay -= delta;
      if (this._pendingHit.delay <= 0) {
        const { dmg, range } = this._pendingHit;
        this._pendingHit = null;
        this._resolveHit(dmg, range);
      }
    }
  }
}