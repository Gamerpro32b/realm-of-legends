import { SFX_FILES, ZONE_MUSIC, MUSIC_DEFAULT_VOLUME, SFX_DEFAULT_VOLUME } from '../data/audioData.js';

export class AudioManager {
  constructor(game) {
    this.game = game;
    this.musicVol = parseFloat(localStorage.getItem('rol_music_vol') ?? MUSIC_DEFAULT_VOLUME);
    this.sfxVol   = parseFloat(localStorage.getItem('rol_sfx_vol')   ?? SFX_DEFAULT_VOLUME);
    this.muted    = localStorage.getItem('rol_muted') === '1';

    this._music = null;
    this._currentZoneMusic = null;
    this._zoneTimer = 0;
    this._started = false;

    this._buildSettingsButton();
    this._buildSettingsPanel();
  }

  _buildSettingsButton() {
    this.btn = document.createElement('button');
    this.btn.textContent = '🔊';
    Object.assign(this.btn.style, {
      position: 'fixed', top: '170px', right: '10px',
      width: '40px', height: '40px', borderRadius: '50%',
      background: 'rgba(0,0,0,0.6)', color: '#e9c76a',
      border: '2px solid #B88A38', fontSize: '18px', lineHeight: '34px',
      textAlign: 'center', cursor: 'pointer', zIndex: '1060',
      touchAction: 'manipulation',
    });
    this.btn.addEventListener('click', () => this._togglePanel());
    document.body.appendChild(this.btn);
  }

  _buildSettingsPanel() {
    this.panel = document.createElement('div');
    Object.assign(this.panel.style, {
      position: 'fixed', top: '220px', right: '10px',
      width: '230px', padding: '12px 14px',
      background: 'linear-gradient(180deg, #1f1a14, #0e0b08)',
      border: '2px solid #70402B', borderRadius: '8px',
      color: '#e9c76a', fontFamily: 'Georgia, serif', fontSize: '12px',
      zIndex: '1061', display: 'none',
    });

    const mkSlider = (label, val, onInput) => {
      const wrap = document.createElement('div');
      wrap.style.marginBottom = '10px';
      const l = document.createElement('div');
      l.textContent = label;
      l.style.marginBottom = '4px';
      const s = document.createElement('input');
      s.type = 'range'; s.min = '0'; s.max = '100'; s.value = String(val * 100);
      s.style.width = '100%';
      s.addEventListener('input', () => onInput(s.value / 100));
      wrap.appendChild(l); wrap.appendChild(s);
      return wrap;
    };

    this.panel.appendChild(mkSlider('Music Volume', this.musicVol, (v) => {
      this.musicVol = v;
      localStorage.setItem('rol_music_vol', String(v));
      if (this._music) this._music.volume = v;
    }));
    this.panel.appendChild(mkSlider('SFX Volume', this.sfxVol, (v) => {
      this.sfxVol = v;
      localStorage.setItem('rol_sfx_vol', String(v));
    }));

    this.muteBtn = document.createElement('button');
    this.muteBtn.textContent = this.muted ? '🔇 Unmute' : '🔊 Mute All';
    Object.assign(this.muteBtn.style, {
      width: '100%', padding: '8px', marginTop: '6px',
      background: '#263D32', color: '#e9c76a',
      border: '2px solid #B88A38', borderRadius: '6px',
      fontFamily: 'Georgia, serif', fontSize: '12px', cursor: 'pointer',
      touchAction: 'manipulation',
    });
    this.muteBtn.addEventListener('click', () => {
      this.muted = !this.muted;
      localStorage.setItem('rol_muted', this.muted ? '1' : '0');
      this.muteBtn.textContent = this.muted ? '🔇 Unmute' : '🔊 Mute All';
      if (this._music) this._music.muted = this.muted;
    });
    this.panel.appendChild(this.muteBtn);

    document.body.appendChild(this.panel);
  }

  _togglePanel() {
    this.panel.style.display = this.panel.style.display === 'none' ? 'block' : 'none';
  }

  _playMusic(url) {
    if (this._currentZoneMusic === url) return;
    if (this._music) {
      const old = this._music;
      const fade = setInterval(() => {
        old.volume = Math.max(0, old.volume - 0.05);
        if (old.volume <= 0.01) { clearInterval(fade); old.pause(); }
      }, 60);
    }
    this._currentZoneMusic = url;
    if (!url) { this._music = null; return; }
    const m = new Audio(url);
    m.loop = true;
    m.volume = 0;
    m.muted = this.muted;
    m.play().catch((err) => { console.warn('[AudioManager] play blocked:', err); });
    const fade = setInterval(() => {
      m.volume = Math.min(this.musicVol, m.volume + 0.05);
      if (m.volume >= this.musicVol - 0.01) clearInterval(fade);
    }, 100);
    this._music = m;
  }

  playSfx(name) {
    if (this.muted) return;
    const url = SFX_FILES[name];
    if (!url) return;
    const a = new Audio(url);
    a.volume = this.sfxVol;
    a.play().catch(() => {});
  }

  updateZone(zoneId) {
    const track = ZONE_MUSIC[zoneId] ?? null;
    this._playMusic(track);
  }

  /** Call once after game loads — starts music for the starting zone */
  startForZone(zoneId) {
    this._started = true;
    this.updateZone(zoneId);
  }

  update(delta) {
    if (!this._started) return;
    this._zoneTimer += delta;
    if (this._zoneTimer >= 1) {
      this._zoneTimer = 0;
      const z = this.game.systems.find(s => s.constructor && s.constructor.name === 'ZoneSystem');
      if (z && z.zoneId) this.updateZone(z.zoneId);
    }
  }
}