import * as THREE from 'three';
import { TREASURE_SPAWNS } from '../data/riverlandsLayout.js';
import { getLootItem } from '../data/lootItems.js';

const CHEST_REWARDS = [
  { gold: 250, itemId: 'loot_panther_fang' },
  { gold: 300, itemId: 'loot_ancient_twig' },
  { gold: 180, itemId: 'loot_scorpion_venom_sac' },
];

export class TreasureChests {
  constructor(game, terrainSystem, playerData) {
    this.game = game;
    this.terrain = terrainSystem;
    this.playerData = playerData;

    this._player = null;
    this._nearIndex = -1;
    this._btn = this._buildButton();
    this._chests = TREASURE_SPAWNS.map((p, i) => ({
      index: i,
      x: p.x,
      y: terrainSystem.heightAt(p.x, p.z) + (p.yOffset ?? -3.4),
      z: p.z,
      opened: !!this._isOpened(i),
    }));
  }

  _isOpened(i) {
    if (!this.playerData.openedChests) this.playerData.openedChests = {};
    return !!this.playerData.openedChests[i];
  }

  _markOpened(i) {
    if (!this.playerData.openedChests) this.playerData.openedChests = {};
    this.playerData.openedChests[i] = true;
  }

  _buildButton() {
    const btn = document.createElement('button');
    btn.id = 'chest-open-button';
    btn.textContent = 'OPEN';
    Object.assign(btn.style, {
      position: 'fixed', right: '20px', bottom: '320px',
      padding: '10px 16px', borderRadius: '8px',
      background: 'linear-gradient(180deg,#B88A38,#70402B)',
      border: '2px solid #ffe4b5', color: '#fff',
      fontFamily: 'Georgia, serif', fontSize: '13px', fontWeight: 'bold',
      zIndex: '1060', display: 'none', cursor: 'pointer',
      boxShadow: '0 0 12px rgba(0,0,0,0.7)',
    });
    btn.addEventListener('click', () => this._openNear());
    document.body.appendChild(btn);
    return btn;
  }

  _openNear() {
    if (this._nearIndex < 0) return;
    const chest = this._chests[this._nearIndex];
    if (!chest || chest.opened) return;
    chest.opened = true;
    this._markOpened(chest.index);

    const reward = CHEST_REWARDS[chest.index % CHEST_REWARDS.length];
    this.playerData.gold += reward.gold;
    if (reward.itemId) this.playerData.inventory.push(reward.itemId);
    this.playerData._emit();

    if (window.__combat && window.__combat._showHint) {
      const item = getLootItem(reward.itemId);
      window.__combat._showHint(`Chest opened: +${reward.gold} G` + (item ? ` · ${item.name}` : ''), '#e9c76a');
    }
    this._btn.style.display = 'none';
  }

  update() {
    if (!this.playerData) return;
    if (!this._player) {
      this._player = this.game.systems.find(s => s.__isPlayerSystem === true);
    }
    const p = this._player ? this._player.position : null;
    if (!p || !this._player._isDiving) {
      this._btn.style.display = 'none';
      this._nearIndex = -1;
      return;
    }

    let best = -1, bestD2 = 3.2 * 3.2;
    for (const c of this._chests) {
      if (c.opened) continue;
      const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = c.index; }
    }
    this._nearIndex = best;
    this._btn.style.display = (best >= 0) ? 'block' : 'none';
  }
}