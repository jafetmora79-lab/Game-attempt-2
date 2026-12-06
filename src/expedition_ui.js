/* REMOTE EXPEDITION (prototype): the screens around the simulation in src/expedition.js - input mapping, camera, placeholder drawing, HUD, pause menu, result screen, and the ONE call that banks cargo
   into the laboratory (Expedition.settle, success only). Everything is drawn with plain rectangles: no art is required and none of the fighting sprites is touched.
   Controls reuse the player's existing key bindings: move = the left / right / jump / crouch keys (and the arrow keys), harvest = FEED / HARVEST, pulse = BLOCK, extract = EVOLVE / EXTRACT. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, In = B.Input, X = B.EXPEDITION, E = B.Expedition, G = B.Game.prototype, T = X.tile;
  const W = K.W, H = K.H, TL = E.TILE, RW = X.room.w, RH = X.room.h;
  /* world zoom: the logic works in 16 px tiles; the world is drawn at ZOOM x with nearest-neighbour scaling (32 px tile art), the HUD stays at screen scale */
  const ZOOM = X.zoom || 2, VW = W / ZOOM, VH = H / ZOOM;
  /* expedition art atlas (assets/expedition/atlas.png, rectangles in data/expedition_art.js). Everything falls back to the rectangle placeholders until it is loaded. */
  const ART = { im: null, ok: false, r: B.EXPEDITION_ART || {} };
  function loadArt() { if (ART.im || typeof Image === 'undefined' || !Object.keys(ART.r).length) return; const i = ART.im = new Image(); i.onload = () => { ART.ok = true; }; i.src = 'assets/expedition/atlas.png?v=' + (B.VERSION || 1); if (i.complete && i.width) ART.ok = true; }
  /* the robot sheet (assets/expedition/robot.png): 8 direction rows x 5 frames (0 = idle, 1-4 = driving), one anchor pixel = the centre of the track footprint */
  const RB = { im: null, ok: false, m: B.EXPEDITION_ROBOT || null, order: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] };
  function loadRobot() { if (RB.im || !RB.m || typeof Image === 'undefined') return; const i = RB.im = new Image(); i.onload = () => { RB.ok = true; }; i.src = 'assets/expedition/robot.png?v=' + (B.VERSION || 1); if (i.complete && i.width) RB.ok = true; }
  /** screen-space direction -> sheet row. 0 = north (up), clockwise in 45 degree steps. Hysteresis: the current sector only changes once the heading is clearly (>= 29 deg, not 22.5) inside another one. */
  const DIR_HYST = 29 * Math.PI / 180;
  function pickDir(cur, vx, vy) { const a = Math.atan2(vx, -vy), sector = (((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8); if (cur == null) return sector; let d = a - cur * Math.PI / 4; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) > DIR_HYST ? sector : cur; }
  const BOT_STRIDE = 4;   // logical px of real travel per driving frame (the cycle has 4 frames)
  const D = B.ExpeditionDecor;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** draw atlas sprite `k` with its bottom-centre at (x, y) (logical px, snapped to screen pixels); tiles use anchor 'tl' */
  function spr(ctx, k, x, y, o) { o = o || {}; const r = ART.r[k]; if (!r) return; const w = r[2] / ZOOM, h = r[3] / ZOOM, dx = Math.round((o.tl ? x : x - w / 2) * ZOOM) / ZOOM, dy = Math.round((o.tl ? y : y - h) * ZOOM) / ZOOM; if (o.flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(ART.im, r[0], r[1], r[2], r[3], 0, 0, w, h); ctx.restore(); } else ctx.drawImage(ART.im, r[0], r[1], r[2], r[3], dx, dy, w, h); }
  const C = { hull: '#d8483a', bat: '#f0b030', cargo: '#58a0d8', pulse: '#6fe0e0', ok: '#6fd08c', warn: '#ffe08a', dim: '#a89070', txt: '#e8dcc0', bad: '#ff6a5a' };
  const FLOOR_TINT = { entrance: ['#1b2630', '#1e2933'], resource: ['#23221c', '#262520'], standard: ['#202228', '#23252c'], hazard: ['#1c2820', '#1f2c24'], hostile: ['#2a1f20', '#2e2324'], extraction: ['#2b2618', '#2f2a1b'] };
  const key = a => In.label(a).replace(/Shift(Left|Right)/g, 'SHIFT');
  const mm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const bar = (ctx, x, y, w, h, f, col, back) => { rect(ctx, '#0a0608', x - 1, y - 1, w + 2, h + 2); rect(ctx, back || '#2a2224', x, y, w, h); rect(ctx, col, x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, f)))), h); };

  // ------------------------------------------------------------------ starting and finishing
  /** start an expedition from the laboratory (or from the URL / dev room with a fixed seed). Nothing is saved until it ends. */
  G.startExpedition = function (o) {
    o = o || {}; const run = this.exp = new E({ seed: o.seed, noEnemies: o.noEnemies });
    run.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); run.on('harvest', a => { this.expMsg('+' + a.units + ' ' + X.resources[a.kind].name, X.resources[a.kind].col); });
    run.on('full', () => this.expMsg('CARGO FULL', C.bad)); run.on('hit', () => { this.expShake = 8; }); run.on('weak', () => this.expMsg('BATTERY TOO LOW FOR A PULSE', C.bad)); run.on('alert', () => { if (!this.muteSfx) B.sound('growl'); });
    loadArt(); loadRobot(); this.expBot = { dir: 4, dist: 0, idle: 99, lx: run.robot.x, ly: run.robot.y, hx: 0, hy: 1 }; this.expCam = { x: run.robot.x - VW / 2, y: run.robot.y - VH / 2 }; this.expMsgs = []; this.expShake = 0; this.expHint = 60 * 7; this.mode = 'expedition'; this.state = 'exped'; this.back = 'exped'; this.t = 0; this.menuSel = 0; this.match = null; this.hunt = null;
    this.snapExpCam();
  };
  G.expMsg = function (text, col) { (this.expMsgs = this.expMsgs || []).push({ text, col, t: 0 }); if (this.expMsgs.length > 4) this.expMsgs.shift(); };
  /** the run ended (extracted, hull lost, battery empty or abandoned): settle it once and show the result */
  G.finishExpedition = function () {
    const run = this.exp, d = this.S(), res = E.settle(d, run); B.Save.save(); this.sum = { res, t: 0, sel: 0, seed: run.seed, reason: run.reason };
    this.state = 'expsum'; this.menuSel = 0; this.exp = null; B.sound(res.ok ? 'extract' : 'defeat');
  };
  G.expInput = function (inp) {
    const d = In.down; return { left: inp.left || d.has('ArrowLeft'), right: inp.right || d.has('ArrowRight'), up: inp.jump || d.has('ArrowUp'), down: inp.crouch || d.has('ArrowDown'), harvest: inp.feed, pulse: inp.pressed.block, extract: inp.evolve };
  };
  G.stepExpedition = function () {
    const inp = In.poll(); if (inp.pause) { this.pause(); return; } if (this.paused && !this.stepOnce) return; this.stepOnce = false;
    const run = this.exp; run.step(this.expInput(inp)); if (this.expHint > 0) this.expHint--; if (this.expShake > 0) this.expShake--;
    this.trackBot(run); this.expMsgs.forEach(m => m.t++); this.expMsgs = this.expMsgs.filter(m => m.t < 100); this.followExpCam(false);
    if (run.status !== 'run') this.finishExpedition();
  };
  /** which way the robot drives and how far it really moved this tick (blocked = no movement = no animation, no turning) */
  G.trackBot = function (run) {
    const b = this.expBot, r = run.robot, dx = r.x - b.lx, dy = r.y - b.ly, mv = Math.hypot(dx, dy); b.lx = r.x; b.ly = r.y;
    if (mv > 0.12) { b.idle = 0; b.dist += mv; b.hx += (dx / mv - b.hx) * 0.3; b.hy += (dy / mv - b.hy) * 0.3; if (Math.hypot(b.hx, b.hy) > 0.3) b.dir = pickDir(b.dir, b.hx, b.hy); } else b.idle++;
  };
  G.snapExpCam = function () { this.followExpCam(true); };
  /** smooth follow with a little look-ahead in the direction of travel, clamped to the map */
  G.followExpCam = function (snap) {
    const run = this.exp, r = run.robot, c = this.expCam, w = run.world, tx = Math.max(0, Math.min(w.w - VW, r.x + r.vx * 16 - VW / 2)), ty = Math.max(0, Math.min(w.h - VH, r.y + r.vy * 16 - VH / 2));
    if (snap) { c.x = tx; c.y = ty; } else { c.x += (tx - c.x) * 0.1; c.y += (ty - c.y) * 0.1; }
  };

  // ------------------------------------------------------------------ the world
  const wallAt = (w, tx, ty) => tx < 0 || ty < 0 || tx >= w.cols || ty >= w.rows || w.tile[ty * w.cols + tx] === TL.WALL;
  function drawTiles(ctx, run, ox, oy, t) {
    const w = run.world, x0 = Math.max(0, Math.floor(ox / T)), y0 = Math.max(0, Math.floor(oy / T)), x1 = Math.min(w.cols - 1, Math.floor((ox + VW) / T)), y1 = Math.min(w.rows - 1, Math.floor((oy + VH) / T));
    const faces = [];
    for (let ty = y0; ty <= y1 + 1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (ty >= w.rows) continue; const c = w.tile[ty * w.cols + tx], px = tx * T - ox, py = ty * T - oy;
      if (ART.ok && c !== TL.TOXIC && c !== TL.PAD) {
        const hh = hash(tx, ty, run.seed);
        if (c === TL.WALL) {
          let near = false; for (let j = -2; j <= 2 && !near; j++) for (let i = -2; i <= 2; i++) if (!wallAt(w, tx + i, ty + j)) { near = true; break; }
          if (!near) { rect(ctx, '#09080b', px, py, T, T); continue; }                                  // solid rock between rooms: only the first two layers beside open floor are drawn as wall
          if (!wallAt(w, tx, ty + 1)) { faces.push([tx, ty, px, py]); spr(ctx, 'wtopS', px, py, { tl: true }); continue; }   // the face is drawn in a second pass so its cap overlaps the surface above
          const nW = wallAt(w, tx, ty - 1), eW = wallAt(w, tx + 1, ty), wW = wallAt(w, tx - 1, ty), vert = nW && wallAt(w, tx, ty + 1) && !(eW && wW), horiz = eW && wW && !(nW && wallAt(w, tx, ty + 1));
          spr(ctx, vert ? 'wtopV' : horiz ? (hh < 0.12 ? 'wtopR' : hh < 0.2 ? 'wtopJ' : 'wtopH') : (hh < 0.2 ? 'wtopR' : hh < 0.24 ? 'wtopX' : 'wtopS'), px, py, { tl: true }); continue; continue;
        }
        const door = (tx % RW === 0 || ty % RH === 0);
        spr(ctx, door ? 'floor6' : hh < 0.36 ? 'floor0' : hh < 0.68 ? 'floor1' : hh < 0.82 ? 'floor7' : hh < 0.9 ? 'floor2' : hh < 0.96 ? 'floor3' : hh < 0.985 ? 'floor4' : 'floor5', px, py, { tl: true });
        if (wallAt(w, tx, ty - 1)) { rect(ctx, 'rgba(0,0,0,0.34)', px, py, T, 4); rect(ctx, 'rgba(0,0,0,0.16)', px, py + 4, T, 3); }
        if (wallAt(w, tx - 1, ty)) rect(ctx, 'rgba(0,0,0,0.24)', px, py, 3, T); if (wallAt(w, tx + 1, ty)) rect(ctx, 'rgba(0,0,0,0.24)', px + T - 3, py, 3, T);
        continue;
      }
      if (c === TL.WALL) {
        const below = !wallAt(w, tx, ty + 1); rect(ctx, '#272a31', px, py, T, T); if (!wallAt(w, tx, ty - 1) || below) { /* edge pieces below */ }
        if (below) { rect(ctx, '#4a505c', px, py + T - 5, T, 5); rect(ctx, '#2e323a', px, py, T, T - 5); rect(ctx, '#5a6170', px, py + T - 5, T, 1); } else rect(ctx, '#30343c', px, py, T, T);
        if (!wallAt(w, tx, ty - 1)) rect(ctx, '#3a3f49', px, py, T, 1);
        continue;
      }
      const gx = Math.floor(tx / RW), gy = Math.floor(ty / RH), room = w.rooms.find(r => r.gx === gx && r.gy === gy), tint = FLOOR_TINT[room ? room.type : 'standard'];
      rect(ctx, tint[(tx + ty) & 1], px, py, T, T);
      if (wallAt(w, tx, ty - 1)) rect(ctx, 'rgba(0,0,0,0.38)', px, py, T, 4);
      if (c === TL.BLOCK) { if (ART.ok) continue; rect(ctx, '#2d2416', px, py, T, T); rect(ctx, '#6b5a3a', px + 1, py + 1, T - 2, T - 4); rect(ctx, '#82704a', px + 1, py + 1, T - 2, 2); rect(ctx, '#4a3c24', px + 3, py + 6, T - 6, 1); rect(ctx, '#3b2f1c', px + 1, py + T - 3, T - 2, 2); }
      else if (c === TL.TOXIC) {
        rect(ctx, '#173d20', px, py, T, T); rect(ctx, '#1f5a2d', px + 1, py + 1, T - 2, T - 2); const k = (tx * 7 + ty * 13) % 5, b = (t / 18 + k) % 5; rect(ctx, '#46c060', px + 3 + k * 2, py + 12 - Math.floor(b * 2.6), 2, 2); rect(ctx, '#2f8a44', px + 10 - k, py + 5 + ((t >> 4) + k) % 4, 2, 1);
        if (!w.tile[ty * w.cols + tx - 1] || w.tile[ty * w.cols + tx - 1] !== TL.TOXIC) rect(ctx, '#6ee080', px, py, 1, T); if (w.tile[(ty - 1) * w.cols + tx] !== TL.TOXIC) rect(ctx, '#6ee080', px, py, T, 1);
      } else if (c === TL.PAD) { rect(ctx, '#3a3320', px, py, T, T); rect(ctx, '#4a4128', px + 1, py + 1, T - 2, T - 2); }
    }
    if (ART.ok) faces.forEach(([tx, ty, px, py]) => { const k = 'wfront' + D.faceVariant(tx, ty, run.seed), r = ART.r[k]; if (r) spr(ctx, k, px, py + T - r[3] / ZOOM + (r[3] / ZOOM - r[3] / ZOOM), { tl: true }); });
    const p = w.pad, glow = 0.5 + 0.5 * Math.sin(t / 14); rect(ctx, 'rgba(255,208,64,' + (0.1 + 0.12 * glow) + ')', p.x - 24 - ox, p.y - 24 - oy, 48, 48);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { rect(ctx, glow > 0.5 ? '#ffd040' : '#a88a20', p.x + sx * 21 - ox - 2, p.y + sy * 21 - oy - 2, 4, 4); });
    rect(ctx, '#ffd040', p.x - 24 - ox, p.y - 24 - oy, 48, 1); rect(ctx, '#ffd040', p.x - 24 - ox, p.y + 23 - oy, 48, 1); rect(ctx, '#ffd040', p.x - 24 - ox, p.y - 24 - oy, 1, 48); rect(ctx, '#ffd040', p.x + 23 - ox, p.y - 24 - oy, 1, 48);
    R.text(ctx, 'EXTRACT', Math.round(p.x - ox), Math.round(p.y - oy - 4), '#ffd040', { align: 'center', shadow: false });
    const e0 = w.spawn; rect(ctx, '#2f4a5a', e0.x - 9 - ox, e0.y - 9 - oy, 18, 18); rect(ctx, '#4a7a90', e0.x - 8 - ox, e0.y - 8 - oy, 16, 1); rect(ctx, '#4a7a90', e0.x - 8 - ox, e0.y + 7 - oy, 16, 1); R.text(ctx, 'IN', Math.round(e0.x - ox), Math.round(e0.y - oy - 3), '#8ac0d8', { align: 'center', shadow: false });
  }
  /** soft light pool: a few stacked translucent discs (cheap, works on any canvas; no gradients, no full-screen overlay) */
  function glow(ctx, x, y, r, rgb, a) { if (x < -r || y < -r || x > VW + r || y > VH + r) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(' + rgb + ',' + (a / 4) + ')'; ctx.beginPath(); ctx.arc(x, y, r * (1 - i * 0.22), 0, 6.2832); ctx.fill(); } ctx.restore(); }
  /** contact shadow: two flat ellipses under an object's feet (never baked into sprites) */
  function shadow(ctx, x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.65, ry * 0.6, 0, 0, 6.2832); ctx.fill(); }
  function drawNode(ctx, n, ox, oy, t, near) {
    const x = Math.round(n.x - ox), y = Math.round(n.y - oy), col = X.resources[n.kind].col;
    if (n.depleted && ART.ok && n.kind === 'biomass') { spr(ctx, 'biomass_dep', n.x - ox, n.y - oy + 7); return; }
    if (n.depleted) { rect(ctx, '#1a1a1a', x - 4, y + 2, 8, 3); rect(ctx, '#2a2a2a', x - 3, y + 1, 6, 2); return; }
    const bob = Math.round(Math.sin(t / 20 + n.id) * 1); rect(ctx, 'rgba(0,0,0,0.35)', x - 5, y + 4, 10, 3);
    if (ART.ok && n.kind === 'biomass') { spr(ctx, 'biomass', n.x - ox, n.y - oy + 7 + bob * 0.5); if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 9, y - 14, col, { shadow: true }); if (near) { const f = 0.5 + 0.5 * Math.sin(t / 6); ctx.strokeStyle = 'rgba(255,224,138,' + (0.5 + 0.4 * f) + ')'; ctx.strokeRect(x - 11.5, y - 14.5, 23, 23); } return; }
    if (n.kind === 'biomass') { rect(ctx, '#5a1a14', x - 6, y - 4 + bob, 12, 9); rect(ctx, '#a8402e', x - 5, y - 5 + bob, 10, 9); rect(ctx, '#d8644a', x - 3, y - 4 + bob, 4, 3); rect(ctx, '#e8806a', x - 3, y - 4 + bob, 2, 1); }
    else if (n.kind === 'genetic') { rect(ctx, '#2a1440', x - 4, y - 7 + bob, 8, 14); rect(ctx, '#7a40a8', x - 3, y - 6 + bob, 6, 12); for (let i = 0; i < 5; i++) { const o = Math.round(Math.sin(t / 9 + i * 1.3) * 2); rect(ctx, i % 2 ? '#e0a0ff' : '#b070d0', x - 2 + o, y - 5 + i * 2 + bob, 3, 1); } }
    else { rect(ctx, '#2a2e36', x - 6, y - 4, 12, 9); rect(ctx, '#7a8494', x - 5, y - 5, 10, 8); rect(ctx, '#aab4c4', x - 5, y - 5, 10, 2); rect(ctx, '#4a5262', x - 2, y - 1, 4, 3); rect(ctx, '#c8d0dc', x + 2, y - 3, 2, 2); }
    if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 7, y - 8, col, { shadow: true });
    if (near) { const f = 0.5 + 0.5 * Math.sin(t / 6); ctx.strokeStyle = 'rgba(255,224,138,' + (0.5 + 0.4 * f) + ')'; ctx.strokeRect(x - 9.5, y - 10.5, 19, 19); }
  }
  function drawEnemy(ctx, e, ox, oy, t, near) {
    const x = Math.round(e.x - ox), y = Math.round(e.y - oy), st = e.stun > 0; rect(ctx, 'rgba(0,0,0,0.4)', x - 6, y + 4, 12, 3);
    if (e.kind === 'scavenger') {
      const hop = e.state === 'flee' ? Math.round(Math.abs(Math.sin(t / 3)) * 2) : 0, col = st ? '#6a8aa8' : '#c8803a';
      rect(ctx, '#3a2410', x - 5, y - 3 - hop, 10, 8); rect(ctx, col, x - 4, y - 4 - hop, 8, 7); rect(ctx, '#e8b070', x - 3, y - 4 - hop, 6, 2); rect(ctx, '#140c06', x + (e.face > 0 ? 1 : -3), y - 3 - hop, 2, 2); rect(ctx, '#140c06', x - 4, y + 3 - hop, 2, 2); rect(ctx, '#140c06', x + 2, y + 3 - hop, 2, 2);
    } else {
      const wind = e.state === 'attack', col = st ? '#5a6a88' : wind && (t >> 2) % 2 ? '#ff5a3a' : '#7a2430'; rect(ctx, '#1a0a0e', x - 8, y - 7, 16, 14); rect(ctx, col, x - 7, y - 8, 14, 13); rect(ctx, '#a03a48', x - 5, y - 8, 10, 3); rect(ctx, '#d8d0b0', x - 8, y - 3, 2, 4); rect(ctx, '#d8d0b0', x + 6, y - 3, 2, 4); rect(ctx, '#d8d0b0', x - 3, y - 11, 2, 3); rect(ctx, '#d8d0b0', x + 1, y - 11, 2, 3);
      rect(ctx, e.state === 'chase' || wind ? '#ffe040' : '#c8a030', x - 4, y - 5, 2, 2); rect(ctx, e.state === 'chase' || wind ? '#ffe040' : '#c8a030', x + 2, y - 5, 2, 2);
      if (wind) { ctx.strokeStyle = 'rgba(255,90,60,0.8)'; ctx.strokeRect(x - 14.5, y - 15.5, 29, 29); }
      if (e.state === 'chase') R.text(ctx, '!', x, y - 21, '#ffe040', { align: 'center', outline: true });
    }
    if (st) for (let i = 0; i < 3; i++) { const a = t / 8 + i * 2.1; rect(ctx, '#ffe08a', x + Math.round(Math.cos(a) * 7) - 1, y - 12 + Math.round(Math.sin(a) * 2), 2, 2); }
    if (near) { const f = 0.5 + 0.5 * Math.sin(t / 6); ctx.strokeStyle = 'rgba(255,224,138,' + (0.5 + 0.4 * f) + ')'; ctx.strokeRect(x - 10.5, y - 11.5, 21, 21); }
  }
  function drawRobot(ctx, run, ox, oy, t) {
    const r = run.robot, x = Math.round(r.x - ox), y = Math.round(r.y - oy), blink = r.hurt > 0 && (r.hurt >> 2) % 2, horiz = Math.abs(Math.cos(r.face)) > 0.5; if (blink) return;
    if (RB.ok) shadow(ctx, x, y + 2, 11, 6); else rect(ctx, 'rgba(0,0,0,0.4)', x - 8, y + 4, 16, 5);
    if (RB.ok && RB.m) { const b = G.expBotNow || { dir: 4, dist: 0, idle: 99 }, m = RB.m, fr = b.idle > 3 ? 0 : 1 + (Math.floor(b.dist / BOT_STRIDE) % 4), row = b.dir, w = m.w / ZOOM, h = m.h / ZOOM, dx = Math.round((r.x - ox - m.ax / ZOOM) * ZOOM) / ZOOM, dy = Math.round((r.y - oy - m.ay / ZOOM) * ZOOM) / ZOOM; ctx.drawImage(RB.im, fr * m.w, row * m.h, m.w, m.h, dx, dy, w, h); return; }
    if (horiz) { rect(ctx, '#1a1a1c', x - 7, y - 7, 14, 3); rect(ctx, '#1a1a1c', x - 7, y + 4, 14, 3); rect(ctx, '#4a4a50', x - 6, y - 7, 12, 1); rect(ctx, '#4a4a50', x - 6, y + 4, 12, 1); } else { rect(ctx, '#1a1a1c', x - 7, y - 7, 3, 14); rect(ctx, '#1a1a1c', x + 4, y - 7, 3, 14); rect(ctx, '#4a4a50', x - 7, y - 6, 1, 12); rect(ctx, '#4a4a50', x + 6, y - 6, 1, 12); }
    rect(ctx, '#2a2418', x - 5, y - 5, 10, 10); rect(ctx, '#c9a227', x - 4, y - 5, 8, 9); rect(ctx, '#e8c84a', x - 4, y - 5, 8, 2); rect(ctx, '#8a6e18', x - 4, y + 2, 8, 2);
    const lx = Math.round(Math.cos(r.face) * 2), ly = Math.round(Math.sin(r.face) * 2); rect(ctx, '#0a1418', x - 2 + lx, y - 2 + ly, 4, 4); rect(ctx, r.battery < 25 && (t >> 3) % 2 ? '#ff6a4a' : '#5ae0f0', x - 1 + lx, y - 1 + ly, 2, 2);
    rect(ctx, '#1a1a1c', x - 1, y - 8, 1, 3); rect(ctx, (t >> 5) % 2 ? '#ff4a3a' : '#6a2a22', x - 2, y - 9, 3, 2);
  }
  function drawPulse(ctx, run, ox, oy) {
    if (run.pulseFx <= 0) return; const f = 1 - run.pulseFx / 22, rad = run.S.pulseRadius * f, x = run.robot.x - ox, y = run.robot.y - oy; ctx.strokeStyle = 'rgba(111,224,224,' + (0.9 * (1 - f)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,255,255,' + (0.6 * (1 - f)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rad * 0.75, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
  }
  G.drawExpWorld = function (ctx) {
    const run = this.exp, c = this.expCam, t = this.t, sh = this.expShake > 0 ? [(this.t * 7 % 5) - 2, (this.t * 5 % 5) - 2] : [0, 0], ox = Math.round((c.x + sh[0]) * ZOOM) / ZOOM, oy = Math.round((c.y + sh[1]) * ZOOM) / ZOOM;
    G.expBotNow = this.expBot; ctx.fillStyle = '#08090c'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.scale(ZOOM, ZOOM); ctx.imageSmoothingEnabled = false; drawTiles(ctx, run, ox, oy, t); const tg = run.findTarget(); const dc = ART.ok && D ? (run.decor || (run.decor = D.build(run.world, run.seed))) : null;
    if (dc) dc.decals.forEach(d => { if (d.x > ox - 34 && d.x < ox + VW + 34 && d.y > oy - 34 && d.y < oy + VH + 34) spr(ctx, d.k, d.x - ox, d.y - oy, { tl: true }); });
    /* everything that stands in the world is drawn in one depth-sorted pass (by the y of its feet): nodes, crates, creatures and the robot */
    const list = [], w = run.world, T0 = T;
    if (ART.ok) { const x0 = Math.max(0, Math.floor(ox / T0)), y0 = Math.max(0, Math.floor(oy / T0)), x1 = Math.min(w.cols - 1, Math.floor((ox + VW) / T0)), y1 = Math.min(w.rows - 1, Math.floor((oy + VH) / T0 + 1)); for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (w.tile[ty * w.cols + tx] === TL.BLOCK) { const hh = hash(tx, ty, run.seed + 7), k = hh < 0.78 ? 'crate' : hh < 0.9 ? 'barrel' : 'terminal'; list.push({ y: (ty + 1) * T0 - 1, f: () => { shadow(ctx, tx * T0 + T0 / 2 - ox, (ty + 1) * T0 - oy, 9, 4); spr(ctx, k, tx * T0 + T0 / 2 - ox, (ty + 1) * T0 - oy + 3); } }); } }
    run.nodes.forEach(n => { if (n.x > ox - 24 && n.x < ox + VW + 24 && n.y > oy - 24 && n.y < oy + VH + 24) list.push({ y: n.depleted ? n.y - 40 : n.y, f: () => drawNode(ctx, n, ox, oy, t, tg && tg.ref === n) }); });
    run.enemies.forEach(e => { if (!e.dead && e.x > ox - 24 && e.x < ox + VW + 24 && e.y > oy - 28 && e.y < oy + VH + 24) list.push({ y: e.y, f: () => drawEnemy(ctx, e, ox, oy, t, tg && tg.ref === e) }); });
    list.push({ y: run.robot.y, f: () => drawRobot(ctx, run, ox, oy, t) }); list.sort((a, b) => a.y - b.y).forEach(o => o.f());
    drawPulse(ctx, run, ox, oy);
    // lighting: warm amber wall lamps, purple glow from infestation, a little cyan around the robot's scanner; additive and local, the rest of the room is untouched
    if (dc) { dc.lights.forEach(l => { if (l.kind === 'amber') { const f = 0.85 + 0.15 * Math.sin(t / 21 + l.x); glow(ctx, l.x - ox, l.y - oy, l.r, '255,170,70', 0.2 * f); } else glow(ctx, l.x - ox, l.y - oy, l.r, '170,80,220', 0.1); }); glow(ctx, run.robot.x - ox, run.robot.y - oy - 8, 26, '70,220,235', 0.07); }
    // the harvest ring above the target
    const h = run.harvest; if (h.target && h.p > 0.01) { const o = h.target.ref, x = Math.round(o.x - ox), y = Math.round(o.y - oy) - 22; bar(ctx, x - 10, y, 20, 3, h.p, '#ffe08a'); }
    // rooms the robot has not entered yet are dimmed
    run.world.rooms.forEach(a => { if (run.visited[a.id]) return; const x = a.ox * T - ox, y = a.oy * T - oy; if (x > VW || y > VH || x + RW * T < 0 || y + RH * T < 0) return; rect(ctx, 'rgba(6,8,12,0.5)', x, y, RW * T, RH * T); });
    ctx.restore();
    if (ART.ok) for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(4,3,6,' + (0.1 - i * 0.02) + ')'; ctx.fillRect(0, i * 6, W, 6); ctx.fillRect(0, H - (i + 1) * 6, W, 6); ctx.fillRect(i * 6, 0, 6, H); ctx.fillRect(W - (i + 1) * 6, 0, 6, H); }
    // off-screen pointer to the extraction pad (screen space)
    const p = run.world.pad, sx = (p.x - ox) * ZOOM, sy = (p.y - oy) * ZOOM; if (sx < 8 || sx > W - 8 || sy < 40 || sy > H - 24) { const a = Math.atan2(p.y - run.robot.y, p.x - run.robot.x), px = Math.max(12, Math.min(W - 12, W / 2 + Math.cos(a) * 200)), py = Math.max(52, Math.min(H - 30, H / 2 + Math.sin(a) * 110)); ctx.fillStyle = '#ffd040'; ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7); ctx.lineTo(px + Math.cos(a + 2.5) * 6, py + Math.sin(a + 2.5) * 6); ctx.lineTo(px + Math.cos(a - 2.5) * 6, py + Math.sin(a - 2.5) * 6); ctx.fill(); }
  };

  // ------------------------------------------------------------------ the HUD
  G.drawExpHud = function (ctx) {
    const run = this.exp, r = run.robot, S = run.S, t = this.t, used = run.cargoUsed(), cdf = 1 - r.pulseCd / S.pulseCooldown;
    R.panel(ctx, 3, 3, 128, 56); const rows = [['HULL', r.hull / S.hull, C.hull, Math.ceil(r.hull) + ''], ['BATTERY', r.battery / S.battery, r.battery < 25 && (t >> 3) % 2 ? C.bad : C.bat, Math.ceil(r.battery) + ''], ['CARGO', used / S.cargo, used >= S.cargo ? C.bad : C.cargo, used + '/' + S.cargo], ['PULSE', cdf, cdf >= 1 ? C.pulse : '#3a7a7a', cdf >= 1 ? 'READY' : '']];
    rows.forEach((q, i) => { const y = 9 + i * 12; R.text(ctx, q[0], 9, y, C.dim, { shadow: false }); bar(ctx, 50, y + 1, 52, 5, q[1], q[2]); R.text(ctx, q[3], 126, y, i === 3 && q[3] ? C.pulse : C.txt, { align: 'right', shadow: false }); });
    // collected resources (temporary expedition cargo)
    R.panel(ctx, W - 99, 3, 96, 52); R.text(ctx, 'COLLECTED', W - 94, 8, C.dim, { shadow: false });
    ['biomass', 'genetic', 'scrap'].forEach((k, i) => { const rs = X.resources[k], y = 19 + i * 11; rect(ctx, rs.col, W - 94, y + 1, 6, 6); R.text(ctx, rs.name, W - 85, y, C.txt, { shadow: false }); R.text(ctx, 'x' + run.cargo[k], W - 8, y, run.cargo[k] ? C.warn : C.dim, { align: 'right', shadow: false }); });
    // minimap: rooms seen so far, the robot, the pad once its room is known
    const mx = W - 99, my = 59, cw = 9, ch = 6, G_ = run.world.rooms; R.panel(ctx, mx, my, 96, 30);
    G_.forEach(a => { const x = mx + 6 + a.gx * (cw + 2) + 20, y = my + 6 + a.gy * (ch + 2); const seen = run.visited[a.id]; rect(ctx, seen ? (a.id === run.world.extractionRoom ? '#8a6a18' : '#3a4a5a') : '#1a1e26', x, y, cw, ch); if (a.id === run.world.extractionRoom) rect(ctx, '#ffd040', x + 3, y + 2, 3, 2); });
    const rm = run.roomAt(r.x, r.y); if (rm && (t >> 4) % 2) rect(ctx, '#ffffff', mx + 6 + rm.gx * (cw + 2) + 20 + 3, my + 6 + rm.gy * (ch + 2) + 2, 3, 2);
    // extraction status
    const dst = Math.round(run.padDistance() / T), on = run.onPad(); R.panel(ctx, W / 2 - 62, 3, 124, 26);
    R.text(ctx, 'EXTRACTION', W / 2, 8, C.dim, { align: 'center', shadow: false });
    if (on) { R.text(ctx, 'HOLD [' + key('evolve') + '] ' + Math.round(run.extract * 100) + '%', W / 2, 18, C.ok, { align: 'center', shadow: false }); bar(ctx, W / 2 - 50, 26, 100, 2, run.extract, C.ok); }
    else R.text(ctx, 'PAD ' + dst + ' M   TIME ' + mm(run.frame / 60), W / 2, 18, C.warn, { align: 'center', shadow: false });
    // prompts
    const tg = run.findTarget(); let line = '', col = C.txt;
    if (tg) { const rs = tg.type === 'node' ? X.resources[tg.ref.kind] : X.resources.biomass; line = 'HOLD [' + key('feed') + '] TO HARVEST ' + (tg.type === 'node' ? rs.name + ' x' + tg.ref.amount : 'SCAVENGER (BIOMASS)'); col = C.warn; if (tg.type === 'node' && run.cargoFree() < rs.weight) { line = 'CARGO FULL: EXTRACT OR DROP NOTHING'; col = C.bad; } }
    else if (on) { line = 'HOLD [' + key('evolve') + '] TO EXTRACT THE CARGO'; col = C.ok; }
    else if (r.battery < 25) { line = 'LOW BATTERY: HEAD FOR THE PAD'; col = (t >> 4) % 2 ? C.bad : C.warn; } else if (r.hull < 30) { line = 'HULL CRITICAL'; col = (t >> 4) % 2 ? C.bad : C.warn; }
    if (line) { const w = R.textW(line) + 14; R.panel(ctx, Math.round(W / 2 - w / 2), H - 22, w, 16); R.text(ctx, line, W / 2, H - 18, col, { align: 'center', shadow: false }); }
    // short control reminder at the start of the run
    if (this.expHint > 0) { const a = Math.min(1, this.expHint / 40); ctx.globalAlpha = a; const s = 'MOVE [' + key('jump') + key('left') + key('crouch') + key('right') + ']   HARVEST [' + key('feed') + ']   PULSE [' + key('block') + ']   EXTRACT [' + key('evolve') + ']'; const w = R.textW(s) + 14; R.panel(ctx, Math.round(W / 2 - w / 2), H - 44, w, 16); R.text(ctx, s, W / 2, H - 40, C.txt, { align: 'center', shadow: false }); ctx.globalAlpha = 1; }
    // pick-up messages
    (this.expMsgs || []).forEach((m, i) => { const y = 100 + i * 11 - Math.min(m.t, 40) * 0.2; ctx.globalAlpha = Math.max(0, Math.min(1, (100 - m.t) / 30)); R.text(ctx, m.text, W / 2, y, m.col, { align: 'center', outline: true }); ctx.globalAlpha = 1; });
    if (r.hurt > 30) { rect(ctx, 'rgba(200,30,20,0.22)', 0, 0, W, H); }
    R.text(ctx, 'PROTOTYPE  SEED ' + run.seed, 6, H - 10, '#5a4a40', { shadow: false });
  };

  // ------------------------------------------------------------------ screens
  G.drawExpedition = function (ctx) { this.drawExpWorld(ctx); this.drawExpHud(ctx); };
  /** the result screen: what was banked into the laboratory, or what was lost */
  G.drawExpSum = function (ctx) {
    const u = this.sum, res = u.res, t = u.t, a = Math.min(1, t / 12); ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#12100e'; for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1);
    ctx.globalAlpha = a; const w = 250, x = (W - w) >> 1, rows = Math.max(1, res.rows.length), h = 142 + (res.ok ? rows * 12 : 14), y = 18; R.panel(ctx, x, y, w, h);
    const why = { hull: 'HULL INTEGRITY LOST', battery: 'BATTERY EMPTY', abandoned: 'EXPEDITION ABANDONED' }[res.reason];
    R.text(ctx, res.ok ? 'EXTRACTION COMPLETE' : 'EXPEDITION FAILED', W / 2, y + 10, res.ok ? '#f5b53a' : C.bad, { align: 'center' }); let cy = y + 26;
    if (res.ok) {
      R.text(ctx, 'BANKED INTO THE LABORATORY', x + 12, cy, C.dim, { shadow: false }); cy += 12;
      if (!res.rows.length) { R.text(ctx, 'NOTHING WAS COLLECTED', x + 16, cy, '#7a6a58', { shadow: false }); cy += 12; }
      res.rows.forEach(q => { const n = Math.min(q.n, Math.floor(t / 4)), lab = q.lab === 'money' ? 'MONEY  +$' + q.n * X.resources.scrap.moneyPer : B.MATERIALS[q.lab].short; rect(ctx, q.col, x + 14, cy + 1, 6, 6); R.text(ctx, q.name, x + 24, cy, C.txt, { shadow: false }); R.text(ctx, 'x' + n + '  >  ' + lab, x + w - 12, cy, '#e8dcc0', { align: 'right', shadow: false }); cy += 12; });
    } else {
      R.text(ctx, why || 'SIGNAL LOST', W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 12; R.text(ctx, 'THE ROBOT WAS RECOVERED. THE CARGO WAS LOST.', W / 2, cy, C.dim, { align: 'center', shadow: false }); cy += 12;
      const lost = Object.keys(res.lost).filter(k => res.lost[k]).map(k => res.lost[k] + ' ' + X.resources[k].short).join('  '); R.text(ctx, lost ? 'LOST: ' + lost : 'NOTHING HAD BEEN COLLECTED', W / 2, cy, '#7a6a58', { align: 'center', shadow: false }); cy += 14;
    }
    cy += 4; [['TIME', mm(res.time)], ['HULL LEFT', res.hull + '%'], ['BATTERY LEFT', res.battery + '%'], ['SEED', String(u.seed)]].forEach(q => { R.text(ctx, q[0], x + 12, cy, C.dim, { shadow: false }); R.text(ctx, q[1], x + w - 12, cy, C.txt, { align: 'right', shadow: false }); cy += 11; });
    cy += 8; this.hits = []; const items = this.items(); items.forEach((s, i) => { const sel = i === this.menuSel; this.hits.push({ x: x + 20, y: cy - 4, w: w - 40, h: 16, i }); if (sel) R.panel(ctx, x + 24, cy - 3, w - 48, 14, 'sel'); R.text(ctx, s, W / 2, cy, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); cy += 16; });
    ctx.globalAlpha = 1;
  };
  /** pause menu drawn over the frozen expedition */
  G.drawExpPause = function (ctx) { this.drawExpedition(ctx); this.drawMenu(ctx, 'PAUSED', this.items(), 150, 86); R.text(ctx, 'SEED ' + this.exp.seed + '   CARGO IS LOST IF YOU ABANDON', W / 2, 188, C.dim, { align: 'center', shadow: false }); };
  /** menu actions of the expedition screens (called from Game.menuKey) */
  G.expMenu = function (s) {
    if (s === 'ABANDON EXPEDITION') { this.exp.abandon(); this.state = 'exped'; this.finishExpedition(); return true; }
    if (s === 'ANOTHER EXPEDITION') { this.startExpedition(); return true; }
    if (s === 'RETURN TO THE LAB') { const res = this.sum && this.sum.res; this.toLab(res ? (res.ok ? 'EXPEDITION COMPLETE: CARGO BANKED' : 'EXPEDITION FAILED: CARGO LOST') : null); return true; }
    return false;
  };
})();
