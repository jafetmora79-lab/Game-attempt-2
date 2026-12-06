/* Evolutionary lineages: form resolution, hidden genetic compatibility (from the PURCHASED attribute levels only), and the mutation sequence. The lineage is never chosen by the player: it is resolved when the Stage III procedure starts.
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
  /** the lineage is still undetermined: Stage II, nothing resolved yet. It is resolved (never chosen) when the Stage III procedure starts. */
  Ln.pending = () => { const d = B.Save.data; return (d.stage || 1) === 2 && !d.lineage && !d.mutation; };
  // ------------------------------------------------------------------ genetic compatibility
  Ln.gene = () => { const lab = B.Lab.lab(); return lab.gene || (lab.gene = { fights: 0 }); };
  /** combat telemetry is only counted (narrative use); it never influences the lineage */
  Ln.record = () => { const g = Ln.gene(); g.fights = (g.fights || 0) + 1; };
  Ln.fed = () => {};
  /** normalised investment per attribute (0..1): purchased levels / the level cap of that attribute. Base stats, temporary bonuses, growth and combat telemetry are never read. */
  Ln.invested = () => { const o = {}; B.LAB.adapt.forEach(a => { o[a.id] = Math.min(1, B.Lab.lvl(a.id) / a.val.length); }); return o; };
  /** hidden compatibility of each lineage, 0..1, from the normalised investments (see data/lineages.js GENE.weights); Devourer also rewards balanced development */
  Ln.scores = f => {
    f = f || Ln.invested(); const vals = Object.keys(f).map(k => f[k]), mean = vals.reduce((a, b) => a + b, 0) / vals.length, bal = mean * (1 - (Math.max(...vals) - Math.min(...vals))), out = {};
    B.LINEAGE_ORDER.forEach(id => { const w = GE.weights[id]; let sum = 0, tot = 0; Object.keys(w).forEach(k => { sum += w[k] * (f[k] || 0); tot += w[k]; }); if (id === 'devourer') { sum += GE.balance * bal; tot += GE.balance; } out[id] = sum / tot; });
    return out;
  };
  /** the lineage the investments favour. Only playable lineages compete. Ties (within GE.tie) go to the first of GE.order: Devourer, Juggernaut, Nightmare. */
  Ln.resolve = f => {
    const sc = Ln.scores(f), pool = GE.order.filter(id => Ln.ready(id)); if (!pool.length) return 'devourer'; const best = Math.max(...pool.map(id => sc[id]));
    return pool.find(id => sc[id] >= best - GE.tie);
  };
  /** the laboratory's vague remarks about what the investments are doing (never a lineage, a form or a score) */
  Ln.observations = () => {
    const f = Ln.invested(), ord = B.LAB.adapt.map((a, i) => ({ id: a.id, v: f[a.id], i })).filter(x => x.v > 0).sort((a, b) => b.v - a.v || a.i - b.i), out = [];
    ord.slice(0, 2).forEach(x => out.push(GE.notes[x.id]));
    if (ord.length >= 4 && ord[ord.length - 1].v >= 0.34) out.push(GE.notes.balanced);
    return out;
  };
  // ------------------------------------------------------------------ the transaction
  /** consume the evolution cost and record the pending mutation in one save. Returns false (and changes nothing) unless every requirement is met. */
  Ln.confirm = lin => {
    const L = B.Lab, d = B.Save.data; if (!Ln.pending() || !Ln.ready(lin) || !L.evoStatus().ok || !L.evolve()) return false;
    d.lineage = lin; d.divergence = 'done'; d.mutation = { to: 3, lineage: lin, first: true }; B.Save.save(); return true;
  };
  /** apply the recorded mutation exactly once (sequence end, skip, or a reload in the middle of it) */
  Ln.finish = () => {
    const d = B.Save.data, m = d.mutation; if (!m) return false;
    d.mutation = null; d.lineage = m.lineage; B.Lab.lab().seenEvo[2] = true; B.Lab.applyEvolution(m.to); Ln.apply(m.lineage); return true;
  };
  Ln.afterLoad = () => { const d = B.Save.data; if (d.mutation) Ln.finish(); Ln.apply(); };
  { const ld = B.Save.load, rs = B.Save.reset; B.Save.load = function () { const r = ld.call(this); Ln.afterLoad(); return r; }; B.Save.reset = function () { const r = rs.call(this); Ln.apply(); return r; }; }
  // ------------------------------------------------------------------ drawing helpers
  let TCX = 245, TBASE = 172; const TANK = { x: 187, y: 50, w: 115, h: 122 };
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
  Ln.startMutation = (g, lin, dev) => { g.dv = null; g.mu = { t: 0, dur: 720, lin, dev: !!dev, from: Math.max(1, B.Lab.stage()) }; g.state = 'mutate'; Ln.ui.btns = []; B.sound('evoCharge'); };
  /** the same completion path for the end of the sequence and for skipping it */
  Ln.endMutation = g => {
    const mu = g.mu; if (!mu || mu.done) return; mu.done = true; const l = B.LINEAGES[mu.lin];
    if (!mu.dev) { Ln.finish(); g.mu = null; g.toLab('STAGE III - ' + l.name + ' LINEAGE. NEW ABILITY: ' + l.ability.name); if (B.Lab.ui) { B.Lab.ui.open = 'chamber'; B.Lab.ui.tab.chamber = 'status'; } }
    else { g.mu = null; if (g.devBack) g.devBack(); else g.toLab(); }
  };
  Ln.tick = g => {
    if (g.state === 'mutate') {
      const mu = g.mu; if (!mu) return; const t = ++mu.t, R0 = Math.random;
      if (t < 240) { if (t % Math.max(14, Math.round(52 - t * 0.16)) === 0) B.sound('heartbeat'); }
      else if (t < 420) { if (t % 22 === 0) B.sound('heartbeat'); if (t % 9 === 0 && R0() < 0.7) B.sound('evoCrunch', (t - 240) / 180); }
      if (t === 120) B.sound('door'); if (t === 240) B.sound('evoBurst'); if (t === 360) B.sound('evoClimax'); if (t === 420) B.sound('evoReveal'); if (t > 420 && t % 12 === 0 && R0() < 0.6) B.sound('evoSparkle');
      if (t >= mu.dur) Ln.endMutation(g);
    }
  };
  Ln.key = (g, k) => {
    if (g.state === 'mutate') { if (k === 'ok' || k === 'back') Ln.endMutation(g); return; }
  };
  Ln.move = (x, y) => { Ln.ui.mx = x; Ln.ui.my = y; };
  Ln.click = (g, x, y) => {
    Ln.move(x, y); const b = Ln.ui.btns; for (let i = b.length - 1; i >= 0; i--) { const q = b[i]; if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) { if (q.on) q.fn(); else B.sound('ui'); return; } }
    if (g.state === 'mutate') Ln.endMutation(g);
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
    { const sp = Math.max(0, 1 - Math.abs(t - 425) / 40); if (sp > 0) { const og2 = ctx.createRadialGradient(TCX, my, 10, TCX, my, 120 * sx); og2.addColorStop(0, `rgba(255,250,230,${0.45 * sp})`); og2.addColorStop(1, 'rgba(255,250,230,0)'); ctx.fillStyle = og2; ctx.fillRect(TCX - 125 * sx, my - 125 * sx, 250 * sx, 250 * sx); } }
    ctx.save(); ctx.beginPath(); ctx.rect(TANK.x, TANK.y, TANK.w, TANK.h); ctx.clip();
    
    // creature: the old form twitches (2-5 s), dissolves into the fluid pixel by pixel (5-7 s), the new form condenses from the floor up (7-9 s)
    const tw = ease(seg(t, 120, 240)), jx = t > 120 && t < 300 ? Math.round((hash(t) - 0.5) * 2 * (1 + tw * 2)) : 0, jy = t > 150 && t < 300 && hash(t + 3) > 0.7 ? -1 : 0;
    if (t < 300) drawForm(ctx, oldD, t, TCX + jx, TBASE + jy); else if (t < 420) dissolve(ctx, oldD, t, seg(t, 300, 420), 'out', rgb);
    if (t >= 420 && newD) { if (t < 560) dissolve(ctx, newD, t, seg(t, 420, 540), 'in', rgb); else drawForm(ctx, newD, t, TCX, TBASE); }
    // murk: soft drifting clouds of coloured fluid (never a flat fill: the glass and the room stay readable through it)
    if (murk > 0) { for (let b = 0; b < Math.round(6 * sx); b++) { const bx = TCX + Math.sin(t * 0.017 + b * 2.1) * 22 * sx, by = my + Math.cos(t * 0.013 + b * 1.7) * 14 * sk, rad = (28 + 6 * Math.sin(t * 0.02 + b)) * sk, gr = ctx.createRadialGradient(bx, by, 2, bx, by, rad); gr.addColorStop(0, `rgba(46,150,92,${0.34 * murk})`); gr.addColorStop(1, 'rgba(46,150,92,0)'); ctx.fillStyle = gr; ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2); }
      const cg = ctx.createRadialGradient(TCX, my + 8, 4, TCX, my + 8, Math.min(60 * sx, TANK.h / 2 - 2)); cg.addColorStop(0, rg(0.75 * murk * pulse)); cg.addColorStop(1, rg(0)); ctx.fillStyle = cg; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h);
      for (let y = TANK.y + 4; y < TANK.y + TANK.h; y += 7) { ctx.fillStyle = `rgba(190,255,220,${0.05 * murk})`; ctx.fillRect(TANK.x + 3 + Math.round(Math.sin(t * 0.04 + y) * 6), y, TANK.w - 14, 1); } }
    // the energy core: a pulsing orb in the lineage colour holds the place of the body while it is rebuilt, and detonates into the new form
    if (t > 300 && t < 440) { const k = ease(seg(t, 300, 380)) * (1 - seg(t, 425, 440)), rad = 8 + 16 * ease(seg(t, 330, 425)) + 2 * Math.sin(t * 0.3), og = ctx.createRadialGradient(TCX, my + 6, 1, TCX, my + 6, rad * 1.8); og.addColorStop(0, `rgba(255,255,255,${0.95 * k})`); og.addColorStop(0.35, rg(0.8 * k)); og.addColorStop(1, rg(0)); ctx.fillStyle = og; ctx.fillRect(TCX - 60, my + 6 - 60, 120, 120); }
    // genome strands orbit the specimen while it is reassembled
    if (t > 320 && t < 500) { const k = ease(seg(t, 320, 380)) * (1 - ease(seg(t, 450, 500))); for (let n = 0; n < 26; n++) { const a = t * 0.07 + n * 0.5, rr = (46 - n * 1.3) * sx * (0.6 + 0.4 * Math.sin(t * 0.03)), x = TCX + Math.cos(a) * rr, y = my + 4 - n * 2.4 * sk + Math.sin(a) * 7; ctx.fillStyle = n % 2 ? rg(0.9 * k) : `rgba(235,255,240,${0.85 * k})`; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); } }
    // electric arcs from the glass to the creature while it is under strain
    if (t > 150 && t < 440) for (let j = 0; j < 3; j++) { const sd = Math.floor(t / 5) * 3 + j; if (hash(sd) < 0.5) continue; let x = hash(sd + 1) < 0.5 ? TANK.x : TANK.x + TANK.w, y = TANK.y + 10 + hash(sd + 2) * (TANK.h - 30); const tx = TCX + (hash(sd + 3) - 0.5) * 24, ty = my + 6 + (hash(sd + 4) - 0.5) * 30; for (let n = 0; n < 6; n++) { const nx = x + (tx - x) / (6 - n) + (hash(sd + n * 5) - 0.5) * 12, ny = y + (ty - y) / (6 - n) + (hash(sd + n * 7) - 0.5) * 12; ctx.strokeStyle = n % 2 ? rg(0.9) : 'rgba(240,255,250,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5); ctx.lineTo(Math.round(nx) + 0.5, Math.round(ny) + 0.5); ctx.stroke(); x = nx; y = ny; } }
    // bubbles and embers
    for (let i = 0; i < 60; i++) { const s = hash(i * 7.3), x = TANK.x + 4 + s * (TANK.w - 8), sp = 0.4 + hash(i) * 1.3, y = TANK.y + TANK.h - ((t * sp + i * 29) % (TANK.h + 10)), a = clamp(Math.min(seg(t, 120, 200), 1 - seg(t, 520, 600)), 0, 1); if (a <= 0) continue; const ember = i % 4 === 0 && t > 300 && t < 540; ctx.fillStyle = ember ? rg(0.95 * a) : `rgba(200,255,220,${0.5 * a})`; const r = 1 + (i % 3 === 0 ? 1 : 0); ctx.fillRect(Math.round(x + Math.sin(y * 0.15 + i) * 3), Math.round(y), r, r); }
    const fl = Math.max(0, 1 - Math.abs(t - 425) / 14); if (fl > 0) { const fg = ctx.createRadialGradient(TCX, my + 2, 2, TCX, my + 2, Math.min(58 * sx, TANK.h / 2 - 2)); fg.addColorStop(0, `rgba(255,255,255,${0.9 * fl})`); fg.addColorStop(0.5, `rgba(255,255,255,${0.3 * fl})`); fg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = fg; ctx.fillRect(TANK.x, TANK.y, TANK.w, TANK.h); }       // the burst when the new body takes hold
    { const vf = (x, w, a) => { const lg = ctx.createLinearGradient(0, TANK.y, 0, TANK.y + TANK.h); lg.addColorStop(0, 'rgba(200,255,230,0)'); lg.addColorStop(0.25, `rgba(200,255,230,${a})`); lg.addColorStop(0.7, `rgba(200,255,230,${a})`); lg.addColorStop(1, 'rgba(200,255,230,0)'); ctx.fillStyle = lg; ctx.fillRect(x, TANK.y, w, TANK.h); }; vf(TANK.x + 8, 4, 0.1); vf(TANK.x + 16, 1, 0.1); const eg = ctx.createLinearGradient(TANK.x + TANK.w - 10, 0, TANK.x + TANK.w, 0); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,0.3)'); ctx.fillStyle = eg; ctx.fillRect(TANK.x + TANK.w - 10, TANK.y, 10, TANK.h); }
    ctx.restore();
    // heartbeat pulse on the glass
    if (t > 60 && t < 560) { const pb = (t % 50) < 6 ? 0.1 : 0; if (pb) { ctx.fillStyle = `rgba(200,40,30,${pb})`; ctx.fillRect(0, 0, K.W, K.H); } }
    ctx.restore();
    // 10-12 s: classification card
    const ca = ease(seg(t, 600, 636)); if (ca > 0) {
      ctx.globalAlpha = ca; R.panel(ctx, 80, 184, 320, 82); T(ctx, 'NEW BIOLOGICAL LINEAGE DISCOVERED', 240, 190, UC.amb, { align: 'center' }); T(ctx, l.name, 240, 201, l.col, { font: 'font_big', align: 'center', outline: true }); T(ctx, l.kind + '  -  STAGE III', 240, 218, UC.dim, { align: 'center' });
      T(ctx, 'NEW ABILITY: ' + l.ability.name, 240, 229, UC.hi, { align: 'center' }); T(ctx, l.strong[0] + '  /  ' + l.strong[1], 240, 240, UC.grn, { align: 'center' }); T(ctx, l.weak[0], 240, 251, UC.red, { align: 'center' }); ctx.globalAlpha = 1;
    }
    T(ctx, 'SKIP: ENTER / ESC / CLICK', 474, 4, UC.mute, { align: 'right' });
  };
  Ln.draw = (ctx, g) => { const ui = Ln.ui; ui.btns = []; ui.t = g.t; U.begin(ui); if (g.state === 'mutate') drawMutate(ctx, g, g.mu); };
})();
