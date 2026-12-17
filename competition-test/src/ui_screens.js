/* Screens drawn outside the laboratory, rebuilt on the UI kit (src/ui.js): hunting HUD, extraction results, fight results, evolution card, menus, controls.
   They replace the old drawing methods on Game / Render so every screen shares one look. Game rules are untouched. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, U = B.UI, C = U.C, G = B.Game.prototype, T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c || C.txt, o);
  const cap = s => String(s).charAt(0) + String(s).slice(1).toLowerCase();
  const NAMES = { biomass: 'Common biomass', muscle: 'Muscle tissue', bone: 'Bone fragments', neural: 'Neural tissue', rare: 'Rare organic sample' };
  /** draw-only button for the keyboard/touch driven menus (hit rectangles are recorded by the caller in game.hits) */
  U.menuBtn = function (ctx, x, y, w, h, label, sel, o) { o = o || {}; R.panel(ctx, x, y, w, h, sel ? 'sel' : 'btn'); T(ctx, label, x + (w >> 1), y + Math.round((h - 7) / 2), sel ? (o.primary ? C.hi : C.hi) : C.txt, { align: 'center' }); };
  const keycap = (ctx, x, y, label, on) => { const w = Math.max(11, R.textW(label) + 5); ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, 11); ctx.fillStyle = on ? '#d8c8a0' : '#6a5a48'; ctx.fillRect(x + 1, y + 1, w - 2, 9); ctx.fillStyle = on ? '#fff4d0' : '#8a7860'; ctx.fillRect(x + 1, y + 1, w - 2, 1); T(ctx, label, x + (w >> 1), y + 2, C.ink, { align: 'center', shadow: false }); return w; };
  U.keycap = keycap;
  /** a centred row of key caps with labels (control reminders) */
  U.keyRow = function (ctx, items, y, alpha) {
    let w = 0; items.forEach(([k, l]) => { w += Math.max(11, R.textW(k) + 5) + R.textW(l) + 12; }); let x = 240 - w / 2; ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.fillStyle = 'rgba(10,6,8,0.6)'; ctx.fillRect(x - 6, y - 2, w + 6, 15);
    items.forEach(([k, l]) => { x += keycap(ctx, x, y, k, true) + 3; T(ctx, l, x, y + 2, C.txt, { shadow: false }); x += R.textW(l) + 9; }); ctx.globalAlpha = 1;
  };
  // ------------------------------------------------------------------------------------------------ HUNTING HUD
  const hb = (ctx, x, y, w, h, f, cols) => { ctx.fillStyle = C.ink; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#2a1618'; ctx.fillRect(x, y, w, h); const n = Math.round(w * Math.max(0, Math.min(1, f))); ctx.fillStyle = cols[1]; ctx.fillRect(x, y, n, h); ctx.fillStyle = cols[2]; ctx.fillRect(x, y, n, 1); ctx.fillStyle = cols[0]; ctx.fillRect(x, y + h - 1, n, 1); };
  function huntObjective(h) {
    const live = h.enemies.some(e => !e.dead), drops = h.loot.some(l => l.rest), ready = h.waveState.some(w => w.cleared), started = h.waveState.some(w => w.started);
    if (h.extractNear) return { text: h.heldCount ? 'Press ' + B.Input.label('evolve') + ' to extract with ' + h.heldCount + ' items' : 'Extract (nothing carried)', col: C.grn, key: B.Input.label('evolve') };
    if (h.contractDone) return { text: 'Contract done. Extract to bank it', col: C.grn };
    if (h.lv.quiet) return { text: h.f.x > 3320 ? 'Exit is ahead' : 'Find the extraction', col: C.amb };
    if (!started) return { text: 'Move right to find prey', col: C.amb };
    if (live) return { text: 'Defeat the prey' + (h.stat.kills ? ' (' + h.stat.kills + ' down)' : ''), col: C.amb };
    if (drops) return { text: 'Collect the dropped materials', col: C.amb };
    if (ready && h.heldCount) return { text: 'Extract safely, or push deeper', col: C.grn };
    return { text: ready ? 'Advance for more materials' : 'Move on', col: C.amb };
  }
  R.huntHud = function (ctx, g) {
    const h = g.hunt, f = h.f, d = f.def, hp = f.hp / f.stats.hp;
    // left cluster: portrait, health, stamina
    R.portrait(ctx, d, 8, 8); ctx.drawImage(R.img.portrait_frame, 4, 4);
    ctx.fillStyle = 'rgba(10,6,8,0.55)'; ctx.fillRect(46, 5, 150, 36); ctx.drawImage(U.icon('heart'), 50, 9); hb(ctx, 63, 10, 100, 7, hp, hp < 0.3 ? [C.ink, '#8a1c1c', '#e0584a'] : [C.ink, '#2a8a58', '#78dc98']); T(ctx, Math.ceil(f.hp) + '/' + f.stats.hp, 168, 9, hp < 0.3 ? C.red : C.txt, { shadow: false });
    ctx.fillStyle = '#f0c030'; ctx.fillRect(52, 25, 6, 7); ctx.fillStyle = C.ink; ctx.fillRect(54, 26, 2, 5); hb(ctx, 63, 26, 100, 5, f.st / f.stats.stamina, [C.ink, '#8f6a10', '#ffd860']); T(ctx, 'Stamina', 168, 25, C.dim, { shadow: false });
    // right cluster: zone, carried materials, objective, extraction
    const ob = huntObjective(h), cw = 156, cx = 480 - cw - 4, tx = cx + 6; let ch = 58; const showC = !!h.contract; if (showC) ch += 12;
    ctx.fillStyle = 'rgba(10,6,8,0.58)'; ctx.fillRect(cx, 4, cw, ch); ctx.fillStyle = 'rgba(245,181,58,0.5)'; ctx.fillRect(cx, 4, cw, 1);
    T(ctx, h.zoneName.charAt(0) + h.zoneName.slice(1).toLowerCase(), tx, 8, C.dim, { shadow: false }); if (h.heldValue) T(ctx, '$' + h.heldValue, cx + cw - 6, 8, C.amb, { align: 'right', shadow: false });
    B.MAT_ORDER.forEach((k, i) => { const px = tx + i * 29, n = h.held[k] || 0; ctx.drawImage(U.icon(k, !n), px, 19); T(ctx, String(n), px + 12, 20, n ? C.txt : C.mute, { shadow: false }); });
    T(ctx, ob.text, tx, 33, ob.col, { shadow: false }); const nx = h.lv.extract.map(e => e.x).filter(x => x > f.x - 20 && (x < 1900 || h.gateOpen)).sort((a, b) => a - b)[0], ready = h.waveState.some(w => w.cleared);
    if (nx !== undefined && !h.extractNear) T(ctx, 'Extraction ' + (nx > f.x ? '>>' : '<<') + (ready ? ' ready' : ''), tx, 45, ready ? C.grn : C.mute, { shadow: false });
    if (showC) { const c = h.contract; T(ctx, h.contractDone ? 'Contract done +$' + c.bonus : cap(c.text) + ' ' + h.cprog + '/' + c.n, tx, 57, h.contractDone ? C.grn : C.txt, { shadow: false }); }
    if (h.harvest) { const w = 50; ctx.fillStyle = C.ink; ctx.fillRect(240 - w / 2 - 1, 59, w + 2, 6); ctx.fillStyle = '#2a1618'; ctx.fillRect(240 - w / 2, 60, w, 4); ctx.fillStyle = '#9cf0c4'; ctx.fillRect(240 - w / 2, 60, Math.round(w * h.harvest.t / 70), 4); }
    if (h.prompt) { const w = R.textW(h.prompt) + 12; ctx.fillStyle = 'rgba(10,6,8,0.72)'; ctx.fillRect(240 - w / 2, 66, w, 13); ctx.fillStyle = 'rgba(156,240,196,0.6)'; ctx.fillRect(240 - w / 2, 66, w, 1); T(ctx, h.prompt, 240, 70, '#9cf0c4', { align: 'center' }); }
    if (h.notice.t > 0) { const w = R.textW(h.notice.text) + 16, a = Math.min(1, h.notice.t / 20); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(10,6,8,0.78)'; ctx.fillRect(240 - w / 2, 84, w, 14); ctx.fillStyle = 'rgba(245,181,58,0.7)'; ctx.fillRect(240 - w / 2, 84, w, 1); T(ctx, h.notice.text, 240, 88, C.amb, { align: 'center' }); ctx.globalAlpha = 1; }
    if (h.ko) { ctx.fillStyle = `rgba(10,4,6,${Math.min(0.75, h.ko.t / 80)})`; ctx.fillRect(0, 0, K.W, K.H); T(ctx, 'KNOCKED OUT', 240, 116, C.red, { align: 'center', outline: true, font: 'font_big' }); }
    // control reminder fades after the first ten seconds: key caps, not a sentence
    if (h.frame < 900 && !h.ko) { const a = Math.min(1, (900 - h.frame) / 120); ctx.globalAlpha = a * 0.95; const items = [[B.Input.label('left') + B.Input.label('right'), 'Move'], [B.Input.label('jump'), 'Jump'], [B.Input.label('atk'), 'Bite'], [B.Input.label('sprint'), 'Sprint'], [B.Input.label('feed'), 'Harvest']]; let w = 0; items.forEach(([k, l]) => { w += Math.max(11, R.textW(k) + 5) + R.textW(l) + 12; }); let x = 240 - w / 2; ctx.fillStyle = 'rgba(10,6,8,0.6)'; ctx.fillRect(x - 6, 251, w + 6, 15); items.forEach(([k, l]) => { x += keycap(ctx, x, 253, k, true) + 3; T(ctx, l, x, 255, C.txt, { shadow: false }); x += R.textW(l) + 9; }); ctx.globalAlpha = 1; }
  };
  // ------------------------------------------------------------------------------------------------ EXTRACTION RESULTS
  const clock = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  G.drawExtSum = function (ctx) {
    const u = this.sum, t = u.t; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); ctx.fillStyle = '#12100e'; for (let y = 0; y < K.H; y += 6) ctx.fillRect(0, y, K.W, 1);
    const w = 340, x = (K.W - w) >> 1, y = 5, h = 260, op = Math.min(1, t / 10); U.begin({ btns: [], mx: -1, my: -1, t });
    const p = U.panelBox(ctx, x, y, w, h, 'EXTRACTION COMPLETE', null, op); ctx.drawImage(U.icon('check'), x + w - 20, y + 6);
    const lx = x + 12, rw = w - 24; let cy = y + 28;
    U.heading(ctx, 'MATERIALS CARRIED OUT', lx, cy, rw); cy += 13; let shown = 0;
    if (!u.rows.length) { T(ctx, 'Nothing was carried out.', lx + 4, cy, C.mute); cy += 13; }
    u.rows.forEach((r, i) => { const rt = t - 10 - i * 7; if (rt < 0) return; shown++; const n = Math.min(r[1], Math.floor(rt / 2) + 1), key = r[3]; U.socket(ctx, key, lx, cy - 2, 14); T(ctx, NAMES[key], lx + 20, cy + 1, C.txt); T(ctx, 'x' + n, lx + rw - 70, cy + 1, C.hi, { align: 'right' }); T(ctx, '$' + n * B.MATERIALS[key].price, lx + rw, cy + 1, C.amb, { align: 'right' }); if (rt === 0) B.sound('loot'); cy += 13; });
    const tot = Math.min(u.value, Math.floor(Math.max(0, t - 12) * Math.max(2, u.value / 40))); ctx.fillStyle = '#4a3326'; ctx.fillRect(lx, cy, rw, 1); cy += 5; ctx.drawImage(U.icon('money'), lx, cy - 1); T(ctx, 'Materials worth', lx + 16, cy + 1, C.dim); T(ctx, '$' + tot, lx + rw, cy + 1, C.amb, { align: 'right', font: 'font_small' }); cy += 13;
    U.heading(ctx, 'HUNT REPORT', lx, cy, rw); cy += 13; const stats = [['Organisms defeated', u.kills], ['Containers smashed', u.smashed], ['Rare variants', u.rare], ['Time', clock(u.time)]];
    stats.forEach(([a, v], i) => { const sx = lx + 4 + (i % 2) * (rw / 2 + 4), sw = rw / 2 - 8; T(ctx, a, sx, cy, C.dim); T(ctx, String(v), sx + sw, cy, a === 'Rare variants' && v ? '#f5d060' : C.txt, { align: 'right' }); if (i % 2) cy += 11; });
    T(ctx, 'Condition', lx + 4, cy, C.dim); hb(ctx, lx + 100, cy + 1, 110, 6, u.hp / 100, u.hp < 35 ? [C.ink, '#8a1c1c', '#e0584a'] : [C.ink, '#2a8a58', '#78dc98']); T(ctx, u.hp + '%', lx + rw, cy, C.txt, { align: 'right' }); cy += 13;
    U.heading(ctx, 'RESEARCH', lx, cy, rw); cy += 13; let any = false;
    (u.prog || []).forEach(r => { any = true; ctx.drawImage(U.icon(U.adaptIcon(r.id)), lx + 2, cy - 1); T(ctx, cap(r.name), lx + 18, cy, C.txt); U.bar(ctx, lx + 160, cy + 1, 80, 5, r.to / r.goal, U.AMBER, { key: 'xs' + r.id }); T(ctx, r.to + '/' + r.goal, lx + rw, cy, r.to >= r.goal ? C.grn : C.txt, { align: 'right' }); if (r.to >= r.goal && r.from < r.goal) T(ctx, 'READY', lx + 252, cy, C.hi, { shadow: false }); cy += 11; });
    if (u.contract) { any = true; ctx.drawImage(U.icon('kill'), lx + 2, cy - 1); T(ctx, 'Contract complete: ' + cap(u.contract.name) + ' +$' + u.contract.bonus, lx + 18, cy, C.grn); cy += 11; }
    if (!any) T(ctx, 'No research progress this hunt.', lx + 4, cy, C.mute);
    // next actions
    const by = y + h - 24; this.hits = []; [['TO THE LABORATORY', 0], ['FEED THE SPECIMEN', 1]].forEach(([l, i]) => { const bx = x + 12 + i * (rw / 2 + 4), bw = rw / 2 - 4, sel = (this.sum.sel | 0) === i && t > 20; this.hits.push({ x: bx, y: by, w: bw, h: 18, i }); U.menuBtn(ctx, bx, by, bw, 18, l, sel); });
    p.done();
  };
  // ------------------------------------------------------------------------------------------------ MENUS
  G.drawMenu = function (ctx, title, items, x, y) {
    const w = 180, rh = 18, h = 16 + items.length * rh + (title ? 18 : 0); R.panel(ctx, x, y, w, h); let cy = y + 8;
    if (title) { T(ctx, title, x + w / 2, cy + 1, C.amb, { align: 'center' }); ctx.fillStyle = '#4a3326'; ctx.fillRect(x + 10, cy + 12, w - 20, 1); cy += 18; }
    items.forEach((s, i) => { const sel = i === this.menuSel; (this.hits = this.hits || []).push({ x: x + 6, y: cy - 1, w: w - 12, h: rh - 1, i }); U.menuBtn(ctx, x + 6, cy - 1, w - 12, rh - 2, s, sel); cy += rh; });
  };
  G.drawControls = function (ctx) {
    const In = B.Input, cap = In.cap; ctx.fillStyle = 'rgba(10,6,8,0.82)'; ctx.fillRect(0, 0, K.W, K.H); const acts = Object.keys(B.ACTION_LABEL), rh = 12, h = 62 + (acts.length + 2) * rh;
    const x = 100, y = Math.max(3, (K.H - h) >> 1), w = 280; R.panel(ctx, x, y, w, h); T(ctx, 'CONTROLS', x + w / 2, y + 8, C.amb, { align: 'center' }); ctx.fillStyle = '#4a3326'; ctx.fillRect(x + 10, y + 19, w - 20, 1);
    this.hits = []; let cy = y + 25;
    acts.forEach((a, i) => {
      const sel = i === this.sel, mine = cap && cap.action === a, other = cap && cap.stage === 'conflict' && cap.other === a; this.hits.push({ x: x + 6, y: cy - 3, w: w - 12, h: rh, i });
      if (sel) R.panel(ctx, x + 6, cy - 3, w - 12, rh, 'sel'); T(ctx, B.ACTION_LABEL[a], x + 14, cy, sel ? C.hi : other ? C.red : C.dim);
      const lab = mine ? (cap.stage === 'conflict' ? In.pretty(cap.code) + '?' : 'PRESS A KEY') : In.label(a), kw = Math.max(11, R.textW(lab) + 7);
      ctx.fillStyle = C.ink; ctx.fillRect(x + w - 14 - kw, cy - 2, kw, 10); ctx.fillStyle = mine ? '#8a2a20' : other ? '#9a4a20' : '#d8c8a0'; ctx.fillRect(x + w - 13 - kw, cy - 1, kw - 2, 8); T(ctx, lab, x + w - 14 - (kw >> 1), cy, mine ? C.hi : C.ink, { align: 'center', shadow: false }); cy += rh;
    });
    [['RESET TO DEFAULTS', acts.length, In.isDefault()], ['BACK', acts.length + 1, false]].forEach(([t, i, dis]) => { const sel = this.sel === i; this.hits.push({ x: x + 6, y: cy - 3, w: w - 12, h: rh, i }); if (sel) R.panel(ctx, x + 6, cy - 3, w - 12, rh, 'sel'); T(ctx, t, x + w / 2, cy, sel ? C.hi : dis ? C.mute : C.dim, { align: 'center' }); cy += rh; });
    ctx.fillStyle = '#4a3326'; ctx.fillRect(x + 10, y + h - 29, w - 20, 1);
    const msg = !cap ? 'ENTER: CHANGE KEY    ESC: BACK    ARROWS: SELECT' : cap.stage === 'conflict' ? In.pretty(cap.code) + ' IS USED BY ' + B.ACTION_LABEL[cap.other] : cap.msg || 'PRESS THE NEW KEY FOR ' + B.ACTION_LABEL[cap.action];
    const sub = !cap ? 'AUTO-SAVED.  DOUBLE-TAP A DIRECTION TO RUN' : cap.stage === 'conflict' ? 'ENTER: SWAP THE TWO     ESC: CANCEL' : 'ESC: CANCEL     (ENTER AND ESC ARE RESERVED)';
    T(ctx, msg, x + w / 2, y + h - 25, cap ? C.hi : C.mute, { align: 'center', shadow: false }); T(ctx, sub, x + w / 2, y + h - 15, C.mute, { align: 'center', shadow: false });
  };
  // ------------------------------------------------------------------------------------------------ EVOLUTION CARD
  G.drawCard = function (ctx) {
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); R.arena(ctx, 480, 0, 5); ctx.fillStyle = 'rgba(10,6,8,0.72)'; ctx.fillRect(0, 0, K.W, K.H);
    const x = 70, y = 8, w = 340, h = 248; R.panel(ctx, x, y, w, h); T(ctx, 'EVOLVED: STAGE II', x + w / 2, y + 11, C.amb, { align: 'center', font: 'font_big', outline: true });
    const d = B.STAGES[2], im = d.sheets.idle, fi = Math.floor(this.t / 4) % d.anims.idle.frames; U.inset(ctx, x + 100, y + 28, 140, 80, '#241816'); ctx.save(); ctx.beginPath(); ctx.rect(x + 101, y + 29, 138, 78, 0); ctx.clip(); ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(x + 140, y + 104, 60, 2); ctx.drawImage(im, fi * d.cell[0], 0, d.cell[0], d.cell[1], x + w / 2 - d.anchor[0], y + 104 - d.anchor[1], d.cell[0], d.cell[1]); ctx.restore();
    let cy = y + 116; U.heading(ctx, 'NEW ABILITIES', x + 12, cy, w - 24); cy += 14; [['Leap', 'Jump over danger'], ['Crouch', 'Duck under mid attacks'], ['High / low strikes', 'Hit the right height'], ['Block', 'Stop incoming damage']].forEach(([a, b], i) => { const ax = x + 12 + (i % 2) * 160, ay = cy + Math.floor(i / 2) * 22; ctx.drawImage(U.icon('check'), ax, ay); T(ctx, a, ax + 14, ay, C.txt); T(ctx, b, ax + 14, ay + 9, C.mute, { shadow: false }); });
    cy += 44; U.inset(ctx, x + 12, cy, w - 24, 32, '#241a10'); T(ctx, 'THE FIRST OFFICIAL FIGHT', x + 20, cy + 5, C.hi); T(ctx, 'You against the Leech. It is faster and heavier. Watch its tells,', x + 20, cy + 16, C.dim, { shadow: false }); T(ctx, 'block, then strike back.', x + 20, cy + 25, C.dim, { shadow: false });
    this.hits = []; const it = this.items(); this.drawMenu(ctx, null, it, 150, 220);
  };
  // ------------------------------------------------------------------------------------------------ FIGHT RESULTS
  G.drawEnd = function (ctx) {
    const m = this.match, r = m.result || {}, win = r.winner === 0, draw = r.winner === -1, story = this.mode === 'story', t = this.endT = (this.endT || 0) + 1; if (this.state !== 'end') this.endT = 0;
    ctx.fillStyle = 'rgba(10,6,8,0.78)'; ctx.fillRect(0, 0, K.W, K.H); const x = 40, y = 10, w = 400, h = 250; R.panel(ctx, x, y, w, h);
    const col = draw ? C.txt : win ? C.amb : C.red; T(ctx, draw ? 'DRAW' : win ? 'VICTORY' : 'DEFEAT', x + w / 2, y + 10, col, { align: 'center', font: 'font_big', outline: true });
    { const FS = B.FightStyle; if (!this.fsInfo || this.fsInfo.m !== m) { const st = FS && win ? FS.style(m, 0) : null, mt = FS ? FS.metrics(m, 0) : []; this.fsInfo = { m, lines: (st ? [[st.name + '  -  ' + st.why, true]] : []).concat(mt.map(q => [q, false])) }; }      // one earned style, then the lineage's own numbers, then the plain summary: one line that changes every 2.5 s
      const plain = r.rounds ? 'Rounds won  ' + r.rounds[0] + ' - ' + r.rounds[1] : (r.timeout ? 'Time over' : 'Knockout') + ' after ' + (m.fightFrames / 60).toFixed(1) + ' seconds', lines = this.fsInfo.lines.concat([[plain, null]]), cur = lines[Math.floor(t / 150) % lines.length];
      T(ctx, cur[0], x + w / 2, y + 32, cur[1] === true ? (Math.floor(t / 12) % 2 ? C.hi : C.amb) : cur[1] === false ? C.grn : C.dim, { align: 'center' }); }
    [0, 1].forEach(i => { const f = m.fighters[i], px = i ? x + w - 60 : x + 20; R.portrait(ctx, f.def, px + 4, y + 46); ctx.drawImage(R.img.portrait_frame, px, y + 42); T(ctx, f.def.short, px + 20, y + 85, i === 0 ? C.amb : C.txt, { align: 'center' }); });
    const sx = x + 90, sw = w - 180; let cy = y + 46; const get = (s, p) => p.split('.').reduce((o, k) => o[k], s);
    [['Damage dealt', 'dealt'], ['Damage taken', 'taken'], ['Best combo', 'combo'], ['Counter hits', 'counters'], ['Specials used', 'specials'], ['Blocks', 'blocks'], ['Guard breaks', 'guardBreaks'], ['Evasions', 'evades']].forEach(([a, p]) => { const v0 = Math.round(get(m.stats[0], p)), v1 = Math.round(get(m.stats[1], p)); T(ctx, String(v0), sx + 4, cy, v0 > v1 ? C.hi : C.txt); T(ctx, a, sx + sw / 2, cy, C.dim, { align: 'center', shadow: false }); T(ctx, String(v1), sx + sw - 4, cy, v1 > v0 ? C.hi : C.txt, { align: 'right' }); cy += 11; });
    cy = y + 142; if (story) {
      const d = this.S(); U.heading(ctx, win ? 'REWARDS' : 'RESULT', x + 14, cy, w - 28); cy += 14;
      if (win) { const prize = this.reward || 0, shown = Math.min(prize, Math.floor(t * Math.max(3, prize / 50))); ctx.drawImage(U.icon('money'), x + 16, cy - 1); T(ctx, 'Prize money', x + 32, cy, C.txt); T(ctx, '+$' + shown, x + 200, cy, C.amb, { align: 'right' }); T(ctx, 'Total $' + d.money, x + w - 16, cy, C.dim, { align: 'right' }); cy += 12; const sp = this.spoils; if (sp) T(ctx, 'Tissue  ' + Object.keys(sp.mats).map(k => '+' + sp.mats[k] + ' ' + B.MATERIALS[k].short).join('  ') + (sp.money ? '  (extra sold +$' + sp.money + ')' : ''), x + 16, cy, C.hi, { shadow: false }); else T(ctx, 'Championship record: ' + (d.wins || 0) + ' wins, ' + (d.losses || 0) + ' losses', x + 16, cy, C.dim, { shadow: false }); if (this.newRecord && !sp) T(ctx, 'NEW RECORD: ' + m.stats[0].combo + ' HIT COMBO', x + w - 16, cy, Math.floor(t / 20) % 2 ? C.hi : C.amb, { align: 'right', shadow: false }); cy += 12; }
      else { const on = (m.fighters[1].def.name || 'The opponent'); const bad = !B.Lab.canFight(); T(ctx, on + ' wins. ' + (bad ? 'CRITICAL INJURY: it cannot fight again.' : 'Your specimen is WOUNDED.'), x + 16, cy, bad ? C.amb : C.dim, { shadow: false }); cy += 10; T(ctx, bad ? 'Treat it at the medical station first.' : 'Lose again untreated and it cannot fight.', x + 16, cy, C.dim, { shadow: false }); cy += 12;
        (this.coach || []).slice(0, 2).forEach((c, i) => { T(ctx, '> ' + c.text, x + 16, cy, C.txt, { shadow: false }); cy += 10; if (i === 0 || cy < y + h - 62) { T(ctx, c.tip, x + 24, cy, C.hi, { shadow: false }); cy += 11; } }); }
      (this.prog || []).forEach(rw => { ctx.drawImage(U.icon(U.adaptIcon(rw.id)), x + 16, cy - 1); T(ctx, cap(rw.name), x + 32, cy, C.txt); U.bar(ctx, x + 190, cy + 1, 80, 5, rw.to / rw.goal, U.AMBER, { key: 'es' + rw.id }); T(ctx, rw.to + '/' + rw.goal, x + 276, cy, rw.to >= rw.goal ? C.grn : C.txt); if (rw.to >= rw.goal && rw.from < rw.goal) T(ctx, 'READY', x + 316, cy, C.hi, { shadow: false }); cy += 11; });
      if (win) { const ev = B.Lab.evoStatus(); if (!ev.final) { const wn = ev.items.find(i => i.label === 'CHAMPIONSHIP WINS'); if (wn) { ctx.drawImage(U.icon('stage'), x + 16, cy - 1); T(ctx, 'Wins toward Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][ev.next] + ': ' + wn.have + '/' + wn.need, x + 32, cy, wn.ok ? C.grn : C.txt); cy += 11; } } }
    } else if (this.mode === 'prologue') { T(ctx, win ? 'THE PIT ROARS. THE LABORATORY IS NEXT.' : 'THE HOUSE FIGHTER FALLS. NOTHING IS LOST.', x + w / 2, cy + 4, win ? C.amb : C.dim, { align: 'center' }); T(ctx, 'Your own specimen is waiting. Train it, and it will fight better than this.', x + w / 2, cy + 18, C.mute, { align: 'center', shadow: false }); }
    else { T(ctx, 'Press R for a rematch or Esc for the title.', x + w / 2, cy + 8, C.mute, { align: 'center', shadow: false }); }
    const it = this.items(); this.hits = this.hits || []; const bw = it.length === 3 ? 120 : 150, gap = 8, tw = it.length * bw + (it.length - 1) * gap; let bx = x + (w - tw) / 2; this.menuSel = Math.min(this.menuSel, it.length - 1); it.forEach((s, i) => { this.hits.push({ x: bx, y: y + h - 28, w: bw, h: 19, i }); U.menuBtn(ctx, bx, y + h - 28, bw, 19, cap(s), i === this.menuSel); bx += bw + gap; });
  };
  // ------------------------------------------------------------------------------------------------ FIGHTING HUD: the abilities along the bottom, with key caps and an explicit reason when unavailable
  /* 007's ability badges, in the order of assets/ui/abilities.png (28 px each, tools/build_art_sheet.py) */
  const ABILITY = ['RAVENOUS BITE', 'TENDRIL LASH', 'CARAPACE GUARD', 'SEISMIC SLAM', 'BONE BREAKER', 'LIVING FORTRESS', 'PREDATORY DASH', 'AERIAL REND', 'PHANTOM STRIKE', 'APEX PREDATOR'];
  /* the ability dock: one compact copper card per unlocked special (read from the fighter's own move list), centred along the bottom edge. Icon, key, name and BIO cost; no permanent messages. */
  const ICON14 = {};      // the 28 px ability art at an exact half (2 x 2 average): 14 px icons
  const icon14 = art => { if (ICON14[art]) return ICON14[art]; const c = document.createElement('canvas'); c.width = c.height = 14; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(R.img.abilities, art * 28, 0, 28, 28, 0, 0, 14, 14); return (ICON14[art] = c); };
  const miniKey = (ctx, x, y, label, on) => { const w = Math.max(11, R.textW(label) + 5); ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, 11); ctx.fillStyle = on ? '#d8c8a0' : '#6a5a48'; ctx.fillRect(x + 1, y + 1, w - 2, 9); ctx.fillStyle = on ? '#fff4d0' : '#8a7860'; ctx.fillRect(x + 1, y + 1, w - 2, 1); T(ctx, label, x + 1 + ((w - 2 - R.textW(label) + 1) >> 1), y + 2, C.ink, { shadow: false }); return w; };
  R.abilityHud = function (ctx, g, f, t) {
    const moves = f.def.moves, list = Object.keys(moves).filter(k => /^special\d+$/.test(k) && moves[k]).sort().map(k => ({ mk: k, mv: moves[k], act: 'sp' + k.slice(7) })).filter(q => B.Input.keys && B.Input.keys[q.act]);
    if (!list.length || (B.LineageCues && B.LineageCues.line(g))) return;      // the opening line takes the card's place during the count
    const H = 27, gap = 5, my = K.H - 4 - H, full = list.map(q => { const nm = U.fitText ? U.fitText(cap(q.mv.name || 'Special'), 104) : cap(q.mv.name || 'Special'), kl = B.Input.label(q.act); return { q, nm, kl, w: Math.max(84, Math.min(156, 28 + Math.max(R.textW(nm), R.textW(q.mv.bioCost + ' BIO')) + 6 + Math.max(11, R.textW(kl) + 5) + 11)) }; });
    let compact = full.reduce((a, c) => a + c.w, 0) + gap * (full.length - 1) > K.W - 16; const cw = 54;
    const total = compact ? list.length * cw + gap * (list.length - 1) : full.reduce((a, c) => a + c.w, 0) + gap * (full.length - 1); let x = Math.round(240 - total / 2);
    full.forEach(c => {
      const { q, nm, kl } = c, mv = q.mv, w = compact ? cw : c.w, okBio = f.bio >= mv.bioCost, okSt = f.st >= f.cost(mv.stamina), ready = okBio && okSt, art = ABILITY.indexOf(mv.name), live = f.moveId === q.mk;
      U.plateBox(ctx, x, my, w, H);
      const ix = x + 9, iy = my + 7;
      if (art >= 0 && R.img.abilities) ctx.drawImage(icon14(art), ix, iy); else if (R.img.icon_frame) { ctx.fillStyle = C.ink; ctx.fillRect(ix, iy, 14, 14); }
      if (!ready) { ctx.fillStyle = 'rgba(10,6,8,0.6)'; ctx.fillRect(ix, iy, 14, 14); }
      const costCol = !okBio ? '#b8584a' : !okSt ? '#c8a050' : '#9cf0c4', bars = mv.bioCost / 10;
      const pips = (px, py) => { for (let i = 0; i < Math.ceil(bars); i++) { const whole = i + 1 <= bars, have = f.bio >= (whole ? i + 1 : bars) * 10; ctx.fillStyle = '#0b0807'; ctx.fillRect(px + i * 5, py, 4, 7); ctx.fillStyle = have ? '#9cf0c4' : '#5a3a32'; ctx.fillRect(px + i * 5, py + (whole ? 0 : 3), 3, whole ? 7 : 4); } };
      if (compact) { pips(ix + 17, iy); miniKey(ctx, x + w - 9 - Math.max(11, R.textW(kl) + 5) - 1, my + 8, kl, ready); }
      else { T(ctx, nm, x + 28, my + 5, ready ? '#f0d8a0' : C.mute, { shadow: false }); pips(x + 28, my + 15); const kw = Math.max(11, R.textW(kl) + 5); miniKey(ctx, x + w - 10 - kw, my + 8, kl, ready); }
      if (ready && Math.floor(t / 30) % 2 === 0) { ctx.fillStyle = 'rgba(156,240,196,0.7)'; ctx.fillRect(ix, iy + 15, 14, 1); }
      if (live) { ctx.fillStyle = 'rgba(255,230,160,0.28)'; ctx.fillRect(x + 6, my + 5, w - 12, H - 10); }
      x += w + gap;
    });
  };
})();
