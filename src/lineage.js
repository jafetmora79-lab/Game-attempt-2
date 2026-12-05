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
  const TCX = 245, TBASE = 172, TANK = { x: 186, y: 72, w: 118, h: 100 };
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
    const d = Ln.form(2, null) || B.STAGES_BASE[2]; drawForm(ctx, d, t, TCX, TBASE, { alpha: 0.9 });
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
  // ------------------------------------------------------------------ the mutation sequence (12 s)
  const drawMutate = (ctx, g, mu) => {
    const t = mu.t, l = B.LINEAGES[mu.lin], oldD = Ln.form(Math.min(2, mu.from), null) || B.STAGES_BASE[2], newD = Ln.form(3, mu.lin);
    const dark = 0.55 * ease(seg(t, 0, 120)) * (1 - ease(seg(t, 570, 660))), shake = (t > 120 && t < 600) ? (t % 3 === 0 ? 1 : 0) * (t < 420 ? 1 : 0) : 0;
    ctx.save(); if (shake) ctx.translate((hash(t) > 0.5 ? 1 : -1), (hash(t + 9) > 0.5 ? 1 : 0));
    B.Lab.drawScene(ctx, g, null, false); vignette(ctx, dark);
    // lockdown: clamps close on the tank, warning light
    const lock = ease(seg(t, 0, 90)) * (1 - ease(seg(t, 560, 640))); if (lock > 0) { const w = Math.round(14 * lock); ctx.fillStyle = '#2a2220'; ctx.fillRect(TANK.x - 2 - w, TANK.y + 8, w, 20); ctx.fillRect(TANK.x - 2 - w, TANK.y + 70, w, 20); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + 8, w, 20); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + 70, w, 20); ctx.fillStyle = '#6a5a48'; ctx.fillRect(TANK.x - 2 - w, TANK.y + 8, w, 2); ctx.fillRect(TANK.x + TANK.w + 2, TANK.y + 70, w, 2); }
    if (t < 240 && (t % 40) < 20) { ctx.fillStyle = 'rgba(220,50,30,0.16)'; ctx.fillRect(0, 0, K.W, K.H); ctx.fillStyle = '#ff5a40'; ctx.fillRect(TCX - 3, 60, 6, 3); }
    ctx.save(); ctx.beginPath(); ctx.rect(TANK.x, TANK.y, TANK.w, TANK.h); ctx.clip();
    // creature: the old form twitches (2-4 s), a silhouette takes over while the fluid is thick (4-7 s), the new form is revealed (7-10 s)
    const tw = ease(seg(t, 120, 240)), jx = t > 120 && t < 300 ? Math.round((hash(t) - 0.5) * 2 * (1 + tw * 2)) : 0, jy = t > 150 && t < 300 && hash(t + 3) > 0.7 ? -1 : 0;
    const fluid = ease(seg(t, 240, 330)) * (1 - ease(seg(t, 420, 540))), morph = ease(seg(t, 300, 420));
    if (t < 420) drawForm(ctx, oldD, t, TCX + jx, TBASE + jy, { alpha: 1 - morph });
    if (t >= 270 && t < 460) { drawSil(ctx, oldD, t, TCX, TBASE, '#050304', fluid * (1 - morph) * 0.8); if (newD) drawSil(ctx, newD, t, TCX, TBASE, '#050304', fluid * morph * 0.9); }
    if (t >= 420 && newD) { const rv = ease(seg(t, 420, 540)); drawForm(ctx, newD, t, TCX, TBASE, { alpha: rv }); if (rv < 1) drawSil(ctx, newD, t, TCX, TBASE, '#050304', (1 - rv) * 0.7); }
    ctx.fillStyle = `rgba(40,120,70,${0.78 * fluid})`; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);        // the chamber fills with opaque fluid
    for (let i = 0; i < 46; i++) { const s = hash(i * 7.3), x = TANK.x + 4 + s * (TANK.w - 8), sp = 0.4 + hash(i) * 1.1, y = TANK.y + TANK.h - ((t * sp + i * 29) % (TANK.h + 10)), a = clamp(Math.min(seg(t, 200, 260), 1 - seg(t, 450, 560)), 0, 1); if (a <= 0) continue; ctx.fillStyle = `rgba(200,255,220,${0.5 * a})`; const r = 1 + (i % 3 === 0 ? 1 : 0); ctx.fillRect(Math.round(x + Math.sin(y * 0.15 + i) * 3), Math.round(y), r, r); }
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
