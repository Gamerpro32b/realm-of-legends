export class DodgeButton {
  constructor(playerSystem) {
    this.player = playerSystem;
    this._build();
    this._bindKeyboard();
  }

  _build() {
    this.btn = document.createElement('button');
    this.btn.id = 'dodge-button';
    this.btn.textContent = '💨';
    Object.assign(this.btn.style, {
      position: 'fixed',
      right: '100px',
      bottom: '100px',
      width: '56px',
      height: '56px',
      borderRadius: '50%',
      background: 'radial-gradient(circle at 30% 30%, #d9a44a, #8a6a2a)',
      border: '3px solid #ffe4b5',
      color: '#fff',
      fontSize: '22px',
      lineHeight: '50px',
      textAlign: 'center',
      cursor: 'pointer',
      zIndex: '1050',
      boxShadow: '0 0 12px rgba(0,0,0,0.6)',
      touchAction: 'manipulation',
    });
    this.btn.addEventListener('click', () => this.tryDodge());
    document.body.appendChild(this.btn);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.tryDodge();
      }
    });
  }

  tryDodge() {
    if (!this.player) return;
    const ok = this.player.startDodge();
    if (!ok) {
      // Optional: small visual shake of button to show failure
      this.btn.style.filter = 'brightness(0.6)';
      setTimeout(() => { this.btn.style.filter = ''; }, 200);
    }
  }
}