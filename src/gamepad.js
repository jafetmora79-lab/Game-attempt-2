/* Game controller (Gamepad API). The whole game can be played with it.
   - FIGHT and DRONE feed the same Input actions the keyboard and touch controls feed, so no rule knows a controller exists. Their buttons can be re-bound on the CONTROLS screen.
   - MENUS get the fixed menu keys. The LABORATORY (and every other mouse screen) gets a selector that jumps between the real buttons and stations and "clicks" them,
     so hover glows, tool-tips, tutorial gating and modals behave exactly as they do with a mouse.
   - The pad family (PlayStation / Xbox / Nintendo / other) is read from its id: button icons and names follow it. */
(function () {
  const B = window.BTK, In = B.Input, R = B.Render, A = B.Audio, W = 480, H = 270;
  if (!(window.navigator && navigator.getGamepads) || !B.Game) return;
  const G = B.Game.prototype, L = B.Lab;
  // ------------------------------------------------------------------ families and names
  const family = id => /054c|dualsense|dualshock|playstation|^wireless controller/i.test(id) ? 'ps' : /057e|switch|pro controller|joy-?con/i.test(id) ? 'switch' : /045e|xbox|xinput/i.test(id) ? 'xbox' : 'generic';
  const FAMILY_NAME = { ps: 'PLAYSTATION CONTROLLER', xbox: 'XBOX CONTROLLER', switch: 'NINTENDO CONTROLLER', generic: 'GAMEPAD' };
  const NAMES = {
    ps: ['CROSS', 'CIRCLE', 'SQUARE', 'TRIANGLE', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3'],
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS'],
    switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'MINUS', 'PLUS', 'LS', 'RS']
  };
  NAMES.generic = NAMES.xbox;
  // ------------------------------------------------------------------ bindings
  const STORE = 'btk.pad';
  const FIGHT = [['atk', 'REGULAR ATTACK'], ['high', 'HIGH ATTACK'], ['low', 'LOW ATTACK'], ['sp1', 'SPECIAL 1'], ['sp2', 'SPECIAL 2']];
  const DRONE = [['work', 'WORK / EXTRACT'], ['pulse', 'PULSE'], ['lure', 'LURE'], ['cargo', 'CARGO BAY']];
  const DEFAULTS = { atk: 2, high: 3, low: 0, block: 5, sp1: 1, sp2: 4, work: 0, pulse: 2, lure: 3, cargo: 1, pause: 9 };
  const DRONE_ACTION = { work: 'evolve', pulse: 'block', lure: 'feed', cargo: 'sp2' };
  const PLAY = ['match', 'exped', 'hunt', 'training'];
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  let map = Object.assign({}, DEFAULTS);
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.map) Object.keys(DEFAULTS).forEach(k => { if (Number.isInteger(s.map[k]) && s.map[k] >= 0 && s.map[k] < 32) map[k] = s.map[k]; }); } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ v: 1, map })); } catch (e) {} };

  const mine = new Set();        // actions this controller is holding
  let was = {}, held = {}, padId = null, toast = null, focus = null, shown = null, ctx0 = '';
  const release = () => { mine.forEach(a => In.touchDown.delete(a)); mine.clear(); };
  const Pad = B.Pad = {
    connected: false, active: false, family: 'xbox', cap: null, page: false, psel: 0,
    get map() { return map; },
    get ok() { return this.family === 'switch' ? 1 : 0; },
    get back() { return this.family === 'switch' ? 0 : 1; },
    name(i) { return (NAMES[this.family] || NAMES.xbox)[i] || 'BTN ' + (i + 1); },
    reset() { map = Object.assign({}, DEFAULTS); save(); },
    /** give an action a button; whoever had it in the same group takes this action's old one */
    bind(a, i) {
      const group = (FIGHT.some(q => q[0] === a) ? FIGHT : DRONE.some(q => q[0] === a) ? DRONE : []).map(q => q[0]).concat('pause'), old = map[a];
      group.forEach(o => { if (o !== a && map[o] === i) map[o] = old; }); map[a] = i; save();
    },
    /** for on-screen hints: the keyboard wording, or the controller's */
    hint(keys, i) { return this.active ? '[' + this.name(i == null ? this.ok : i) + ']' : keys; }
  };

  // ------------------------------------------------------------------ button icons (pixel art, in the family's own symbols)
  const GLYPH = {
    cross: ['x...x', '.x.x.', '..x..', '.x.x.', 'x...x'], circle: ['.xxx.', 'x...x', 'x...x', 'x...x', '.xxx.'], square: ['xxxxx', 'x...x', 'x...x', 'x...x', 'xxxxx'], triangle: ['..x..', '..x..', '.x.x.', 'x...x', 'xxxxx'],
    A: ['.xxx.', 'x...x', 'xxxxx', 'x...x', 'x...x'], B: ['xxxx.', 'x...x', 'xxxx.', 'x...x', 'xxxx.'], X: ['x...x', '.x.x.', '..x..', '.x.x.', 'x...x'], Y: ['x...x', '.x.x.', '..x..', '..x..', '..x..']
  };
  const FACE = {
    ps: [['cross', '#7aa8ff'], ['circle', '#ff7a7a'], ['square', '#f09ad0'], ['triangle', '#6ee8b0']],
    xbox: [['A', '#7ee06a'], ['B', '#ff6a5a'], ['X', '#6aa8ff'], ['Y', '#f5c84a']],
    switch: [['B', '#e8e0d0'], ['A', '#e8e0d0'], ['Y', '#e8e0d0'], ['X', '#e8e0d0']]
  };
  FACE.generic = FACE.xbox;
  const disc = (c, cx, cy, r, col) => { c.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r - y * y)); c.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const pillW = i => (i < 4 ? 11 : i === 8 || i === 9 ? 13 : R.textW(Pad.name(i)) + 6);
  /** draw button i centred on (cx, cy). lit = it is the one being talked about */
  Pad.glyph = function (c, i, cx, cy, lit) {
    cx = Math.round(cx); cy = Math.round(cy);
    if (i < 4) {
      const [shape, col] = (FACE[this.family] || FACE.xbox)[i];
      disc(c, cx, cy, 5, lit ? '#fff0c0' : '#0e0708'); disc(c, cx, cy, 4, '#2a1e22'); c.fillStyle = col;
      GLYPH[shape].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] === 'x') c.fillRect(cx - 2 + x, cy - 2 + y, 1, 1); });
      return 11;
    }
    const w = pillW(i), x = cx - (w >> 1), y = cy - 5;
    c.fillStyle = lit ? '#fff0c0' : '#0e0708'; c.fillRect(x + 1, y, w - 2, 11); c.fillRect(x, y + 1, w, 9);
    c.fillStyle = '#3a2c30'; c.fillRect(x + 1, y + 1, w - 2, 9); c.fillStyle = '#6a5458'; c.fillRect(x + 2, y + 1, w - 4, 1);
    if (i === 9) { c.fillStyle = '#f0e8d0'; [-2, 0, 2].forEach(d => c.fillRect(cx - 3, cy + d, 7, 1)); }
    else if (i === 8) { c.fillStyle = '#f0e8d0'; c.fillRect(cx - 4, cy - 2, 4, 4); c.fillRect(cx + 1, cy - 1, 4, 4); }
    else R.text(c, this.name(i), cx, cy - 3, '#f0e8d0', { align: 'center', shadow: false });
    return w;
  };

  // ------------------------------------------------------------------ keyboard hints become controller names while a controller is in use
  const keyLabel = In.label;
  In.label = function (a) {
    const g = window.game; if (!Pad.active || (g && g.state === 'controls')) return keyLabel.call(this, a);
    const drone = g && (g.state === 'exped' || g.back === 'exped' && g.state === 'pause');
    const dir = { left: 'LEFT', right: 'RIGHT', jump: 'UP', crouch: 'DOWN' }[a]; if (dir) return dir;
    const k = drone ? Object.keys(DRONE_ACTION).find(n => DRONE_ACTION[n] === a) : a === 'evolve' ? 'work' : a === 'feed' ? 'lure' : a;
    return k && map[k] != null ? Pad.name(map[k]) : a === 'sprint' ? Pad.name(6) : keyLabel.call(this, a);
  };

  // ------------------------------------------------------------------ the selector for mouse screens
  const centre = r => [r.x + (r.w >> 1), r.y + (r.h >> 1)];
  const within = (p, r) => p[0] >= r.x && p[0] < r.x + r.w && p[1] >= r.y && p[1] < r.y + r.h;
  const EXIT = ['close', 'menu', 'skip'];
  Pad.targets = function (g) {
    if (g.state === 'mutate') return (B.Lineage.ui.btns || []).slice();
    if (g.state !== 'lab') return [];
    const ui = L.ui; if (ui.droneUp) return [];
    let list = (ui.btns || []).slice(ui.naming || ui.briefing || ui.splice ? ui.modalAt || 0 : 0);
    if (!ui.open && !ui.confirm && !ui.naming && !ui.splice && !ui.briefing && L.stations) { const S = L.stations(); Object.keys(S).forEach(k => list.push({ x: S[k].x, y: Math.max(27, S[k].y), w: S[k].w, h: S[k].y + S[k].h - Math.max(27, S[k].y), id: 'station:' + k, station: true })); }
    if (ui.gate && !ui.confirm && !ui.naming && !ui.splice && ui.open !== 'menu') { const only = list.filter(t => ui.gate.some(q => within(centre(t), q))); if (only.length) list = only.concat(list.filter(t => EXIT.includes(t.id) && !only.includes(t))); }
    return list;
  };
  const sameSpot = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w;
  const nearest = (list, p) => list.reduce((best, t) => { const q = centre(t), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; return !best || d < best[1] ? [t, d] : best; }, null)[0];
  /** keep the selection on the same button from frame to frame; when the screen changes, start on the sensible one */
  function keep(g, list) {
    const safe = list.filter(t => t.id !== 'skip');      // the selector never wanders onto SKIP TUTORIAL by itself
    if (!safe.length) { focus = null; return; }
    if (g.state === 'lab' && L.ui.naming && !L.ui.naming.padStart) { const first = list.find(t => t.id === 'key:A'); if (first) { L.ui.naming.padStart = true; focus = first; return; } }
    const ui = g.state === 'lab' ? L.ui : {}, ctx = [g.state, ui.open, !!ui.confirm, ui.splice && ui.splice.ph, !!ui.naming, ui.briefing, ui.mailOpen, !!ui.gate].join('|'), changed = ctx !== ctx0; ctx0 = ctx;
    const found = focus && (list.find(t => sameSpot(t, focus)) || (focus.id && list.find(t => t.id === focus.id)));
    if (found && !(changed && EXIT.includes(found.id))) { focus = found; return; }
    if (!changed && focus) { focus = nearest(safe, centre(focus)); return; }
    const plain = safe.filter(t => !EXIT.includes(t.id)), pick = ['key:A', 'brief', 'haulok', 'continue', 'splice', 'inject', 'station:chamber'].map(id => plain.find(t => t.id === id)).find(Boolean);
    focus = pick || (ui.confirm || ui.gate ? plain[0] : plain.slice().sort((a, b) => (a.on === false) - (b.on === false) || a.y - b.y || a.x - b.x)[0]) || safe[0];
  }
  /** the next button in a direction: nearest along that axis, strongly preferring the same row or column; wraps round at the edge */
  function step(list, dir) {
    if (!focus || !list.length) return;
    const ax = dir === 'left' || dir === 'right' ? 0 : 1, sign = dir === 'left' || dir === 'up' ? -1 : 1, from = centre(focus);
    const gap = (a, b) => ax === 0 ? Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)) : Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
    let best = null, score = Infinity;
    list.forEach(t => { if (t === focus) return; const q = centre(t), along = (q[ax] - from[ax]) * sign; if (along <= 1) return; const s = along + gap(focus, t) * 1.1 + Math.abs(q[1 - ax] - from[1 - ax]) * 0.3; if (s < score) { score = s; best = t; } });
    if (!best) list.forEach(t => { if (t === focus) return; const q = centre(t), s = (q[ax] - from[ax]) * sign + gap(focus, t) * 3; if (s < score) { score = s; best = t; } });
    if (best) { focus = best; B.sound('ui'); }
  }
  const hover = g => { if (!focus) return; const [x, y] = centre(focus); (g.state === 'mutate' ? B.Lineage : L).move(x, y); };

  // ------------------------------------------------------------------ reading the pad
  function read(gp) {
    const now = {}; gp.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) now[i] = true; });
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if (now[14] || x < -0.45) now.left = true; if (now[15] || x > 0.45) now.right = true;
    if (now[12] || y < -0.6) now.up = true; if (now[13] || y > 0.55) now.down = true;
    return now;
  }
  Pad.poll = function () {
    const list = navigator.getGamepads() || [], gp = Array.prototype.find.call(list, p => p && p.connected && p.mapping === 'standard') || Array.prototype.find.call(list, p => p && p.connected);
    this.connected = !!gp;
    const g = window.game;
    if (!gp) { if (padId) { padId = null; this.active = false; this.cap = null; toast = { text: 'CONTROLLER DISCONNECTED', t: 150 }; if (g && g.state === 'match') g.pause(); } release(); was = {}; return; }
    if (gp.id !== padId) { padId = gp.id; this.family = family(gp.id); toast = { text: FAMILY_NAME[this.family] + ' CONNECTED', t: 180 }; }
    const now = read(gp), fresh = k => !!now[k] && !was[k];
    Object.keys(held).forEach(k => { if (!now[k]) delete held[k]; });
    const nav = k => { if (!now[k]) return false; held[k] = (held[k] || 0) + 1; return !was[k] || (held[k] > 24 && held[k] % 7 === 0); };      // menus repeat while a direction is held
    if (Object.keys(now).some(fresh)) { this.active = true; if (A && A.init) A.init(); }
    this.rstick = gp.axes[3] || 0;
    if (g && g.state) this.route(g, now, fresh, nav);
    was = now;
  };
  Pad.route = function (g, now, fresh, nav) {
    const st = g.state, OK = this.ok, BACK = this.back;
    if (st !== 'controls') this.cap = null;
    if (this.cap) {      // re-binding: the next button wins; START backs out (unless it is the pause button being set)
      if (this.cap.wait) { if (!Object.keys(now).length) this.cap.wait = false; return; }
      const i = Object.keys(now).map(Number).find(n => Number.isInteger(n) && fresh(n) && !(n >= 12 && n <= 15));
      if (i != null) { if (i !== 9 || this.cap.a === 'pause') { this.bind(this.cap.a, i); B.sound('ok'); } this.cap = null; }
      return;
    }
    if (PLAY.includes(st)) {
      const drone = st === 'exped', want = new Set();
      const take = (key, a) => { if (now[key]) { want.add(a); if (fresh(key)) In.touchEdge.add(a); } };
      take('left', 'left'); take('right', 'right'); take('up', 'jump'); take('down', 'crouch');
      if (drone) DRONE.forEach(([a]) => take(map[a], DRONE_ACTION[a]));
      else { FIGHT.forEach(([a]) => take(map[a], a)); if (st !== 'match') { take(map.block, 'block'); if (!FIGHT.some(([a]) => map[a] === 7)) take(7, 'block'); }  /* fights guard by holding back; the hunt and training keep the button */ take(6, 'sprint'); if (st !== 'match') { take(map.work, 'evolve'); } }
      const scene = drone && (g.expIn || g.expEnter || g.expBoss);      // arriving, driving in, meeting the boss: B and START skip these too
      if (scene && (fresh(BACK) || fresh(9))) In.touchEdge.add('evolve'); else take(map.pause, 'pause');
      mine.forEach(a => { if (!want.has(a)) { mine.delete(a); In.touchDown.delete(a); } });
      want.forEach(a => { mine.add(a); In.touchDown.add(a); });
      if (st === 'match' && g.mode === 'practice' && fresh(8) && B.Practice) B.Practice.cycle();
      return;
    }
    if (mine.size) release(); In.touchEdge.clear();
    if (st === 'lab' || st === 'mutate') return this.labInput(g, now, fresh, nav);
    const side = st === 'end' || st === 'card';      // these two lay their choices out side by side
    if (nav('up') || (side && nav('left'))) In.menuQ.push('ArrowUp'); if (nav('down') || (side && nav('right'))) In.menuQ.push('ArrowDown');
    if (!side) { if (nav('left')) In.menuQ.push('ArrowLeft'); if (nav('right')) In.menuQ.push('ArrowRight'); }
    if (fresh(OK)) In.menuQ.push('Enter'); else if (fresh(BACK)) In.menuQ.push('Escape'); else if (fresh(3)) In.menuQ.push('KeyR');
    if (fresh(9)) In.menuQ.push(st === 'pause' || st === 'cine' ? 'Escape' : 'Enter');      // START also skips a cinematic
  };
  Pad.labInput = function (g, now, fresh, nav) {
    const ui = g.state === 'lab' ? L.ui : B.Lineage.ui, OK = this.ok, BACK = this.back, press = k => (g.state === 'mutate' ? B.Lineage.key(g, k) : L.key(g, k));
    if (g.state === 'lab' && ui.droneUp) { if (fresh(OK) || fresh(BACK)) press('ok'); return; }
    if (g.state === 'lab' && ui.splice && !['ready', 'done', 'result'].includes(ui.splice.ph)) { if (fresh(OK)) press('ok'); if (fresh(BACK)) press('back'); return; }      // the timing game: the press is the shot
    const list = this.targets(g); keep(g, list);
    ['left', 'right', 'up', 'down'].forEach(d => {
      if (!nav(d)) return; const before = focus, w = ui.wheel; step(list, d);
      // at the foot (or head) of a long list the direction scrolls it instead of leaving it
      const inside = t => t && w && centre(t)[1] >= w.y && centre(t)[1] < w.y + w.h;
      if ((d === 'up' || d === 'down') && inside(before) && (!inside(focus) || focus === before) && L.scroll && L.scroll(d === 'down' ? 1 : -1)) focus = before;
    });
    // the right stick scrolls a long list from anywhere on the screen
    if (ui.wheel && Math.abs(this.rstick) > 0.5) { if (!(this.rsT++ % 9) && L.scroll) L.scroll(this.rstick > 0 ? 1 : -1); } else this.rsT = 0;
    if (list.length && (fresh(4) || fresh(5))) { const order = list.slice().sort((a, b) => a.y - b.y || a.x - b.x), i = order.indexOf(focus); focus = order[(i + (fresh(5) ? 1 : order.length - 1)) % order.length]; B.sound('ui'); }
    hover(g);
    if (ui.mailOpen && Math.abs(this.rstick) > 0.3) ui.mailScroll = (ui.mailScroll || 0) + Math.round(this.rstick * 4);
    if (fresh(OK)) {
      if (!focus) press('ok'); else { const [x, y] = centre(focus); (g.state === 'mutate' ? B.Lineage : L).click(g, x, y); }
    } else if (fresh(BACK)) {
      if (ui.naming) { ui.naming.text = ui.naming.text.slice(0, -1); B.sound('ui'); } else press('back');
    } else if (fresh(9) && g.state === 'mutate') press('back');      // START skips the mutation sequence too
    else if (fresh(9) && g.state === 'lab') {
      if (ui.naming) { if (B.cleanName(ui.naming.text)) L.finishNaming(false); }
      else if (!ui.splice && !ui.confirm && !ui.briefing) { ui.open = ui.open === 'menu' ? null : 'menu'; B.sound('ui'); }
    }
  };

  // ------------------------------------------------------------------ naming the specimen without a keyboard
  const KEYS = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789 -<'];
  const labDraw = L.draw;
  L.draw = function (ctx, g) {
    labDraw.call(L, ctx, g);
    const nm = L.ui.naming; if (!nm || !Pad.active) return;
    R.panel(ctx, 90, 194, 300, 74);
    KEYS.forEach((row, j) => row.split('').forEach((ch, i) => {
      const label = ch === ' ' ? '_' : ch;
      B.UI.btn(ctx, 97 + i * 22, 201 + j * 21, 21, 19, label, () => { if (ch === '<') nm.text = nm.text.slice(0, -1); else if (nm.text.length < B.NAME_MAX) nm.text += ch; B.sound('ui'); }, { flat: true, id: 'key:' + ch });
    }));
  };

  // ------------------------------------------------------------------ the CONTROLS screen: a controller page beside the keyboard page
  const rows = () => FIGHT.map(([a, n]) => ({ a, n, head: 'IN A FIGHT' })).concat(DRONE.map(([a, n]) => ({ a, n, head: 'WITH THE DRONE' }))).concat([{ a: 'pause', n: 'PAUSE', head: 'ANY TIME' }, { cmd: 'reset', n: 'RESET TO DEFAULTS' }, { cmd: 'keys', n: 'KEYBOARD CONTROLS' }, { cmd: 'back', n: 'BACK' }]);
  /** a controller drawn in the family's own layout, with the selected button lit */
  function pad(c, cx, cy, lit) {
    const ps = Pad.family === 'ps', body = (col, g) => { disc(c, cx - 56, cy + 14, 30 - g, col); disc(c, cx + 56, cy + 14, 30 - g, col); c.fillStyle = col; c.fillRect(cx - 60, cy - 28 + g, 120, 56 - g * 2); disc(c, cx - 58, cy - 6, 22 - g, col); disc(c, cx + 58, cy - 6, 22 - g, col); };
    body('#0e0708', 0); body(Pad.family === 'ps' ? '#c8c4cc' : '#4a3a3c', 2); body(Pad.family === 'ps' ? '#aaa6b2' : '#3c2e32', 6);
    const stick = (x, y) => { disc(c, x, y, 11, '#0e0708'); disc(c, x, y, 9, '#241a1e'); disc(c, x, y, 5, '#52404a'); };
    const cross = (x, y) => { c.fillStyle = '#0e0708'; c.fillRect(x - 5, y - 13, 11, 27); c.fillRect(x - 13, y - 5, 27, 11); c.fillStyle = '#5a4650'; c.fillRect(x - 3, y - 11, 7, 23); c.fillRect(x - 11, y - 3, 23, 7); };
    if (ps) { cross(cx - 52, cy - 8); stick(cx - 24, cy + 16); } else { stick(cx - 52, cy - 8); cross(cx - 26, cy + 16); }
    stick(cx + 24, cy + 16);
    const fx = cx + 52, fy = cy - 8; [[0, 0, 13], [1, 13, 0], [2, -13, 0], [3, 0, -13]].forEach(([i, dx, dy]) => Pad.glyph(c, i, fx + dx, fy + dy, lit === i));
    [[4, -52, -37], [5, 52, -37], [6, -52, -51], [7, 52, -51], [8, -14, -16], [9, 14, -16]].forEach(([i, dx, dy]) => Pad.glyph(c, i, cx + dx, cy + dy, lit === i));
  }
  /** the owner's painted pads, one per family (generic pads use the Xbox one). Button centres in the source image's pixels (1536 wide, shown 200 wide), in gamepad button order:
      four face buttons, two shoulders, two triggers (named above the pad with an arrow), select, start, two stick clicks. */
  const ART = {
    xbox: [[1141, 538], [1236, 439], [1052, 439], [1139, 343], [408, 207], [1126, 207], [420, 90], [1115, 90], [659, 427], [877, 429], [393, 424], [934, 650]],
    ps: [[1178, 562], [1265, 473], [1086, 470], [1174, 377], [403, 234], [1133, 234], [455, 100], [1085, 100], [524, 389], [1008, 389], [572, 655], [960, 655]],
    switch: [[1142, 542], [1240, 443], [1045, 445], [1141, 346], [416, 212], [1122, 212], [430, 95], [1110, 95], [659, 433], [877, 433], [393, 424], [934, 650]] };
  /** half width and height of each highlight, same pixels */
  const HALF = [[60, 60], [60, 60], [60, 60], [60, 60], [135, 50], [135, 50], [115, 70], [115, 70], [68, 48], [68, 48], [112, 112], [112, 112]];
  function art(c, x, y, lit) {
    const fam = ART[Pad.family] ? Pad.family : 'xbox', img = B.UI.lazy('assets/ui/pad_' + fam + '.png'); if (!img) return false;
    c.drawImage(img, x, y); const at = ART[fam][lit]; if (!at) return true;
    const k = 200 / 1536, cx = x + Math.round(at[0] * k), cy = y + Math.round(at[1] * k), w = Math.round(HALF[lit][0] * k) + 1, h = Math.round(HALF[lit][1] * k) + 1, round = lit < 4 || lit > 9;
    for (const [grow, col] of [[1, '#0e0708'], [0, '#fff0c0']]) { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); if (round) c.arc(cx + 0.5, cy + 0.5, w + grow, 0, Math.PI * 2); else c.rect(cx - w - grow + 0.5, cy - h - grow + 0.5, (w + grow) * 2, (h + grow) * 2); c.stroke(); }
    return true;
  }
  /** what the selected button does, in a fight and with the drone */
  function uses(c, x, y, i) {
    if (i == null || i < 0) return;
    const of = list => list.filter(([a]) => map[a] === i).map(q => q[1]).join(', ');
    const lines = i === map.pause ? ['PAUSE'] : [['FIGHT', of(FIGHT)], ['DRONE', of(DRONE)]].filter(q => q[1]).map(q => q[0] + ': ' + q[1]);
    lines.forEach((s, n) => R.text(c, s, x, y + n * 11, '#ffe9b8', { align: 'center', shadow: false }));
    if (lines.length) Pad.glyph(c, i, x, y - 8, true);
  }
  function drawPadPage(g, c) {
    c.fillStyle = 'rgba(10,6,8,0.86)'; c.fillRect(0, 0, W, H); R.panel(c, 8, 4, 464, 262);
    R.text(c, 'CONTROLLER', 22, 12, '#f5b53a'); R.text(c, Pad.connected ? FAMILY_NAME[Pad.family] : 'NO CONTROLLER FOUND - PRESS A BUTTON', 22, 23, Pad.connected ? '#9affc4' : '#c8a080', { shadow: false });
    const list = rows(), sel = list[Pad.psel] || list[0], lit = sel.a ? map[sel.a] : -1;
    const blink = (g.t >> 3) % 4 ? lit : -1; if (!art(c, 16, 42, blink)) pad(c, 116, 112, blink);
    uses(c, 116, 219, lit);
    R.text(c, 'MOVE: STICK OR D-PAD', 116, 180, '#c8b8a0', { align: 'center', shadow: false }); R.text(c, 'UP JUMPS, DOWN CROUCHES', 116, 191, '#8a7a68', { align: 'center', shadow: false });
    g.hits = [{ x: 384, y: 8, w: 82, h: 15, i: 'tab' }]; R.text(c, '< KEYBOARD', 458, 12, '#c8b8a0', { align: 'right', shadow: false });
    let y = 27, head = null;
    list.forEach((q, i) => {
      if (q.head && q.head !== head) { head = q.head; R.text(c, head, 238, y + 1, '#f5b53a', { shadow: false }); c.fillStyle = '#4a3326'; c.fillRect(238, y + 10, 220, 1); y += 13; }
      if (q.cmd === 'reset') y += 5;
      const on = i === Pad.psel, cap = Pad.cap && Pad.cap.a === q.a && q.a;
      if (on) R.panel(c, 232, y - 3, 232, 13, 'sel');
      R.text(c, q.n, q.cmd ? 348 : 240, y, on ? '#ffe9b8' : '#b8a890', q.cmd ? { align: 'center' } : undefined);
      if (q.a) { if (cap) R.text(c, 'PRESS A BUTTON', 458, y, '#ff8a6a', { align: 'right', shadow: false }); else Pad.glyph(c, map[q.a], 456 - (pillW(map[q.a]) >> 1), y + 3, on); }
      g.hits.push({ x: 232, y: y - 3, w: 232, h: 12, i }); y += 12;
    });
    const foot = Pad.cap ? 'PRESS THE NEW BUTTON    ' + (Pad.cap.a === 'pause' ? '' : Pad.name(9) + ' OR ') + 'ESC: CANCEL' : Pad.active ? Pad.name(Pad.ok) + ': CHANGE    ' + Pad.name(Pad.back) + ': BACK    SAVED AUTOMATICALLY' : 'ENTER: CHANGE    ESC: BACK    SAVED AUTOMATICALLY';
    R.text(c, foot, 240, 247, '#8a7a68', { align: 'center', shadow: false });
  }
  const keyPage = G.drawControls, keyKeys = G.controlsKey, tap = G.tapMenu;
  G.drawControls = function (c) {
    if (Pad.page) return drawPadPage(this, c);
    keyPage.call(this, c);
    R.text(c, 'CONTROLLER >', 366, 16, '#c8b8a0', { align: 'right', shadow: false }); this.hits.push({ x: 292, y: 10, w: 80, h: 15, i: 'tab' });
  };
  G.controlsKey = function (k) {
    if (!In.cap && !Pad.cap && (k === 'left' || k === 'right')) { Pad.page = !Pad.page; B.sound('ui'); return; }
    if (!Pad.page) return keyKeys.call(this, k);
    if (Pad.cap) { if (k === 'back') Pad.cap = null; return; }
    const list = rows(), n = list.length;
    if (k === 'up') { Pad.psel = (Pad.psel + n - 1) % n; B.sound('ui'); } else if (k === 'down') { Pad.psel = (Pad.psel + 1) % n; B.sound('ui'); }
    else if (k === 'ok') { const q = list[Pad.psel]; B.sound('ok'); if (q.a) Pad.cap = { a: q.a, wait: true }; else if (q.cmd === 'reset') Pad.reset(); else if (q.cmd === 'keys') Pad.page = false; else this.leaveControls(); }
    else if (k === 'back') this.leaveControls();
  };
  G.tapMenu = function (x, y) {
    if (this.state === 'controls' && !In.cap) {
      const h = (this.hits || []).find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      if (Pad.cap) { Pad.cap = null; return; }
      if (h && h.i === 'tab') { Pad.page = !Pad.page; B.sound('ui'); return; }
      if (Pad.page) { if (h) { Pad.psel = h.i; this.controlsKey('ok'); } return; }
    }
    return tap.call(this, x, y);
  };

  // ------------------------------------------------------------------ the selector and the hints, drawn over whatever screen is up
  /** four copper corner clamps that glide to the selected thing and breathe, with the confirm button on the corner */
  function selector(c, g, r, label) {
    if (!shown || Math.abs(shown.x - r.x) > 300) shown = { x: r.x, y: r.y, w: r.w, h: r.h };
    ['x', 'y', 'w', 'h'].forEach(k => { shown[k] += (r[k] - shown[k]) * 0.4; if (Math.abs(r[k] - shown[k]) < 0.7) shown[k] = r[k]; });
    const o = 2 + ((g.t >> 4) & 1), x = clampN(Math.round(shown.x) - o, 0, W - 4), y = clampN(Math.round(shown.y) - o, 0, H - 4), x2 = clampN(Math.round(shown.x + shown.w) + o, 4, W), y2 = clampN(Math.round(shown.y + shown.h) + o, 4, H);
    const n = clampN(Math.round(Math.min(shown.w, shown.h) / 3), 4, 9);
    c.fillStyle = 'rgba(255,176,80,' + (0.07 + 0.05 * Math.sin(g.t / 9)).toFixed(3) + ')'; c.fillRect(x + 2, y + 2, x2 - x - 4, y2 - y - 4);
    [[x, y, 1, 1], [x2, y, -1, 1], [x, y2, 1, -1], [x2, y2, -1, -1]].forEach(([px, py, sx, sy]) => {
      const bar = (dx, dy, w, h, col) => { c.fillStyle = col; c.fillRect(sx > 0 ? px + dx : px - dx - w, sy > 0 ? py + dy : py - dy - h, w, h); };
      bar(-1, -1, n + 2, 5, '#140806'); bar(-1, -1, 5, n + 2, '#140806'); bar(0, 0, n, 3, '#c8742c'); bar(0, 0, 3, n, '#c8742c'); bar(0, 0, n, 1, '#ffd890'); bar(0, 0, 1, n, '#ffd890'); bar(1, 1, 1, 1, '#fff6d8');
    });
    if (label !== false) Pad.glyph(c, Pad.ok, clampN(x2, 6, W - 6), clampN(y2, 6, H - 6));
  }
  function hints(c, list, y) {
    let w = 6; list.forEach(([i, s]) => { w += pillW(i) + R.textW(s) + 12; });
    let x = 3; c.fillStyle = 'rgba(10,6,8,0.8)'; c.fillRect(x, y, w, 13); x += 4;
    list.forEach(([i, s]) => { const gw = pillW(i); Pad.glyph(c, i, x + (gw >> 1), y + 6); R.text(c, s, x + gw + 3, y + 3, '#d8c8a8', { shadow: false }); x += gw + R.textW(s) + 12; });
  }
  Pad.overlay = function (g, c) {
    if (toast && R.img.font_small) { const w = R.textW(toast.text) + 16; c.globalAlpha = Math.min(1, toast.t / 20); R.panel(c, (W - w) >> 1, 2, w, 17); R.text(c, toast.text, W / 2, 7, '#9affc4', { align: 'center', shadow: false }); c.globalAlpha = 1; if (--toast.t <= 0) toast = null; }
    if (!this.active || !R.img.font_small) return;
    if (g.state === 'lab' || g.state === 'mutate') {
      const ui = g.state === 'lab' ? L.ui : B.Lineage.ui; if (ui.droneUp) return;
      if (ui.splice && !['ready', 'done', 'result'].includes(ui.splice.ph)) { if (ui.splice.ph === 'sweep') hints(c, [[this.ok, 'INJECT']], 255); return; }
      if (focus && this.targets(g).some(t => sameSpot(t, focus))) selector(c, g, focus);
      if (g.state === 'lab' && !ui.naming) hints(c, [[this.ok, 'SELECT'], [this.back, 'BACK'], [9, 'MENU']], 256);
      else if (ui.naming) hints(c, [[this.back, 'DELETE'], [9, 'DONE']], 2);
      return;
    }
    if (g.state === 'exped' && (g.expBag || (g.expLift && !g.expLift.intro))) {
      let r = null;
      if (g.expBag) r = (g.expBag.hits || []).find(q => g.expBag.focus === 'btn' ? q.act === g.expBag.act : q.slot && q.slot === g.expBag.sel);
      else { const sel = g.liftItems()[g.expLift.sel]; r = (g.expLift.hits || []).find(q => q.sel === sel && !q.adj); }
      if (r) selector(c, g, r, false);
    }
  };
  const draw = G.draw;
  let drawn = null;
  G.draw = function () {
    if (this.state !== drawn) { if (this.state === 'controls') { Pad.page = Pad.active; Pad.psel = 0; } drawn = this.state; shown = null; }      // opened with a controller: its own page comes first
    const out = draw.apply(this, arguments), c = this.ctx;
    c.save(); c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0); c.imageSmoothingEnabled = false; Pad.overlay(this, c); c.restore();      // some screens run the canvas at a higher resolution
    return out;
  };

  // ------------------------------------------------------------------ the mouse and the keyboard take the hints back
  if (window.addEventListener) {
    window.addEventListener('keydown', e => { Pad.active = false; if (Pad.cap && e.code === 'Escape') Pad.cap = null; }, true);
    window.addEventListener('pointerdown', () => { Pad.active = false; }, true);
    window.addEventListener('pointermove', e => { if (e.movementX || e.movementY) Pad.active = false; }, true);
  }
  if (window.requestAnimationFrame) { const loop = () => { Pad.poll(); window.requestAnimationFrame(loop); }; window.requestAnimationFrame(loop); }
  Pad.focused = () => focus; Pad.select = t => { focus = t; };
})();
