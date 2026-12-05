/* Evolutionary lineages: form resolution, genetic compatibility, the divergence screen and the mutation sequence.
   Data: data/lineages.js (lineages + gene config), data/lineage_forms.js (generated Stage III forms of the two new lineages).
   Resolution: B.STAGES[n] is remapped in place to the chosen lineage by Lineage.apply(), so every existing system that asks for "the form of stage n" (fights, hunts, training,
   chamber, portraits, dev tools) gets the right form without a second code path. A stage with no built form for the lineage resolves to null: it never falls back to Devourer art.
   The mutation is one transaction: confirm() consumes the cost and records `save.mutation`; finish() applies it exactly once (also after a reload or a skipped sequence). */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, U = B.UI, UC = U.C, GE = B.GENE;
  const T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c || UC.txt, o);
  const Ln = B.Lineage = { dev: false, ui: { btns: [], mx: -1, my: -1, t: 0 } };
  B.STAGES_BASE = B.STAGES.slice();                       // the Devourer line (and the shared Stages I-II) as shipped
  Object.values(B.lineageForms || {}).forEach(d => { d.stageNo = d.stage; d.roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][d.stage]; d.title = ['', 'SPECIMEN', 'ADAPTATION', 'MUTATION', 'FORTIFICATION', 'EVOLUTION', 'ABERRATION'][d.stage]; B.creatures[d.id] = d; });
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  // ------------------------------------------------------------------ resolution
  /** form of a stage for a lineage (Stages I-II are shared); null when that form does not exist yet */
  Ln.form = (stage, lin) => { if (stage < 3) return B.STAGES_BASE[stage] || null; const l = B.LINEAGES[lin || 'devourer'], id = l && l.forms[stage]; return (id && B.creatures[id]) || null; };
  Ln.current = () => { const d = B.Save && B.Save.data; return d ? (d.lineage || ((d.stage || 1) >= 3 ? 'devourer' : null)) : null; };
  Ln.ready = id => { const l = B.LINEAGES[id]; return !!l && (l.ready || Ln.dev) && !!Ln.form(3, id); };
  Ln.readyList = () => B.LINEAGE_ORDER.filter(Ln.ready);
  /** point B.STAGES at one lineage (default: the saved one; before the choice, the Devourer table) */
  Ln.apply = lin => { lin = lin || Ln.current() || 'devourer'; for (let n = 3; n <= 6; n++) B.STAGES[n] = Ln.form(n, lin); Ln.cur = lin; return lin; };
  /** the divergence event happens once, when Stage II is ready to become Stage III and at least two lineages can actually be played */
  Ln.divergenceOpen = () => { const d = B.Save.data; return (d.stage || 1) === 2 && !d.lineage && !d.mutation && Ln.readyList().length >= 2; };
  // ------------------------------------------------------------------ genetic compatibility
  Ln.gene = () => { const lab = B.Lab.lab(); return lab.gene || (lab.gene = { fights: 0 }); };
  /** add the successful events of one fight or hunt: every counter is capped per event (cap) and keeps growing only toward its lifetime goal */
  Ln.record = (T, o) => {
    const g = Ln.gene(); o = o || {}; g.fights = (g.fights || 0) + 1;
    Object.keys(GE.counters).forEach(k => { const c = GE.counters[k], v = k === 'extract' ? (o.extracted ? 1 : 0) : (T && T[k]) || 0; if (v > 0) g[k] = Math.min(c.goal * 2, (g[k] || 0) + Math.min(c.cap, v)); });
  };
  Ln.fed = () => { const g = Ln.gene(); g.feed = Math.min(GE.counters.feed.goal * 2, (g.feed || 0) + 1); };
  /** per-lineage compatibility 0..100 and the recommendation (null while there is too little evidence or no clear lead) */
  Ln.compat = () => {
    const g = Ln.gene(), scores = {}, L = B.Lab;
    B.LINEAGE_ORDER.forEach(id => {
      const w = GE.weights[id]; let sum = 0, tot = 0;
      Object.keys(w).forEach(k => { tot += w[k]; if (k === 'adapt') { const a = GE.adapt[id]; sum += w[k] * Math.min(1, a.reduce((s, x) => s + L.lvl(x), 0) / (2 * a.length)); } else sum += w[k] * Math.min(1, (g[k] || 0) / GE.counters[k].goal); });
      scores[id] = Math.round(sum / tot * 100);
    });
    const neutral = (g.fights || 0) < GE.minFights, ord = B.LINEAGE_ORDER.slice().sort((a, b) => scores[b] - scores[a]);
    const rec = !neutral && scores[ord[0]] >= GE.floor && scores[ord[0]] - scores[ord[1]] >= GE.margin ? ord[0] : null;
    return { scores, neutral, rec, fights: g.fights || 0 };
  };
  // ------------------------------------------------------------------ the transaction
  /** consume the evolution cost and record the pending mutation in one save. Returns false (and changes nothing) unless every requirement is met. */
  Ln.confirm = lin => {
    const L = B.Lab, d = B.Save.data; if (!Ln.divergenceOpen() || !Ln.ready(lin) || !L.evoStatus().ok || !L.evolve()) return false;
    d.lineage = lin; d.divergence = 'done'; d.mutation = { to: 3, lineage: lin }; B.Save.save(); return true;
  };
  /** apply the recorded mutation exactly once (sequence end, skip, or a reload in the middle of it) */
  Ln.finish = () => {
    const d = B.Save.data, m = d.mutation; if (!m) return false;
    d.mutation = null; d.lineage = m.lineage; B.Lab.lab().seenEvo[2] = true; B.Lab.applyEvolution(m.to); Ln.apply(m.lineage); return true;
  };
  Ln.afterLoad = () => { const d = B.Save.data; if (d.mutation) Ln.finish(); Ln.apply(); };
  { const ld = B.Save.load, rs = B.Save.reset; B.Save.load = function () { const r = ld.call(this); Ln.afterLoad(); return r; }; B.Save.reset = function () { const r = rs.call(this); Ln.apply(); return r; }; }
  // ------------------------------------------------------------------ drawing helpers
  let TCX = 245, TBASE = 172; const TANK = { x: 186, y: 72, w: 118, h: 100 };
  /** follow the tank of the lab that is installed (scene 1 small glass, scene 2 wide glass) */
  const geo = () => { const q = B.Lab.geom && B.Lab.geom(); if (!q) return; Object.assign(TANK, q.tank); TCX = q.cx; TBASE = q.base; };
  const frameOf = (d, t, anim) => { const a = d.anims[anim || 'idle'], f = Math.floor(t / (a.ticks || 4)) % a.frames; return f; };
  /** a creature's idle frame with its feet at (x, y) */
  const drawForm = (ctx, d, t, x, y, o) => { o = o || {}; const f = frameOf(d, t), [cw, ch] = d.cell, [ax, ay] = d.anchor, sh = d.sheets && d.sheets.idle; if (!sh) return; ctx.save(); if (o.alpha !== undefined) ctx.globalAlpha = o.alpha; ctx.drawImage(sh, f * cw, 0, cw, ch, Math.round(x - ax), Math.round(y - ay), cw, ch); ctx.restore(); };
  const sil = typeof document !== 'undefined' ? document.createElement('canvas') : {}; let silG = null;
  const drawSil = (ctx, d, t, x, y, col, alpha) => {
    const f = frameOf(d, t), [cw, ch] = d.cell, [ax, ay] = d.anchor, sh = d.sheets && d.sheets.idle; if (!sh) return;
    if (sil.width !== cw || sil.height !== ch) { sil.width = cw; sil.height = ch; silG = sil.getContext('2d'); } silG.globalCompositeOperation = 'source-over'; silG.clearRect(0, 0, cw, ch); silG.drawImage(sh, f * cw, 0, cw, ch, 0, 0, cw, ch);
    silG.globalCompositeOperation = 'source-in'; silG.fillStyle = col; silG.fillRect(0, 0, cw, ch); ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(sil, Math.round(x - ax), Math.round(y - ay)); ctx.restore();
  };
  const ease = x => x * x * (3 - 2 * x), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const vignette = (ctx, a) => { ctx.fillStyle = `rgba(6,2,4,${a})`; ctx.fillRect(0, 0, K.W, K.H); };
  // ------------------------------------------------------------------ states: g.dv (divergence) and g.mu (mutation)
  Ln.begin = (g, dev) => { g.dv = { t: 0, step: 'event', sel: 1, dev: !!dev, focus: 0, seen: {}, msg: '' }; g.state = 'diverge'; Ln.ui.btns = []; B.sound('evoCharge'); };
  Ln.leave = g => { const dev = g.dv && g.dv.dev; g.dv = null; if (dev && g.devBack) g.devBack(); else { g.toLab(); } };
  Ln.startMutation = (g, lin, dev) => { g.dv = null; g.mu = { t: 0, dur: 720, lin, dev: !!dev, from: Math.max(1, B.Lab.stage()) }; g.state = 'mutate'; Ln.ui.btns = []; B.sound('evoCharge'); };
  /** the same completion path for the end of the sequence and for skipping it */
  Ln.endMutation = g => {
    const mu = g.mu; if (!mu || mu.done) return; mu.done = true; const l = B.LINEAGES[mu.lin];
    if (!mu.dev) { Ln.finish(); g.mu = null; g.toLab('STAGE III - ' + l.name + ' LINEAGE. NEW ABILITY: ' + l.ability.name); if (B.Lab.ui) { B.Lab.ui.open = 'chamber'; B.Lab.ui.tab.chamber = 'status'; } }
    else { g.mu = null; if (g.devBack) g.devBack(); else g.toLab(); }
  };
  Ln.tick = g => {
    if (g.state === 'diverge') {
      const dv = g.dv; if (!dv) return; dv.t++;
      if (dv.step === 'event') { if (dv.t % 50 === 0) B.sound('heartbeat'); if (dv.t % 37 === 0) B.sound('evoCrackle'); }
      else if (dv.t % 90 === 0) B.sound('heartbeat');
    } else if (g.state === 'mutate') {
      const mu = g.mu; if (!mu) return; const t = ++mu.t, R0 = Math.random;
      if (t < 240) { if (t % Math.max(14, Math.round(52 - t * 0.16)) === 0) B.sound('heartbeat'); }
      else if (t < 420) { if (t % 22 === 0) B.sound('heartbeat'); if (t % 9 === 0 && R0() < 0.7) B.sound('evoCrunch', (t - 240) / 180); }
      if (t === 120) B.sound('door'); if (t === 240) B.sound('evoBurst'); if (t === 360) B.sound('evoClimax'); if (t === 420) B.sound('evoReveal'); if (t > 420 && t % 12 === 0 && R0() < 0.6) B.sound('evoSparkle');
      if (t >= mu.dur) Ln.endMutation(g);
    }
  };
  Ln.key = (g, k) => {
    if (g.state === 'mutate') { if (k === 'ok' || k === 'back') Ln.endMutation(g); return; }
    const dv = g.dv; if (!dv) return;
    if (dv.step === 'event') { if (dv.t > 90 && k === 'ok') { dv.step = 'choose'; dv.t = 0; B.sound('ui'); } else if (k === 'back' && dv.t > 20) Ln.leave(g); return; }
    if (dv.step === 'confirm') {
      if (k === 'left' || k === 'right' || k === 'up' || k === 'down') { dv.focus = 1 - dv.focus; B.sound('ui'); }
      else if (k === 'back') { dv.step = 'choose'; B.sound('ui'); }
      else if (k === 'ok' && dv.t > 30) { if (dv.focus === 1) Ln.initiate(g); else { dv.step = 'choose'; B.sound('ui'); } }
      return;
    }
    if (k === 'left' || k === 'right') { dv.sel = (dv.sel + (k === 'left' ? 2 : 1)) % 3; dv.seen[dv.sel] = 1; B.sound('ui'); }
    else if (k === 'ok') Ln.openConfirm(g); else if (k === 'back') Ln.leave(g);
  };
  Ln.openConfirm = g => { const dv = g.dv, id = B.LINEAGE_ORDER[dv.sel]; if (!Ln.ready(id)) { B.sound('ui'); return; } dv.step = 'confirm'; dv.focus = 0; dv.t = 0; B.sound('ui'); };
  Ln.initiate = g => {
    const dv = g.dv, id = B.LINEAGE_ORDER[dv.sel]; if (!Ln.ready(id)) return;
    if (!dv.dev && !Ln.confirm(id)) { dv.step = 'choose'; dv.msg = 'REQUIREMENTS NO LONGER MET'; return; }
    Ln.startMutation(g, id, dv.dev);
  };
  Ln.move = (x, y) => { Ln.ui.mx = x; Ln.ui.my = y; };
  Ln.click = (g, x, y) => {
    Ln.move(x, y); const b = Ln.ui.btns; for (let i = b.length - 1; i >= 0; i--) { const q = b[i]; if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) { if (q.on) q.fn(); else B.sound('ui'); return; } }
    if (g.state === 'mutate') Ln.endMutation(g);
  };
  // ------------------------------------------------------------------ the divergence screens
  const bg = (ctx, g, dim) => { B.Lab.drawScene(ctx, g, null, false); vignette(ctx, dim); };
  const warnStrip = (ctx, t, y) => { for (let x = -16 + (t >> 1) % 16; x < K.W; x += 16) { ctx.fillStyle = (x / 16 | 0) % 2 ? '#2a1a14' : '#c8861a'; ctx.fillRect(x, y, 8, 4); } };
  const drawEvent = (ctx, g, dv) => {
    const t = dv.t, ui = Ln.ui; bg(ctx, g, 0.5 + 0.08 * Math.sin(t * 0.08));
    const fl = (t % 60) < 30; ctx.fillStyle = `rgba(200,40,30,${fl ? 0.1 : 0.03})`; ctx.fillRect(0, 0, K.W, K.H); warnStrip(ctx, t, 22); warnStrip(ctx, t, 244);
    geo(); const d = Ln.form(2, null) || B.STAGES_BASE[2]; drawForm(ctx, d, t, TCX, TBASE, { alpha: 0.9 });
    const show = n => Math.min(1, Math.max(0, (t - n) / 24)); let a = show(10);
    ctx.globalAlpha = a; R.panel(ctx, 40, 40, 400, 38); T(ctx, 'GENETIC DIVERGENCE DETECTED', 240, 52, fl ? UC.red : '#ffb0a0', { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1;
    const lines = [B.nameSub('SPECIMEN 007 HAS REACHED A CRITICAL DEVELOPMENTAL THRESHOLD.'), 'THREE VIABLE MUTATION PATHWAYS HAVE EMERGED FROM ITS ACCUMULATED', 'COMBAT AND BIOLOGICAL DATA.', 'THE NEXT MUTATION WILL PERMANENTLY DETERMINE ITS EVOLUTIONARY LINEAGE.'];
    const ys = [186, 198, 208, 222]; lines.forEach((s, i) => { ctx.globalAlpha = show(50 + i * 34); R.panel(ctx, 20, ys[i] - 3, 440, 11); T(ctx, s, 240, ys[i], i === 3 ? UC.hi : UC.txt, { align: 'center' }); }); ctx.globalAlpha = 1;
    if (t > 90) U.btn(ctx, 190, 230, 100, 14, 'CONTINUE', () => { dv.step = 'choose'; dv.t = 0; B.sound('ui'); }, { kind: 'primary' });
  };
  const bar = (ctx, x, y, w, frac, col, key) => U.bar(ctx, x, y, w, 5, frac, col, { key });
  const drawCard = (ctx, g, dv, i, x, y, w, h, C) => {
    const id = B.LINEAGE_ORDER[i], l = B.LINEAGES[id], sel = dv.sel === i, rdy = Ln.ready(id), t = dv.t, hov = U.hover(x, y, w, h), rec = C.rec === id;
    ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = sel ? '#3a2418' : '#221614'; ctx.fillRect(x, y, w, h); ctx.fillStyle = sel ? l.col : hov ? '#6a4a30' : '#4a3326'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    U.inset(ctx, x + 4, y + 4, w - 8, 66, '#14100e'); ctx.fillStyle = 'rgba(40,200,120,0.12)'; ctx.fillRect(x + 5, y + 5, w - 10, 64); ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(x + w / 2 - 26, y + 66, 52, 2);
    const d = Ln.form(3, id); ctx.save(); ctx.beginPath(); ctx.rect(x + 5, y + 5, w - 10, 64); ctx.clip();
    if (d && d.sheets) { if (rdy) drawForm(ctx, d, t, x + w / 2, y + 67); else drawSil(ctx, d, t, x + w / 2, y + 67, '#050304', 0.85); } ctx.restore();
    if (!rdy) { T(ctx, 'LOCKED', x + w / 2, y + 28, UC.mute, { align: 'center' }); T(ctx, l.needs, x + w / 2, y + 38, UC.mute, { align: 'center' }); }
    T(ctx, l.name, x + w / 2, y + 74, sel ? UC.hi : l.col, { font: 'font_big', align: 'center' }); T(ctx, l.kind, x + w / 2, y + 90, UC.dim, { align: 'center' });
    const sc = C.neutral ? null : C.scores[id]; T(ctx, 'COMPATIBILITY', x + 6, y + 102, UC.dim); T(ctx, sc === null ? 'UNKNOWN' : sc + '%', x + w - 6, y + 102, rec ? UC.grn : UC.txt, { align: 'right' });
    bar(ctx, x + 6, y + 111, w - 12, sc === null ? 0 : sc / 100, rec ? U.GREEN : U.AMBER, 'cmp' + i); if (rec) T(ctx, 'RECOMMENDED', x + w / 2, y + 119, UC.grn, { align: 'center' });
    let yy = y + 129; T(ctx, 'STRONG', x + 6, yy, UC.grn); yy += 9; l.strong.slice(0, 2).forEach(s => { T(ctx, s, x + 6, yy, UC.txt); yy += 9; }); yy += 1; T(ctx, 'WEAK', x + 6, yy, UC.red); yy += 9; l.weak.slice(0, 2).forEach(s => { T(ctx, s, x + 6, yy, UC.dim); yy += 9; });
    U.tipAt(x, y, w, h, l.style); Ln.ui.btns.push({ x, y, w, h, on: true, fn: () => { dv.sel = i; dv.seen[i] = 1; B.sound('ui'); } });
  };
  const drawChoose = (ctx, g, dv) => {
    const ui = Ln.ui; bg(ctx, g, 0.62); warnStrip(ctx, dv.t, 3); T(ctx, 'CHOOSE ITS NATURE', 240, 8, UC.amb, { font: 'font_big', align: 'center', outline: true });
    const C = Ln.compat(); const w = 148, gap = 8, x0 = Math.round((K.W - (w * 3 + gap * 2)) / 2); for (let i = 0; i < 3; i++) drawCard(ctx, g, dv, i, x0 + i * (w + gap), 22, w, 185, C);
    const id = B.LINEAGE_ORDER[dv.sel], l = B.LINEAGES[id], rdy = Ln.ready(id), y = 210;
    R.panel(ctx, 6, y, 468, 56); T(ctx, l.name + ' - ' + l.motto, 14, y + 5, l.col); T(ctx, 'NEW BIOLOGICAL ABILITY: ' + l.ability.name, 14, y + 14, UC.hi); T(ctx, l.ability.text, 14, y + 23, UC.txt); T(ctx, 'STYLE: ' + l.style, 14, y + 32, UC.dim);
    T(ctx, dv.msg || 'THE CHOICE IS PERMANENT FOR THIS CAMPAIGN.', 14, y + 43, dv.msg ? UC.red : UC.amb);
    T(ctx, C.neutral ? 'NOT ENOUGH DATA: ALL PATHS ARE VIABLE' : 'COMPATIBILITY IS ADVICE: THE CHOICE IS YOURS', 466, y + 5, UC.mute, { align: 'right' });
    U.btn(ctx, 326, y + 16, 140, 18, 'INITIATE MUTATION', () => Ln.openConfirm(g), { kind: 'primary', on: rdy, why: 'This lineage is not available yet.' }); U.btn(ctx, 326, y + 38, 140, 13, 'BACK TO THE LAB', () => Ln.leave(g));
  };
  const drawConfirm = (ctx, g, dv) => {
    drawChoose(ctx, g, dv); Ln.ui.btns.length = 0; ctx.fillStyle = 'rgba(6,3,4,0.7)'; ctx.fillRect(0, 0, K.W, K.H);
    const id = B.LINEAGE_ORDER[dv.sel], l = B.LINEAGES[id], x = 90, y = 78, w = 300, h = 110; R.panel(ctx, x, y, w, h);
    T(ctx, 'COMMIT TO THE ' + l.name + ' LINEAGE?', 240, y + 10, l.col, { font: 'font_big', align: 'center' });
    U.wrap(ctx, 'THIS CHOICE IS PERMANENT FOR THE CURRENT CAMPAIGN. THE GROWTH AND MATERIALS LISTED FOR EVOLUTION ARE CONSUMED. THE OTHER LINEAGES WILL NOT DEVELOP.', x + 16, y + 30, w - 32, UC.txt, 10);
    const f = dv.focus; U.btn(ctx, x + 16, y + h - 26, 120, 16, 'CANCEL', () => { dv.step = 'choose'; B.sound('ui'); }, { kind: f === 0 ? 'primary' : 'secondary' }); U.btn(ctx, x + w - 136, y + h - 26, 120, 16, 'INITIATE MUTATION', () => Ln.initiate(g), { kind: f === 1 ? 'primary' : 'secondary' });
  };
  const hexRGB = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  let scr = null, sg = null, NZ = null;
  /** pixel dissolve of an idle frame inside the tank: 'out' erases it (top first), 'in' builds it (floor first); the front glows in the lineage colour */
  const dissolve = (ctx, d, t, p, mode, rgb) => {
    if (!scr || scr.width !== TANK.w || scr.height !== TANK.h) { scr = document.createElement('canvas'); scr.width = TANK.w; scr.height = TANK.h; sg = scr.getContext('2d', { willReadFrequently: true }); NZ = new Float32Array(TANK.w * TANK.h); for (let n = 0; n < NZ.length; n++) NZ[n] = hash(n * 0.731 + 5); }
    sg.clearRect(0, 0, TANK.w, TANK.h); drawForm(sg, d, t, TCX - TANK.x, TBASE - TANK.y); const im = sg.getImageData(0, 0, TANK.w, TANK.h), a = im.data, th = p * 1.14 - 0.07;
    for (let y = 0; y < TANK.h; y++) for (let x = 0; x < TANK.w; x++) { const i = (y * TANK.w + x) * 4; if (!a[i + 3]) continue; const n = NZ[y * TANK.w + x], v = 0.65 * n + 0.35 * (mode === 'out' ? y / TANK.h : 1 - y / TANK.h), alive = mode === 'out' ? v > th : v < th, edge = mode === 'out' ? (v > th && v < th + 0.07) : (v < th && v > th - 0.07);
      if (!alive) a[i + 3] = 0; else if (edge) { a[i] = Math.min(255, rgb[0] * 0.5 + 150); a[i + 1] = Math.min(255, rgb[1] * 0.5 + 150); a[i + 2] = Math.min(255, rgb[2] * 0.5 + 150); } }
    sg.putImageData(im, 0, 0); ctx.drawImage(scr, TANK.x, TANK.y);
  };
  /** Stage III-VI evolution of a Juggernaut / Nightmare: the old body dissolves into the fluid, an energy core holds its place, the new body condenses (drawn inside the clipped tank) */
  Ln.evoForms = (ctx, evo, lin) => {
    geo(); const a = Ln.form(evo.from, lin), b = Ln.form(evo.to, lin), l = B.LINEAGES[lin]; if (!a || !b) return;
    const t = evo.t, rgb = hexRGB(l.col), rg = k => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${k})`, my = TANK.y + (TANK.h >> 1), p = seg(t, evo.pre, evo.pre + evo.morph);
    if (t < evo.pre) { drawForm(ctx, a, t, TCX, TBASE); return; }
    if (p >= 1) { drawForm(ctx, b, t, TCX, TBASE); return; }
    if (p < 0.5) dissolve(ctx, a, t, seg(p, 0.05, 0.5), 'out', rgb); else dissolve(ctx, b, t, seg(p, 0.5, 0.95), 'in', rgb);
    const k = Math.sin(Math.PI * p), rad = 6 + 18 * k, og = ctx.createRadialGradient(TCX, my + 6, 1, TCX, my + 6, rad * 1.8); og.addColorStop(0, `rgba(255,255,255,${0.9 * k})`); og.addColorStop(0.4, rg(0.7 * k)); og.addColorStop(1, rg(0)); ctx.fillStyle = og; ctx.fillRect(TCX - 60, my - 54, 120, 120);
  };
  // ------------------------------------------------------------------ the mutation sequence (12 s)
  const drawMutate = (ctx, g, mu) => {
    geo(); const my = TANK.y + (TANK.h >> 1), sk = TANK.h / 100, sx = TANK.w / 118;
    const t = mu.t, l = B.LINEAGES[mu.lin], oldD = Ln.form(Math.min(2, mu.from), null) || B.STAGES_BASE[2], newD = Ln.form(3, mu.lin);
    const dark = 0.55 * ease(seg(t, 0, 120)) * (1 - ease(seg(t, 570, 660))), shake = (t > 120 && t < 600) ? (t % 3 === 0 ? 1 : 0) * (t < 420 ? 1 : 0) : 0;
    ctx.save(); if (shake) ctx.translate((hash(t) > 0.5 ? 1 : -1), (hash(t + 9) > 0.5 ? 1 : 0));
    B.Lab.drawScene(ctx, g, null, false); vignette(ctx, dark);
    // lockdown: clamps close on the tank, warning light
    const lock = ease(seg(t, 0, 90)) * (1 - ease(seg(t, 560, 640))); if (lock > 0) { const w = Math.round(14 * lock); ctx.fillStyle = '#2a2220'; ctx.fillRect(TANK.x - 2 - w, TANK.y + 8, w, 20); ctx.fillRect(TANK.x - 2 - w, TANK.y + TANK.h - 30, w, 20); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + 8, w, 20); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + TANK.h - 30, w, 20); ctx.fillStyle = '#6a5a48'; ctx.fillRect(TANK.x - 2 - w, TANK.y + 8, w, 2); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + TANK.h - 30, w, 2); }
    if (t < 240 && (t % 40) < 20) { ctx.fillStyle = 'rgba(220,50,30,0.16)'; ctx.fillRect(0, 0, K.W, K.H); ctx.fillStyle = '#ff5a40'; ctx.fillRect(TCX - 3, TANK.y - 12, 6, 3); }
    const rgb = hexRGB(l.col), rg = (a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`, pulse = (t % 50) < 8 ? 1 : 0.55 + 0.25 * Math.sin(t * 0.09);
    const heat = ease(seg(t, 110, 300)) * (1 - ease(seg(t, 470, 600))), murk = ease(seg(t, 240, 330)) * (1 - ease(seg(t, 480, 570)));
    if (heat > 0) { const gr = ctx.createRadialGradient(TCX, my - 4, 6, TCX, my - 4, 96 * sx); gr.addColorStop(0, rg(0.42 * heat * pulse)); gr.addColorStop(1, rg(0)); ctx.fillStyle = gr; ctx.fillRect(TCX - 100 * sx, my - 102, 200 * sx, 200); }       // light spilling out of the glass
    { const sp = Math.max(0, 1 - Math.abs(t - 425) / 40); if (sp > 0) { const og2 = ctx.createRadialGradient(TCX, my, 10, TCX, my, 120 * sx); og2.addColorStop(0, `rgba(255,250,230,${0.45 * sp})`); og2.addColorStop(1, 'rgba(255,250,230,0)'); ctx.fillStyle = og2; ctx.fillRect(TCX - 125 * sx, 0, 250 * sx, 250); } }
    ctx.save(); ctx.beginPath(); ctx.rect(TANK.x, TANK.y, TANK.w, TANK.h); ctx.clip();
    ctx.fillStyle = 'rgba(8,4,6,0.45)'; ctx.fillRect(TANK.x + 20, TANK.y + TANK.h - 4, TANK.w - 40, 2);
    // creature: the old form twitches (2-5 s), dissolves into the fluid pixel by pixel (5-7 s), the new form condenses from the floor up (7-9 s)
    const tw = ease(seg(t, 120, 240)), jx = t > 120 && t < 300 ? Math.round((hash(t) - 0.5) * 2 * (1 + tw * 2)) : 0, jy = t > 150 && t < 300 && hash(t + 3) > 0.7 ? -1 : 0;
    if (t < 300) drawForm(ctx, oldD, t, TCX + jx, TBASE + jy); else if (t < 420) dissolve(ctx, oldD, t, seg(t, 300, 420), 'out', rgb);
    if (t >= 420 && newD) { if (t < 560) dissolve(ctx, newD, t, seg(t, 420, 540), 'in', rgb); else drawForm(ctx, newD, t, TCX, TBASE); }
    // murk: soft drifting clouds of coloured fluid (never a flat fill: the glass and the room stay readable through it)
    if (murk > 0) { for (let b = 0; b < Math.round(6 * sx); b++) { const bx = TCX + Math.sin(t * 0.017 + b * 2.1) * 22 * sx, by = my + Math.cos(t * 0.013 + b * 1.7) * 14 * sk, rad = (28 + 6 * Math.sin(t * 0.02 + b)) * sk, gr = ctx.createRadialGradient(bx, by, 2, bx, by, rad); gr.addColorStop(0, `rgba(46,150,92,${0.34 * murk})`); gr.addColorStop(1, 'rgba(46,150,92,0)'); ctx.fillStyle = gr; ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2); }
      const cg = ctx.createRadialGradient(TCX, my + 8, 4, TCX, my + 8, 60 * sx); cg.addColorStop(0, rg(0.75 * murk * pulse)); cg.addColorStop(1, rg(0)); ctx.fillStyle = cg; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);
      for (let y = TANK.y + 4; y < TANK.y + TANK.h; y += 7) { ctx.fillStyle = `rgba(190,255,220,${0.05 * murk})`; ctx.fillRect(TANK.x + 3 + Math.round(Math.sin(t * 0.04 + y) * 6), y, TANK.w - 14, 1); } }
    // the energy core: a pulsing orb in the lineage colour holds the place of the body while it is rebuilt, and detonates into the new form
    if (t > 300 && t < 440) { const k = ease(seg(t, 300, 380)) * (1 - seg(t, 425, 440)), rad = 8 + 16 * ease(seg(t, 330, 425)) + 2 * Math.sin(t * 0.3), og = ctx.createRadialGradient(TCX, my + 6, 1, TCX, my + 6, rad * 1.8); og.addColorStop(0, `rgba(255,255,255,${0.95 * k})`); og.addColorStop(0.35, rg(0.8 * k)); og.addColorStop(1, rg(0)); ctx.fillStyle = og; ctx.fillRect(TCX - 60, my + 6 - 60, 120, 120); }
    // genome strands orbit the specimen while it is reassembled
    if (t > 320 && t < 500) { const k = ease(seg(t, 320, 380)) * (1 - ease(seg(t, 450, 500))); for (let n = 0; n < 26; n++) { const a = t * 0.07 + n * 0.5, rr = (46 - n * 1.3) * sx * (0.6 + 0.4 * Math.sin(t * 0.03)), x = TCX + Math.cos(a) * rr, y = my + 4 - n * 2.4 * sk + Math.sin(a) * 7; ctx.fillStyle = n % 2 ? rg(0.9 * k) : `rgba(235,255,240,${0.85 * k})`; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); } }
    // electric arcs from the glass to the creature while it is under strain
    if (t > 150 && t < 440) for (let j = 0; j < 3; j++) { const sd = Math.floor(t / 5) * 3 + j; if (hash(sd) < 0.5) continue; let x = hash(sd + 1) < 0.5 ? TANK.x : TANK.x + TANK.w, y = TANK.y + 10 + hash(sd + 2) * (TANK.h - 30); const tx = TCX + (hash(sd + 3) - 0.5) * 24, ty = my + 6 + (hash(sd + 4) - 0.5) * 30; for (let n = 0; n < 6; n++) { const nx = x + (tx - x) / (6 - n) + (hash(sd + n * 5) - 0.5) * 12, ny = y + (ty - y) / (6 - n) + (hash(sd + n * 7) - 0.5) * 12; ctx.strokeStyle = n % 2 ? rg(0.9) : 'rgba(240,255,250,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5); ctx.lineTo(Math.round(nx) + 0.5, Math.round(ny) + 0.5); ctx.stroke(); x = nx; y = ny; } }
    // bubbles and embers
    for (let i = 0; i < 60; i++) { const s = hash(i * 7.3), x = TANK.x + 4 + s * (TANK.w - 8), sp = 0.4 + hash(i) * 1.3, y = TANK.y + TANK.h - ((t * sp + i * 29) % (TANK.h + 10)), a = clamp(Math.min(seg(t, 120, 200), 1 - seg(t, 520, 600)), 0, 1); if (a <= 0) continue; const ember = i % 4 === 0 && t > 300 && t < 540; ctx.fillStyle = ember ? rg(0.95 * a) : `rgba(200,255,220,${0.5 * a})`; const r = 1 + (i % 3 === 0 ? 1 : 0); ctx.fillRect(Math.round(x + Math.sin(y * 0.15 + i) * 3), Math.round(y), r, r); }
    const fl = Math.max(0, 1 - Math.abs(t - 425) / 14); if (fl > 0) { const fg = ctx.createRadialGradient(TCX, my + 2, 2, TCX, my + 2, 58 * sx); fg.addColorStop(0, `rgba(255,255,255,${0.9 * fl})`); fg.addColorStop(0.5, `rgba(255,255,255,${0.3 * fl})`); fg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = fg; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h); }       // the burst when the new body takes hold
    ctx.fillStyle = 'rgba(200,255,230,0.10)'; ctx.fillRect(TANK.x + 8, TANK.y + 4, 4, TANK.h - 12); ctx.fillRect(TANK.x + 16, TANK.y + 8, 1, TANK.h - 20); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(TANK.x + TANK.w - 6, TANK.y, 6, TANK.h);
    ctx.restore();
    // heartbeat pulse on the glass
    if (t > 60 && t < 560) { const pb = (t % 50) < 6 ? 0.1 : 0; if (pb) { ctx.fillStyle = `rgba(200,40,30,${pb})`; ctx.fillRect(0, 0, K.W, K.H); } }
    ctx.restore();
    // 10-12 s: classification card
    const ca = ease(seg(t, 600, 636)); if (ca > 0) {
      ctx.globalAlpha = ca; R.panel(ctx, 100, 188, 280, 76); T(ctx, B.nameSub('SPECIMEN 007'), 240, 195, UC.dim, { align: 'center' }); T(ctx, 'STAGE III', 240, 205, UC.hi, { align: 'center' }); T(ctx, l.name + ' LINEAGE', 240, 217, l.col, { font: 'font_big', align: 'center', outline: true });
      T(ctx, 'NEW BIOLOGICAL ABILITY ACQUIRED', 240, 238, UC.amb, { align: 'center' }); T(ctx, l.ability.name, 240, 249, UC.hi, { align: 'center' }); ctx.globalAlpha = 1;
    }
    T(ctx, 'SKIP: ENTER / ESC / CLICK', 474, 4, UC.mute, { align: 'right' });
  };
  Ln.draw = (ctx, g) => {
    const ui = Ln.ui; ui.btns = []; ui.t = g.t; U.begin(ui);
    if (g.state === 'mutate') return drawMutate(ctx, g, g.mu);
    const dv = g.dv; if (dv.step === 'event') drawEvent(ctx, g, dv); else if (dv.step === 'confirm') drawConfirm(ctx, g, dv); else drawChoose(ctx, g, dv); U.drawTips(ctx);
  };
})();
