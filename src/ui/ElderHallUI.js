import { VILLAGE_RECORDS, DEMO_QUESTS } from '../data/elderHallData.js';

/**
 * ElderHallUI — landscape fullscreen Elder Hall interface.
 * 3 tabs: Records / Quest Board / Talk to Elder.
 */
export class ElderHallUI {
  constructor(game, playerData) {
    this.game = game;
    this.data = playerData;
    this.open = false;
    this.tab = 'records';
    this.selectedRecordId = null;
    this.selectedQuestId = null;
    this._build();
  }

  _build() {
    this.root = document.createElement('div');
    this.root.id = 'elderhall-root';
    Object.assign(this.root.style, {
      position: 'fixed', inset: '0', zIndex: '2000', display: 'none',
      background: 'linear-gradient(180deg, rgba(23,24,23,0.97) 0%, rgba(10,10,9,0.99) 100%)',
      color: '#f2e6c8', fontFamily: 'Georgia, serif',
      overflow: 'hidden', userSelect: 'none', flexDirection: 'column',
    });

    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '6px 14px', borderBottom: '2px solid #70402B',
      background: 'linear-gradient(180deg, #1f1a14 0%, #14110d 100%)',
      flexShrink: '0',
    });

    const title = document.createElement('div');
    title.textContent = 'ELDER HALL';
    Object.assign(title.style, { color: '#B88A38', fontSize: '14px', letterSpacing: '2px', fontWeight: 'bold' });

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    Object.assign(closeBtn.style, {
      background: '#1f1a14', color: '#e9c76a', border: '2px solid #B88A38',
      borderRadius: '6px', width: '36px', height: '36px', fontSize: '16px',
      cursor: 'pointer', touchAction: 'manipulation',
    });
    closeBtn.addEventListener('click', () => this.close());

    header.appendChild(title);
    header.appendChild(closeBtn);

    const tabs = document.createElement('div');
    Object.assign(tabs.style, { display: 'flex', gap: '6px', padding: '6px 14px', background: '#0e0b08', flexShrink: '0' });
    this.tabBtns = {};
    for (const t of [
      { id: 'records', label: 'VILLAGE RECORDS' },
      { id: 'quests',  label: 'QUEST BOARD' },
      { id: 'elder',   label: 'TALK TO ELDER' },
    ]) {
      const b = document.createElement('button');
      b.textContent = t.label;
      Object.assign(b.style, {
        flex: '1', padding: '6px 4px', background: '#171817', color: '#B88A38',
        border: '2px solid #70402B', borderRadius: '4px',
        fontFamily: 'Georgia, serif', fontSize: '11px', letterSpacing: '1px',
        cursor: 'pointer', touchAction: 'manipulation',
      });
      b.addEventListener('click', () => { this.tab = t.id; this._refresh(); });
      tabs.appendChild(b);
      this.tabBtns[t.id] = b;
    }

    this.body = document.createElement('div');
    Object.assign(this.body.style, {
      flex: '1', overflowY: 'auto', minHeight: '0', padding: '10px 14px',
    });

    this.root.appendChild(header);
    this.root.appendChild(tabs);
    this.root.appendChild(this.body);
    document.body.appendChild(this.root);

    this.data.onChange(() => { if (this.open) this._refresh(); });
  }

  show() {
    this.open = true;
    this.tab = 'records';
    this.root.style.display = 'flex';
    this._refresh();
  }

  close() {
    this.open = false;
    this.root.style.display = 'none';
  }

  _refresh() {
    for (const [id, btn] of Object.entries(this.tabBtns)) {
      const active = id === this.tab;
      btn.style.background = active ? '#70402B' : '#171817';
      btn.style.color = active ? '#f2e6c8' : '#B88A38';
    }
    this.body.innerHTML = '';
    if (this.tab === 'records') this._renderRecords();
    if (this.tab === 'quests')  this._renderQuests();
    if (this.tab === 'elder')   this._renderElder();
  }

  _renderRecords() {
    const wrap = document.createElement('div');
    Object.assign(wrap.style, { display: 'flex', gap: '12px', height: '100%' });

    const list = document.createElement('div');
    Object.assign(list.style, {
      flex: '0 0 34%', display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto',
    });

    for (const r of VILLAGE_RECORDS) {
      const sel = r.id === this.selectedRecordId;
      const btn = document.createElement('button');
      btn.textContent = r.title;
      Object.assign(btn.style, {
        padding: '8px 10px', textAlign: 'left', background: sel ? '#3a2b1c' : '#171817',
        color: sel ? '#f2e6c8' : '#e9c76a', border: sel ? '2px solid #ffcc44' : '2px solid #3a2b1c',
        borderRadius: '6px', fontFamily: 'Georgia, serif', fontSize: '12px',
        cursor: 'pointer', touchAction: 'manipulation',
      });
      btn.addEventListener('click', () => {
        this.selectedRecordId = r.id;
        this._refresh();
      });
      list.appendChild(btn);
    }

    const detail = document.createElement('div');
    Object.assign(detail.style, {
      flex: '1', background: '#171817', border: '2px solid #70402B',
      borderRadius: '8px', padding: '14px', fontSize: '13px', lineHeight: '1.6',
    });
    if (this.selectedRecordId) {
      const r = VILLAGE_RECORDS.find(x => x.id === this.selectedRecordId);
      detail.innerHTML =
        `<div style="color:#e9c76a;font-size:15px;font-weight:bold;margin-bottom:8px;">${r.title}</div>` +
        `<div>${r.body}</div>`;
    } else {
      detail.innerHTML = `<div style="color:#b89a6a;">Select a record on the left to read it.</div>`;
    }

    wrap.appendChild(list);
    wrap.appendChild(detail);
    this.body.appendChild(wrap);
  }

  _renderQuests() {
    const list = document.createElement('div');
    Object.assign(list.style, { display: 'flex', flexDirection: 'column', gap: '8px' });

    for (const q of DEMO_QUESTS) {
      const st = this.data.questStatus(q.id);
      const card = document.createElement('div');
      Object.assign(card.style, {
        background: '#171817', border: '2px solid #70402B', borderRadius: '8px',
        padding: '12px 14px', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', gap: '12px',
      });

      const left = document.createElement('div');
      left.innerHTML =
        `<div style="color:#e9c76a;font-size:14px;font-weight:bold;">${q.title}</div>` +
        `<div style="color:#b89a6a;font-size:11px;margin-top:2px;">${q.description}</div>` +
        `<div style="color:#8adf8a;font-size:11px;margin-top:4px;">Reward: ${q.rewards.gold || 0} G, ${q.rewards.xp || 0} XP</div>` +
        `<div style="color:#b89a6a;font-size:11px;margin-top:2px;">Status: <span style="color:#e9c76a;">${st.toUpperCase()}</span></div>`;

      const right = document.createElement('div');

      if (st === 'available') {
        const btn = document.createElement('button');
        btn.textContent = 'ACCEPT';
        Object.assign(btn.style, {
          padding: '10px 16px', background: '#263D32', color: '#e9c76a',
          border: '2px solid #B88A38', borderRadius: '6px',
          fontFamily: 'Georgia, serif', fontSize: '13px', letterSpacing: '1px',
          cursor: 'pointer', touchAction: 'manipulation',
        });
        btn.addEventListener('click', () => {
          const res = this.data.acceptQuest(q);
          if (!res.ok) alert(res.reason);
          this._refresh();
        });
        right.appendChild(btn);
      } else if (st === 'active') {
        const btn = document.createElement('button');
        btn.textContent = 'TURN IN';
        Object.assign(btn.style, {
          padding: '10px 16px', background: '#713D32', color: '#e9c76a',
          border: '2px solid #B88A38', borderRadius: '6px',
          fontFamily: 'Georgia, serif', fontSize: '13px', letterSpacing: '1px',
          cursor: 'pointer', touchAction: 'manipulation',
        });
        btn.addEventListener('click', () => {
          const res = this.data.completeQuest(q);
          if (!res.ok) alert(res.reason);
          this._refresh();
        });
        right.appendChild(btn);
      } else {
        const done = document.createElement('div');
        done.textContent = '✓ DONE';
        Object.assign(done.style, { color: '#8adf8a', fontFamily: 'Georgia, serif', fontSize: '12px', letterSpacing: '1px' });
        right.appendChild(done);
      }

      card.appendChild(left);
      card.appendChild(right);
      list.appendChild(card);
    }

    this.body.appendChild(list);
  }

  _renderElder() {
    const box = document.createElement('div');
    Object.assign(box.style, {
      background: '#171817', border: '2px solid #70402B',
      borderRadius: '8px', padding: '18px', fontSize: '14px', lineHeight: '1.7',
    });
    box.innerHTML =
      `<div style="color:#e9c76a;font-size:15px;font-weight:bold;margin-bottom:8px;">Elder Ade</div>` +
      `<div>“Welcome to the Elder Hall, traveller. This is where the village remembers itself.</div>` +
      `<div style="margin-top:8px;">Read the Records. Take a task if you are ready. The old roads are not safe anymore.”</div>` +
      `<div style="margin-top:14px;color:#b89a6a;font-size:12px;">Reputation: <span style="color:#e9c76a;">${this.data.reputation}</span> • Level: <span style="color:#e9c76a;">${this.data.level}</span></div>`;
    this.body.appendChild(box);
  }

  update() {}
}