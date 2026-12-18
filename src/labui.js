/* Laboratory screen: one static pixel-art room (drawn once into a cache) with independently animated equipment and clickable stations.
   Stations open compact panels (chamber, analyzer, medical, generator, terminal). Mouse driven; Esc closes the open panel. Rules live in lab.js, numbers in data/lab.js. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, L = B.Lab, C = B.LAB, U = B.UI;
  const AMB = '#f5b53a', TXT = '#d8d0c0', DIM = '#a8905a', RED = '#ff3a2a', GRN = '#3fbf80', GRY = '#6a5a4a', ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  const ST = {
    analyzer: { x: 8, y: 60, w: 130, h: 116, label: 'GENETIC ANALYZER', side: 'right' }, medical: { x: 140, y: 118, w: 34, h: 58, label: 'MEDICAL STATION', side: 'right' },
    chamber: { x: 174, y: 10, w: 136, h: 180, label: 'CONTAINMENT CHAMBER', side: 'right' }, lab: { x: 324, y: 105, w: 42, h: 78, label: 'LAB UPGRADES', side: 'left' },
    terminal: { x: 368, y: 98, w: 102, h: 86, label: 'COMPUTER TERMINAL', side: 'left' } };
  const ST1 = JSON.parse(JSON.stringify(ST)), BGS = {}; let BGK = null;
  function syncScene() {
    const lvl = L.level ? L.level() : 1, n = lvl >= 3 ? 3 : lvl >= 2 ? 2 : 1, sc = SCENES[n]; if (n === SCN && BGK) return; SCN = n; BGK = sc.bg; BG = null; Object.assign(tankRect, sc.tank); TCX = sc.cx; TBASE = sc.base; ui.bub = [];
    Object.keys(ST1).forEach(k => Object.assign(ST[k], ST1[k], (sc.ST || {})[k] || {}));
  }
  L.sceneNo = () => SCN;
  L.stations = () => ST;
  L.geom = () => { syncScene(); return { tank: Object.assign({}, tankRect), cx: TCX, base: TBASE }; };
  const ICON = { biomass: ['.xxx..', 'xxoxx.', 'xxxxxx', 'xxxxxx', '.xxxx.', '..xx..'], muscle: ['xoxoxx', 'xxxxxx', 'oxxoxx', 'xxxxxx', 'xoxxox', '.xxxx.'], bone: ['xx..xx', 'xxxxxx', '.xooxx', '.xxxxx', 'xxxxxx', 'xx..xx'],
    neural: ['.xxxx.', 'xoxxox', 'xxoxxx', 'xoxxxx', 'xxxoxx', '.xxxx.'], rare: ['..oo..', '.oxxo.', 'oxxxxo', 'oxxxxo', '.xxxx.', '..xx..'] };
  const icon = (ctx, m, x, y) => { const rows = ICON[m], col = B.MATERIALS[m].col; ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 1, y - 1, 8, 8); rows.forEach((r, j) => { for (let i = 0; i < 6; i++) { const c = r[i]; if (c === '.') continue; ctx.fillStyle = c === 'o' ? '#fff3d0' : col; ctx.fillRect(x + i, y + j, 1, 1); } }); };
  const T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c || TXT, o);
  const glows = {};
  const glow = (ctx, x, y, r, rgb, a) => { const k = r + rgb; let g = glows[k]; if (!g) { g = glows[k] = document.createElement('canvas'); g.width = g.height = r * 2 + 1; const c = g.getContext('2d'), gr = c.createRadialGradient(r, r, 0, r, r, r); for (let i = 0; i <= 8; i++) { const d = i / 8; gr.addColorStop(d, `rgba(${rgb},${(0.8 * Math.pow(1 - d, 1.8)).toFixed(3)})`); } c.fillStyle = gr; c.fillRect(0, 0, r * 2 + 1, r * 2 + 1); } ctx.globalAlpha = a; ctx.drawImage(g, Math.round(x - r), Math.round(y - r)); ctx.globalAlpha = 1; };
  const box = (c, x, y, w, h, f, hi, lo) => { c.fillStyle = f; c.fillRect(x, y, w, h); c.fillStyle = hi; c.fillRect(x, y, w, 1); c.fillRect(x, y, 1, h); c.fillStyle = lo; c.fillRect(x, y + h - 1, w, 1); c.fillRect(x + w - 1, y, 1, h); };
  const rivets = (c, x, y, w, h) => { c.fillStyle = '#3a2a24'; [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]].forEach(([a, b]) => c.fillRect(x + a, y + b, 1, 1)); };
  const pipe = (c, x0, y, x1, h, col) => { c.fillStyle = col || '#4a3a34'; c.fillRect(x0, y, x1 - x0, h); c.fillStyle = '#6a5348'; c.fillRect(x0, y, x1 - x0, 1); c.fillStyle = '#241a18'; c.fillRect(x0, y + h - 1, x1 - x0, 1); for (let x = x0 + 14; x < x1 - 6; x += 54) { c.fillStyle = '#2a201c'; c.fillRect(x, y - 1, 5, h + 2); c.fillStyle = '#7a6054'; c.fillRect(x, y - 1, 5, 1); } };
  const vpipe = (c, x, y0, y1, w, col) => { c.fillStyle = col || '#4a3a34'; c.fillRect(x, y0, w, y1 - y0); c.fillStyle = '#6a5348'; c.fillRect(x, y0, 1, y1 - y0); c.fillStyle = '#241a18'; c.fillRect(x + w - 1, y0, 1, y1 - y0); for (let y = y0 + 20; y < y1 - 6; y += 46) { c.fillStyle = '#2a201c'; c.fillRect(x - 1, y, w + 2, 5); } };
  const cable = (c, x0, y0, x1, y1, sag, col) => { c.fillStyle = col; const n = Math.abs(x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag; c.fillRect(Math.round(x), Math.round(y), 1, 2); } };
  let BG = null;
  function buildBG() { const cv = document.createElement('canvas'); cv.width = K.W; cv.height = K.H; cv.getContext('2d').drawImage(R.img[SCENES[SCN].bg] || R.img.labbg, 0, 0); return cv; }   // PixelLab wall + equipment, composed by tools/build_pl_env.py
  /** Crisp station lettering: the lab art is shown at 480x270, where the painted plaque words smear. The artist's full-resolution picture sits in a canvas BEHIND the game canvas and small windows are cut through the game canvas over the four plaques, so the original lettering shows exactly as painted. Nothing else changes. */
  const HI = { el: null, img: {}, key: null, used: false };
  const HIRES = { 2: { src: 'assets/lab/lab_bg2_hi.webp', holes: [[39, 139, 33, 8], [99, 139, 33, 8], [373, 139, 33, 8], [426, 139, 33, 8]] }, 3: { src: 'assets/lab/lab_bg3_hi.webp', holes: [[23, 133, 31, 8], [71, 137, 31, 8], [387, 136, 31, 8], [432, 134, 31, 8]] } };
  function hiHide() { if (HI.el) HI.el.style.display = 'none'; }
  L.hiBegin = function () { if (!HI.used) hiHide(); HI.used = false; };
  function hiShow(ctx) {
    const H0 = HIRES[SCN]; if (!H0 || !ctx.canvas || !ctx.canvas.getBoundingClientRect) return; let im = HI.img[SCN];
    if (!im) { im = HI.img[SCN] = { el: new Image(), ok: false }; im.el.onload = () => { im.ok = true; }; im.el.src = H0.src + '?v=' + (B.VERSION || 0); return; }
    if (!im.ok) return;
    if (!HI.el) { HI.el = document.createElement('canvas'); HI.el.style.cssText = 'position:fixed;pointer-events:none;z-index:0;display:none'; document.body.insertBefore(HI.el, ctx.canvas); }
    const cv = ctx.canvas; if (HI.key !== SCN) { HI.el.width = im.el.naturalWidth; HI.el.height = im.el.naturalHeight; const g = HI.el.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im.el, 0, 0); HI.key = SCN; }
    const r = cv.getBoundingClientRect(); Object.assign(HI.el.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); cv.style.position = 'relative'; cv.style.zIndex = '1'; cv.style.background = 'transparent';
    H0.holes.forEach(([x, y, w, h]) => ctx.clearRect(x, y, w, h)); HI.used = true;
  }
  const tankRect = { x: 187, y: 50, w: 115, h: 122 }; let TCX = 245, TBASE = 172, SCN = 1;
  /** laboratory scenes: 1 = back-room lab (the original painted room); 2 = upgraded laboratory (levels 2-3: the wide Large/Grand tank, generated from assets/reference/lab_stage2_concept.webp by tools/build_lab_stage2.py).
      Station rectangles, the glass interior, lamp positions and the painted background all come from the active scene; overlays are drawn per scene. */
  const SCENES = {
    1: { bg: 'labbg', tank: { x: 187, y: 50, w: 115, h: 122 }, cx: 245, base: 172, lamps: [[64, 40], [380, 40]] },
    2: { bg: 'labbg2', tank: { x: 156, y: 54, w: 202, h: 134 }, cx: 257, base: 186, lamps: [[92, 41], [450, 39]],
         ST: { analyzer: { x: 24, y: 132, w: 60, h: 90 }, medical: { x: 86, y: 132, w: 58, h: 90 }, chamber: { x: 150, y: 8, w: 218, h: 200 }, lab: { x: 366, y: 132, w: 42, h: 92 }, terminal: { x: 410, y: 130, w: 64, h: 92 } } },
    3: { bg: 'labbg3', tank: { x: 128, y: 64, w: 234, h: 108 }, cx: 245, base: 171, lamps: [[99, 34], [380, 34]],
         ST: { analyzer: { x: 17, y: 131, w: 50, h: 72 }, medical: { x: 66, y: 134, w: 40, h: 68 }, chamber: { x: 104, y: 14, w: 274, h: 200 }, lab: { x: 385, y: 135, w: 37, h: 66 }, terminal: { x: 422, y: 131, w: 50, h: 74 } } } };
  const ui = L.ui = { open: null, tab: { chamber: 'status', terminal: 'market', mkt: 'sell' }, btns: [], fx: [], bub: [], t: 0, msg: '', msgT: 0, mx: -1, my: -1, flash: 0, hover: null, heat: {}, pulse: { heal: 0, feed: 0 }, steam: [], confirm: null, openT: 2 };
  const panelRect = id => id === 'menu' ? { x: 170, y: 80, w: 140, h: 92 } : { x: 55, y: 24, w: 370, h: 240 };
  L.enter = function (g, msg) { syncScene(); ui.open = null; ui.splice = null; ui.away = false; ui.haul = null; if (B.Splice) B.Splice.preload(); ui.confirm = null; ui.btns = []; if (msg) L.say(msg); g.state = 'lab'; g.menuSel = 0; if (!BG) BG = buildBG(); };
  L.say = (s, col) => { ui.msg = s; ui.msgT = 220; ui.msgCol = col || AMB; };
  const bubble = () => ui.bub.push({ x: tankRect.x + 8 + Math.random() * (tankRect.w - 16), y: tankRect.y + tankRect.h - 4, v: 0.25 + Math.random() * 0.4, r: Math.random() < 0.3 ? 2 : 1 });
  function btn(ctx, x, y, w, h, label, fn, on, col) {
    on = on !== false; const hov = on && ui.mx >= x && ui.mx < x + w && ui.my >= y && ui.my < y + h; R.panel(ctx, x, y, w, h, hov ? 'sel' : 'btn');
    T(ctx, label, x + w / 2, y + Math.round((h - 7) / 2), on ? (hov ? '#ffe08a' : col || '#e8d8b0') : '#5a4a3e', { align: 'center' }); ui.btns.push({ x, y, w, h, fn, on }); return hov;
  }
  const bar = (ctx, x, y, w, h, f, cols) => { ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#241618'; ctx.fillRect(x, y, w, h); const n = Math.round(w * Math.max(0, Math.min(1, f))); ctx.fillStyle = cols[1]; ctx.fillRect(x, y, n, h); ctx.fillStyle = cols[2]; ctx.fillRect(x, y, n, 1); };
  const panelRect0 = id => { const s = ST[id] || { side: 'right' }; return id === 'menu' ? { x: 170, y: 90, w: 140, h: 70 } : s.side === 'right' ? { x: 236, y: 20, w: 240, h: 230 } : { x: 4, y: 20, w: 340, h: 230 }; };
  function equipment(ctx, t, lv) {
    let s = ST.analyzer;      // DNA monitor: scan line sweeps the screen
    ctx.fillStyle = 'rgba(190,255,220,0.22)'; ctx.fillRect(82, 92 + ((t >> 1) % 34), 48, 2);
    s = ST.medical; const pk = 0.5 + 0.5 * Math.sin(t * 0.08); glow(ctx, s.x + 17, s.y + 21, 18, '255,60,60', 0.14 + 0.24 * pk);
    ctx.fillStyle = (t >> 4) % 2 ? 'rgba(255,60,60,0.35)' : 'rgba(255,60,60,0.12)'; ctx.fillRect(s.x + 30, s.y + 11, 12, 10);
    ctx.fillStyle = 'rgba(200,255,220,0.14)'; ctx.fillRect(386, 106 + ((t >> 1) % 30), 70, 2);
    if (ui.alerts) { ctx.fillStyle = (t >> 4) % 2 ? '#ff3a2a' : '#7a1c20'; ctx.fillRect(s.x + 4, s.y + 4, 4, 4); }
  }
  // crisp 3x5 pixel lettering for the painted plaques of the upgraded lab (the generated art cannot hold legible text)
  const F35 = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', '-': '000000111000000', '.': '000000000000010', '\'': '010010000000000' };
  const tiny = (ctx, str, cx, y, col, sh) => { str = String(str).toUpperCase(); const w = str.length * 4 - 1; let x = Math.round(cx - w / 2); for (const ch of str) { const g = F35[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') { const px = x + (i % 3), py = y + Math.floor(i / 3); if (sh) { ctx.fillStyle = sh; ctx.fillRect(px, py + 1, 1, 1); } ctx.fillStyle = col; ctx.fillRect(px, py, 1, 1); } x += 4; } };
  /** a painted label (station name plate, tank plate) is repainted in place: the dark interior is rebuilt from the picture's own pixels (a smooth horizontal blend between two clean columns, row by row) so no flat box shows, then crisp lettering goes on top */
  const PATCH = {};
  function patch(ctx, x0, x1, y0, y1) {
    const k = SCN + ':' + x0 + ',' + x1 + ',' + y0 + ',' + y1; if (!BG) return; let c = PATCH[k];
    if (!c || c.bg !== BG) { const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), d = BG.getContext('2d');
      for (let y = 0; y < h; y++) { const li = d.getImageData && d.getImageData(x0, y0 + y, 1, 1), ri = d.getImageData && d.getImageData(x1, y0 + y, 1, 1); if (!li || !ri) return; const l = li.data, r = ri.data; for (let x = 0; x < w; x++) { const f = x / (w - 1); g.fillStyle = `rgb(${Math.round(l[0] + (r[0] - l[0]) * f)},${Math.round(l[1] + (r[1] - l[1]) * f)},${Math.round(l[2] + (r[2] - l[2]) * f)})`; g.fillRect(x, y, 1, 1); } }
      c = PATCH[k] = { cv, bg: BG }; }
    ctx.drawImage(c.cv, x0, y0);
  }
  const plaque = (ctx, cx, y, w, text, col) => { const hw = (w >> 1); patch(ctx, cx - hw, cx + hw, y, y + 7); tiny(ctx, text, cx, y + 1, col || '#e6c690', '#1a0d08'); };
  /** soft light that fits the glass: an ellipse inscribed in the tank, fading to nothing at its edge, so it never spills over the machinery or shows a corner */
  const tankGlow = (ctx, a, rgb, ext) => { const r = tankRect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, rx = r.w / 2 * (ext || 1), ry = r.h / 2 * (ext || 1); ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.55, `rgba(${rgb},${a * 0.4})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore(); };
  function chamber(ctx, g, t, evo, def) {
    const r = tankRect, d = evo ? null : def === false ? false : (def || B.STAGES[L.stage()]), glowK = 0.5 + 0.5 * Math.sin(t * 0.02) + (ui.flash > 0 ? ui.flash / 20 : 0) + (evo ? Math.sin(evo.t / evo.dur * Math.PI) * 1.4 : 0);
    const cine = B.EvoFX && B.EvoFX.state && (evo || typeof def === 'function'), room = ctx; if (cine) ctx = B.EvoFX.tankLayer();
    ctx.save(); if (!cine) { ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); }
    tankGlow(ctx, 0.3 + 0.05 * Math.min(2, glowK), '4,40,24', 1.25);
    ctx.save(); ctx.translate(TCX, r.y + r.h - 3); ctx.scale(1, 0.06); { const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, (r.w - 40) / 2); sg.addColorStop(0, 'rgba(8,4,6,0.5)'); sg.addColorStop(1, 'rgba(8,4,6,0)'); ctx.fillStyle = sg; ctx.fillRect(-r.w / 2, -r.w / 2, r.w, r.w); } ctx.restore();
    const eln = evo && evo.from >= 3 && B.Lineage && B.Lineage.current && B.Lineage.current() !== 'devourer' ? B.Lineage.current() : null;
    const tank = ctx; if (cine) { B.EvoFX.rear(tank); ctx = B.EvoFX.bodyLayer(); }
    if (typeof def === 'function') def(ctx, TCX, TBASE);   // a sequence draws its own creature here, behind the liquid and the glass like any specimen
    else if (eln) B.Lineage.evoForms(ctx, evo, eln);
    else if (evo && evo.t >= evo.pre + evo.morph && B.Lineage && B.Lineage.celebrate(ctx, evo, B.Lineage.form(evo.to, B.Lineage.current()), evo.t, TCX, TBASE)) { /* the new body's victory display */ }
    else if (evo) { const fr = Math.max(0, Math.min(12, Math.floor((evo.t - evo.pre) / C.evolveTicks))), im = R.img['evolve' + evo.from]; ctx.drawImage(im, fr * 164, 0, 164, 126, TCX - 82, TBASE - 122, 164, 126); }   // cell and feet point: tools/build_evolve_strips.py
    else if (d && !(B.TankPet && B.TankPet.draw(ctx, d, t, { r, cx: TCX, base: TBASE, ui }, !def))) {   // src/tankpet.js; the plain idle until its strips arrive
      const sh = d.sheets.idle, a = d.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, [cw, ch] = d.cell, [ax, ay] = d.anchor;
      ctx.drawImage(sh, fi * cw, 0, cw, ch, TCX - ax, TBASE - ay, cw, ch);
    }
    if (cine) { ctx = tank; B.EvoFX.body(ctx); B.EvoFX.front(ctx); }
    tankGlow(ctx, 0.2, '40,200,120', 1.25);
    ui.bub.forEach(b => { ctx.fillStyle = 'rgba(190,255,220,0.6)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), b.r, b.r); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), 1, 1); });
    { const vf = (x, w, a) => { const lg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); lg.addColorStop(0, 'rgba(200,255,230,0)'); lg.addColorStop(0.25, `rgba(200,255,230,${a})`); lg.addColorStop(0.7, `rgba(200,255,230,${a})`); lg.addColorStop(1, 'rgba(200,255,230,0)'); ctx.fillStyle = lg; ctx.fillRect(x, r.y, w, r.h); }; vf(r.x + 8, 4, 0.1); vf(r.x + 16, 1, 0.1); const eg = ctx.createLinearGradient(r.x + r.w - 10, 0, r.x + r.w, 0); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,0.3)'); ctx.fillStyle = eg; ctx.fillRect(r.x + r.w - 10, r.y, 10, r.h); }
    ctx.restore();
    if (SCN >= 2) tankGlow(ctx, Math.min(0.5, 0.12 + 0.1 * glowK), '63,191,128'); else glow(ctx, TCX, Math.round(r.y + r.h / 2), Math.max(80, Math.round(r.w * 0.62)), '63,191,128', Math.min(0.55, 0.14 + 0.1 * glowK));
    if (cine) B.EvoFX.endTank(room);
  }
  // per-station reactions. heat[id] eases 0..1 while the pointer is over (or the panel is open at) the station; everything is drawn as small pixel marks, never a full-screen layer
  const NC = 18;   // ECG trace columns
  function medicalTrace(ctx, t, ph, h, M) {
    const s = ST.medical;
    const fh = ph ? Math.max(L.hp(), 0.9) : L.hp(), V = L.vitals(fh), E = ui.ecg = ui.ecg || { phase: 0, col: 0, acc: 0, n: 0, buf: new Array(NC).fill(null), since: 99, per: 1, skip: false, amp: V.amp };
    E.phase += V.bpm * E.per / 3600; E.since++;
    if (E.phase >= 1) { E.phase -= 1; E.since = 0; E.per = V.ragged ? 1 + (Math.random() - 0.5) * 0.7 * V.ragged : 1; E.skip = Math.random() < V.skip; E.amp += (V.amp - E.amp) * 0.6; }
    const u = E.phase, AM = E.skip ? 0.6 : E.amp, bump = (c, w) => Math.abs(u - c) < w ? Math.cos((u - c) / w * Math.PI / 2) : 0;
    let v = 0.9 * bump(0.13, 0.06) - 0.8 * bump(0.28, 0.025) + AM * (E.skip ? 0.3 : 1) * bump(0.32, 0.03) - 1.3 * bump(0.37, 0.03) + 1.5 * (1.1 - 0.5 * V.ragged) * bump(0.62, 0.1) - (V.tier === 'crit' ? 0.6 * bump(0.46, 0.08) : 0);
    if (V.ragged && E.since > 3) v += (Math.random() - 0.5) * 0.9 * V.ragged;
    if (Math.abs(v) > Math.abs(E.acc)) E.acc = v; E.n++;
    if (E.n % 2 === 0) { E.buf[E.col] = E.acc; E.acc = 0; for (let g = 1; g <= 3; g++) E.buf[(E.col + g) % NC] = null; E.col = (E.col + 1) % NC; }
    const tc = ph ? [160, 255, 190] : V.tier === 'good' ? [110, 255, 170] : V.tier === 'warn' ? [255, 196, 80] : [255, 96, 84], bx = M.bx, by = M.by, base = by + 6, yy = q => Math.round(base - Math.max(-4, Math.min(5, q * 0.7)));   // the painted panel face is x145-165: a bezelled 19x12 screen replaces the first two knob rows (y151-164) and the trace stays inside it
    ctx.fillStyle = '#120c0a'; ctx.fillRect(bx - 2, by - 2, 21, 15); ctx.fillStyle = '#06140e'; ctx.fillRect(bx - 1, by - 1, 19, 13); ctx.fillStyle = '#0d2a1c'; ctx.fillRect(bx - 1, by - 1, 19, 1); ctx.fillStyle = 'rgba(60,120,90,0.22)'; ctx.fillRect(bx - 1, base, 19, 1);
    let prev = null; for (let i = 0; i < NC; i++) { const c = (E.col - 1 - i + NC * 2) % NC, vv = E.buf[c]; if (vv == null) { prev = null; continue; } const y = yy(vv), al = Math.max(0.25, 1 - i / 20), x = bx + c;
      ctx.fillStyle = `rgba(${tc[0]},${tc[1]},${tc[2]},${al.toFixed(2)})`; const nx = E.buf[(c + 1) % NC]; if (nx != null && (c + 1) % NC !== E.col) { const y2 = yy(nx); ctx.fillRect(x, Math.min(y, y2), 1, Math.abs(y - y2) + 1); } else ctx.fillRect(x, y, 1, 1); }
    { const hc = (E.col - 1 + NC) % NC, hv = E.buf[hc]; if (hv != null) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + hc, yy(hv), 1, 1); } }
    const bp = E.since < 8 ? 1 - E.since / 8 : 0; glow(ctx, M.gx, M.gy, 20, ph ? '90,255,160' : V.tier === 'crit' ? '255,60,60' : V.tier === 'warn' ? '255,170,60' : '255,70,60', 0.12 * bp + 0.12 * h + 0.25 * ph);
    if (ph) for (let i = 0; i < 3; i++) { const y = s.y + 20 - ((t * 0.6 + i * 9) % 22); ctx.fillStyle = `rgba(160,255,190,${0.8 * ph})`; ctx.fillRect(s.x + 8 + i * 9, Math.round(y), 1, 3); ctx.fillRect(s.x + 7 + i * 9, Math.round(y) + 1, 3, 1); }
  }
  function reacts(ctx, t, evo) {
    const H = id => ui.heat[id] || 0, A = (v, k) => Math.max(0, Math.min(1, v)) * (k || 1), pf = ui.pulse.feed > 0 ? ui.pulse.feed / 90 : 0, ph = ui.pulse.heal > 0 ? Math.min(1, ui.pulse.heal / 40) : 0;
    ui.pulse.feed = Math.max(0, ui.pulse.feed - 1); ui.pulse.heal = Math.max(0, ui.pulse.heal - 1);
    // GENETIC ANALYZER: DNA strands scroll on the monitor, status lights blink faster when hot
    let s = ST.analyzer, h = H('analyzer'), cx = 106;
    if (SCN === 1) {
    // wall screen (43x28): a small centred clock and date on the left, a thin divider, a spinning DNA helix on the right. Hover turns the clock into scrolling code and spins the helix faster.
    const SX = 85, SY = 95, SW = 43, SH = 28, ZX = 88, ZW = 27, ZC = ZX + ZW / 2, hh = Math.min(1, h * 1.7);
    ctx.fillStyle = '#0a2216'; ctx.fillRect(SX, SY, SW, SH); ctx.fillStyle = '#16402a'; ctx.fillRect(SX, SY, SW, 1); ctx.fillRect(SX, SY + SH - 1, SW, 1); ctx.fillStyle = '#0e301f'; ctx.fillRect(SX + 31, SY + 3, 1, SH - 6);
    ui.hx = (ui.hx || 0) + 0.07 + 0.32 * h;                                                              // helix phase accumulates so a change of speed never jumps
    for (let y = SY + 4; y < SY + SH - 4; y++) { const ph2 = y * 0.6 + ui.hx, a2 = Math.sin(ph2) * 3, z = Math.cos(ph2), hx = SX + 37; ctx.fillStyle = z > 0 ? '#9affc4' : '#3fa070'; ctx.fillRect(Math.round(hx + a2), y, 2, 1); ctx.fillStyle = z > 0 ? '#3fa070' : '#9affc4'; ctx.fillRect(Math.round(hx - a2), y, 2, 1); if (y % 4 === 0) { ctx.fillStyle = '#2a7a52'; const w = Math.round(Math.abs(a2) * 2); ctx.fillRect(Math.round(hx - Math.abs(a2)) + 2, y, Math.max(0, w - 2), 1); } }
    ctx.save(); ctx.beginPath(); ctx.rect(ZX, SY + 3, ZW, SH - 6); ctx.clip();
    if (hh < 0.98) { const now = new Date(), p2 = n => String(n).padStart(2, '0'); ctx.globalAlpha = 1 - hh;
      const hs = p2(now.getHours()), ms = p2(now.getMinutes()), tw = R.textW(hs), cw = 1;
      T(ctx, hs, ZC - 1 - cw - tw, SY + 6, '#baffd8', { shadow: false }); T(ctx, ms, ZC + 1 + cw, SY + 6, '#baffd8', { shadow: false });
      if (Math.floor(Date.now() / 500) % 2) { ctx.fillStyle = '#baffd8'; ctx.fillRect(ZC - 1, SY + 8, 2, 2); ctx.fillRect(ZC - 1, SY + 11, 2, 2); }
      ctx.fillStyle = '#1c5a3a'; ctx.fillRect(ZC - 8, SY + 15, 16, 1);
      T(ctx, p2(now.getDate()) + '/' + p2(now.getMonth() + 1), ZC, SY + 18, '#5fc890', { shadow: false, align: 'center' }); ctx.globalAlpha = 1; }
    if (hh > 0.02) { ctx.globalAlpha = hh; const sc = Math.floor(t / 7), off = Math.floor(t / 7) === sc ? (t % 7) / 7 : 0;
      for (let r = 0; r < 8; r++) { const li = sc + r, y = SY + 4 + r * 3 - Math.round(off * 3), ind = [0, 3, 3, 6, 3, 0, 6, 3][li % 8] % 7; let x = ZX + 1 + ind, k = 0;
        while (x < ZX + ZW - 3) { const hv = ((li * 2654435761 + k * 40503) >>> 8) % 100, w = 2 + hv % 6; if (x + w > ZX + ZW - 1) break; ctx.fillStyle = hv % 11 === 0 ? '#f5b53a' : hv % 4 === 0 ? '#9affc4' : hv % 7 === 0 ? '#2a7a52' : '#3fa070'; ctx.fillRect(x, y, w, 2); x += w + 1 + (hv % 2); k++; } }
      if ((t >> 4) % 2) { ctx.fillStyle = '#baffd8'; ctx.fillRect(ZX + 1 + 6, SY + SH - 7, 3, 2); } ctx.globalAlpha = 1; }
    ctx.restore();
    for (let i = 0; i < 4; i++) { const on = ((t >> (h > 0.3 ? 3 : 5)) + i * 3) % 7 < 3; ctx.fillStyle = on ? (i % 2 ? '#7affb0' : '#f5b53a') : '#241a14'; ctx.fillRect(s.x + 14 + i * 7, s.y + 6, 3, 3); }
    if (h > 0.05) glow(ctx, cx, 108, 40, '120,255,190', 0.16 * h);
    }
    // MEDICAL STATION: a real pulse trace driven by the specimen's health (rate, height, rhythm and colour follow it); the cross flashes on each beat; healing shows a strong green trace
    s = ST.medical; h = H('medical'); const M = SCN === 1 ? { bx: s.x + 6, by: s.y + 34, gx: s.x + 17, gy: s.y + 21 } : { bx: 114, by: 156, gx: 100, gy: 158 }; medicalTrace(ctx, t, ph, h, M);
    // CONTAINMENT CHAMBER: glass rim glow, side tubes pulse, extra bubbles; stronger while feeding or evolving
    h = Math.max(H('chamber'), pf, evo ? 1 : 0); const r = tankRect;
    if (h > 0.02 && !(B.EvoFX && B.EvoFX.state)) glow(ctx, TCX, 122, 90, '90,255,180', 0.2 * h);      // no outline or side marks: the glass itself lights up
    if (Math.random() < 0.18 * H('chamber') + 0.3 * pf && ui.bub.length < 30) bubble();
    if (pf > 0.05) for (let i = 0; i < 4; i++) { const a = t * 0.1 + i * 1.6; ctx.fillStyle = `rgba(200,255,225,${pf})`; ctx.fillRect(Math.round(TCX + Math.cos(a) * 40), Math.round(130 - ((t * 0.8 + i * 20) % 70)), 1, 1); }
    // LAB UPGRADES: a piston and gear tick; the level lamps already show progress
    if (SCN === 1) {
    h = H('lab');
    if (h > 0.05) glow(ctx, s.x + 21, s.y + 30, 28, '245,181,58', 0.16 * h);
    // TERMINAL: CRT bloom, scanline roll and a blinking cursor
    h = H('terminal');

    // desk monitor: the painted screen carries garbled lettering, so a clean terminal is drawn over its glass (x390-446, y110-137): title, divider, typed command lines, blinking cursor
    { const mx0 = 390, my0 = 110, mw = 56, mh = 28; ctx.fillStyle = '#082016'; ctx.fillRect(mx0, my0, mw, mh); ctx.fillStyle = '#0e301f'; ctx.fillRect(mx0, my0, mw, 1); ctx.fillRect(mx0, my0 + mh - 1, mw, 1);
      T(ctx, 'TERMINAL', mx0 + 3, my0 + 3, h > 0.3 ? '#d8ffe8' : '#9affc4', { shadow: false }); ctx.fillStyle = '#1c5a3a'; ctx.fillRect(mx0 + 3, my0 + 11, mw - 6, 1);
      const cyc = Math.floor(t / 6) % 90, rows = [[9, '#3fa070'], [20, '#f5b53a'], [14, '#3fa070']];
      for (let r = 0; r < 3; r++) { const full = rows[r][0] * 2, typed = Math.max(0, Math.min(full, cyc * 1.1 - r * 22)); ctx.fillStyle = '#2a7a52'; ctx.fillRect(mx0 + 3, my0 + 14 + r * 4, 2, 2); ctx.fillStyle = rows[r][1]; let x = mx0 + 7, left = Math.floor(typed / 2); while (left > 0 && x < mx0 + mw - 4) { const w = Math.min(left, 2 + ((r * 5 + x) % 4)); ctx.fillRect(x, my0 + 14 + r * 4, w, 2); x += w + 1; left -= w + 1; } if (r === 2 || typed < full) { if ((t >> 4) % 2 && (typed < full || r === 2)) { ctx.fillStyle = '#d8ffe8'; ctx.fillRect(Math.min(x, mx0 + mw - 5), my0 + 14 + r * 4, 2, 2); } } }
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = my0 + 1; y < my0 + mh - 1; y += 2) ctx.fillRect(mx0, y, mw, 1); }
    // wall unit beside the desk: its painted lamp and display carry garbled glyphs, so both are redrawn with complete frames: a bezelled five-segment power gauge (x329-342, y137-147); the tall painted box above it is covered with the wall
    { const WL = R.img.labbg, pw = Math.max(0, Math.min(1, L.power));   // the tall painted box above the display is removed: the wall beside it is tiled over it; only the low unit with its power gauge remains
      if (WL) for (let x = 335; x < 346; x += 3) ctx.drawImage(WL, 347, 112, 3, 20, x, 112, 3, 20);
      ctx.fillStyle = '#dd7722'; ctx.fillRect(336, 133, 7, 1); ctx.fillStyle = '#ee9933'; ctx.fillRect(343, 133, 1, 1); ctx.fillStyle = '#884433'; ctx.fillRect(343, 134, 1, 1);   // top edge continues across to the right wall so the block's corner closes
      ctx.fillStyle = '#9a6128'; ctx.fillRect(329, 137, 14, 11); ctx.fillStyle = '#1a100c'; ctx.fillRect(330, 138, 12, 9); ctx.fillStyle = '#06140e'; ctx.fillRect(331, 139, 10, 7);
      const lit = Math.round(pw * 5); for (let i = 0; i < 5; i++) { const on = i < lit && !(i === lit - 1 && lit < 5 && (t >> 3) % 2); ctx.fillStyle = on ? (i < 3 ? '#3fa070' : i < 4 ? '#9affc4' : '#f5b53a') : '#12301f'; ctx.fillRect(331 + i * 2, 141, 2, 3); }
      ctx.fillStyle = '#1c5a3a'; ctx.fillRect(331, 140, 10, 1); ctx.fillRect(331, 144, 10, 1); }
    if (h > 0.05) glow(ctx, 421, 122, 48, '120,255,170', 0.18 * h);
    }
    // steam from the two overhead pipes
    if (t % 840 === 0 && t > 0) B.sound('steam'); if (t % 14 === 0 && ui.steam.length < 14) ui.steam.push({ x: 150, y: 58, vx: 0.15, a: 1 }, ...(t % 28 === 0 ? [{ x: 336, y: 100, vx: -0.1, a: 1 }] : []));
    ui.steam = ui.steam.filter(p => { p.y -= 0.35; p.x += p.vx + Math.sin(p.y * 0.2) * 0.1; p.a -= 0.014; if (p.a <= 0) return false; ctx.fillStyle = `rgba(210,220,215,${0.28 * p.a})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.a > 0.5 ? 2 : 1, p.a > 0.5 ? 2 : 1); return true; });
  }
  /** overlays of the upgraded laboratory (scene 2): the painted stations stay as generated; only light and motion are added on top, in the same small-mark style */
  function reacts2(ctx, t, evo) {
    const H = id => ui.heat[id] || 0, pf = ui.pulse.feed > 0 ? ui.pulse.feed / 90 : 0, ph = ui.pulse.heal > 0 ? Math.min(1, ui.pulse.heal / 40) : 0; ui.pulse.feed = Math.max(0, ui.pulse.feed - 1); ui.pulse.heal = Math.max(0, ui.pulse.heal - 1);
    // (the painted name plates are kept as generated; only the tank plate carries live text)
    const G = SCN === 3 ? { sx: 20, sy: 144, sw: 37, sh: 22, led: [26, 172], gg: [38, 155], med: { bx: 84, by: 149, gx: 93, gy: 156 }, tp: null, tx: [245, 191], cyl: [400, 172, 392, 160, 17], tg: [448, 156] } : { sx: 33, sy: 151, sw: 44, sh: 20, led: [40, 176], gg: [55, 161], med: { bx: 114, by: 153, gx: 100, gy: 158 }, tp: [238, 277, 196, 210, 257, 201], tx: [257, 201], cyl: [388, 181, 380, 173, 17], tg: [442, 161] };
    // GENETICS: a horizontal helix turns on the monitor; the code feed on its right scrolls when the pointer is over the station
    let h = H('analyzer'), hh = Math.min(1, h * 1.7);
    if (G.noGen && h > 0.05) glow(ctx, G.gg[0], G.gg[1], 40, '120,255,190', 0.14 * h);
    if (!G.noGen) { const SX = G.sx, SY = G.sy, SW = G.sw, SH = G.sh, HX = SX + 1, HW = SW - 15, CX = SX + SW - 12, CW = 10, cy = SY + SH / 2;
      ctx.fillStyle = '#0a2216'; ctx.fillRect(SX, SY, SW, SH); ctx.fillStyle = '#16402a'; ctx.fillRect(SX, SY, SW, 1); ctx.fillRect(SX, SY + SH - 1, SW, 1); ctx.fillStyle = '#0e301f'; ctx.fillRect(CX - 2, SY + 2, 1, SH - 4);
      ui.hx = (ui.hx || 0) + 0.07 + 0.32 * h;
      for (let x = HX; x < HX + HW; x++) { const ph2 = x * 0.3 - ui.hx, a2 = Math.sin(ph2) * 6, z = Math.cos(ph2); ctx.fillStyle = z > 0 ? '#9affc4' : '#3fa070'; ctx.fillRect(x, Math.round(cy + a2) - 1, 1, 2); ctx.fillStyle = z > 0 ? '#3fa070' : '#9affc4'; ctx.fillRect(x, Math.round(cy - a2) - 1, 1, 2); if (x % 4 === 0) { ctx.fillStyle = '#2a7a52'; const y1 = Math.round(cy + a2), y2 = Math.round(cy - a2); ctx.fillRect(x, Math.min(y1, y2) + 1, 1, Math.max(0, Math.abs(y1 - y2) - 1)); } }
      ctx.save(); ctx.beginPath(); ctx.rect(CX, SY + 2, CW, SH - 4); ctx.clip();
      if (hh > 0.02) { ctx.globalAlpha = hh; const sc = Math.floor(t / 6), off = (t % 6) / 6; for (let r2 = 0; r2 < 7; r2++) { const li = sc + r2, y = SY + 3 + r2 * 3 - Math.round(off * 3), ind = [0, 2, 2, 4, 2, 0, 4, 2][li % 8]; let x = CX + 1 + ind, k = 0; while (x < CX + CW - 1) { const hv = ((li * 2654435761 + k * 40503) >>> 8) % 100, w2 = 2 + hv % 4; if (x + w2 > CX + CW - 1) break; ctx.fillStyle = hv % 11 === 0 ? '#f5b53a' : hv % 4 === 0 ? '#9affc4' : '#3fa070'; ctx.fillRect(x, y, w2, 2); x += w2 + 1; k++; } } ctx.globalAlpha = 1; }
      if (hh < 0.98) { ctx.globalAlpha = 1 - hh; for (let i = 0; i < 4; i++) { const v = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.03 * (1 + i * 0.4) + i * 1.7)), bh = Math.round(v * (SH - 6)); ctx.fillStyle = i % 2 ? '#2a7a52' : '#3fa070'; ctx.fillRect(CX + 1 + i * 3, SY + SH - 3 - bh, 2, bh); } ctx.globalAlpha = 1; }
      ctx.restore();
      for (let i = 0; i < 4; i++) { const on = ((t >> (h > 0.3 ? 3 : 5)) + i * 3) % 7 < 3; ctx.fillStyle = on ? (i % 2 ? '#7affb0' : '#f5b53a') : '#241a14'; ctx.fillRect(G.led[0] + i * 6, G.led[1], 3, 2); }
      if (h > 0.05) glow(ctx, G.gg[0], G.gg[1], 40, '120,255,190', 0.14 * h); }
    // MEDICAL: the pulse trace on its monitor (same engine as the back-room lab), healing shows a strong green trace
    medicalTrace(ctx, t, ph, H('medical'), G.med);
    // CHAMBER: rim light, side tubes pulse, extra bubbles while feeding or evolving
    h = Math.max(H('chamber'), pf, evo ? 1 : 0); const r = tankRect;
    if (h > 0.02 && !(B.EvoFX && B.EvoFX.state)) tankGlow(ctx, 0.24 * h, '90,255,180');
    if (Math.random() < 0.18 * H('chamber') + 0.3 * pf && ui.bub.length < 40) bubble();
    if (pf > 0.05) for (let i = 0; i < 4; i++) { const a = t * 0.1 + i * 1.6; ctx.fillStyle = `rgba(200,255,225,${pf})`; ctx.fillRect(Math.round(TCX + Math.cos(a) * 60), Math.round(150 - ((t * 0.8 + i * 20) % 90)), 1, 1); }
    // specimen name plate: SPECIMEN + the name the player gave it (or its registry number)
    { const d0 = L.d(), nm = B.specName(); if (G.tp) patch(ctx, G.tp[0], G.tp[1], G.tp[2], G.tp[3]); tiny(ctx, nm, G.tx[0], G.tx[1], '#f2d9a4', '#0e0705'); }
    // UPGRADES: the amber reactor cylinder breathes and bubbles; hotter and busier when the pointer is over it
    h = H('lab'); { const k = 0.5 + 0.5 * Math.sin(t * 0.05); glow(ctx, G.cyl[0], G.cyl[1], 24, '245,181,58', 0.1 + 0.08 * k + 0.22 * h);
      const U = ui.ub = ui.ub || []; if (Math.random() < 0.05 + 0.4 * h && U.length < 18) U.push({ x: G.cyl[2] + 1 + Math.random() * 13, y: G.cyl[3] + 17, v: 0.25 + Math.random() * 0.45 + h * 0.3, r: Math.random() < 0.3 ? 2 : 1, s: Math.random() * 6 });
      ctx.save(); ctx.beginPath(); ctx.rect(G.cyl[2], G.cyl[3], 17, 17); ctx.clip(); ui.ub = U.filter(q => { q.y -= q.v; if (q.y < G.cyl[3]) return false; ctx.fillStyle = 'rgba(255,236,170,0.85)'; ctx.fillRect(Math.round(q.x + Math.sin(q.y * 0.4 + q.s)), Math.round(q.y), q.r, q.r); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(Math.round(q.x + Math.sin(q.y * 0.4 + q.s)), Math.round(q.y), 1, 1); return true; }); ctx.restore(); }
    // TERMINAL: a clean screen over the painted one (title, typed command lines, cursor, scanlines) and a bloom when hovered
    h = H('terminal');
    // (scene 2 keeps its painted terminal screen: only the hover bloom below is added)
    if (h > 0.05) glow(ctx, G.tg[0], G.tg[1], 40, '120,255,170', 0.18 * h);
    ui.steam = [];
  }
  /** AMBIENT LIFE for the upgraded laboratories: bubbles climbing the specimen tubes, a turning fan, light running along the reactor strips, a shimmer across the banner and a scrolling feed on the terminal.
      Everything is a few hard pixels over the painted art and is a pure function of the clock, so it needs no state and costs next to nothing. Rectangles are [x, y, w, h] in the 480x270 picture. */
  const AMB_SC = {
    2: { tubes: [[16, 86, 19, 44, '#c8ff90'], [40, 88, 17, 40, '#ffe9a0'], [60, 90, 16, 37, '#ffc0a0']], flag: [393, 57, 72, 50], strips: [[238, 12, 39, 6], [238, 28, 39, 9]], feed: [445, 153, 20, 15] },
    3: { tubes: [[5, 14, 10, 26, '#c8ff90'], [45, 21, 13, 28, '#c8ff90'], [64, 35, 11, 22, '#ffd8a0'], [34, 92, 13, 27, '#c8ff90'], [50, 90, 12, 27, '#ffc0a0'], [64, 98, 8, 17, '#ffd8a0'], [469, 8, 10, 28, '#c8ff90'], [190, 0, 10, 14, '#c8ff90'], [277, 4, 10, 13, '#ffd8a0'], [289, 0, 11, 15, '#ffd8a0'], [320, 12, 8, 15, '#c8ff90']],
         fan: [445, 24, 19], flag: [412, 70, 52, 48], strips: [[221, 28, 50, 10], [228, 48, 36, 7]], feed: [449, 146, 17, 16] } };
  function ambient(ctx, t) {
    const A = AMB_SC[SCN]; if (!A) return;
    A.tubes.forEach(([x, y, w, h, col], k) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = col;
      for (let i = 0; i < 4; i++) { const sp = 0.16 + ((k + i) % 3) * 0.07, by = y + h - ((t * sp + i * h / 4 + k * 7) % (h + 4)), bx = x + 2 + ((i * 5 + k * 3) % Math.max(1, w - 4)) + Math.round(Math.sin(t * 0.03 + i + k)); ctx.globalAlpha = 0.8; ctx.fillRect(bx, Math.round(by), i % 3 ? 1 : 2, i % 3 ? 1 : 2); }
      ctx.restore(); });
    if (A.fan) { const [cx, cy, r] = A.fan, a0 = t * 0.12; ctx.fillStyle = 'rgba(24,10,6,0.55)'; for (let b = 0; b < 6; b++) { const a = a0 + b * Math.PI / 3 + Math.sin(a0 * 0.5) * 0.1; for (let q = 4; q <= r; q++) { const w = 1 + (q > 10 ? 1 : 0); ctx.fillRect(Math.round(cx + Math.cos(a) * q), Math.round(cy + Math.sin(a) * q), w, w); ctx.fillRect(Math.round(cx + Math.cos(a + 0.28) * q), Math.round(cy + Math.sin(a + 0.28) * q), 1, 1); } }
      ctx.fillStyle = '#3a2418'; ctx.fillRect(cx - 2, cy - 2, 5, 5); ctx.fillStyle = '#8a5a34'; ctx.fillRect(cx - 1, cy - 1, 2, 2); }
    if (A.flag) { const [x, y, w, h] = A.flag; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const bx = x - 14 + (t * 0.35) % (w + 40); for (let r = 0; r < h; r += 2) { ctx.fillStyle = 'rgba(255,225,150,' + (0.1 + 0.05 * Math.sin(r * 0.3 + t * 0.05)).toFixed(3) + ')'; ctx.fillRect(Math.round(bx + r * 0.35 + Math.sin(r * 0.25 + t * 0.04) * 2), y + r, 6, 2); } ctx.restore(); }
    (A.strips || []).forEach(([x, y, w, h], k) => { const ph = ((t * (0.012 + k * 0.004)) + k * 0.4) % 1, px = x + 3 + (w - 6) * (ph < 0.5 ? ph * 2 : 2 - ph * 2); glow(ctx, px, y + h / 2, Math.round(9 + 0.4 * h), '255,200,90', 0.3 + 0.12 * Math.sin(t * 0.08 + k)); });
    if (A.feed) { const [x, y, w, h] = A.feed; ctx.fillStyle = '#06240e'; ctx.fillRect(x, y, w, h); ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const sc = Math.floor(t / 7), off = (t % 7) / 7; for (let r = 0; r < Math.ceil(h / 3) + 1; r++) { const li = sc + r, hv = ((li * 2654435761) >>> 8) % 100, ww = 5 + hv % (w - 5); ctx.fillStyle = hv % 7 === 0 ? '#f5b53a' : hv % 3 === 0 ? '#9affc4' : '#58d83a'; ctx.fillRect(x + 1, y + r * 3 - Math.round(off * 3), ww, 1); } ctx.restore(); if ((t >> 5) % 2) { ctx.fillStyle = '#c8ff90'; ctx.fillRect(x + 1, y + h - 2, 3, 1); } }
  }
  L.drawScene = function (ctx, g, evo, def) {
    syncScene(); const t = g.t; ui.t = t; if (!BG) BG = buildBG(); ctx.drawImage(BG, 0, 0);
    if (Math.random() < (evo ? 0.5 : 0.08) && ui.bub.length < (evo ? 60 : 16)) bubble(); ui.bub = ui.bub.filter(b => (b.y -= b.v * (evo ? 3 : 1)) > tankRect.y + 2);
    if (ui.flash > 0) ui.flash--;
    const lv = L.level(), flick = (t % 400 > 380 && (t >> 1) % 2) ? 0.1 : 1; { const lp = SCENES[SCN].lamps; glow(ctx, lp[0][0], lp[0][1], 48, '245,181,58', 0.22 * flick); glow(ctx, lp[1][0], lp[1][1], 48, '245,181,58', 0.22 * (t % 530 > 515 ? 0.1 : 1)); }
    if (SCN === 1) equipment(ctx, t, lv); chamber(ctx, g, t, evo, def); if (SCN === 1) reacts(ctx, t, evo); else { reacts2(ctx, t, evo); ambient(ctx, t); } L.dust(ctx, t); if (L.power < 1) L.drawPower(ctx, t);
    if (!evo && !def && !(L.power < 1) && !(B.EvoFX && B.EvoFX.state) && SCN >= 2) hiShow(ctx);
  };
  // sparse dust drifting through the lamp light (hard pixels, 14 motes); the lamps are at x 64 and x 380
  L.dust = function (ctx, t) {
    for (let i = 0; i < 14; i++) { const lamp = SCENES[SCN].lamps[i % 2][0], x = lamp + Math.sin(t * 0.004 + i * 2.1) * (26 + i * 2) + ((i * 37) % 30) - 15, y = 30 + (((i * 41) + t * (0.12 + (i % 3) * 0.05)) % 150); ctx.fillStyle = 'rgba(255,214,150,' + (0.25 + 0.2 * Math.sin(t * 0.05 + i)).toFixed(2) + ')'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  };
  // POWER: 0 = dead laboratory, 1 = fully lit. Stations come on one after another (generator, terminal, analyzer, medical, chamber); lit ones may flicker briefly.
  L.power = 1; L.powerTarget = 1;
  const POW = [['lab', 0.12], ['terminal', 0.3], ['analyzer', 0.48], ['medical', 0.62], ['chamber', 0.78]];
  let PWR = null, pwrPrev = 0;
  /** darkness with soft pools of light: each station's lamp ramps up with a stutter (never a hard rectangle), pushes a ring of light out when it catches, and the whole room warms behind it */
  L.drawPower = function (ctx, t) {
    const p = L.power, d = 0.88 * (1 - Math.pow(p, 0.7)); if (d <= 0.01) { pwrPrev = p; return; }
    if (!PWR) { PWR = document.createElement('canvas'); PWR.width = K.W; PWR.height = K.H; } const g = PWR.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, K.W, K.H); g.fillStyle = 'rgba(3,5,9,' + d.toFixed(3) + ')'; g.fillRect(0, 0, K.W, K.H);
    g.globalCompositeOperation = 'destination-out';
    POW.forEach(([id, th], i) => {
      const s = ST[id], k = Math.max(0, Math.min(1, (p - th) / 0.16)); if (k <= 0) return;
      const stutter = k < 1 ? (((t * 5 + i * 17) % 19) < 5 ? 0.25 : ((t * 3 + i * 7) % 13) < 3 ? 0.6 : 1) : 1, a = k * k * (3 - 2 * k) * stutter, cx = s.x + s.w / 2, cy = s.y + s.h / 2, R = Math.max(s.w, s.h) * 0.9 + 26;
      for (let r = 7; r >= 1; r--) { g.fillStyle = 'rgba(0,0,0,' + (a * 0.2).toFixed(3) + ')'; g.beginPath(); g.ellipse(cx, cy, R * r / 7 * 1.25, R * r / 7, 0, 0, 7); g.fill(); }
      if (pwrPrev <= th && p > th) { B.sound('ui'); }
    });
    ctx.drawImage(PWR, 0, 0);
    POW.forEach(([id, th], i) => {      // ignition: a ring of light spreads out from the station as it catches, then a thin scan line
      const s = ST[id], k = (p - th) / 0.1; if (k < 0 || k > 1) return; const cx = s.x + s.w / 2, cy = s.y + s.h / 2, rr = 10 + k * (Math.max(s.w, s.h) + 30);
      ctx.strokeStyle = 'rgba(190,255,225,' + (0.5 * (1 - k)).toFixed(2) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, rr * 1.25, rr, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(190,255,225,' + (0.18 * (1 - k)).toFixed(2) + ')'; ctx.fillRect(s.x, s.y + Math.round(k * s.h), s.w, 1);
    });
    pwrPrev = p;
  };
  L.stepPower = function () { if (L.power !== L.powerTarget) { const d = L.powerTarget - L.power; L.power = Math.abs(d) < 0.002 ? L.powerTarget : L.power + Math.sign(d) * Math.min(Math.abs(d), 0.0035); } };
  // =====================================================================================================================
  // INTERFACE (built from src/ui.js): global HUD, objective tracker, station panels, terminal. Everything below draws with the shared kit.
  // =====================================================================================================================
  const UC = U.C, P = { x: 55, y: 24, w: 370, h: 240 }, IN = { x: P.x + 10, y: P.y + 46, w: P.w - 20 }, LIMIT = P.y + P.h - 24, Y0 = P.y + 32;
  const WIDE = { x: 6, y: 23, w: 468, h: 245 }, BOX = { analyzer: WIDE, chamber: WIDE, medical: WIDE, lab: WIDE };
  const GRID = { gap: 8, row: 24, button: 18, icon: 18, head: 15, footer: 240, contentY: 60 };
  const cap1 = w => w.charAt(0) + w.slice(1).toLowerCase();
  const cap = s => cap1(String(s));
  const compact = n => n >= 1000000 ? (n / 1000000).toFixed(n < 10000000 ? 1 : 0).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '') + 'K' : String(n);
  const sentence = s => { s = String(s).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
  const NAMES = { biomass: 'Common biomass', muscle: 'Muscle tissue', bone: 'Bone fragments', neural: 'Neural tissue', rare: 'Rare organic sample' };
  const matTip = m => { const M = B.MATERIALS[m], from = B.EXPEDITION.levels.slice(1).filter(l => Object.keys(l.mix).some(k => B.EXPEDITION.resources[k].lab === m)).map(l => l.id); return M.name + ': ' + (m === 'rare' ? 'from Voss\'s Vault. ' : 'found by the drone in level ' + from.join(' and ') + '. ') + 'Feeds growth +' + C.growth[m] + '. Sells for $' + M.price + '.'; };
  const STAT_TIP = { health: 'Health: damage the specimen can take before it is knocked out.', strength: 'Strength: damage of its basic attack.', armor: 'Armor: share of incoming damage that is blocked.', agility: 'Agility: how fast it moves.', growth: 'Growth: fed materials become growth. Fill the bar to evolve.' };
  const STATION_TIP = { chamber: 'Your specimen lives here. Feed it materials, then evolve it.', analyzer: 'Upgrades are permanent and shape how it evolves.', medical: 'Wounds stay after a defeat. Treat them here.', lab: 'Upgrade the lab for later forms and adaptations.', terminal: 'Sell materials, take contracts, explore, train or fight.' };
  const TITLES = { chamber: 'CONTAINMENT CHAMBER', analyzer: 'GENETIC ANALYZER', medical: 'MEDICAL STATION', lab: 'LABORATORY UPGRADES', terminal: 'COMPUTER TERMINAL', menu: 'LABORATORY' };
  const closePanel = () => { const d = L.d(); if (ui.open && ui.open !== 'menu') { d.seen = d.seen || {}; if (!d.seen[ui.open]) { d.seen[ui.open] = 1; L.save(); } } if (ui.open === 'terminal' && ui.tab.bay) { ui.tab.bay = false; ui.scroll = {}; }      // leaving the terminal also leaves the MODULES list, so it does not reopen there (the tutorial notes the list as seen, as BACK does)
    ui.open = null; ui.confirm = null; B.sound('ui'); };
  const spriteOf = (ctx, def, cx, base, t) => { const sh = def.sheets.idle, a = def.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, cw = def.cell[0], ch = def.cell[1]; ctx.drawImage(sh, fi * cw, 0, cw, ch, Math.round(cx - def.anchor[0]), Math.round(base - def.anchor[1]), cw, ch); };
  /** specimen window: dark glass, floor line, the real idle sprite clipped inside */
  function window_(ctx, def, x, y, w, h, t, tint) {
    U.inset(ctx, x, y, w, h, tint || '#0f2a1c'); ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 1, w - 2, h - 2); ctx.clip();
    ctx.fillStyle = 'rgba(80,220,150,0.10)'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(x + 8, y + h - 9, w - 16, 3); spriteOf(ctx, def, x + w / 2, y + h - 8, t);
    ui.bub.forEach(b => { const bx = x + 6 + ((b.x * 7) % (w - 12)), by = y + h - ((b.y * 3) % (h - 8)); ctx.fillStyle = 'rgba(190,255,220,0.5)'; ctx.fillRect(Math.round(bx), Math.round(by), b.r, b.r); }); ctx.restore();
  }
  /** the real animated containment tank (painted glass, glow, bubbles, the creature's idle loop) cropped into a panel */
  function tankView(ctx, g, def, x, y, w, h, dim) {
    const sx = TCX - (w >> 1), sy = TBASE + 20 - h; U.inset(ctx, x - 1, y - 1, w + 2, h + 2, '#000'); ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x - sx, y - sy);
    syncScene(); if (!BG) BG = buildBG(); ctx.drawImage(BG, 0, 0); chamber(ctx, g, ui.t, null, def); ctx.restore(); if (dim) { ctx.fillStyle = 'rgba(8,4,6,' + dim + ')'; ctx.fillRect(x, y, w, h); }
  }
  function objective() {
    const d = L.d(), ev = L.evoStatus(), inv = L.inv(), st = L.stage(), lab = L.lab();
    { const ti = B.Tutorial && B.Tutorial.info(d); if (ti && ti.obj) return { text: ti.obj, target: ti.target || null, tab: ti.tab }; if (B.Msgs && B.Msgs.unread(d) && d.msgs && d.msgs.invitePit && !d.msgs.invitePit.r) return { text: 'A championship invitation is waiting at the computer terminal.', target: 'terminal', tab: 'msgs' }; }
    if (L.injury() === 2) return { text: 'Your specimen is critically injured. Treat it at the medical station.', target: 'medical' };
    if (L.injury() === 1) return { text: 'Your specimen is wounded. Treat it before the next fight.', target: 'medical' };
    if (!d.hunts) return { text: 'Use the computer terminal to send the salvage drone into Cold Storage for materials.', target: 'terminal', tab: 'hunt' };
    if (L.claimable().length) return { text: 'A research contract is complete. Claim it at the terminal.', target: 'terminal', tab: 'contracts' };
    if (!ev.final && ev.ok) return { text: 'Everything is ready. Open the containment chamber and evolve.', target: 'chamber', tab: 'evolve' };
    if (!ev.final && ev.items.some(i => i.gene && !i.ok) && ev.items.filter(i => !i.ok).length === 1) { const p = L.genePlan(); if (p) return { text: L.geneText(p), target: p.kind === 'buy' ? 'analyzer' : 'terminal', tab: p.kind === 'sell' ? 'market' : p.kind === 'gather' ? 'hunt' : undefined }; }
    if (st === 1) { const have = B.MAT_ORDER.some(m => (inv[m] || 0) > 0); if (have && !ev.final && lab.growth < ev.req.growth) return { text: 'Feed your materials to the specimen in the containment chamber.', target: 'chamber', tab: 'feed' }; return { text: 'Send the drone back into Cold Storage for more materials. Extract safely.', target: 'terminal', tab: 'hunt' }; }
    const blk = L.blockedBy(); if (blk) return { text: 'Next milestone: defeat ' + nice(L.champ(blk.beat).name) + ', who is not built yet. Meanwhile explore, upgrade the lab or rematch.', target: null };
    const nextFight = L.champEntries().find(e => e.available && !L.beaten(e.id) && L.stage() >= e.minStage); if (nextFight) return { text: 'Face ' + nice(nextFight.name) + ' in the championship at the terminal.', target: 'terminal', tab: 'champ' };
    return { text: 'Explore for materials, install adaptations, or take on the championship.', target: null };
  }
  L.objective = objective;
  function header(ctx) {
    const d = L.d(), s = L.stage(), def = B.STAGES[s], hp = L.hp(), inv = L.inv(), mx = L.bred(def).stats.hp, cur = Math.round(hp * mx);
    const BARW = 438; U.plateBox(ctx, 2, 0, BARW, 23);      // the resource bar is a plate in the header's style; the menu button has its own box (below)
    const moneyText = '$' + compact(d.money), moneyW = Math.max(45, R.textW(moneyText) + 17), stageW = 60, hpW = 112, matW = Math.floor((BARW - 36 - moneyW - stageW - hpW) / B.MAT_ORDER.length); let hx = 16;
    ctx.drawImage(U.icon('money'), hx, 6); T(ctx, moneyText, hx + 14, 8, UC.amb); U.tipAt(hx, 2, moneyW, 19, 'Money: $' + d.money + '. Earned by selling materials and winning fights.'); hx += moneyW;
    ctx.drawImage(U.icon('stage'), hx, 6); T(ctx, 'STAGE ' + ROMAN[s], hx + 14, 8, UC.txt); U.tipAt(hx, 2, stageW, 19, 'Evolutionary stage: ' + def.title + '. Evolve at the containment chamber.'); hx += stageW;
    ctx.drawImage(U.icon('heart'), hx, 6); U.bar(ctx, hx + 14, 9, 38, 5, hp, hp < 0.35 ? U.RED : U.GREEN, { key: 'hdrhp', frame: false }); T(ctx, cur + '/' + mx, hx + 58, 8, hp < 0.35 ? UC.red : UC.txt); U.tipAt(hx, 2, hpW, 19, 'Health of your specimen: ' + cur + ' of ' + mx + '. Heal at the medical station.'); hx += hpW;
    B.MAT_ORDER.forEach(m => { ctx.drawImage(U.icon(m), hx, 6); T(ctx, compact(inv[m] || 0), hx + 13, 8, inv[m] ? UC.txt : UC.mute); U.tipAt(hx, 2, matW, 19, 'Owned: ' + (inv[m] || 0) + '. ' + matTip(m)); hx += matW; });
    U.btn(ctx, 444, 0, 34, 23, '=', () => { ui.open = ui.open === 'menu' ? null : 'menu'; B.sound('ui'); }, { id: 'menu', art: true });
  }
  function objectiveBar(ctx) {
    return;      // no objective box or arrow: the tutorial covers it, a player who skips it works it out
    if (ui.open || ui.guide || ui.briefing) return; const o = objective(), lines = U.wrapLines(o.text, 136), h = 38 + lines.length * 10; U.plateBox(ctx, 4, 24, 176, h); T(ctx, 'OBJECTIVE', 20, 38, UC.dim, { shadow: false }); lines.forEach((l, i) => T(ctx, l, 20, 49 + i * 10, UC.txt, { shadow: false }));
    if (o.target) { const s = ST[o.target], bob = Math.round(Math.sin(ui.t * 0.12) * 2), ax = s.x + (s.w >> 1), ay = Math.max(24, s.y - 14) + bob; ctx.fillStyle = UC.ink; ctx.fillRect(ax - 5, ay - 1, 11, 3); ctx.fillRect(ax - 3, ay + 2, 7, 3); ctx.fillRect(ax - 1, ay + 5, 3, 3); ctx.fillStyle = UC.amb; ctx.fillRect(ax - 4, ay, 9, 1); ctx.fillRect(ax - 2, ay + 2, 5, 1); ctx.fillRect(ax, ay + 4, 1, 2); glow(ctx, ax, s.y + (s.h >> 1), 34, '245,181,58', 0.1 + 0.05 * Math.sin(ui.t * 0.12)); }
  }
  function frame(ctx, id) {
    const d = L.d(), open = Math.min(1, ui.openT), Q = BOX[id] || P; const p = U.panelBox(ctx, Q.x, Q.y, Q.w, Q.h, TITLES[id] || id.toUpperCase(), closePanel, open); p.x = Q.x + 10; p.w = Q.w - 20; p.top = Q.y + 46;
    d.seen = d.seen || {}; const tt = id === 'chamber' && B.Tutorial ? B.Tutorial.tip(d, ui.openT2 = (ui.openT2 || 0) + 1) : null; if (id === 'terminal' && !ui.guide && !d.seen[id]) { U.inset(ctx, Q.x + 10, Q.y + Q.h - 24, Q.w - 20, 14, '#2a2010'); ctx.drawImage(U.icon('stage'), Q.x + 14, Q.y + Q.h - 23); T(ctx, STATION_TIP[id], Q.x + 28, Q.y + Q.h - 21, UC.hi, { shadow: false }); } if (tt && id === 'chamber') U.tipAt(Q.x + 8, Q.y + 5, Q.w - 36, 18, tt);
    return p;
  }
  const tabs = (ctx, list, cur, set, y, area) => {      // tab widths follow their labels (plus padding), spread to fill the row
    y = y || P.y + 26; let x = area ? area.x : IN.x; const width = area ? area.w : IN.w, gap = 3, need = list.map(([, lab]) => R.textW(lab) + 16), spare = width - (list.length - 1) * gap - need.reduce((a, b) => a + b, 0);
    const ws = spare >= 0 ? need.map((n, i) => n + Math.floor(spare / list.length) + (i === list.length - 1 ? spare % list.length : 0)) : list.map(() => Math.floor((width - (list.length - 1) * gap) / list.length));
    list.forEach(([id, lab], i) => { U.tab(ctx, x, y, ws[i], 13, lab, cur === id, () => { set(id); B.sound('ui'); ui.confirm = null; }, 'tab:' + id); x += ws[i] + gap; });
  };
  const feed = (g, m, n) => { let got = 0, used = 0; for (let i = 0; i < n && (L.inv()[m] || 0) > 0 && !L.growthFull(); i++) { got += L.feed(m); used++; } if (!used) return; if (B.Tutorial) B.Tutorial.mark(L.d(), 'fed'); got = Math.round(got * 10) / 10; B.sound('feed'); setTimeout(() => B.sound('grow'), 260); ui.flash = 18; ui.pulse.feed = 90; ui.fx.push({ txt: '+' + got + ' GROWTH', x: 245, y: 118, t: 0 }); U.notify('Fed ' + used + ' ' + B.MATERIALS[m].short.toLowerCase() + ': +' + got + ' growth', UC.grn, m); for (let i = 0; i < 8; i++) bubble(); };
  const nice = n => n.split(' ').map(cap1).join(' ');
  const VAULT_HINT = 'Rare samples come from Voss\'s Vault.';
  const NEURAL_HINT = 'Neural: Level 2. Needs bone saw, Level 1 boss, MK II.';
  const hintFor = it => it.mat === 'rare' ? VAULT_HINT : it.mat === 'neural' ? NEURAL_HINT : it.gene ? 'Buy at the analyzer. Sell spares for money.' : it.unavailable ? 'This opponent is not built yet.' : it.beat ? 'Win the championship fight at the terminal.' : it.lab ? 'Upgrade the lab (lab station).' : it.label === 'GROWTH' ? 'Feed the specimen (Feed tab).' : 'Need ' + (it.need - it.have) + ' more: send the drone exploring.';
  const reqLabel = it => it.gene ? 'Genetic development' : it.beat ? 'Defeat ' + nice(L.champ(it.beat).name) : it.lab ? 'Lab supports next stage' : it.label === 'GROWTH' ? 'Growth' : (NAMES[it.mat] || it.label);
  // ------------------------------------------------------------------------------------------------ CONTAINMENT CHAMBER
  function pChamber(ctx, g) {
    const p = frame(ctx, 'chamber'), s = L.stage(), d = B.STAGES[s], lab = L.lab(), ev = L.evoStatus(), x = p.x, w = p.w, y0 = GRID.contentY + 12, tab = ui.tab.chamber;
    tabs(ctx, [['status', 'STATUS'], ['feed', 'FEED'], ['evolve', 'EVOLVE']], tab, id => { ui.tab.chamber = id; }, WIDE.y + 30, p);
    const goal = ev.final ? 1 : L.evoReq(s).growth;
    if (tab === 'status') {
      const lw = 176, rx = x + lw + GRID.gap, rw = w - lw - GRID.gap;
      tankView(ctx, g, d, x, y0, lw, 126); U.plateBox(ctx, x, y0 + 130, lw, 52); const unnamed = !B.isNamed();
      T(ctx, U.fitText(B.specName(), lw - (unnamed ? 68 : 22)), x + 11, y0 + 144, UC.hi);
      T(ctx, U.fitText('Stage ' + ROMAN[s] + ' ' + (s >= 3 && B.Lineage && B.Lineage.current() ? B.LINEAGES[B.Lineage.current()].name : d.title), lw - 22), x + 11, y0 + 159, UC.amb); if (C.stageCombat && C.stageCombat[s]) U.tipAt(x + 11, y0 + 155, lw - 22, 12, 'Combat: ' + C.stageCombat[s].tag + '. ' + C.stageCombat[s].text);
      if (unnamed) U.btn(ctx, x + lw - 62, y0 + 140, 50, 16, 'RENAME', () => { L.beginNaming(false); B.sound('ui'); });
      let y = y0; U.heading(ctx, 'STATISTICS', rx, y, rw); y += 15;
      const st = L.statLines(d), mxs = L.statLines((B.STAGES_BASE || B.STAGES)[6]);
      const rows = [['Health', 'health', st.health / mxs.health, '' + st.health], ['Strength', 'strength', st.strength / Math.max(1, mxs.strength), '' + st.strength], ['Armor', 'armor', st.armor / 12, st.armor + '%'], ['Agility', 'agility', st.agility / mxs.agility, st.agility.toFixed(2)], ['Growth', 'growth', ev.final ? 1 : lab.growth / goal, ev.final ? 'MAX' : Math.floor(lab.growth) + '/' + goal]];
      rows.forEach(([name, key, frac, value]) => { const valueW = Math.max(30, R.textW(value) + 4), bx = rx + 57, bw = Math.max(20, rw - 62 - valueW); T(ctx, name, rx, y, UC.dim); U.bar(ctx, bx, y + 1, bw, 6, Math.min(1, frac), key === 'growth' ? U.BLUE : U.GREEN, { key: 'st' + key }); T(ctx, value, rx + rw, y, UC.txt, { align: 'right' }); U.tipAt(rx, y - 2, rw, 12, STAT_TIP[key]); y += 13; });
      y += 3; U.heading(ctx, 'ADAPTATIONS', rx, y, rw); y += 15;
      C.adapt.forEach((a, i) => { const l = L.lvl(a.id), ax = rx + i * 36; U.socket(ctx, U.adaptIcon(a.id), ax, y, 18, !l); T(ctx, l ? 'L' + l : '--', ax + 9, y + 19, l ? UC.grn : UC.mute, { align: 'center' }); U.tipAt(ax, y, 18, 27, a.name + (l ? ': level ' + l : ': not installed. See the genetic analyzer.')); });
      y = y0 + 130; U.plateBox(ctx, rx, y, rw, 52); T(ctx, 'NEXT EVOLUTION', rx + 11, y + 11, UC.amb);
      if (ev.final) T(ctx, ev.later ? 'Next form unavailable.' : 'Final form reached.', rx + 11, y + 25, UC.dim);
      else { T(ctx, 'Stage ' + ROMAN[ev.next] + ' - unknown form', rx + 11, y + 24, UC.txt); const miss = ev.items.find(it => !it.ok); T(ctx, U.fitText(ev.ok ? 'Ready to evolve' : hintFor(miss), rw - 22), rx + 11, y + 35, ev.ok ? UC.grn : UC.mute); }
    } else if (tab === 'feed') {
      let y = y0; U.heading(ctx, 'MATERIAL INVENTORY', x, y, w); y += 16;
      T(ctx, 'MATERIAL', x + 6, y, UC.dim); T(ctx, 'OWNED', x + 188, y, UC.dim); T(ctx, 'GROWTH', x + 232, y, UC.dim); y += 12;
      let preview = 0;
      B.MAT_ORDER.forEach(m => { const n = L.inv()[m] || 0, gv = Math.round(C.growth[m] * L.growthMul() * 10) / 10;
        U.inset(ctx, x, y, w, 21, n ? '#241a16' : '#1a1210'); U.socket(ctx, m, x + 4, y + 2, 18, !n); T(ctx, U.fitText(NAMES[m], 148), x + 27, y + 7, n ? UC.txt : UC.mute); T(ctx, n + '/' + L.storeCap(m), x + 218, y + 7, n >= L.storeCap(m) ? UC.amb : n ? UC.hi : UC.mute, { align: 'right' }); T(ctx, '+' + gv, x + 280, y + 7, n ? UC.grn : UC.mute, { align: 'right' }); U.tipAt(x, y, 172, 24, matTip(m));
        const b1 = x + w - 120, b2 = x + w - 60; if (n && U.hover(b1, y + 2, 56, 18)) preview = gv; if (n && U.hover(b2, y + 2, 56, 18)) preview = gv * n;
        U.btn(ctx, b1, y + 2, 56, 18, 'FEED 1', () => feed(g, m, 1), { on: n > 0 && !L.growthFull(), kind: 'primary', why: n > 0 ? 'Growth is full. Evolve.' : 'No material available.', id: 'feed' }); U.btn(ctx, b2, y + 2, 56, 18, 'FEED ALL', () => feed(g, m, 999), { on: n > 0 && !L.growthFull(), why: n > 0 ? 'Growth is full. Evolve.' : 'No material available.', id: 'fall:' + m }); y += 22; });
      y += 6; U.heading(ctx, 'GROWTH PROGRESS', x, y, w); y += 17; const val = ev.final ? 'MAX' : Math.floor(lab.growth) + ' / ' + goal, valueW = Math.max(55, R.textW(val) + 6);
      U.bar(ctx, x + 2, y + 2, w - valueW - 10, 9, ev.final ? 1 : lab.growth / goal, U.BLUE, { key: 'fdgrow', ghost: preview && !ev.final ? Math.min(1, (lab.growth + preview) / goal) : undefined }); T(ctx, val, x + w, y + 2, UC.txt, { align: 'right' });
      T(ctx, preview ? 'Preview +' + Math.min(preview, Math.max(0, goal - lab.growth)).toFixed(1) + ' growth' : 'Hover a button to preview.', x + w, y - 17, preview ? UC.grn : UC.dim, { align: 'right' });
    } else {
      if (ev.final) { U.inset(ctx, x, y0, w, 90); T(ctx, 'FINAL FORM REACHED', x + w / 2, y0 + 31, UC.amb, { align: 'center' }); T(ctx, 'The campaign ends here.', x + w / 2, y0 + 49, UC.dim, { align: 'center' }); return p.done(); }
      const lw = 176, rx = x + lw + GRID.gap, rw = w - lw - GRID.gap; tankView(ctx, g, d, x, y0, lw, 120); T(ctx, U.fitText('CURRENT: STAGE ' + ROMAN[s] + ' ' + d.title, lw), x, y0 + 127, UC.txt); T(ctx, 'NEXT: STAGE ' + ROMAN[ev.next] + ' - UNKNOWN', x, y0 + 143, UC.amb); U.wrap(ctx, 'Its new form remains hidden until evolution.', x, y0 + 159, lw, UC.dim, 10);
      let y = y0; U.heading(ctx, 'EVOLUTION REQUIREMENTS', rx, y, rw); y += 17;
      ev.items.forEach(it => { const label = reqLabel(it), amount = it.lab || it.beat || it.gene ? '' : it.have + ' / ' + it.need; const amountW = amount ? R.textW(amount) + 8 : 0; ctx.drawImage(U.icon(it.ok ? 'check' : 'cross'), rx, y); T(ctx, U.fitText(label, rw - 22 - amountW), rx + 16, y + 2, it.ok ? UC.grn : UC.txt); if (amount) T(ctx, amount, rx + rw, y + 2, it.ok ? UC.grn : UC.red, { align: 'right' }); U.tipAt(rx, y, rw, 18, it.ok ? label + ': complete.' : hintFor(it)); y += 18; });
      U.wrap(ctx, ev.ok ? 'All requirements met.' : ev.items.some(it => it.mat === 'rare' && !it.ok) ? VAULT_HINT : ev.items.some(it => it.mat === 'neural' && !it.ok) ? NEURAL_HINT : 'Complete missing requirements to evolve.', rx, Math.min(y + 4, 200), rw, ev.ok ? UC.grn : UC.amb, 10);
      U.btn(ctx, rx, GRID.footer - 5, rw, 20, ev.ok ? 'EVOLVE' : 'NOT READY', () => { ui.confirm = B.Lineage && B.Lineage.pending() ? { title: 'GENETIC STABILIZATION', text: 'PREDICTED: ' + B.Lineage.resolve().toUpperCase() + '. Your three analyzer upgrades decide this lineage, in any order. Mutation is irreversible; growth and materials are consumed.', ok: 'BEGIN', fn: () => g.beginEvolution() } : { title: 'EVOLVE', text: 'Evolve to Stage ' + ROMAN[ev.next] + '? The growth and materials listed are consumed.', ok: 'EVOLVE', fn: () => g.beginEvolution() }; B.sound('ui'); }, { on: ev.ok, kind: 'primary', why: 'Complete every requirement first.', id: 'evolve' });
    }
    p.done();
  }
  // ------------------------------------------------------------------------------------------------ GENETIC ANALYZER
  // one line per attribute: what it is, what the next level gives, what it costs. Everything longer is on hover
  const SHORT_LOCK = s => s.s === 'lab' ? 'Lab level ' + (L.level() + 1) : /LIMIT/.test(s.text) ? (B.STAGES[L.stage() + 1] ? 'Evolve first' : 'Body full') : s.text.replace('NEEDS STAGE', 'Stage');
  // Genetic Analyzer: the prototype for the final UI language. Dark recessed rows, restrained amber/teal accents, green only for stat gains.
  const TEAL = '#4cc2b0', BRASS = '#e0a030', BRASS_HI = '#f6cf70';
  function segs(ctx, x, y, n, of, col) {      // level indicator: big separate cells, filled ones glow brass (teal when maxed, red when unstable)
    for (let i = 0; i < of; i++) {
      const cx = x + i * 10; ctx.fillStyle = i < n ? C_INK : '#5a3a2a'; ctx.fillRect(cx, y, 9, 8);
      if (i < n) { ctx.fillStyle = col; ctx.fillRect(cx + 1, y + 1, 7, 6); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(cx + 1, y + 1, 7, 1); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(cx + 1, y + 6, 7, 1); }
      else { ctx.fillStyle = '#1e1212'; ctx.fillRect(cx + 1, y + 1, 7, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(cx + 1, y + 1, 7, 1); }
    }
  }
  const C_INK = '#0e0708';
  function pAnalyzer(ctx) {
    const p = frame(ctx, 'analyzer'), st = L.stage(), req = L.evoReq(st), x = p.x, w = p.w, rh = 23, pitch = 24, top = 68;
    const COL = { name: 30, lvl: 108, ben: 188, req: 286 };
    T(ctx, 'ADAPTATION', x + COL.name, 56, UC.dim); T(ctx, 'LEVEL', x + COL.lvl, 56, UC.dim); T(ctx, 'NEXT BENEFIT', x + COL.ben, 56, UC.dim); T(ctx, 'REQUIREMENTS', x + COL.req, 56, UC.dim);
    C.adapt.forEach((a, i) => {
      const y = top + i * pitch, state = L.adaptState(a), l = L.lvl(a.id), n = a.val.length, max = state.s === 'max', locked = state.s !== 'buy' && !max, cost = state.cost, can = !!cost && L.afford(cost), unst = L.unstable(a.id), name = cap1(a.name.toLowerCase());
      U.inset(ctx, x, y, w, rh, max ? '#2a2412' : can ? '#18251a' : '#1d1715'); ctx.fillStyle = unst ? UC.red : max ? UC.amb : can ? UC.grn : locked ? UC.mute : UC.red; ctx.fillRect(x + 1, y + 1, 2, rh - 2);
      U.socket(ctx, U.adaptIcon(a.id), x + 7, y + 2, 19, locked); T(ctx, U.fitText(name, 90), x + COL.name, y + 8, locked ? UC.mute : UC.txt);
      segs(ctx, x + COL.lvl, y + 7, l, n, unst ? UC.red : max ? UC.amb : UC.grn);
      T(ctx, unst ? 'UNSTABLE' : l + '/' + n, x + COL.lvl + n * 10 + 3, y + 8, unst ? UC.red : max ? UC.amb : locked ? UC.mute : UC.txt);
      if (unst) U.tipAt(x + COL.lvl, y, 78, rh, 'UNSTABLE: the splice missed. The stat bonus works at 70% and the gene cannot be upgraded until you re-splice it. Combat traits still work. RE-SPLICE costs a fee per attempt; a miss just lets you try again.');
      const bw = 94;
      if (max) T(ctx, 'Fully developed', x + COL.ben, y + 8, UC.amb);
      else if (a.combatTip) { T(ctx, U.fitText('+' + Math.round(a.val[l] * 100) + '% ' + (a.combatStat || a.fx), bw), x + COL.ben, y + 4, locked ? UC.mute : UC.grn); T(ctx, U.fitText(a.combatTip, bw), x + COL.ben, y + 12, l >= 2 ? UC.grn : UC.dim); U.tipAt(x + COL.ben, y, 100, rh, a.combatDetail); }
      else U.wrapLines('+' + Math.round(a.val[l] * 100) + '% ' + a.fx.toLowerCase(), bw).slice(0, 2).forEach((line, j) => T(ctx, line, x + COL.ben, y + (j ? 12 : 4), j ? UC.dim : locked ? UC.mute : UC.grn));
      const cx = x + COL.req, bx = x + w - 46, fix = () => { if (B.Splice) B.Splice.begin(a.id, true); else if (L.stabilize(a.id)) { B.sound('ok'); ui.flash = 10; } };
      if (unst) U.btn(ctx, x + w - 94, y + 1, 88, 21, 'RE-SPLICE $' + L.stabilizeCost(a.id).money, fix, { on: L.d().money >= L.stabilizeCost(a.id).money, kind: 'primary', why: 'Not enough money.', id: 'fix', art: true });
      else if (max) { ctx.drawImage(U.icon('check'), cx, y + 5); T(ctx, 'MAX', cx + 15, y + 8, UC.amb); }
      else if (locked) { ctx.drawImage(U.icon('lock'), cx, y + 5); T(ctx, U.fitText(SHORT_LOCK(state), x + w - 10 - cx - 14), cx + 14, y + 8, UC.mute); }
      else { const mats = Object.keys(cost.mats); let tx = cx; ctx.drawImage(U.icon('money'), tx, y + 5); tx += 12; T(ctx, String(cost.money), tx, y + 8, d_(cost.money, L.d().money)); tx += R.textW(String(cost.money)) + 4; mats.forEach(k => { ctx.drawImage(U.icon(k), tx, y + 5); tx += 12; T(ctx, String(cost.mats[k]), tx, y + 8, d_(cost.mats[k], L.inv()[k] || 0)); tx += R.textW(String(cost.mats[k])) + 4; });
        U.btn(ctx, bx, y + 1, 40, 21, 'BUY', () => { if (can) { if (B.Splice) B.Splice.begin(a.id); else if (L.buyAdapt(a.id)) { B.sound('ok'); ui.flash = 14; } } else B.sound('ui'); }, { on: can, kind: 'primary', id: 'buy', art: true }); }
    });
    // evolution readiness: its own footer panel (the milestone the whole screen builds toward)
    const fy = top + C.adapt.length * pitch + 2, fh = 46; U.plateBox(ctx, x, fy, w, fh);      // evolution readiness: its own plate in the header's style
    if (req && req.invest) { const have = Math.min(L.stageInvest(st), req.invest), ready = have >= req.invest, count = have + ' / ' + req.invest; T(ctx, 'EVOLUTION READINESS', x + 22, fy + 11, UC.amb); T(ctx, count, x + w - 22, fy + 11, ready ? UC.grn : UC.txt, { align: 'right' }); U.bar(ctx, x + 24, fy + 26, w - 48, 6, have / req.invest, ready ? U.GREEN : U.AMBER, { key: 'gdev' }); U.tipAt(x, fy, w, fh, 'Genetic development: upgrades purchased this stage. ' + req.invest + ' needed to evolve.'); }
    else T(ctx, 'FINAL FORM', x + 22, fy + 18, UC.amb);
    p.done();
  }
  const d_ = (need, have) => have >= need ? UC.txt : UC.red;
  // ------------------------------------------------------------------------------------------------ MEDICAL STATION
  function pMedical(ctx) {
    const p = frame(ctx, 'medical'), hp = L.hp(), mx = L.bred(B.STAGES[L.stage()]).stats.hp, cur = Math.round(hp * mx), floor = C.medical.basicFloor, money = L.d().money, cc = L.completeCost(), x = p.x, w = p.w, y = GRID.contentY + 2;
    U.plateBox(ctx, x, y, w, 44); ctx.drawImage(U.icon('heart'), x + 11, y + 9); T(ctx, 'CURRENT HEALTH', x + 27, y + 11, UC.amb); T(ctx, cur + ' / ' + mx + ' HP', x + w - 11, y + 11, hp < 0.35 ? UC.red : UC.txt, { align: 'right' });
    const hurt = L.injury(), condition = hurt === 2 ? 'Critical: cannot fight' : hurt === 1 ? 'Wounded: one more defeat stops it' : hp < floor ? 'Weak' : hp < 0.999 ? 'Stable' : 'Healthy'; T(ctx, condition, x + 11, y + 26, hurt === 2 || hp < 0.35 ? UC.red : hurt || hp < floor ? UC.amb : UC.grn); U.bar(ctx, x + 204, y + 27, w - 216, 7, hp, hp < 0.35 ? U.RED : U.GREEN, { key: 'medhp' });
    const cw = (w - GRID.gap) / 2, cy = y + 48, ch = 148;
    const treatment = (tx, title, price, after, desc, fn, usable, why) => {
      const gain = Math.max(0, after - cur), result = Math.max(cur, after), tw = cw - 22; U.plateBox(ctx, tx, cy, cw, ch);
      T(ctx, title, tx + 11, cy + 11, UC.txt); T(ctx, price ? '$' + price : 'FREE', tx + cw - 11, cy + 11, price ? UC.amb : UC.grn, { align: 'right' });
      U.wrap(ctx, desc, tx + 11, cy + 28, tw, UC.dim, 10); T(ctx, 'After: ' + result + ' / ' + mx + ' HP', tx + 11, cy + 62, gain ? UC.grn : UC.mute); T(ctx, gain ? '+' + gain + ' HP restored' : 'No health gained', tx + cw - 11, cy + 74, gain ? UC.hi : UC.mute, { align: 'right' });
      U.bar(ctx, tx + 11, cy + 92, tw, 9, hp, U.GREEN, { key: 'treat:' + title, ghost: result / mx });
      U.btn(ctx, tx + 11, cy + ch - 31, tw, 20, gain ? 'TREAT' : 'NO TREATMENT NEEDED', fn, { on: usable, kind: 'primary', why: gain ? why : 'This treatment would not restore health.' });
    };
    const basic = Math.max(cur, Math.round(floor * mx));
    treatment(x, 'BASIC RECOVERY', 0, basic, 'Restores health to ' + Math.round(floor * 100) + '%. Critical becomes wounded.', () => { if (L.basicHeal()) { ui.pulse.heal = 70; B.sound('ok'); U.notify('Basic recovery complete', UC.grn, 'heart'); } }, hp < floor || hurt === 2, 'Health is already above the basic recovery threshold.');
    treatment(x + cw + GRID.gap, 'COMPLETE RECOVERY', cc, mx, 'Full health. Clears every wound.', () => { if (L.completeHeal()) { ui.pulse.heal = 110; B.sound('ok'); U.notify('Fully recovered', UC.grn, 'heart'); } else B.sound('ui'); }, (hp < 0.999 || hurt > 0) && money >= cc, 'Requires $' + cc + '; you have $' + money + '.');
    p.done();
  }
  // ------------------------------------------------------------------------------------------------ LABORATORY UPGRADES
  function pLab(ctx) {
    const p = frame(ctx, 'lab'), lv = L.level(), cur = C.levels[lv], nx = C.levels[lv + 1], x = p.x, w = p.w, cw = (w - GRID.gap) / 2, y0 = GRID.contentY;
    const side = (sx, title, level, def, dim) => {
      U.plateBox(ctx, sx, y0, cw, 98); T(ctx, title, sx + 11, y0 + 10, dim ? UC.dim : UC.amb); T(ctx, 'LEVEL ' + level, sx + cw - 11, y0 + 10, UC.txt, { align: 'right' });
      T(ctx, U.fitText(cap1(def.name.toLowerCase()), cw - 22), sx + 11, y0 + 24, UC.hi);
      const lines = [['stage', 'Supports Stage ' + ROMAN[def.maxStage]], ['regen', 'Adaptations to level ' + def.adaptMax], ['metab', level === 1 ? 'Basic genetics' : level === 2 ? 'Better equipment' : 'Advanced equipment']];
      lines.forEach(([icon, label], i) => { ctx.drawImage(U.icon(icon), sx + 11, y0 + 41 + i * 17); T(ctx, U.fitText(label, cw - 40), sx + 27, y0 + 43 + i * 17, i === 2 ? UC.dim : UC.txt); });
    };
    side(x, 'CURRENT', lv, cur, false);
    if (!nx) { U.plateBox(ctx, x + cw + GRID.gap, y0, cw, 98); T(ctx, 'MAXIMUM LAB LEVEL', x + cw + GRID.gap + cw / 2, y0 + 39, UC.amb, { align: 'center' }); T(ctx, 'All equipment installed.', x + cw + GRID.gap + cw / 2, y0 + 57, UC.grn, { align: 'center' }); return p.done(); }
    side(x + cw + GRID.gap, 'NEXT', lv + 1, nx, true);
    let y = y0 + 102; U.heading(ctx, 'UPGRADE REQUIREMENTS', x, y, w); y += 14; U.plateBox(ctx, x, y, w, 52); y += 10;
    const requirements = [{ icon: 'money', name: 'Money', have: L.d().money, need: nx.cost.money }, ...Object.keys(nx.cost.mats).map(k => ({ icon: k, name: NAMES[k], have: L.inv()[k] || 0, need: nx.cost.mats[k] }))];
    requirements.forEach(r => { const ok = r.have >= r.need; ctx.drawImage(U.icon(ok ? 'check' : 'cross'), x + 11, y); ctx.drawImage(U.icon(r.icon), x + 27, y); T(ctx, r.name, x + 43, y + 2, ok ? UC.txt : UC.dim); T(ctx, (r.icon === 'money' ? '$' : '') + r.have + ' / ' + (r.icon === 'money' ? '$' : '') + r.need, x + w - 12, y + 2, ok ? UC.grn : UC.red, { align: 'right' }); y += 12; });
    const aff = L.afford(nx.cost);
    if (requirements.some(r => r.icon === 'rare' && r.have < r.need)) T(ctx, VAULT_HINT, x + 4, GRID.footer + 2, UC.dim, { shadow: false });
    U.btn(ctx, x + w - 188, GRID.footer - 5, 184, 20, 'UPGRADE LABORATORY', () => { ui.confirm = { title: 'UPGRADE', text: 'Upgrade to ' + cap1(nx.name.toLowerCase()) + '? The listed resources are spent.', ok: 'UPGRADE', fn: () => { if (L.upgradeLab()) { B.sound('upgrade'); U.notify('Laboratory upgraded: ' + C.levels[L.level()].name.toLowerCase(), UC.grn, 'stage'); ui.flash = 24; } else B.sound('ui'); } }; B.sound('ui'); }, { on: aff, kind: 'primary', why: 'Missing money or materials.' });
    p.done();
  }
  // ------------------------------------------------------------------------------------------------ COMPUTER TERMINAL
  const PURPOSE = { biomass: 'Basic growth feed', muscle: 'Strike damage and growth', bone: 'Evolution catalyst', neural: 'Reflexes and evolution', rare: 'Strongest growth feed' };
  /** the terminal's TRAINING tab: what the current form can do, and the door to the practice room */
  function trainingTab(ctx, g, y) {
    const x0 = IN.x, w = IN.w; const def = g.heroDef ? g.heroDef(L.d().stage) : B.STAGES[L.d().stage || 1];
    if (!B.Practice.open(L.d())) { U.inset(ctx, x0, y, w, 46, '#161c16'); T(ctx, 'TRAINING LOCKED', x0 + 8, y + 9, UC.amb); T(ctx, 'Evolve your specimen once to open the practice room.', x0 + 8, y + 26, UC.dim, { shadow: false }); return; }
    T(ctx, 'A tame worm. It stands, blocks or hits back, your choice.', x0 + 5, y, UC.dim, { shadow: false }); y += 16;
    if (B.tuneDef) B.tuneDef(def);
    const list = B.Practice ? B.Practice.moveList(def) : [];
    U.inset(ctx, x0, y, w, 18 + list.length * 12, '#161c16'); T(ctx, 'MOVES AND COMBOS OF THIS FORM', x0 + 8, y + 5, UC.amb); y += 18;
    list.forEach(mv => { T(ctx, mv.text, x0 + 8, y, UC.txt, { shadow: false }); T(ctx, mv.keys, x0 + w - 8, y, UC.amb, { align: 'right', shadow: false }); y += 12; });
    y += 6; if (L.d().stage < 5) { T(ctx, 'Evolution adds more moves.', x0, y, UC.mute, { shadow: false }); y += 12; }
    U.btn(ctx, x0 + (w - 130) / 2, y, 130, 20, 'START TRAINING', () => g.beginPractice(), { kind: 'primary', id: 'train' });
  }
  /* THE BEZEL LIVES: only the painted frame around the terminal moves (never the screen you touch). Positions are in the art's own pixels; the art is drawn 23 px down. */
  function labLife(ctx) {
    const t = Date.now() / 1000, oy = 23, tn = (x, y) => ctx.fillRect(x, y + oy, 1, 1);
    const glow = (x, y, r, rgb, a) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y + oy, 0, x, y + oy, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y + oy - r, r * 2, r * 2); ctx.restore(); };
    [[10, 172, '90,255,110', 0], [23, 172, '90,255,110', 1.9], [36, 172, '255,190,60', 3.3]].forEach(([x, y, c, ph]) => glow(x, y, 8, c, 0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.4 + ph))));      // the three status lamps
    const chase = Math.floor(t * 2.2) % 3; [0, 1, 2].forEach(i => { glow(45, 127 + i * 9.5, 7, '255,170,40', i === chase ? 0.4 : 0.1); glow(434, 120 + i * 12.5, 7, '255,170,40', i === (chase + 1) % 3 ? 0.4 : 0.1); });      // the amber lamp stacks chase each other
    [[9, 67, '60,255,140', 0], [35, 67, '255,120,40', 1.1], [453, 67, '70,230,255', 2.2]].forEach(([x, y, c, ph]) => {      // the DNA tubes breathe and bubble
      glow(x, y, 26, c, 0.07 + 0.07 * (0.5 + 0.5 * Math.sin(t * 1.3 + ph))); ctx.fillStyle = 'rgba(230,255,240,0.55)';
      for (let i = 0; i < 4; i++) { const k = ((t * 9 + i * 13 + ph * 7) % 46); tn(Math.round(x - 4 + ((i * 5 + Math.floor(t * 2 + i)) % 9)), Math.round(y + 24 - k)); } });
    glow(472, 198, 7, '90,255,110', 0.15 + 0.3 * (Math.sin(t * 3.1) > 0.2 ? 1 : 0.2));      // the green lamp lower right
    [[27, 5, 0], [450, 5, 1.4]].forEach(([x, y, ph]) => glow(x, y, 16, '255,150,40', 0.14 + 0.1 * Math.sin(t * 1.7 + ph))); glow(237, 242, 28, '255,170,50', 0.12 + 0.08 * Math.sin(t * 2.1));      // the top and bottom glow
    // the little scope on the right: a live trace on its own dark glass
    const sx = 451, sy = 130, sw = 29, sh = 20; ctx.fillStyle = '#07241a'; ctx.fillRect(sx - 1, sy + oy + 1, sw + 1, sh - 2); ctx.fillRect(sx, sy + oy - 1, sw, sh); ctx.fillStyle = 'rgba(60,200,120,0.18)'; for (let i = 1; i < 5; i++) ctx.fillRect(sx, sy + oy + i * 4, sw, 1); for (let i = 1; i < 7; i++) ctx.fillRect(sx + i * 4, sy + oy, 1, sh);
    ctx.fillStyle = '#6af7a8'; let py = 0; for (let i = 0; i < sw; i++) { const v = Math.sin((i + t * 14) * 0.55) * 3 + Math.sin((i + t * 9) * 1.7) * 1.5 + (((i + Math.floor(t * 14)) % 17) === 0 ? -5 : 0), y = Math.round(sy + sh / 2 + v); ctx.fillRect(sx + i, y + oy, 1, 1); if (i && Math.abs(y - py) > 1) ctx.fillRect(sx + i, Math.min(y, py) + oy, 1, Math.abs(y - py)); py = y; }
  }
  const TERM_SLOTS = [[60, 111], [118, 177], [185, 235], [245, 296], [308, 360], [371, 425]];      // tab slots of the terminal bezel (x ranges; y 33..51)
  // the dark face inside each slot's gold rim, measured from assets/ui/term_lab.png: [top y, left, right, how far each pixel row is pulled in at the cut corners]. The highlight fills exactly this shape
  const TERM_FACES = [
    [35, 59, 109, [3,2,1,0,0,0,0,0,0,0,0,0,0,1,3,4]],
    [35, 123, 172, [4,3,2,0,0,0,0,0,0,0,0,0,1,2,3,4]],
    [35, 185, 233, [3,2,1,0,0,0,0,0,0,0,0,0,1,1,3,3]],
    [35, 246, 295, [4,3,2,1,1,1,0,0,0,0,1,1,1,2,4,4]],
    [35, 308, 357, [4,2,2,1,1,1,1,0,0,0,0,0,1,2,3,4]],
    [35, 371, 420, [4,2,1,0,0,0,0,0,0,0,0,0,1,1,3,4]]];
  const VIEW_BOTTOM = 236;      // the last row of pixels of the terminal's screen
  function scrollList(ctx, key, x, y, w, h, rows, focus) {
    const tall = (a, b) => rows.slice(a, b).reduce((n, r) => n + r.h, 0), all = tall(0, rows.length) <= h, S = ui.scroll || (ui.scroll = {});
    let maxTop = 0; if (!all) while (maxTop < rows.length - 1 && tall(maxTop, rows.length) > h) maxTop++;
    if (S[key] == null) { let top = focus || 0; while (top > 0 && tall(top - 1, (focus || 0) + 1) <= h) top--; S[key] = top; }      // first look: the row that matters is in view, with as many before it as fit
    const top = S[key] = Math.max(0, Math.min(maxTop, S[key])); ui.wheel = all ? null : { key, max: maxTop, y, h, bx: x + w - 14 };
    const rw = all ? w : w - 17; let yy = y, end = top; while (end < rows.length && yy - y + rows[end].h <= h) { rows[end].draw(yy, rw); yy += rows[end].h; end++; }
    if (all) return;
    const bx = x + w - 14, arrow = (ay, dir, on, id) => { U.btn(ctx, bx, ay, 14, 16, '', () => { S[key] = top + dir; B.sound('ui'); }, { on, id }); ctx.fillStyle = on ? UC.hi : UC.mute; for (let i = 0; i < 4; i++) ctx.fillRect(bx + 6 - i, ay + (dir < 0 ? 6 + i : 9 - i), 2 + i * 2, 1); };
    arrow(y, -1, top > 0, 'up'); arrow(y + h - 16, 1, top < maxTop, 'down');
    const t0 = y + 18, th = h - 36; ctx.fillStyle = '#140d0c'; ctx.fillRect(bx + 4, t0, 6, th); const size = Math.max(8, Math.round(th * (end - top) / rows.length)); ctx.fillStyle = BRASS; ctx.fillRect(bx + 4, t0 + Math.round((th - size) * (maxTop ? top / maxTop : 0)), 6, size);
  }
  /** dragging the scroll bar (mouse or finger) */
  L.drag = (x, y) => { const w = ui.wheel; if (!w || ui.open !== 'terminal' || ui.confirm || x < w.bx - 4 || x > w.bx + 18 || y < w.y + 16 || y > w.y + w.h - 16) return false; (ui.scroll || (ui.scroll = {}))[w.key] = Math.round(Math.max(0, Math.min(1, (y - w.y - 22) / Math.max(1, w.h - 44))) * w.max); return true; };
  L.scroll = dir => { const w = ui.wheel; if (!w || ui.open !== 'terminal' || ui.confirm) return false; const S = ui.scroll || (ui.scroll = {}); S[w.key] = Math.max(0, Math.min(w.max, (S[w.key] || 0) + dir)); return true; };
  function pTerminal(ctx, g) {      // on the bezel the content area is inset 7 px from the screen edge
    const inset = R.img.term_lab ? 12 : 0, sx = IN.x, sw = IN.w; IN.x += inset; IN.w -= 2 * inset;
    try { termBody(ctx, g); } finally { IN.x = sx; IN.w = sw; }
  }
  function termBody(ctx, g) {
    const TB = R.img.term_lab, tl = [['market', 'MARKET'], ['contracts', 'CONTRACTS'], ['hunt', 'EXPLORE'], ['champ', 'THE PIT'], ['train', 'TRAINING'], ['msgs', B.Msgs && B.Msgs.unread(L.d()) ? 'MAIL *' : 'MAIL']], setTab = id => { ui.tab.terminal = id; ui.mailOpen = null; ui.mailTop = 0; ui.scroll = {}; };
    let p; if (TB) {      // the generated terminal: tabs in its slots, content on its screen (x 66..411, y 69..236)
      ctx.drawImage(TB, 0, 23); labLife(ctx); tl.forEach(([id, lab], i) => { const [a, b] = TERM_SLOTS[i]; U.slotTab(ctx, a, 33, b - a, 19, lab, ui.tab.terminal === id, () => { setTab(id); B.sound('ui'); ui.confirm = null; }, 'tab:' + id, TERM_FACES[i]); });
      U.btn(ctx, 196, 247, 88, 20, 'LOG OFF', closePanel, { art: true, id: 'close' }); p = { x: IN.x, w: IN.w, top: IN.y, done: () => {} };
    } else { p = frame(ctx, 'terminal'); tabs(ctx, tl, ui.tab.terminal, setTab); }
    const x0 = IN.x, w = IN.w, tab = ui.tab.terminal, d = L.d(); let y = IN.y + (TB ? 9 : 0); ui.wheel = null;
    if (tab === 'market') {
      // the market only buys: everything the specimen needs has to be brought up by the drone or won in The Pit
      const total = B.MAT_ORDER.reduce((a, m) => a + (L.inv()[m] || 0) * B.MATERIALS[m].price, 0);
      U.btn(ctx, x0 + w - 130, y - 1, 130, 15, 'SELL EVERYTHING $' + total, () => { ui.confirm = { title: 'SELL EVERYTHING', text: 'Sell all carried materials for $' + total + '? Materials needed for feeding or evolution will be gone.', ok: 'SELL ALL', fn: () => { const v = L.sellAll(); if (v) { B.sound('loot'); U.notify('Sold everything for $' + v, UC.amb, 'money'); } } }; B.sound('ui'); }, { on: total > 0, why: 'You have nothing to sell.' });
      T(ctx, 'Sell tissue here to earn money.', x0 + 5, y + 3, UC.dim, { shadow: false }); y += 24;
      B.MAT_ORDER.forEach(m => {
        const n = L.inv()[m] || 0, price = B.MATERIALS[m].price; U.inset(ctx, x0, y - 2, w, 22, '#201614'); U.socket(ctx, m, x0 + 3, y, 17, !n); T(ctx, NAMES[m], x0 + 25, y + 2, UC.txt); T(ctx, PURPOSE[m], x0 + 25, y + 11, UC.mute, { shadow: false }); U.tipAt(x0, y - 2, 200, 24, matTip(m));
        T(ctx, 'Owned ' + n, x0 + 172, y + 2, n ? UC.hi : UC.mute); T(ctx, '$' + price, x0 + 172, y + 11, UC.amb, { shadow: false });
        U.btn(ctx, x0 + w - 104, y, 44, 18, 'SELL 1', () => { const v = L.sell(m, 1); if (v) { B.sound('loot'); U.notify('Sold 1 ' + B.MATERIALS[m].short.toLowerCase() + ' for $' + v, UC.amb, m); } }, { on: n > 0, why: 'You have none to sell.', id: 'sell:' + m });
        U.btn(ctx, x0 + w - 56, y, 56, 18, 'ALL x' + n, () => { ui.confirm = { title: 'SELL', text: 'Sell all ' + n + ' ' + NAMES[m].toLowerCase() + ' for $' + n * price + '?', ok: 'SELL', fn: () => { const v = L.sell(m, 9999); if (v) { B.sound('loot'); U.notify('Sold ' + B.MATERIALS[m].short.toLowerCase() + ' for $' + v, UC.amb, m); } } }; B.sound('ui'); }, { on: n > 0, why: 'You have none to sell.' });
        y += 24; });
    } else if (tab === 'contracts') {
      T(ctx, 'One at a time, one run. Log back in for new orders.', x0 + 5, y, UC.dim, { shadow: false }); y += 13; const list = L.contractList();
      scrollList(ctx, 'contracts', x0, y, w, VIEW_BOTTOM - y, list.map(c => ({ h: 27, draw: (y, w) => {
        const st = L.contractState(c), done = st === 'done'; U.inset(ctx, x0, y, w, 25, st === 'ready' ? '#2a2410' : st === 'active' ? '#142418' : '#201614'); U.socket(ctx, c.kind === 'block' ? 'carapace' : c.kind === 'survive' ? 'regen' : 'kill', x0 + 4, y + 3, 18, done);
        T(ctx, sentence(c.text.replace('DEFEAT', 'Defeat').replace('BLOCK', 'Block').replace('SURVIVE', 'Survive')), x0 + 28, y + 3, done ? UC.mute : UC.txt); T(ctx, c.name.charAt(0) + c.name.slice(1).toLowerCase(), x0 + 28, y + 13, UC.dim, { shadow: false });
        ctx.drawImage(U.icon('money'), x0 + 177, y + 8); T(ctx, '$' + c.bonus, x0 + 190, y + 9, done ? UC.mute : UC.amb);
        const tag = { open: 'Open', active: 'Active', ready: 'Ready', done: 'Done' }[st]; T(ctx, tag, x0 + 222, y + 9, st === 'ready' ? UC.hi : st === 'active' ? UC.grn : UC.mute);
        if (st === 'open') U.btn(ctx, x0 + w - 56, y + 3, 52, 18, 'ACCEPT', () => { if (L.accept(c.id)) { B.sound('ok'); U.notify('Contract accepted: ' + c.name.toLowerCase(), UC.grn, 'kill'); } }, { on: !L.activeContract(), why: 'Finish your active contract first.', id: 'accept:' + c.id });
        else if (st === 'ready') U.btn(ctx, x0 + w - 56, y + 3, 52, 18, 'CLAIM', () => { const v = L.claim(c.id); if (v) { B.sound('bell'); U.notify('Claimed $' + v, UC.amb, 'money'); } }, { kind: 'primary', id: 'claim:' + c.id });
        else if (st === 'active') { ctx.drawImage(U.icon('check'), x0 + w - 24, y + 8); }
      } })));
      if (!list.length) T(ctx, 'No contracts available for this form.', x0, y, UC.mute);
    } else if (tab === 'hunt') {
      // the lab's field run is the drone expedition (007 stays in the tank): the drone bay on top, one card per level under it
      const X = B.EXPEDITION, done = (d.expedition || {}).cleared || {}, nice = n => n.toLowerCase().replace(/(^|\s)\w/g, c => c.toUpperCase()), rx = x0 + 10;
      const price = c => '$' + c.money + ' + ' + c.scrap + ' scrap', short = c => 'Costs ' + price(c) + '. You have $' + d.money + ' and ' + L.scrap() + ' scrap.';
      const dr = L.drone(), cur = X.drones[dr.tier], nx = L.nextDrone();
      U.inset(ctx, x0, y, w, 33, '#161c16'); T(ctx, 'DRONE ' + cur.name, rx, y + 5, UC.amb);
      const ds = L.droneStats(); T(ctx, 'Hull ' + ds.hull + ' Battery ' + ds.battery + ' Cargo ' + ds.cargo, rx, y + 19, UC.dim, { shadow: false });
      const bx = nx ? x0 + w - 152 : x0 + w - 78, bw = nx ? 70 : 74;      // the two buttons share one row, centred in the drone's card
      U.btn(ctx, bx, y + 10, bw, 13, ui.tab.bay ? 'BACK' : 'MODULES', () => { ui.tab.bay = !ui.tab.bay; ui.scroll = {}; B.sound('ui'); }, { id: 'bay' }); U.tipAt(bx, y + 10, bw, 13, 'Drone modules: bone saw, harvester arm, cargo rack, capacitor and pulse coil. Bought with money and scrap.');
      ctx.drawImage(U.icon('scrap'), rx + 90, y + 4); T(ctx, String(L.scrap()), rx + 103, y + 5, UC.txt); U.tipAt(rx + 90, y + 4, 36, 10, 'Scrap: salvaged by the drone. It builds drone upgrades.');
      if (nx && B.DroneUp) B.DroneUp.preload(nx.tier);
      if (nx) { U.btn(ctx, x0 + w - 78, y + 10, 74, 13, 'BUILD ' + nx.def.name, () => { if (L.buyDrone()) { B.sound('buy'); if (B.DroneUp && B.DroneUp.supports(nx.tier)) ui.droneUp = B.DroneUp.start(nx.tier - 1, nx.tier); else U.notify('Drone ' + nx.def.name + ' assembled', UC.grn, 'scrap'); } }, { on: !nx.why, why: nx.why ? nx.why + ' (' + price(nx.def.cost) + ')' : '' }); U.tipAt(x0 + w - 78, y + 10, 74, 13, nx.def.name + ': hull ' + nx.def.hull + ', battery ' + nx.def.battery + ', cargo ' + nx.def.cargo + '. Needs: the keycard from level ' + dr.tier + (done[dr.tier] ? ' (you have it)' : ' (kill its boss)') + ', $' + nx.def.cost.money + ' (you have $' + d.money + '), ' + nx.def.cost.scrap + ' scrap (you have ' + L.scrap() + ').'); }
      // the tutorial's two stops in the bay: a highlighted spot that moves the lesson on when clicked
      const lesson = (id, lx, ly, lw, lh) => { if (ui.guide && ui.guide.ids && ui.guide.ids.indexOf(id) >= 0) ui.btns.push({ x: lx, y: ly, w: lw, h: lh, on: true, id, fn: () => { B.Tutorial.bayNext(L.d()); B.sound('ui'); } }); };
      lesson('info:build', x0 + w - 80, y + 8, 78, 17);
      y += 35;
      if (ui.tab.bay) {
        const eff = (m, l) => m.add ? '+' + m.add[l - 1] + ' ' + m.fmt.toLowerCase() : m.key === 'pulseCooldown' ? '-' + Math.round((1 - m.mul[l - 1]) * 100) + '% pulse recharge' : '+' + Math.round((m.mul[l - 1] - 1) * 100) + '% ' + m.fmt.toLowerCase();
        // the bone saw is the first part in the bay: one purchase, and without it nothing can be cut from a boss
        const parts = [{ saw: true }, { tissue: true }].concat(X.modules);
        // every part under the saw carries a line saying what it is for
        const about = (y, text) => T(ctx, text, rx, y + 30, UC.dim, { shadow: false });
        const bay = parts.map(m => ({ h: m.saw ? 32 : 44, draw: (y, w) => {
          if (m.tissue) {
            const c = X.extractor.cost, have = dr.tissue; U.inset(ctx, x0, y, w, 43, have ? '#1a2214' : '#201a14'); T(ctx, 'Tissue extractor', rx, y + 5, have ? UC.amb : UC.txt); T(ctx, have ? 'Fitted' : 'Not installed', rx, y + 18, have ? UC.grn : UC.mute, { shadow: false }); U.pips(ctx, x0 + 150, y + 7, have ? 1 : 0, 1, UC.grn); about(y, 'Cut muscle or bone from stunned hunters');
            if (have) { ctx.drawImage(U.icon('check'), x0 + w - 56, y + 11); T(ctx, 'FITTED', x0 + w - 42, y + 12, UC.amb); return; }
            const cx = x0 + w - 132; ctx.drawImage(U.icon('money'), cx, y + 5); T(ctx, String(c.money), cx + 12, y + 6, L.d().money >= c.money ? UC.amb : UC.red, { shadow: false }); ctx.drawImage(U.icon('scrap'), cx, y + 18); T(ctx, String(c.scrap), cx + 12, y + 19, L.scrap() >= c.scrap ? UC.txt : UC.red, { shadow: false });
            U.btn(ctx, x0 + w - 62, y + 6, 58, 18, 'INSTALL', () => { if (L.buyExtractor()) { B.sound('buy'); U.notify('Tissue extractor fitted', UC.grn, 'scrap'); } else B.sound('ui'); }, { on: L.canPay(c), why: short(c), id: 'extractor' });
            return;
          }
          if (m.saw) {
            const c = X.saw.cost; U.inset(ctx, x0, y, w, 31, dr.saw ? '#1a2214' : '#201a14'); T(ctx, 'Bone saw', rx, y + 5, dr.saw ? UC.amb : UC.txt);
            T(ctx, 'Cuts material off a stunned boss', rx, y + 18, dr.saw ? UC.grn : UC.mute, { shadow: false }); U.pips(ctx, x0 + 150, y + 7, dr.saw ? 1 : 0, 1, UC.grn);
            if (dr.saw) { ctx.drawImage(U.icon('check'), x0 + w - 56, y + 11); T(ctx, 'FITTED', x0 + w - 42, y + 12, UC.amb); }
            else {
              const cx = x0 + w - 132; ctx.drawImage(U.icon('money'), cx, y + 5); T(ctx, String(c.money), cx + 12, y + 6, L.d().money >= c.money ? UC.amb : UC.red, { shadow: false }); ctx.drawImage(U.icon('scrap'), cx, y + 18); T(ctx, String(c.scrap), cx + 12, y + 19, L.scrap() >= c.scrap ? UC.txt : UC.red, { shadow: false });
              U.btn(ctx, x0 + w - 62, y + 6, 58, 18, 'INSTALL', () => { if (L.buySaw()) { B.sound('buy'); U.notify('Bone saw fitted', UC.grn, 'scrap'); } else B.sound('ui'); }, { on: L.canPay(c), why: short(c), id: 'saw' });
            }
            lesson('info:saw', x0, y, w, 31); return;
          }
          const l = L.modLevel(m.id), nx = L.nextMod(m.id);
          U.inset(ctx, x0, y, w, 43, l ? '#1a2214' : '#161c16'); about(y, m.desc); T(ctx, m.name.charAt(0) + m.name.slice(1).toLowerCase(), rx, y + 5, l ? UC.amb : UC.txt);
          T(ctx, U.fitText(l ? eff(m, l) : 'Not installed', 150), rx, y + 18, l ? UC.grn : UC.mute, { shadow: false }); U.pips(ctx, x0 + 150, y + 7, l, m.cost.length, UC.grn);
          U.tipAt(x0, y, 200, 33, m.name + (nx ? '. Next: ' + eff(m, nx.level) + '.' : '. Fully installed.'));
          if (!nx) { ctx.drawImage(U.icon('check'), x0 + w - 56, y + 11); T(ctx, 'MAX', x0 + w - 42, y + 12, UC.amb); return; }
          const cx = x0 + w - 132; ctx.drawImage(U.icon('money'), cx, y + 5); T(ctx, String(nx.cost.money), cx + 12, y + 6, L.d().money >= nx.cost.money ? UC.amb : UC.red, { shadow: false }); ctx.drawImage(U.icon('scrap'), cx, y + 18); T(ctx, String(nx.cost.scrap), cx + 12, y + 19, L.scrap() >= nx.cost.scrap ? UC.txt : UC.red, { shadow: false });
          U.btn(ctx, x0 + w - 62, y + 6, 58, 18, 'INSTALL', () => { if (L.buyMod(m.id)) { B.sound('buy'); U.notify(m.name.toLowerCase().replace(/(^|\s)\w/g, c => c.toUpperCase()) + ' level ' + L.modLevel(m.id), UC.grn, 'scrap'); } else B.sound('ui'); }, { on: !nx.why, why: nx.why || '', id: 'mod:' + m.id });
        } }));
        scrollList(ctx, 'bay', x0, y, w, VIEW_BOTTOM - y, bay);
      } else
      X.levels.slice(1).forEach(LV => {
        const why = L.levelWhy(LV), home = L.bossHome(LV.id);
        // a locked level whose previous one is open shows what it holds and the three things still missing
        const goal = why && LV.needs && !L.levelWhy(X.levels[LV.needs]);
        U.inset(ctx, x0, y, w, why && !goal ? 28 : 41, !why ? '#12181c' : '#141010'); T(ctx, 'LEVEL ' + LV.id + '  ' + nice(LV.name), rx, y + 4, !why ? UC.amb : UC.mute); T(ctx, done[LV.id] ? 'Cleared' : '', x0 + w - 8, y + 4, UC.grn, { align: 'right', shadow: false });
        if (goal) {
          const m = X.resources[X.descent.best[LV.id]].lab; ctx.drawImage(U.icon(m), rx, y + 15); T(ctx, 'Only here: ' + B.MATERIALS[m].name.toLowerCase() + ', to evolve further.', rx + 14, y + 16, UC.amb, { shadow: false });
          let cx = rx; [['Bone saw', dr.saw], ['Level ' + LV.needs + ' boss', !!done[LV.needs]], [X.drones[LV.id].name + ' drone', dr.tier >= LV.id]].forEach(([s, ok]) => { ctx.drawImage(U.icon(ok ? 'check' : 'cross'), cx, y + 27); T(ctx, s, cx + 13, y + 29, ok ? UC.grn : UC.txt, { shadow: false }); cx += R.textW(s) + 28; });
          y += 42; return;
        }
        if (why) { ctx.drawImage(U.icon('lock'), rx, y + 15); T(ctx, why, rx + 18, y + 18, UC.mute, { shadow: false }); y += 29; return; }
        Object.keys(LV.mix).map(k => X.resources[k].lab).forEach((m, i) => { ctx.drawImage(U.icon(m), rx + i * 14, y + 14); U.tipAt(rx + i * 14, y + 14, 10, 10, m === 'scrap' ? 'Scrap: builds drone upgrades' : B.MATERIALS[m].name); });
        T(ctx, 'Danger', rx + 70, y + 16, UC.mute, { shadow: false }); U.pips(ctx, rx + 110, y + 17, LV.danger, 5, UC.red);
        const noSaw = !dr.saw && home && !done[LV.id]; T(ctx, noSaw ? 'Boss needs the BONE SAW: MODULES' : home ? 'Boss: ' + nice(X.boss[LV.boss].name) : 'Lair empty. Win a Pit fight.', rx, y + 29, noSaw ? UC.red : home ? UC.dim : UC.mute, { shadow: false });
        U.btn(ctx, x0 + w - 136, y + 17, 128, 20, 'SEND THE DRONE', () => g.startExpedition({ level: LV.id, intro: true }), { kind: 'primary', id: 'send' + LV.id }); y += 42;
      });
    } else if (tab === 'champ') {
      const slots = L.champEntries().slice(0, 4).concat(B.LAB.future, L.champEntries().slice(4)), nextIdx = slots.findIndex(e => !e.future && !L.beaten(e.id));      // eight positions; the two unbuilt middle fights are data hooks only
      const rows = []; let focus = 0, merged = false; slots.forEach((e, idx) => {
        const ok = !e.future && L.canEnter(e), won = !e.future && L.beaten(e.id), num = 'FIGHT 0' + (idx + 1), cls = e.future || !e.available || (!won && !ok && idx > nextIdx), nm = cls ? 'CLASSIFIED' : e.name.split(' ').map(cap1).join(' '), why = cls ? '' : L.why(e);
        if (idx === nextIdx) focus = rows.length;
        if (won && idx < nextIdx) { rows.push({ h: 24, draw: (y, w) => { U.inset(ctx, x0, y, w, 22, '#1a1412'); ctx.drawImage(U.icon('check'), x0 + 8, y + 7); T(ctx, num + '  ' + nm, x0 + 24, y + 3, UC.txt); T(ctx, 'Defeated' + '  ' + (e.ratings ? '' : ''), x0 + 24, y + 12, UC.grn, { shadow: false }); U.btn(ctx, x0 + w - 70, y + 2, 64, 18, 'REMATCH', () => g.startFight(e)); } }); return; }
        if (cls && idx > nextIdx && slots.slice(idx).every(q => q.future || !q.available || !L.beaten(q.id))) { if (!merged) { merged = true; rows.push({ h: 27, draw: (y, w) => { U.inset(ctx, x0, y, w, 25, '#161010'); ctx.drawImage(U.icon('lock'), x0 + 8, y + 8); T(ctx, 'FIGHT 0' + (idx + 1) + ' - 0' + slots.length + '  CLASSIFIED', x0 + 28, y + 3, UC.mute); T(ctx, 'OPPONENT DATA CLASSIFIED', x0 + 28, y + 14, UC.mute, { shadow: false }); } }); } return; }
        if (cls || (!ok && !won)) { rows.push({ h: 27, draw: (y, w) => { U.inset(ctx, x0, y, w, 25, '#161010'); ctx.drawImage(U.icon('lock'), x0 + 8, y + 8); T(ctx, num + '  ' + nm, x0 + 28, y + 3, UC.mute); T(ctx, cls ? 'OPPONENT DATA CLASSIFIED' : why + '.', x0 + 28, y + 14, UC.mute, { shadow: false }); } }); return; }
        rows.push({ h: 55, draw: (y, w) => { U.inset(ctx, x0, y, w, 52, '#201614'); const pi = R.face(e.creature === 'leechFirst' ? 'leech' : e.id); ctx.fillStyle = UC.ink; ctx.fillRect(x0 + 4, y + 4, 44, 44); if (pi) ctx.drawImage(pi, 0, 0, 32, 32, x0 + 10, y + 10, 32, 32);
        T(ctx, num + '  ' + nm, x0 + 56, y + 5, UC.txt); T(ctx, 'Difficulty', x0 + 56, y + 17, UC.mute, { shadow: false }); U.pips(ctx, x0 + 112, y + 18, (e.ratings || {}).diff || 2, 5, UC.red);
        T(ctx, 'Prize $' + L.prize(e) + (won ? ' (rematch)' : ' on first win'), x0 + 56, y + 30, UC.amb, { shadow: false }); if (won) { ctx.drawImage(U.icon('check'), x0 + 56, y + 40); T(ctx, 'Defeated: counts once', x0 + 70, y + 41, UC.grn, { shadow: false }); }
        U.btn(ctx, x0 + w - 70, y + 16, 64, 20, won ? 'REMATCH' : 'FIGHT', () => g.startFight(e), { kind: 'primary', id: 'fight:' + e.id });
      } }); });
      scrollList(ctx, 'champ', x0, y, w, VIEW_BOTTOM - 18 - y, rows, focus);
      T(ctx, 'Opponents defeated ' + (d.beaten || []).length + '/' + slots.length + '    Record ' + (d.wins || 0) + 'W ' + (d.losses || 0) + 'L', x0 + 5, VIEW_BOTTOM - 15, UC.dim);
    } else if (tab === 'train') { trainingTab(ctx, g, y);
    } else if (tab === 'msgs') {
      if (B.MailUI) B.MailUI.draw(ctx, d, ui, x0, y, w, LIMIT - 14 - y, (station, t) => { ui.open = station; if (t) ui.tab[station] = t; B.sound('door'); });
    }
    p.done();
  }
  function pMenu(ctx, g) {      // pause menu on the generated handheld terminal: its screen opening is x 125..352, y 68..201
    const H = R.img.term_handheld, pr = { x: 70, y: 40 };
    if (H) ctx.drawImage(H, pr.x, pr.y); else R.panel(ctx, 170, 72, 140, 118);
    const title = 'PAUSED'; T(ctx, title, Math.round(238.5 - R.textW(title) / 2), 88, UC.amb); ctx.fillStyle = 'rgba(224,160,48,0.45)'; ctx.fillRect(165, 100, 147, 1);
    const skills = !!(B.Abilities && L.stage() >= 2 && B.Abilities.pages(B.STAGES[L.stage()]).length), row = i => skills ? 104 + i * 23 : 108 + i * 24;      // SKILLS appears once the form has a lineage ability
    U.btn(ctx, 164, row(0), 150, 20, 'RESUME', () => { ui.open = null; B.sound('ui'); }, { kind: 'primary', id: 'resume' }); if (skills) U.btn(ctx, 164, row(1), 150, 20, 'SKILLS', () => g.openSkills(), { id: 'skills' }); U.btn(ctx, 164, row(skills ? 2 : 1), 150, 20, 'CONTROLS', () => { g.from = 'lab'; g.state = 'controls'; g.sel = 0; }); U.btn(ctx, 164, row(skills ? 3 : 2), 150, 20, 'QUIT TO TITLE', () => g.toTitle(), { kind: 'danger', art: true });
  }
  L.say = (s, col) => U.notify(sentence(s), col, null);
  // ---- naming: a typed name for the specimen. First time (after the intro) and again any time from the chamber (RENAME).
  L.beginNaming = function (first) { ui.open = null; ui.confirm = null; ui.naming = { text: first || !L.d().named ? '' : L.d().name, first: !!first, t: 0 }; };
  L.finishNaming = function (keep) {
    const nm = ui.naming; if (!nm) return; const d = L.d(), t = keep ? '' : B.cleanName(nm.text); d.name = t === B.DEFAULT_NAME ? '' : t; d.named = true; ui.naming = null; L.save(); B.sound('ok');
    L.say(d.name ? 'NAMED: ' + d.name : 'KEEPING THE NAME ' + B.DEFAULT_NAME, '#9affc4');
  };
  if (typeof window.addEventListener === 'function') window.addEventListener('keydown', e => {
    const nm = ui.naming; if (!nm || (B.game && B.game.state !== 'lab')) return; e.preventDefault(); e.stopPropagation();
    if (e.key === 'Enter') { L.finishNaming(!B.cleanName(nm.text) && nm.first); if (ui.naming) ui.naming = null; }
    else if (e.key === 'Escape') { if (!nm.first) { ui.naming = null; B.sound('ui'); } }
    else if (e.key === 'Backspace') { nm.text = nm.text.slice(0, -1); B.sound('ui'); }
    else if (e.key.length === 1 && nm.text.length < B.NAME_MAX && /[A-Za-z0-9 \-]/.test(e.key)) { nm.text += e.key.toUpperCase(); B.sound('ui'); }
  }, true);
  function nameModal(ctx) {
    const nm = ui.naming; if (!nm) return; nm.t++; ui.modalAt = ui.btns.length; const x = 100, y = 70, w = 280, h = 122;
    ctx.fillStyle = 'rgba(2,2,3,0.72)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, x, y, w, h); ctx.fillStyle = 'rgba(245,181,58,0.6)'; ctx.fillRect(x + 6, y + 5, w - 12, 1);
    T(ctx, nm.first ? 'NAME YOUR SPECIMEN' : 'RENAME YOUR SPECIMEN', 240, y + 11, UC.hi, { align: 'center' });
    T(ctx, nm.first ? 'The registry lists it only as ' + B.DEFAULT_NAME + '.' : 'Its name appears across the lab and the arena.', 240, y + 25, UC.dim, { align: 'center', shadow: false });
    U.inset(ctx, x + 50, y + 42, 180, 20, '#0e1a12'); const txt = nm.text, tw = R.textW(txt), cur = (nm.t >> 4) % 2 ? '_' : ' ';
    T(ctx, txt + cur, 240 - (tw + R.textW('_')) / 2 + 0, y + 48, txt ? '#baffd8' : UC.mute, { shadow: false }); if (!txt) T(ctx, 'TYPE A NAME', 240, y + 48, UC.mute, { align: 'center', shadow: false });
    T(ctx, 'Letters, numbers, space, dash. Up to ' + B.NAME_MAX + '.', 240, y + 68, UC.mute, { align: 'center', shadow: false });
    const ok = !!B.cleanName(txt); U.btn(ctx, x + 18, y + 86, 118, 22, 'CONFIRM', () => { L.finishNaming(false); }, { kind: 'primary', on: ok });
    U.btn(ctx, x + w - 136, y + 86, 118, 22, nm.first ? 'KEEP ' + B.DEFAULT_NAME : 'CANCEL', () => { if (nm.first) L.finishNaming(true); else { ui.naming = null; B.sound('ui'); } });
  }
  /** what a successful expedition brought home: a card in the top right corner of the room. It leaves by itself, with OK, or when a station is opened */
  L.showHaul = function (res, level) {
    const have = {}; (res.rows || []).concat(res.secured || []).forEach(q => { have[q.lab] = (have[q.lab] || 0) + q.n; }); Object.keys(res.trophy || {}).forEach(k => { have[k] = (have[k] || 0) + res.trophy[k]; });
    const notes = [], say = (s, col) => notes.push([s, col]), X = B.EXPEDITION;
    if (res.note) say(res.note, AMB);
    if (res.adapt && res.adapt.length) say('DNA: ' + res.adapt.map(q => q.name + ' +' + q.gain + (q.ready ? ' READY' : '')).join('  '), '#7affb0');
    if (res.first) { const n = res.first.rare || 0; say('FIRST KILL: ' + n + ' RARE SAMPLE' + (n === 1 ? '' : 'S') + (res.first.money ? ' + $' + res.first.money : ''), '#7affb0'); say(X && X.levels[level + 1] ? 'KEYCARD FOUND: LEVEL ' + (level + 1) + ' (NEEDS ' + X.drones[level + 1].name + ')' : "VOSS'S CORE SECURED. THE VAULT IS YOURS.", '#ffe08a'); }
    if (res.contract) say('ORDER FILLED: CLAIM $' + res.contract.bonus + ' AT THE TERMINAL', AMB);
    if (res.pkg) say('LAB CARE PACKAGE: +$60 AND SUPPLIES', AMB);
    if (res.overflow && res.overflow.units) say('STORAGE FULL: EXTRA SOLD +$' + res.overflow.money, AMB);
    ui.haul = { t: 0, items: Object.keys(have).filter(k => have[k] > 0).map(k => [k, have[k]]), notes };
  };
  function drawHaul(ctx) {
    const h = ui.haul; if (!h || ui.briefing || ui.naming || ui.splice || ui.confirm || ui.droneUp) return;
    if (ui.open) { if (h.t > 30) ui.haul = null; return; }
    const lim = B.Tutorial && B.Tutorial.active(L.d()) ? 1e9 : 600;      // during the tutorial the results stay until OK is pressed
    h.t++; if (h.t > lim) { ui.haul = null; return; }
    const w = 168, x = 480 - w - 4, lines = []; h.notes.forEach(([s, col]) => U.wrapLines(s, w - 20).forEach(ln => lines.push([ln, col])));
    const rows = Math.ceil(h.items.length / 2), ih = h.items.length ? rows * 13 : 12, ph = 26 + ih + lines.length * 10 + 24, y = 24 - Math.round(Math.max(0, 1 - h.t / 12) * 10);
    ctx.save(); ctx.globalAlpha = Math.min(1, h.t / 10, (lim - h.t) / 30);
    ui.haulRect = { x, y, w, h: ph }; R.panel(ctx, x, y, w, ph); T(ctx, 'HAUL BANKED', x + w / 2, y + 8, AMB, { align: 'center', outline: true });
    let cy = y + 22;
    if (!h.items.length) T(ctx, 'NOTHING WAS COLLECTED', x + w / 2, cy, DIM, { align: 'center' });
    h.items.forEach(([k, n], i) => { const cx = x + 10 + (i % 2) * 78, yy = cy + ((i / 2) | 0) * 13; ctx.drawImage(U.icon(k), cx, yy - 2); T(ctx, '+' + n + ' ' + (k === 'scrap' ? 'SCRAP' : B.MATERIALS[k].short), cx + 15, yy + 1, TXT); });
    cy += ih + 3; lines.forEach(([ln, col]) => { T(ctx, ln, x + w / 2, cy, col, { align: 'center' }); cy += 10; });
    U.btn(ctx, x + w / 2 - 25, cy + 2, 50, 15, 'OK', () => { ui.haul = null; B.sound('ui'); }, { id: 'haulok' });
    ctx.restore();
  }
  L.draw = function (ctx, g) {
    ui.btns = []; ui.t = g.t; U.begin(ui); if (ui.open !== ui._po) { ui._po = ui.open; ui.openT = 0; } ui.openT = Math.min(2, ui.openT + 0.16);
    L.drawScene(ctx, g, null, ui.away ? false : undefined); header(ctx);
    ui.hover = null; if (!ui.open && !ui.confirm) Object.keys(ST).forEach(id => { const s = ST[id]; if (ui.mx >= s.x && ui.mx < s.x + s.w && ui.my >= s.y && ui.my < s.y + s.h) ui.hover = id; });
    Object.keys(ST).forEach(id => { const tgt = id === ui.hover || id === ui.open ? 1 : 0; ui.heat[id] = (ui.heat[id] || 0) + (tgt - (ui.heat[id] || 0)) * 0.15; });
    if (ui.hover) { const s = ST[ui.hover]; U.nameTag(ctx, s.label, s.x + s.w / 2, Math.max(25, s.y - 17)); }
    ui.briefing = !!(B.Tutorial && B.Tutorial.briefing(L.d(), ui)); ui.guide = B.Tutorial && !ui.briefing && !ui.naming && !ui.splice ? B.Tutorial.guide(L.d(), ui) : null;
    objectiveBar(ctx); ui.alerts = (L.d().claim || []).length > 0;
    { const un = B.Msgs ? B.Msgs.unread(L.d()) : 0; if (un && !(ui.open === 'terminal')) { const on = (g.t >> 4) % 2; ctx.fillStyle = on ? '#ff5a40' : '#7a2a20'; ctx.fillRect(468, 118, 4, 4); if (on) { ctx.fillStyle = 'rgba(255,90,64,0.25)'; ctx.fillRect(466, 116, 8, 8); } } }
    if (B.Tutorial) { B.Tutorial.drawAnt(ctx); B.Tutorial.drawAnalysis(ctx); }
    const o = ui.open; if (o === 'chamber') pChamber(ctx, g); else if (o === 'analyzer') pAnalyzer(ctx); else if (o === 'medical') pMedical(ctx); else if (o === 'lab') pLab(ctx); else if (o === 'terminal') pTerminal(ctx, g); else if (o === 'menu') pMenu(ctx, g);
    ui.fx = ui.fx.filter(f => { f.t++; T(ctx, f.txt, f.x, f.y - f.t * 0.5, '#bff8d4', { align: 'center', outline: true, font: 'font_small' }); return f.t < 70; });
    drawHaul(ctx);
    U.coachRect = null; ui.gate = ui.guide && !ui.confirm ? B.Tutorial.coach(ctx, g, ui, ST) : null;
    U.notePos = ui.open === 'terminal' ? { x: 392, y: null, max: 168 } : null;      // beside the terminal's LOG OFF plate; otherwise every notice (mail, tutorial, purchases, claims, rewards) rides along the bottom edge, clear of the top HUD, the objective box and the open panels
    if (ui.splice && B.Splice) { ui.gate = null; B.Splice.draw(ctx, g, ui); }
    // the note to the player, once, when the second route opens (third evolution): it speaks outside the story and stays until it is closed
    if (B.LAB.spoils && L.stage() >= B.LAB.spoils.stage && !L.lab().pitTold && !ui.confirm && !ui.naming && !ui.briefing && !ui.droneUp && !ui.splice) ui.confirm = { note: true, title: 'A NOTE TO THE PLAYER', intro: 'From here, how you play is up to you.', routes: [['EXPLORE', 'Keep gathering materials on expeditions.'], ['FIGHT', 'Win matches and rematches to earn materials and evolve sooner.']], text: 'Mix both, and switch whenever you like. Drone and saw upgrades still need scrap from expeditions.', ok: 'GOT IT', fn: () => { L.lab().pitTold = 1; L.save(); B.sound('ok'); } };
    // the health lesson, once, the first time the specimen comes back hurt
    if (L.injury() && !ui.confirm && !ui.naming && !ui.briefing && !ui.droneUp && !(L.d().seen || {}).health) { const d = L.d(); d.seen = d.seen || {}; d.seen.health = 1; L.save(); ui.confirm = { title: 'SPECIMEN HEALTH', text: 'Wounds stay after a fight. One defeat leaves it WOUNDED. A second, untreated, leaves it CRITICAL and it cannot fight. Basic recovery is free. Complete recovery costs money and clears every wound.', ok: 'MEDICAL', fn: () => { ui.open = 'medical'; B.sound('door'); } }; }
    // a new lineage ability, once, the first time the lab has the form that carries it
    if (B.Abilities && !ui.confirm && !ui.naming && !ui.briefing && !ui.droneUp && !ui.splice && g.state === 'lab') { const c = B.Abilities.card(L.d(), B.STAGES[L.stage()]); if (c) ui.confirm = c; }
    U.confirm(ctx, ui); U.drawNotes(ctx); U.drawTips(ctx); nameModal(ctx); if (ui.briefing) B.Tutorial.drawBriefing(ctx, g, ui);
    if (ui.droneUp && B.DroneUp) { ui.btns = []; ui.gate = null; B.DroneUp.draw(ctx, ui); }      // the new drone being built covers the room
  };
  // ---- EVOLUTION: charge (arcs, heartbeat), morph (helix, light column, a shock ring and a crunch on every frame change, climax flash), reveal (sparkles, chord, title)
  const EV_PRE = 110, EV_POST = 110;
  L.newEvo = (from, to, skippable) => ({ t: 0, from, to, pre: EV_PRE, morph: 13 * C.evolveTicks, post: EV_POST, dur: EV_PRE + 13 * C.evolveTicks + EV_POST, skippable });
  const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  L.evoStep = function (e) {
    const t = e.t, m = t - e.pre, TK = C.evolveTicks, R = Math.random;
    if (t === 0) B.sound('evoCharge');
    if (t < e.pre) { if (t % Math.max(9, Math.round(40 - t * 0.28)) === 0) B.sound('heartbeat'); if (R() < 0.05 + t / e.pre * 0.22) B.sound('evoCrackle'); }
    if (t === e.pre) B.sound('evoBurst');
    if (m >= 0 && m < e.morph && m % TK === 0) B.sound('evoCrunch', m / e.morph);
    if (m === 7 * TK) B.sound('evoClimax');
    if (m === e.morph) B.sound('evoReveal');
    if (m > e.morph && t < e.dur && t % 9 === 0 && R() < 0.6) B.sound('evoSparkle');
  };
  L.drawEvolve = function (ctx, g) {
    const e = g.ev, t = e.t, m = t - e.pre, TK = C.evolveTicks, charge = Math.min(1, t / e.pre), mph = Math.max(0, Math.min(1, m / e.morph)), after = Math.max(0, m - e.morph), climaxAt = 7 * TK;
    // the camera only moves for the burst and the climax; before that the strain shows in the machine itself (evofx.js)
    const shake = m >= climaxAt && m < climaxAt + 26 ? 4 * (1 - (m - climaxAt) / 26) : m >= 0 && m < 12 ? 2 * (1 - m / 12) : 0;
    const lin = (B.Lineage && B.Lineage.current && B.Lineage.current()) || 'devourer';
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); ctx.save(); if (shake > 0.2) ctx.translate(Math.round((hash(t) - 0.5) * 2 * shake), Math.round((hash(t + 99) - 0.5) * 2 * shake));
    B.EvoFX.begin({ mode: 'evo', t, pre: e.pre, morph: e.morph, tk: TK, col: e.from >= 3 && lin !== 'devourer' ? B.LINEAGES[lin].col : '#6ee8a8' });
    L.drawScene(ctx, g, e);
    // the room dims toward the tank, then brightens with the transformation
    const dim = t < e.pre ? 0.15 + 0.3 * charge : Math.max(0, 0.45 - mph * 0.5); B.EvoFX.dim(ctx, dim);
    B.EvoFX.outside(ctx); B.EvoFX.end();
    // CLIMAX: the white flash swells just before the hit and burns off
    const flash = m < climaxAt ? 0.22 * Math.pow(Math.max(0, 1 - (climaxAt - m) / 12), 2) : m < climaxAt + 50 ? 0.8 * Math.pow(1 - (m - climaxAt) / 50, 2.2) : 0;
    if (flash > 0.004) { ctx.fillStyle = `rgba(235,255,245,${flash.toFixed(3)})`; ctx.fillRect(0, 0, K.W, K.H); }
    ctx.restore();
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, 18); ctx.fillRect(0, 252, K.W, 18);
    T(ctx, 'EVOLUTION', 240, 4, AMB, { font: 'font_big', align: 'center', outline: true });
    const line = t < e.pre ? 'THE BODY CHARGES. THE LAB STRAINS TO HOLD IT...' : m < e.morph * 0.4 ? 'THE BODY BREAKS DOWN WHAT IT HAS EATEN...' : m < e.morph ? 'TISSUE REWRITES ITSELF...' : 'IT STANDS ON NEW LIMBS.';
    if (m >= e.morph) {      // the result: a plain panel under the tank (never loose text on the artwork), held until the player dismisses it
      const u = Math.min(1, after / 24), sc = C.stageCombat && C.stageCombat[e.to], note = sc ? U.wrapLines('NEW: ' + sc.tag + '. ' + sc.text, 250).slice(0, 2) : [], h = 44 + note.length * 10, py = 251 - h - Math.round((1 - u) * 6);
      ctx.globalAlpha = u; R.panel(ctx, 100, py, 280, h); T(ctx, B.STAGES[e.to].title, 240, py + 11, TXT, { font: 'font_big', align: 'center', outline: true }); T(ctx, 'STAGE ' + ROMAN[e.from] + '  >>  STAGE ' + ROMAN[e.to], 240, py + 27, AMB, { align: 'center' });
      note.forEach((ln, i) => T(ctx, ln, 240, py + 39 + i * 10, '#9cd0ff', { align: 'center' })); ctx.globalAlpha = 1;
    }
    else { T(ctx, line, 240, 238, DIM, { align: 'center' }); }
    if (m >= e.morph + 30) { if ((t >> 5) % 2) T(ctx, (B.Pad ? B.Pad.hint('[CLICK / ENTER]') : '[CLICK / ENTER]') + ' CONTINUE', 470, 258, AMB, { align: 'right' }); } else if (e.skippable) T(ctx, (B.Pad ? B.Pad.hint('[CLICK / ENTER / ESC]') : '[CLICK / ENTER / ESC]') + ' SKIP', 470, 258, GRY, { align: 'right' });
  };
  L.click = function (g, x, y) {
    ui.mx = x; ui.my = y; const inside = r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    if (ui.droneUp) { B.DroneUp.press(ui); return; }
    if (ui.splice) { const sp = ui.splice; for (let i = ui.btns.length - 1; i >= (ui.modalAt || 0); i--) { const b = ui.btns[i]; if (inside(b)) { if (b.on) b.fn(); else B.sound('ui'); return; } } if (sp.ph === 'result') B.Splice.hit(); return; }
    if (ui.gate && !ui.confirm && !ui.naming && ui.open !== 'menu') {      // the tutorial is pointing at something: only that, the exits and SKIP answer
      const hit = ui.btns.slice().reverse().find(inside), exit = hit && (hit.id === 'skip' || hit.id === 'menu' || hit.id === 'close');
      if (!exit && !ui.gate.some(inside)) { ui.nope = 24; B.sound('ui'); return; }
    }
    for (let i = ui.btns.length - 1; i >= (ui.naming || ui.briefing ? ui.modalAt || 0 : 0); i--) { const b = ui.btns[i]; if (inside(b)) { if (b.on) b.fn(); else B.sound('ui'); return; } }
    if (ui.confirm || ui.naming || ui.briefing) return;
    if (ui.open) { const p = panelRect(ui.open); if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return; }
    const id = Object.keys(ST).find(k => { const s = ST[k]; return x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h; }); if (id) { ui.open = id; B.sound('door'); } else ui.open = null;
  };
  L.move = (x, y) => { ui.mx = x; ui.my = y; };
  L.key = function (g, k) { if (ui.droneUp) { B.DroneUp.press(ui); return; } if (ui.splice) { B.Splice.key(k); return; } if (ui.naming) return; if (ui.briefing && k !== 'back') { B.Tutorial.closeBriefing(L.d(), ui); return; } if (ui.confirm && ui.confirm.note) { if (k === 'ok' || k === 'back') { const f = ui.confirm.fn; ui.confirm = null; f(); } return; } if (k === 'back') { if (ui.confirm) { ui.confirm = null; B.sound('ui'); } else if (ui.open) { closePanel(); } else { ui.open = 'menu'; B.sound('ui'); } } };
})();
