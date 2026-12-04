/* Configurable action mappings (saved in localStorage) + per-tick input snapshots with press edges. */
(function () {
  const B = window.BTK;
  B.DEFAULT_KEYS = { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], crouch: ['KeyS'], atk: ['KeyJ'], high: ['KeyK'], low: ['KeyL'], block: ['Space'], sp1: ['KeyU'], sp2: ['KeyI'], feed: ['KeyF'], evolve: ['KeyE'], sprint: ['ShiftLeft', 'ShiftRight'], pause: ['Escape'] };
  B.ACTION_LABEL = { left: 'MOVE LEFT', right: 'MOVE RIGHT', jump: 'JUMP / LEAP', crouch: 'CROUCH', atk: 'REGULAR ATTACK', high: 'HIGH ATTACK', low: 'LOW ATTACK', block: 'BLOCK', sp1: 'SPECIAL 1', sp2: 'SPECIAL 2', feed: 'FEED', evolve: 'EVOLVE', sprint: 'SPRINT (HUNT)', pause: 'PAUSE' };
  const Input = B.Input = {
    keys: JSON.parse(JSON.stringify(B.DEFAULT_KEYS)), down: new Set(), edge: new Set(), menuQ: [], rebind: null,
    load() { try { const k = JSON.parse(localStorage.getItem('btk.keys')); if (k) Object.keys(k).forEach(a => { if (this.keys[a] && Array.isArray(k[a])) this.keys[a] = k[a]; }); } catch (e) {} },
    save() { try { localStorage.setItem('btk.keys', JSON.stringify(this.keys)); } catch (e) {} },
    reset() { this.keys = JSON.parse(JSON.stringify(B.DEFAULT_KEYS)); this.save(); },
    label(a) { return (this.keys[a] || []).map(c => c.replace('Key', '').replace('Arrow', '').replace('Escape', 'ESC').replace('Space', 'SPACE').replace('Digit', '')).join('/'); },
    attach(win) {
      win.addEventListener('keydown', e => {
        if (this.rebind) { e.preventDefault(); if (!e.repeat) { if (e.code !== 'Escape') { Object.keys(this.keys).forEach(a => { this.keys[a] = this.keys[a].filter(c => c !== e.code); if (!this.keys[a].length) this.keys[a] = B.DEFAULT_KEYS[a].filter(c => c !== e.code); }); this.keys[this.rebind] = [e.code]; this.save(); } this.rebind = null; } return; }
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        if (!e.repeat) { this.down.add(e.code); this.edge.add(e.code); this.menuQ.push(e.code); }
      });
      win.addEventListener('keyup', e => this.down.delete(e.code));
      win.addEventListener('blur', () => this.down.clear());
    },
    held(a) { return (this.keys[a] || []).some(c => this.down.has(c)); },
    /** one snapshot per simulation tick: held state plus actions pressed since the last tick */
    poll() {
      const i = B.emptyInput();
      B.ACTIONS.forEach(a => { i[a] = this.held(a); i.pressed[a] = (this.keys[a] || []).some(c => this.edge.has(c)); });
      i.pause = (this.keys.pause || []).some(c => this.edge.has(c));
      this.edge.clear(); return i;
    },
    /** menu navigation: returns 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | null for each queued key */
    menu() {
      const c = this.menuQ.shift(); if (!c) return null;
      if (['KeyW', 'ArrowUp'].includes(c)) return 'up'; if (['KeyS', 'ArrowDown'].includes(c)) return 'down';
      if (['KeyA', 'ArrowLeft'].includes(c)) return 'left'; if (['KeyD', 'ArrowRight'].includes(c)) return 'right';
      if (['Enter', 'NumpadEnter', 'Space', 'KeyJ'].includes(c)) return 'ok'; if (c === 'Escape' || c === 'Backspace') return 'back';
      if (c === 'KeyR') return 'rematch'; return null;
    }
  };
})();
