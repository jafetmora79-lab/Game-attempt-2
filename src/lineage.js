/* Evolutionary lineages: form resolution, three-attribute purchase recipes, and the mutation sequence. The lineage is resolved when the Stage III procedure starts.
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
  /** purchased attribute levels, normalised for the laboratory's narrative observations only */
  Ln.invested = () => { const o = {}; B.LAB.adapt.forEach(a => { o[a.id] = Math.min(1, B.Lab.lvl(a.id) / a.val.length); }); return o; };
  /** Exactly three distinct purchased attributes must match a recipe; order and purchase stage do not matter. */
  Ln.resolve = () => {
    const bought = B.LAB.adapt.filter(a => B.Lab.lvl(a.id) > 0).map(a => a.id), same = (a, b) => a.length === b.length && b.every(id => a.includes(id));
    for (const [id, recipe] of Object.entries(GE.recipes)) {
      if (!Ln.ready(id)) continue;
      if (B.Lab.totalInvest() === 3 && same(bought, recipe)) return id;
    }
    return 'devourer';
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
  /** the new body shows off: its victory display once, from the tick it first appears (kept on `seq`), then the quiet result loop */
  Ln.celebrate = (ctx, seq, d, t, x, y) => {
    const S = d && d.sheets; if (!S || !S.victory) return false;
    if (seq.vt0 === undefined) seq.vt0 = t;
    const V = d.anims.victory, vt = V.ticks || 4, k = t - seq.vt0, I = d.anims.vidle, idle = k >= V.frames * vt && I && S.vidle;
    const sh = idle ? S.vidle : S.victory, f = idle ? Math.floor((k - V.frames * vt) / (I.ticks || 4)) % I.frames : Math.min(V.frames - 1, Math.floor(k / vt));
    const A = idle ? I : V, [cw, ch] = A.cell || d.cell, [ax, ay] = A.anchor || d.anchor; ctx.drawImage(sh, f * cw, 0, cw, ch, Math.round(x - ax), Math.round(y - ay), cw, ch); return true;
  };
  const sil = typeof document !== 'undefined' ? document.createElement('canvas') : {}; let silG = null;
  const drawSil = (ctx, d, t, x, y, col, alpha) => {
    const f = frameOf(d, t), [cw, ch] = d.cell, [ax, ay] = d.anchor, sh = d.sheets && d.sheets.idle; if (!sh) return;
    if (sil.width !== cw || sil.height !== ch) { sil.width = cw; sil.height = ch; silG = sil.getContext('2d'); } silG.globalCompositeOperation = 'source-over'; silG.clearRect(0, 0, cw, ch); silG.drawImage(sh, f * cw, 0, cw, ch, 0, 0, cw, ch);
    silG.globalCompositeOperation = 'source-in'; silG.fillStyle = col; silG.fillRect(0, 0, cw, ch); ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(sil, Math.round(x - ax), Math.round(y - ay)); ctx.restore();
  };
  const ease = x => x * x * (3 - 2 * x), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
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
    }
  };
  /** the animation can be skipped to the result; the result stays until the player dismisses it (never on a timer, so it can be read) */
  const HOLD = 600, READY = 650;
  Ln.advance = g => { const mu = g.mu; if (!mu) return; if (mu.t < HOLD) { mu.t = HOLD; B.sound('evoReveal'); } else if (mu.t >= READY) Ln.endMutation(g); };
  Ln.key = (g, k) => {
    if (g.state === 'mutate') { if (k === 'ok' || k === 'back') Ln.advance(g); return; }
  };
  Ln.move = (x, y) => { Ln.ui.mx = x; Ln.ui.my = y; };
  Ln.click = (g, x, y) => {
    Ln.move(x, y); const b = Ln.ui.btns; for (let i = b.length - 1; i >= 0; i--) { const q = b[i]; if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) { if (q.on) q.fn(); else B.sound('ui'); return; } }
    if (g.state === 'mutate') Ln.advance(g);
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
  /** Stage III-VI evolution of a Juggernaut / Nightmare: the old body dissolves into the fluid, the new body condenses (drawn inside the tank; the light and the matter around it are in evofx.js) */
  Ln.evoForms = (ctx, evo, lin) => {
    geo(); const a = Ln.form(evo.from, lin), b = Ln.form(evo.to, lin), l = B.LINEAGES[lin]; if (!a || !b) return;
    const t = evo.t, rgb = hexRGB(l.col), p = seg(t, evo.pre, evo.pre + evo.morph);
    if (t < evo.pre) { drawForm(ctx, a, t, TCX, TBASE); return; }
    if (p >= 1) { if (!Ln.celebrate(ctx, evo, b, t, TCX, TBASE)) drawForm(ctx, b, t, TCX, TBASE); return; }
    if (p < 0.5) dissolve(ctx, a, t, seg(p, 0.05, 0.5), 'out', rgb); else dissolve(ctx, b, t, seg(p, 0.5, 0.95), 'in', rgb);
  };
  /** what the new lineage is, in four small panels around the tank (never over the creature): strengths, weaknesses, the new ability, how it fights; and a name plate with CONTINUE */
  const lineageCard = (ctx, g, mu, l, k) => {
    const lw = 122, lx = 4, rw = 122, rx = 480 - 4 - rw;      // the same wide columns in every lab: the metal frame eats ~9 px a side, so text keeps 12 px from each edge
    const wrap = (arr, w) => arr.map(s => U.wrapLines(s, w - 33));
    const panel = (x, y, w, head, hc, items, ic, bullet, a) => {
      const rows = wrap(items, w), h = 36 + rows.reduce((n, r) => n + r.length * 10 + 2, 0);
      ctx.globalAlpha = a; R.panel(ctx, x, y, w, h); T(ctx, head, x + 12, y + 11, hc); ctx.fillStyle = 'rgba(245,181,58,0.35)'; ctx.fillRect(x + 11, y + 22, w - 22, 1);
      let yy = y + 27; rows.forEach(r => { if (bullet) { ctx.fillStyle = ic; ctx.fillRect(x + 12, yy + 2, 3, 3); } r.forEach((ln, i) => { T(ctx, ln, x + (bullet ? 20 : 12), yy + i * 10, ic); }); yy += r.length * 10 + 2; }); ctx.globalAlpha = 1; return y + h;
    };
    const a1 = ease(seg(k, 0, 24)), a2 = ease(seg(k, 10, 34)), a3 = ease(seg(k, 22, 46));
    const e1 = panel(lx, 18, lw, 'STRONG AT', UC.grn, l.strong, UC.grn, true, a1);
    panel(lx, e1 + 3, lw, 'NEW ABILITY', UC.amb, [l.ability.name, l.ability.text], UC.hi, false, a2);
    const e2 = panel(rx, 18, rw, 'WEAK AT', UC.red, l.weak, UC.red, true, a1);
    panel(rx, e2 + 3, rw, 'HOW IT FIGHTS', UC.amb, [l.style], UC.hi, false, a2);
    // the name plate
    ctx.globalAlpha = a3; const px = 131, pw = 218, py = 190; R.panel(ctx, px, py, pw, 56);
    T(ctx, 'NEW BIOLOGICAL LINEAGE DISCOVERED', 240, py + 11, UC.amb, { align: 'center' }); T(ctx, l.name, 240, py + 23, l.col, { font: 'font_big', align: 'center', outline: true }); T(ctx, l.kind + '  -  STAGE III', 240, py + 40, UC.dim, { align: 'center' }); ctx.globalAlpha = 1;
    if (k >= 46) U.btn(ctx, 190, 249, 100, 17, 'CONTINUE', () => Ln.endMutation(g), { kind: 'primary', id: 'continue' });
  };
  // ------------------------------------------------------------------ the mutation sequence (10 s, then the result screen)
  const drawMutate = (ctx, g, mu) => {
    geo(); const t = mu.t, l = B.LINEAGES[mu.lin], oldD = Ln.form(Math.min(2, mu.from), null) || B.STAGES_BASE[2], newD = Ln.form(3, mu.lin);
    const dark = 0.55 * ease(seg(t, 0, 120)) * (1 - 0.2 * ease(seg(t, 570, 660)));
    // the camera only moves when the body lets go (4 s) and at the burst
    const shake = t >= 240 && t < 252 ? 2 * (1 - (t - 240) / 12) : t >= 420 && t < 446 ? 4 * (1 - (t - 420) / 26) : 0;
    ctx.save(); if (shake > 0.2) ctx.translate(Math.round((hash(t) - 0.5) * 2 * shake), Math.round((hash(t + 99) - 0.5) * 2 * shake));
    // creature: the old form twitches (2-5 s), dissolves into the fluid pixel by pixel (5-7 s), the new form condenses from the floor up (7-9 s)
    const body = c => { const tw = ease(seg(t, 120, 240)), jx = t > 120 && t < 300 ? Math.round((hash(t) - 0.5) * 2 * (1 + tw * 2)) : 0, jy = t > 150 && t < 300 && hash(t + 3) > 0.7 ? -1 : 0, tint = hexRGB(l.col);
      if (t < 300) drawForm(c, oldD, t, TCX + jx, TBASE + jy); else if (t < 420) dissolve(c, oldD, t, seg(t, 300, 420), 'out', tint);
      if (t >= 420 && newD) { if (t < 560) dissolve(c, newD, t, seg(t, 420, 540), 'in', tint); else if (!Ln.celebrate(c, mu, newD, t, TCX, TBASE)) drawForm(c, newD, t, TCX, TBASE); } };
    B.EvoFX.begin({ mode: 'mut', t, col: l.col });
    B.Lab.drawScene(ctx, g, null, body); B.EvoFX.dim(ctx, dark);
    B.EvoFX.outside(ctx); B.EvoFX.end();
    const flash = t >= 406 && t < 464 ? 0.7 * (t < 424 ? Math.pow(seg(t, 406, 424), 2) : Math.pow(1 - seg(t, 424, 464), 2)) : 0;
    if (flash > 0.004) { ctx.fillStyle = `rgba(240,250,240,${flash.toFixed(3)})`; ctx.fillRect(0, 0, K.W, K.H); }
    ctx.restore();
    // 10 s on: the result screen, held until the player dismisses it
    if (t >= HOLD - 4) lineageCard(ctx, g, mu, l, t - (HOLD - 4));
    if (t < HOLD) T(ctx, B.Pad && B.Pad.active ? 'SKIP: ' + B.Pad.name(B.Pad.ok) : 'SKIP: ENTER / ESC / CLICK', 474, 4, UC.mute, { align: 'right' });
  };
  Ln.draw = (ctx, g) => { const ui = Ln.ui; ui.btns = []; ui.t = g.t; U.begin(ui); if (g.state === 'mutate') drawMutate(ctx, g, g.mu); };
})();
