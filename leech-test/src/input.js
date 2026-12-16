/* Configurable action mappings + per-tick input snapshots with press edges.
   - Bindings are stored by physical key (KeyboardEvent.code), in their own storage key (btk.keys): a new game or a campaign reset never touches them.
   - Every action always has at least one key. Two actions never share a key (a conflict is resolved by an explicit swap or cancelled).
   - Rebinding is a small state machine (Input.cap) that can always be left: Escape cancels, a click cancels, losing focus cancels, leaving the screen cancels.
   - Focus loss, tab switches and screen changes clear held keys, pending press edges, queued menu keys and any key capture. */
(function () {
  const B = window.BTK, STORE = 'btk.keys';
  B.DEFAULT_KEYS = { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], crouch: ['KeyS'], atk: ['KeyJ'], high: ['KeyK'], low: ['KeyL'], block: ['Space'], sp1: ['KeyU'], sp2: ['KeyI'], feed: ['KeyF'], evolve: ['KeyE'], sprint: ['ShiftLeft', 'ShiftRight'], pause: ['Escape'] };
  B.ACTION_LABEL = { left: 'MOVE LEFT', right: 'MOVE RIGHT', jump: 'JUMP / LEAP', crouch: 'CROUCH', atk: 'REGULAR ATTACK', high: 'HIGH ATTACK', low: 'LOW ATTACK', block: 'DRONE PULSE / HUNT BLOCK', sp1: 'SPECIAL 1', sp2: 'SPECIAL 2', feed: 'FEED (TRAINING)', evolve: 'INTERACT / EXTRACT', sprint: 'SPRINT (HUNT)', pause: 'PAUSE' };
  /** keys that can never be bound to a gameplay action: they are how menus, rebinding and the browser are left (so a bad binding can never lock the player out) */
  const RESERVED = ['Escape', 'Enter', 'NumpadEnter', 'Backspace', 'Tab', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu'];
  const MENU_FIXED = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyJ: 'ok', Escape: 'back', Backspace: 'back', KeyR: 'rematch' };
  const clone = o => JSON.parse(JSON.stringify(o));
  const NAMES = { ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'CTRL', AltLeft: 'ALT', AltRight: 'ALT', Space: 'SPACE', Escape: 'ESC', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Enter: 'ENTER', Tab: 'TAB', CapsLock: 'CAPS' };
  const Input = B.Input = {
    keys: clone(B.DEFAULT_KEYS), down: new Set(), edge: new Set(), menuQ: [], touchDown: new Set(), touchEdge: new Set(), cap: null, layout: null,
    get rebind() { return this.cap ? this.cap.action : null; },        // kept for older callers: the action being captured
    /** read bindings from storage: anything malformed, duplicated or missing falls back to the defaults, so every action is always bound */
    load() { let raw = null; try { raw = JSON.parse(localStorage.getItem(STORE)); } catch (e) {} const k = raw && raw.keys ? raw.keys : raw; this.keys = this.normalize(k && typeof k === 'object' ? k : {}); },
    save() { try { localStorage.setItem(STORE, JSON.stringify({ v: 2, keys: this.keys })); } catch (e) {} },
    reset() { this.keys = clone(B.DEFAULT_KEYS); this.cap = null; this.save(); },
    isDefault() { return Object.keys(B.DEFAULT_KEYS).every(a => (this.keys[a] || []).join() === B.DEFAULT_KEYS[a].join()); },
    /** one key per action at least, no key used twice, reserved keys never accepted */
    normalize(src) {
      const out = {}, used = new Set(), acts = Object.keys(B.DEFAULT_KEYS);
      acts.forEach(a => { const list = Array.isArray(src[a]) ? src[a].filter(c => typeof c === 'string' && c && !RESERVED.includes(c) || (a === 'pause' && c === 'Escape')) : []; out[a] = []; list.forEach(c => { if (!used.has(c)) { used.add(c); out[a].push(c); } }); });
      acts.forEach(a => { if (out[a].length) return; B.DEFAULT_KEYS[a].forEach(c => { if (!used.has(c)) { used.add(c); out[a].push(c); } }); });
      const pool = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').map(c => 'Key' + c);
      acts.forEach(a => { if (!out[a].length) { const c = pool.find(x => !used.has(x)); used.add(c); out[a].push(c); } });
      return out;
    },
    users(code, except) { return Object.keys(this.keys).filter(a => a !== except && this.keys[a].includes(code)); },
    /** readable name of a physical key; uses the real keyboard layout when the browser can tell it (AZERTY, QWERTZ, Dvorak ...) */
    pretty(code) { if (this.layout && /^(Key|Digit|Bracket|Semicolon|Quote|Comma|Period|Slash|Minus|Equal|Backquote|Backslash)/.test(code)) { const ch = this.layout.get(code); if (ch) return ch.toUpperCase(); } return NAMES[code] || code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'NUM').toUpperCase(); },
    label(a) { const seen = []; (this.keys[a] || []).forEach(c => { const p = this.pretty(c); if (!seen.includes(p)) seen.push(p); }); return seen.join('/'); },
    // ------------------------------------------------------------------ rebinding (all of it is reachable only through these calls, and every path ends)
    beginCapture(action) { if (!this.keys[action]) return; this.clearEdges(); this.cap = { action, stage: 'wait', code: null, other: null, msg: '' }; },
    cancelCapture() { if (this.cap) { this.cap = null; this.clearEdges(); } },
    /** a key was pressed while capturing */
    capKey(code) {
      const c = this.cap; if (!c) return;
      if (code === 'Escape') return this.cancelCapture();
      if (c.stage === 'conflict' && (code === 'Enter' || code === 'NumpadEnter')) return this.resolveSwap();
      if (RESERVED.includes(code)) { c.stage = 'wait'; c.msg = 'THAT KEY IS RESERVED'; return; }
      if (this.keys[c.action].length === 1 && this.keys[c.action][0] === code) return this.cancelCapture();    // same key again: nothing to change
      const other = this.users(code, c.action)[0];
      if (other) { c.stage = 'conflict'; c.code = code; c.other = other; c.msg = ''; return; }
      this.keys[c.action] = [code]; this.save(); this.cap = null; this.clearEdges();
    },
    /** the captured key belongs to another action: that action receives this action's old key(s), so both stay bound */
    resolveSwap() {
      const c = this.cap; if (!c || c.stage !== 'conflict') return; const a = c.action, o = c.other, mine = this.keys[a].slice(), rest = this.keys[o].filter(k => k !== c.code);
      this.keys[a] = [c.code]; this.keys[o] = rest.length ? rest : mine; this.keys = this.normalize(this.keys); this.save(); this.cap = null; this.clearEdges();
    },
    // ------------------------------------------------------------------ clearing stale input
    clearEdges() { this.edge.clear(); this.menuQ.length = 0; },
    /** focus loss / tab switch / anything that can swallow a key-up: nothing may stay held, pending or half-captured */
    clearAll() { this.down.clear(); this.touchDown.clear(); this.touchEdge.clear(); this.clearEdges(); this.cap = null; },
    /** a screen change: pending presses must not leak into the next screen (held keys are kept: the key really is still down) */
    transition(from, to) { this.clearEdges(); if (from === 'controls' && to !== 'controls') this.cap = null; },
    attach(win) {
      win.addEventListener('keydown', e => {
        if (this.cap) { e.preventDefault(); if (!e.repeat) this.capKey(e.code); return; }
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        if (!e.repeat) { this.down.add(e.code); this.edge.add(e.code); this.menuQ.push(e.code); }
      });
      win.addEventListener('keyup', e => this.down.delete(e.code));
      win.addEventListener('blur', () => this.clearAll());
      if (win.document) win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) this.clearAll(); });
      try { const kb = win.navigator && win.navigator.keyboard; if (kb && kb.getLayoutMap) { const get = () => kb.getLayoutMap().then(m => { this.layout = m; }).catch(() => {}); get(); if (kb.addEventListener) kb.addEventListener('layoutchange', get); } } catch (e) {}
    },
    held(a) { return this.touchDown.has(a) || (this.keys[a] || []).some(c => this.down.has(c)); },
    /** one snapshot per simulation tick: held state plus actions pressed since the last tick */
    poll() {
      const i = B.emptyInput();
      B.ACTIONS.forEach(a => { i[a] = this.held(a); i.pressed[a] = this.touchEdge.has(a) || (this.keys[a] || []).some(c => this.edge.has(c)); });
      i.pause = this.touchEdge.has('pause') || (this.keys.pause || []).some(c => this.edge.has(c));
      this.edge.clear(); this.touchEdge.clear(); return i;
    },
    /** menu navigation: returns 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'rematch' | null for each queued key. The fixed keys always work (arrows, Enter, Esc, Backspace),
        and the keys currently bound to move / jump / crouch / attack / pause work as well, so menus follow the player's own layout. */
    menu() {
      const c = this.menuQ.shift(); if (!c) return null; if (MENU_FIXED[c]) return MENU_FIXED[c];
      const K = this.keys, map = [['left', 'left'], ['right', 'right'], ['jump', 'up'], ['crouch', 'down'], ['atk', 'ok'], ['pause', 'back']];
      for (const [a, r] of map) if ((K[a] || []).includes(c)) return r; return null;
    }
  };
  Input.RESERVED = RESERVED;
})();
