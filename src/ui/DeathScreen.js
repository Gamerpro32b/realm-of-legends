export class DeathScreen {
  constructor(game, playerData, onRespawn) {
    this.game = game;
    this.data = playerData;
    this.onRespawn = onRespawn;
    this._active = false;
    this._build();
  }

  _build() {
    this.root = document.createElement('div');
    Object.assign(this.root.style, {
      position: 'fixed', inset: '0', zIndex: '3000', display: 'none',
      background: 'radial-gradient(circle at center, rgba(60,10,10,0.85), rgba(0,0,0,0.98))',
      color: '#f2e6c8', fontFamily: 'Georgia, serif',
      flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      userSelect: 'none',
    });

    const title = document.createElement('div');
    title.textContent = 'YOU HAVE FALLEN';
    Object.assign(title.style, {
      fontSize: '40px', color: '#c0392b', letterSpacing: '6px',
      fontWeight: 'bold', textShadow: '0 0 24px #ff0000',
    });

    const sub = document.createElement('div');
    sub.textContent = 'The spirits are not finished with you yet.';
    Object.assign(sub.style, {
      fontSize: '14px', color: '#b89a6a', marginTop: '16px', fontStyle: 'italic',
    });

    this.btn = document.createElement('button');
    this.btn.textContent = '⚡ RETURN TO ALTAR';
    Object.assign(this.btn.style, {
      marginTop: '40px', padding: '14px 32px',
      background: 'linear-gradient(180deg, #70402B, #3a2b1c)',
      border: '3px solid #B88A38', borderRadius: '8px',
      color: '#e9c76a', fontFamily: 'Georgia, serif', fontSize: '16px',
      letterSpacing: '2px', cursor: 'pointer', touchAction: 'manipulation',
      boxShadow: '0 0 20px rgba(184,138,56,0.6)',
    });
    this.btn.addEventListener('click', () => this._respawn());

    this.root.appendChild(title);
    this.root.appendChild(sub);
    this.root.appendChild(this.btn);
    document.body.appendChild(this.root);
  }

  show() {
    if (this._active) return;
    this._active = true;
    this.root.style.display = 'flex';
  }

  hide() {
    this._active = false;
    this.root.style.display = 'none';
  }

  _respawn() {
    if (!this._active) return;
    this._active = false;
    this.root.style.display = 'none';
    if (this.onRespawn) this.onRespawn();
  }
}