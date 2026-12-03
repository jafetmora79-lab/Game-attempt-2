/* Laboratory screen: one static pixel-art room (drawn once into a cache) with independently animated equipment and clickable stations.
   Stations open compact panels (chamber, analyzer, medical, generator, terminal). Mouse driven; Esc closes the open panel. Rules live in lab.js, numbers in data/lab.js. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, L = B.Lab, C = B.LAB;
  const AMB = '#f5b53a', TXT = '#d8d0c0', DIM = '#a8905a', RED = '#ff3a2a', GRN = '#3fbf80', GRY = '#6a5a4a', ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  const ST = {
    analyzer: { x: 4, y: 70, w: 76, h: 146, label: 'GENETIC ANALYZER', side: 'right' }, medical: { x: 82, y: 108, w: 38, h: 108, label: 'MEDICAL STATION', side: 'right' },
    chamber: { x: 122, y: 30, w: 158, h: 186, label: 'CONTAINMENT CHAMBER', side: 'right' }, lab: { x: 286, y: 112, w: 58, h: 104, label: 'LAB UPGRADES', side: 'left' },
    terminal: { x: 350, y: 96, w: 126, h: 120, label: 'COMPUTER TERMINAL', side: 'left' } };
  const ICON = { biomass: ['.xxx..', 'xxoxx.', 'xxxxxx', 'xxxxxx', '.xxxx.', '..xx..'], muscle: ['xoxoxx', 'xxxxxx', 'oxxoxx', 'xxxxxx', 'xoxxox', '.xxxx.'], bone: ['xx..xx', 'xxxxxx', '.xooxx', '.xxxxx', 'xxxxxx', 'xx..xx'],
    neural: ['.xxxx.', 'xoxxox', 'xxoxxx', 'xoxxxx', 'xxxoxx', '.xxxx.'], rare: ['..oo..', '.oxxo.', 'oxxxxo', 'oxxxxo', '.xxxx.', '..xx..'] };
  const icon = (ctx, m, x, y) => { const rows = ICON[m], col = B.MATERIALS[m].col; ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 1, y - 1, 8, 8); rows.forEach((r, j) => { for (let i = 0; i < 6; i++) { const c = r[i]; if (c === '.') continue; ctx.fillStyle = c === 'o' ? '#fff3d0' : col; ctx.fillRect(x + i, y + j, 1, 1); } }); };
  const T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c || TXT, o);
  const glows = {};
  const glow = (ctx, x, y, r, rgb, a) => { const k = r + rgb; let g = glows[k]; if (!g) { g = glows[k] = document.createElement('canvas'); g.width = g.height = r * 2 + 1; const c = g.getContext('2d'); for (let i = 4; i >= 1; i--) { c.fillStyle = `rgba(${rgb},0.2)`; const rr = Math.round(r * i / 4); for (let dy = -rr; dy <= rr; dy += 2) { const w = Math.round(Math.sqrt(rr * rr - dy * dy)); c.fillRect(r - w, r + dy, w * 2 + 1, 2); } } } ctx.globalAlpha = a; ctx.drawImage(g, Math.round(x - r), Math.round(y - r)); ctx.globalAlpha = 1; };
  const box = (c, x, y, w, h, f, hi, lo) => { c.fillStyle = f; c.fillRect(x, y, w, h); c.fillStyle = hi; c.fillRect(x, y, w, 1); c.fillRect(x, y, 1, h); c.fillStyle = lo; c.fillRect(x, y + h - 1, w, 1); c.fillRect(x + w - 1, y, 1, h); };
  const rivets = (c, x, y, w, h) => { c.fillStyle = '#3a2a24'; [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]].forEach(([a, b]) => c.fillRect(x + a, y + b, 1, 1)); };
  const pipe = (c, x0, y, x1, h, col) => { c.fillStyle = col || '#4a3a34'; c.fillRect(x0, y, x1 - x0, h); c.fillStyle = '#6a5348'; c.fillRect(x0, y, x1 - x0, 1); c.fillStyle = '#241a18'; c.fillRect(x0, y + h - 1, x1 - x0, 1); for (let x = x0 + 14; x < x1 - 6; x += 54) { c.fillStyle = '#2a201c'; c.fillRect(x, y - 1, 5, h + 2); c.fillStyle = '#7a6054'; c.fillRect(x, y - 1, 5, 1); } };
  const vpipe = (c, x, y0, y1, w, col) => { c.fillStyle = col || '#4a3a34'; c.fillRect(x, y0, w, y1 - y0); c.fillStyle = '#6a5348'; c.fillRect(x, y0, 1, y1 - y0); c.fillStyle = '#241a18'; c.fillRect(x + w - 1, y0, 1, y1 - y0); for (let y = y0 + 20; y < y1 - 6; y += 46) { c.fillStyle = '#2a201c'; c.fillRect(x - 1, y, w + 2, 5); } };
  const cable = (c, x0, y0, x1, y1, sag, col) => { c.fillStyle = col; const n = Math.abs(x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag; c.fillRect(Math.round(x), Math.round(y), 1, 2); } };
  let BG = null;
  function buildBG() {
    const cv = document.createElement('canvas'); cv.width = K.W; cv.height = K.H; const c = cv.getContext('2d');
    c.fillStyle = '#150e0f'; c.fillRect(0, 0, K.W, K.H);
    for (let y = 14; y < 214; y += 20) for (let x = -20; x < K.W; x += 40) { const o = (y / 20) % 2 ? 20 : 0; c.fillStyle = '#1d1314'; c.fillRect(x + o, y, 39, 19); c.fillStyle = '#251a1a'; c.fillRect(x + o, y, 39, 1); c.fillStyle = '#100a0b'; c.fillRect(x + o, y + 19, 40, 1); if ((x * 7 + y * 3) % 11 < 3) { c.fillStyle = '#2a1c18'; c.fillRect(x + o + 6, y + 6, 9, 3); } }
    c.fillStyle = '#0c0708'; c.fillRect(0, 14, K.W, 18); pipe(c, 0, 17, K.W, 5, '#5a4034'); pipe(c, 0, 25, K.W, 4, '#3c2f2c'); vpipe(c, 6, 14, 214, 5); vpipe(c, 118, 28, 108, 4, '#5a4034'); vpipe(c, 284, 28, 112, 4, '#5a4034'); vpipe(c, 472, 14, 214, 5);
    cable(c, 10, 32, 118, 32, 14, '#3a0e16'); cable(c, 122, 30, 284, 30, 10, '#2a2a2e'); cable(c, 288, 32, 470, 38, 16, '#4a1016'); cable(c, 14, 60, 80, 70, 8, '#2a2a2e'); cable(c, 346, 90, 400, 96, 6, '#3a0e16');
    c.fillStyle = '#7a1c20'; for (let x = 20; x < 470; x += 38) { c.fillRect(x, 33 + Math.round(Math.sin(((x - 10) / 460) * Math.PI) * 5), 2, 2); }
    [[64, 34], [380, 34]].forEach(([x, y]) => { box(c, x - 9, y - 4, 18, 6, '#2a2220', '#5a4a40', '#120c0c'); c.fillStyle = '#f5b53a'; c.fillRect(x - 6, y + 2, 12, 2); });
    c.fillStyle = '#120c0d'; c.fillRect(0, 214, K.W, 56); c.fillStyle = '#2a1c1c'; c.fillRect(0, 214, K.W, 2);
    for (let x = 0; x < K.W; x += 8) { c.fillStyle = '#1b1213'; c.fillRect(x, 218, 1, 52); } for (let y = 222; y < 270; y += 8) { c.fillStyle = '#1b1213'; c.fillRect(0, y, K.W, 1); }
    for (let x = 0; x < K.W; x += 16) { c.fillStyle = '#d99a1a'; c.fillRect(x, 216, 8, 2); c.fillStyle = '#1a1010'; c.fillRect(x + 8, 216, 8, 2); }
    let s = ST.analyzer; box(c, s.x, s.y, s.w, s.h, '#4c2e26', '#7a4a3a', '#1c1010'); rivets(c, s.x, s.y, s.w, s.h); box(c, s.x + 6, s.y + 8, s.w - 12, 50, '#120a0b', '#000', '#3a2a28'); c.fillStyle = '#0a1a14'; c.fillRect(s.x + 8, s.y + 10, s.w - 16, 46);
    box(c, s.x + 6, s.y + 66, s.w - 12, 34, '#2c1c1a', '#4a3430', '#120a0a'); for (let i = 0; i < 5; i++) { c.fillStyle = '#0c0808'; c.fillRect(s.x + 10 + i * 12, s.y + 70, 9, 26); c.fillStyle = '#6a8a80'; c.fillRect(s.x + 10 + i * 12, s.y + 70, 1, 26); }
    for (let i = 0; i < 6; i++) { c.fillStyle = '#1a0e0e'; c.fillRect(s.x + 8, s.y + 108 + i * 5, s.w - 16, 3); } c.fillStyle = '#d99a1a'; c.fillRect(s.x + 4, s.y + s.h - 6, s.w - 8, 2);
    s = ST.medical; box(c, s.x, s.y, s.w, s.h, '#2c2628', '#52464a', '#100c0e'); rivets(c, s.x, s.y, s.w, s.h); box(c, s.x + 5, s.y + 6, s.w - 10, 22, '#0a0a0a', '#000', '#3a3a3a'); c.fillStyle = '#7a1c20'; c.fillRect(s.x + 15, s.y + 40, 8, 22); c.fillRect(s.x + 8, s.y + 47, 22, 8); c.fillStyle = '#a02830'; c.fillRect(s.x + 15, s.y + 40, 8, 1); c.fillRect(s.x + 8, s.y + 47, 22, 1);
    box(c, s.x + 4, s.y + 72, s.w - 8, 32, '#1a1416', '#383034', '#0a0808'); c.fillStyle = '#4a3a3e'; c.fillRect(s.x + 8, s.y + 78, s.w - 16, 2); c.fillRect(s.x + 8, s.y + 90, s.w - 16, 2);
    s = ST.lab; box(c, s.x, s.y + 20, s.w, s.h - 20, '#4a3028', '#7a5444', '#1a0e0c'); rivets(c, s.x, s.y + 20, s.w, s.h - 20); for (let y = s.y + 34; y < s.y + s.h - 6; y += 12) { c.fillStyle = '#2a1a16'; c.fillRect(s.x, y, s.w, 2); }
    box(c, s.x + 8, s.y + 56, 22, 18, '#0c0808', '#000', '#5a3a30'); vpipe(c, s.x + s.w - 12, s.y, s.y + 22, 6, '#5a4034'); box(c, s.x + 6, s.y + 24, 30, 24, '#1a1210', '#3a2c28', '#0a0808'); c.fillStyle = '#d99a1a'; c.fillRect(s.x + 4, s.y + s.h - 6, s.w - 8, 2);
    s = ST.terminal; box(c, s.x, s.y + 74, s.w, 46, '#3a2e2a', '#6a544a', '#140e0c'); rivets(c, s.x, s.y + 74, s.w, 46); for (let x = s.x + 6; x < s.x + s.w - 6; x += 20) { c.fillStyle = '#1a1210'; c.fillRect(x, s.y + 90, 16, 24); c.fillStyle = '#4a3a34'; c.fillRect(x, s.y + 90, 16, 1); }
    box(c, s.x + 10, s.y + 6, 106, 64, '#2a2a2c', '#5a5a5c', '#0e0e10'); c.fillStyle = '#04100c'; c.fillRect(s.x + 16, s.y + 12, 94, 52); box(c, s.x + 22, s.y + 68, 82, 8, '#1a1a1c', '#44444a', '#08080a');
    s = ST.chamber; box(c, s.x, s.y, s.w, 12, '#2c2220', '#5a4a40', '#0c0808'); box(c, s.x - 4, s.y + 12, 8, 150, '#2a201e', '#4a3a34', '#0c0808'); box(c, s.x + s.w - 4, s.y + 12, 8, 150, '#2a201e', '#4a3a34', '#0c0808'); box(c, s.x - 6, s.y + 162, s.w + 12, 24, '#3a2a26', '#6a5044', '#120a0a'); rivets(c, s.x - 6, s.y + 162, s.w + 12, 24);
    for (let i = 0; i < 7; i++) { c.fillStyle = '#d99a1a'; c.fillRect(s.x + 8 + i * 22, s.y + 176, 10, 3); } for (let x = s.x + 14; x < s.x + s.w - 14; x += 38) vpipe(c, x, 14, s.y + 2, 4, '#5a4034');
    return cv;
  }
  const tankRect = { x: 126, y: 42, w: 150, h: 150 };
  const ui = L.ui = { open: null, tab: { chamber: 'status', terminal: 'market', mkt: 'sell' }, btns: [], fx: [], bub: [], t: 0, msg: '', msgT: 0, mx: -1, my: -1, flash: 0, hover: null };
  L.enter = function (g, msg) { ui.open = null; ui.btns = []; if (msg) L.say(msg); g.state = 'lab'; g.menuSel = 0; if (!BG) BG = buildBG(); };
  L.say = (s, col) => { ui.msg = s; ui.msgT = 220; ui.msgCol = col || AMB; };
  const bubble = () => ui.bub.push({ x: tankRect.x + 8 + Math.random() * (tankRect.w - 16), y: tankRect.y + tankRect.h - 4, v: 0.25 + Math.random() * 0.4, r: Math.random() < 0.3 ? 2 : 1 });
  function btn(ctx, x, y, w, h, label, fn, on, col) {
    on = on !== false; const hov = on && ui.mx >= x && ui.mx < x + w && ui.my >= y && ui.my < y + h; R.panel(ctx, x, y, w, h, hov ? 'sel' : 'btn');
    T(ctx, label, x + w / 2, y + Math.round((h - 7) / 2), on ? (hov ? '#ffe08a' : col || '#e8d8b0') : '#5a4a3e', { align: 'center' }); ui.btns.push({ x, y, w, h, fn, on }); return hov;
  }
  const bar = (ctx, x, y, w, h, f, cols) => { ctx.fillStyle = '#0a0608'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#241618'; ctx.fillRect(x, y, w, h); const n = Math.round(w * Math.max(0, Math.min(1, f))); ctx.fillStyle = cols[1]; ctx.fillRect(x, y, n, h); ctx.fillStyle = cols[2]; ctx.fillRect(x, y, n, 1); };
  const panelRect = id => { const s = ST[id] || { side: 'right' }; return id === 'menu' ? { x: 170, y: 90, w: 140, h: 70 } : s.side === 'right' ? { x: 236, y: 20, w: 240, h: 230 } : { x: 4, y: 20, w: 340, h: 230 }; };
  function equipment(ctx, t, lv) {
    let s = ST.analyzer, cx = s.x + 38;
    for (let i = 0; i < 14; i++) { const y = s.y + 12 + i * 3, a = Math.sin(t * 0.06 + i * 0.55), x1 = Math.round(cx + a * 20), x2 = Math.round(cx - a * 20); ctx.fillStyle = '#1f6a46'; if (i % 2 === 0) ctx.fillRect(Math.min(x1, x2), y, Math.abs(x1 - x2), 1); ctx.fillStyle = '#9cf0c4'; ctx.fillRect(x1, y, 2, 2); ctx.fillStyle = '#3fbf80'; ctx.fillRect(x2, y, 2, 2); }
    for (let i = 0; i < 5; i++) { const m = B.MAT_ORDER[i], lvl = 6 + Math.round(10 * (0.5 + 0.5 * Math.sin(t * 0.03 + i))); ctx.fillStyle = B.MATERIALS[m].col; ctx.globalAlpha = 0.75; ctx.fillRect(s.x + 11 + i * 12, s.y + 96 - lvl, 7, lvl); ctx.globalAlpha = 1; if ((t + i * 13) % 50 < 3) { ctx.fillStyle = '#fff'; ctx.fillRect(s.x + 13 + i * 12, s.y + 96 - lvl - 3 - ((t >> 1) % 4), 1, 1); } }
    [[8, '#ff3a2a'], [14, '#f5b53a'], [20, '#3fbf80']].forEach(([x, col], i) => { ctx.fillStyle = (t + i * 17) % 90 < 60 ? col : '#2a1a1a'; ctx.fillRect(s.x + x, s.y + 132, 3, 3); });
    s = ST.medical; ctx.fillStyle = '#04120c'; ctx.fillRect(s.x + 6, s.y + 7, s.w - 12, 20); ctx.fillStyle = '#3fbf80'; for (let i = 0; i < s.w - 14; i++) { const ph = (i * 3 - t * 2) % 40, y = ph > 30 && ph < 34 ? -8 : ph >= 34 && ph < 38 ? 5 : 0; ctx.fillRect(s.x + 7 + i, s.y + 17 + y, 1, 1); }
    ctx.fillStyle = '#7a1018'; const drip = (t >> 3) % 9; ctx.fillRect(s.x + 9, s.y + 78, 8, 22); ctx.fillStyle = '#c02830'; ctx.fillRect(s.x + 11, s.y + 82 + (drip > 6 ? drip - 6 : 0), 1, 2);
    s = ST.lab; const pf = 0.5 + 0.5 * Math.sin(t * 0.04); ctx.fillStyle = '#e8d8b0'; ctx.fillRect(s.x + 10, s.y + 28, 22, 16); ctx.fillStyle = '#120a08'; const ang = -0.9 + 1.8 * pf; for (let r = 0; r < 8; r++) ctx.fillRect(Math.round(s.x + 21 + Math.cos(ang - 1.57) * r * 1.2), Math.round(s.y + 42 + Math.sin(ang - 1.57) * r), 1, 1);
    ctx.fillStyle = '#120804'; ctx.fillRect(s.x + 10, s.y + 58, 18, 14); const fl = 0.6 + 0.4 * Math.sin(t * 0.3 + Math.sin(t * 0.07) * 3); ctx.fillStyle = `rgba(255,${120 + Math.round(60 * fl)},30,${0.5 + 0.4 * fl})`; ctx.fillRect(s.x + 11, s.y + 66 - Math.round(6 * fl), 16, 5 + Math.round(6 * fl));
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i < lv ? '#f5b53a' : '#2a1a14'; ctx.fillRect(s.x + 38 + i * 5, s.y + 60, 3, 6); }
    if (t % 140 < 40) { ctx.fillStyle = 'rgba(200,190,180,0.25)'; const k = (t % 140); ctx.fillRect(s.x + s.w - 11 + Math.round(Math.sin(k / 5) * 2), s.y - 2 - k / 3, 4, 3); }
    s = ST.terminal; for (let i = 0; i < 9; i++) { const w = 20 + ((i * 37 + (t >> 4) * 11) % 60); ctx.fillStyle = i === 8 && (t >> 4) % 2 ? '#9cf0c4' : '#3fbf80'; ctx.fillRect(s.x + 20, s.y + 15 + i * 5, w, 2); }
    ctx.fillStyle = 'rgba(63,191,128,0.07)'; ctx.fillRect(s.x + 16, s.y + 12 + ((t >> 1) % 52), 94, 3);
    if (ui.alerts) { ctx.fillStyle = (t >> 4) % 2 ? '#ff3a2a' : '#7a1c20'; ctx.fillRect(s.x + 8, s.y + 8, 3, 3); }
  }
  function chamber(ctx, g, t, evo) {
    const r = tankRect, d = evo ? null : B.STAGES[L.stage()], glowK = 0.5 + 0.5 * Math.sin(t * 0.02) + (ui.flash > 0 ? ui.flash / 20 : 0) + (evo ? Math.sin(evo.t / evo.dur * Math.PI) * 1.4 : 0);
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    const bands = ['#07211a', '#0a2c22', '#0d3a2a', '#114632', '#16553b', '#1c6644']; bands.forEach((b, i) => { ctx.fillStyle = b; ctx.fillRect(r.x, r.y + Math.round(r.h * i / 6), r.w, Math.ceil(r.h / 6)); });
    ctx.fillStyle = `rgba(156,240,196,${0.05 + 0.07 * Math.min(2, glowK)})`; ctx.fillRect(r.x, r.y, r.w, r.h);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(r.x, r.y + 20 + i * 24 + ((t >> 3) % 2), r.w, 1); }
    ctx.fillStyle = 'rgba(8,4,6,0.45)'; ctx.fillRect(r.x + 20, r.y + r.h - 4, r.w - 40, 2);
    if (evo) { const fr = Math.min(12, Math.floor(evo.t / C.evolveTicks)), im = R.img['evolve' + evo.from]; ctx.drawImage(im, fr * 148, 0, 148, 112, 200 - 73, 188 - 106, 148, 112); }
    else { const sh = d.sheets.idle, a = d.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, [cw, ch] = d.cell, [ax, ay] = d.anchor; ctx.drawImage(sh, fi * cw, 0, cw, ch, 200 - ax, 188 - ay, cw, ch); }
    ctx.fillStyle = 'rgba(40,200,120,0.14)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ui.bub.forEach(b => { ctx.fillStyle = 'rgba(190,255,220,0.6)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), b.r, b.r); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), 1, 1); });
    ctx.fillStyle = 'rgba(200,255,230,0.10)'; ctx.fillRect(r.x + 8, r.y + 4, 4, r.h - 12); ctx.fillRect(r.x + 16, r.y + 8, 1, r.h - 20); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(r.x + r.w - 6, r.y, 6, r.h);
    ctx.restore();
    glow(ctx, 200, 118, 86, '63,191,128', Math.min(0.55, 0.14 + 0.1 * glowK));
  }
  L.drawScene = function (ctx, g, evo) {
    const t = g.t; ui.t = t; if (!BG) BG = buildBG(); ctx.drawImage(BG, 0, 0);
    if (Math.random() < (evo ? 0.5 : 0.08) && ui.bub.length < (evo ? 60 : 16)) bubble(); ui.bub = ui.bub.filter(b => (b.y -= b.v * (evo ? 3 : 1)) > tankRect.y + 2);
    if (ui.flash > 0) ui.flash--;
    const lv = L.level(), flick = (t % 400 > 380 && (t >> 1) % 2) ? 0.1 : 1; glow(ctx, 64, 40, 48, '245,181,58', 0.22 * flick); glow(ctx, 380, 40, 48, '245,181,58', 0.22 * (t % 530 > 515 ? 0.1 : 1));
    equipment(ctx, t, lv); chamber(ctx, g, t, evo);
  };
  function header(ctx) {
    const d = L.d(), s = L.stage(), def = B.STAGES[s], hp = L.hp(), inv = L.inv();
    R.panel(ctx, 0, 0, K.W, 15);
    T(ctx, '$' + d.money, 8, 4, AMB); T(ctx, 'STAGE ' + ROMAN[s], 62, 4, TXT);
    T(ctx, 'HP', 132, 4, DIM); bar(ctx, 148, 4, 46, 6, hp, ['', '#9c1c1c', '#e0584a']); T(ctx, Math.round(hp * L.bred(def).stats.hp) + '', 198, 4, hp < 0.35 ? RED : TXT);
    B.MAT_ORDER.forEach((m, i) => { const x = 236 + i * 44; icon(ctx, m, x, 4); T(ctx, String(inv[m] || 0), x + 9, 4, inv[m] ? TXT : GRY); });
    btn(ctx, 464, 1, 14, 13, '=', () => { ui.open = ui.open === 'menu' ? null : 'menu'; B.sound('ui'); });
  }
  function frame(ctx, id, title) {
    const p = panelRect(id); R.panel(ctx, p.x, p.y, p.w, p.h); T(ctx, title, p.x + 10, p.y + 8, AMB);
    btn(ctx, p.x + p.w - 20, p.y + 5, 14, 12, 'X', () => { ui.open = null; B.sound('ui'); }, true, RED); ctx.fillStyle = '#3a2a24'; ctx.fillRect(p.x + 8, p.y + 19, p.w - 16, 1); return p;
  }
  const tabs = (ctx, p, y, list, cur, set) => { const ws = list.map(l => R.textW(l[1]) + 12), tot = ws.reduce((a, b) => a + b, 0), gap = Math.max(1, Math.floor((p.w - 16 - tot) / Math.max(1, list.length - 1))); let x = p.x + 8; list.forEach(([id, lab], i) => { btn(ctx, x, y, ws[i], 13, lab, () => { set(id); B.sound('ui'); }, true, cur === id ? '#ffe08a' : DIM); x += ws[i] + gap; }); };
  const wrap = (ctx, str, x, y, w, c) => { let line = ''; str.split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (R.textW(t) > w && line) { T(ctx, line, x, y, c); y += 10; line = wd; } else line = t; }); if (line) { T(ctx, line, x, y, c); y += 10; } return y; };
  const need = (ctx, x, w, y, lab, have, nd, ok) => { T(ctx, lab, x, y, ok ? GRN : TXT); T(ctx, have + '/' + nd, x + w, y, ok ? GRN : RED, { align: 'right' }); };
  const feed = (g, m, n) => { let got = 0, used = 0; for (let i = 0; i < n && (L.inv()[m] || 0) > 0; i++) { got += L.feed(m); used++; } if (!used) return; got = Math.round(got * 10) / 10; B.sound('loot'); ui.flash = 18; ui.fx.push({ txt: '-' + used + ' ' + B.MATERIALS[m].short + '  +' + got + ' GROWTH', x: 200, y: 120, t: 0 }); L.say('FED ' + used + ' ' + B.MATERIALS[m].short + ': +' + got + ' GROWTH', GRN); for (let i = 0; i < 8; i++) bubble(); };
  function pChamber(ctx, g) {
    const p = frame(ctx, 'chamber', 'CONTAINMENT CHAMBER'), s = L.stage(), d = B.STAGES[s], lab = L.lab(); tabs(ctx, p, p.y + 24, [['status', 'STATUS'], ['feed', 'FEED'], ['evolve', 'EVOLVE']], ui.tab.chamber, id => { ui.tab.chamber = id; });
    let y = p.y + 44; const x = p.x + 10, w = p.w - 20, tab = ui.tab.chamber, ev = L.evoStatus();
    if (tab === 'status') {
      T(ctx, 'STAGE ' + ROMAN[s] + ' - ' + d.title, x, y, TXT); y += 14; const st = L.statLines(d), mx = L.statLines(B.STAGES[6]);
      [['HEALTH', st.health / mx.health, '' + st.health], ['STRENGTH', st.strength / Math.max(1, mx.strength), '' + st.strength], ['ARMOR', st.armor / 12, st.armor + '%'], ['AGILITY', st.agility / mx.agility, st.agility.toFixed(2)]].forEach(([n, f, txt]) => { T(ctx, n, x, y, DIM); bar(ctx, x + 76, y + 1, 90, 5, Math.min(1, f), ['', '#1f6a46', '#9cf0c4']); T(ctx, txt, x + w, y, TXT, { align: 'right' }); y += 14; });
      const gn = ev.final ? 1 : C.evolve[s].growth; T(ctx, 'GROWTH', x, y, DIM); bar(ctx, x + 76, y + 1, 90, 5, ev.final ? 1 : lab.growth / gn, ['', '#2a7a9a', '#9cd8f0']); T(ctx, ev.final ? 'MAX' : Math.floor(lab.growth) + '/' + gn, x + w, y, TXT, { align: 'right' }); y += 18;
      T(ctx, 'ADAPTATIONS', x, y, AMB); y += 12; let any = false; C.adapt.forEach(a => { const l = L.lvl(a.id); if (l) { any = true; T(ctx, a.name, x, y, TXT); T(ctx, 'LV' + l, x + w, y, GRN, { align: 'right' }); y += 10; } }); if (!any) T(ctx, 'NONE YET - SEE THE ANALYZER', x, y, GRY);
      T(ctx, 'FEED IT, THEN EVOLVE.', x, p.y + p.h - 14, GRY);
    } else if (tab === 'feed') {
      T(ctx, 'FEED MATERIALS TO GROW', x, y, DIM); y += 13; B.MAT_ORDER.forEach(m => {
        const n = L.inv()[m] || 0, g_ = Math.round(C.growth[m] * L.growthMul() * 10) / 10; icon(ctx, m, x, y + 1); T(ctx, B.MATERIALS[m].short, x + 12, y + 1, n ? TXT : GRY); T(ctx, 'x' + n, x + 78, y + 1, n ? TXT : GRY); T(ctx, '+' + g_, x + 112, y + 1, GRN);
        btn(ctx, x + w - 52, y - 2, 24, 12, '1', () => feed(g, m, 1), n > 0); btn(ctx, x + w - 26, y - 2, 26, 12, 'ALL', () => feed(g, m, 999), n > 0); y += 17; });
      y += 4; T(ctx, 'GROWTH', x, y, DIM); bar(ctx, x + 50, y + 1, 80, 6, ev.final ? 1 : lab.growth / C.evolve[s].growth, ['', '#2a7a9a', '#9cd8f0']); T(ctx, ev.final ? 'MAX' : Math.floor(lab.growth) + '/' + C.evolve[s].growth, x + w, y, TXT, { align: 'right' });
      T(ctx, 'NO HUNGER TIMERS.', x, p.y + p.h - 14, GRY);
    } else {
      if (ev.final) { T(ctx, 'FINAL FORM REACHED.', x, y, AMB); T(ctx, 'NOTHING LIES BEYOND ABERRATION.', x, y + 14, DIM); return; }
      const nx = B.STAGES[ev.next]; T(ctx, 'STAGE ' + ROMAN[s] + ' ' + d.title, x, y, TXT); T(ctx, '>> STAGE ' + ROMAN[ev.next] + ' ' + nx.title, x, y + 11, AMB); y += 28; T(ctx, 'REQUIREMENTS', x, y, DIM); y += 12;
      ev.items.forEach(it => { if (it.lab) { T(ctx, it.label, x, y, it.ok ? GRN : RED); y += 12; return; } need(ctx, x, w, y, it.label, it.have, it.need, it.ok); y += 12; });
      const wn = ev.items.find(i => i.label === 'CHAMPIONSHIP WINS'); if (wn && !wn.ok) T(ctx, 'WIN FIGHTS AT THE TERMINAL.', x, y + 4, GRY);
      btn(ctx, x, p.y + p.h - 36, w, 20, ev.ok ? 'EVOLVE' : 'REQUIREMENTS NOT MET', () => g.beginEvolution(), ev.ok, ev.ok ? '#ffe08a' : DIM);
    }
  }
  function pAnalyzer(ctx) {
    const p = frame(ctx, 'analyzer', 'GENETIC ANALYZER'), x = p.x + 8, w = p.w - 16; T(ctx, 'UNLOCK BY FIGHTING. BUY HERE.', x, p.y + 24, GRY); let y = p.y + 36;
    C.adapt.forEach(a => {
      const s = L.adaptState(a), l = L.lvl(a.id); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y - 2, w + 4, 30);
      T(ctx, a.name, x, y, s.s === 'form' || s.s === 'locked' ? DIM : TXT); for (let i = 0; i < 2; i++) { ctx.fillStyle = i < l ? '#3fbf80' : '#2a1a1a'; ctx.fillRect(x + w - 14 + i * 7, y, 5, 5); }
      if (s.s === 'locked') { const pr = L.lab().prog[a.id] || 0; T(ctx, s.text, x, y + 11, GRY); bar(ctx, x, y + 22, w - 70, 3, pr / a.goal, ['', '#9a6a1a', '#f5b53a']); }
      else if (s.s === 'form' || s.s === 'lab' || s.s === 'max') T(ctx, s.text, x, y + 11, s.s === 'max' ? GRN : GRY);
      else { T(ctx, '+' + Math.round(a.val[l] * 100) + '% ' + a.fx, x, y + 11, GRN); const c = s.cost, mt = Object.keys(c.mats).map(k => c.mats[k] + ' ' + B.MATERIALS[k].short).join(' + '); T(ctx, '$' + c.money + ' + ' + mt, x, y + 21, L.afford(c) ? TXT : RED); btn(ctx, x + w - 36, y + 12, 36, 14, 'BUY', () => { if (L.buyAdapt(a.id)) { B.sound('ok'); L.say(a.name + ' LEVEL ' + L.lvl(a.id) + ' INSTALLED', GRN); } else B.sound('ui'); }, L.afford(c)); }
      y += 31; });
  }
  function pMedical(ctx) {
    const p = frame(ctx, 'medical', 'MEDICAL STATION'), x = p.x + 10, w = p.w - 20, hp = L.hp(), mx = L.bred(B.STAGES[L.stage()]).stats.hp; let y = p.y + 30;
    T(ctx, 'CREATURE HEALTH', x, y, DIM); y += 12; bar(ctx, x, y, w, 8, hp, ['', hp < 0.35 ? '#9c1c1c' : '#2a8a58', hp < 0.35 ? '#e0584a' : '#9cf0c4']); T(ctx, Math.round(hp * mx) + ' / ' + mx, x + w, y + 12, TXT, { align: 'right' }); y += 30;
    T(ctx, 'BASIC RECOVERY - FREE', x, y, AMB); T(ctx, 'RESTORES HEALTH TO ' + Math.round(C.medical.basicFloor * 100) + '%.', x, y + 11, GRY); T(ctx, 'ALWAYS AVAILABLE.', x, y + 21, GRY);
    btn(ctx, x, y + 34, w, 18, hp >= C.medical.basicFloor ? 'ALREADY STABLE' : 'BASIC RECOVERY', () => { if (L.basicHeal()) { B.sound('ok'); L.say('BASIC RECOVERY COMPLETE', GRN); } }, hp < C.medical.basicFloor); y += 66;
    const cc = L.completeCost(); T(ctx, 'COMPLETE RECOVERY - $' + cc, x, y, AMB); T(ctx, 'FULL HEALTH.', x, y + 11, GRY);
    btn(ctx, x, y + 24, w, 18, hp >= 0.999 ? 'AT FULL HEALTH' : 'COMPLETE RECOVERY', () => { if (L.completeHeal()) { B.sound('ok'); L.say('FULLY RECOVERED', GRN); } else B.sound('ui'); }, hp < 0.999 && L.d().money >= cc);
    T(ctx, 'NO PERMANENT INJURIES.', x, p.y + p.h - 14, GRY);
  }
  function pLab(ctx) {
    const p = frame(ctx, 'lab', 'LABORATORY UPGRADES'), x = p.x + 10, w = p.w - 20, lv = L.level(); let y = p.y + 28;
    T(ctx, 'LEVEL ' + lv + ': ' + C.levels[lv].name, x, y, TXT); y += 12; y = wrap(ctx, C.levels[lv].text, x, y, w, GRY) + 8;
    const n = C.levels[lv + 1]; if (!n) { T(ctx, 'FULLY UPGRADED.', x, y, GRN); return; }
    T(ctx, 'NEXT: LEVEL ' + (lv + 1) + ' - ' + n.name, x, y, AMB); y += 12; y = wrap(ctx, n.text, x, y, w, GRY) + 10; T(ctx, 'COST', x, y, DIM); y += 12; const inv = L.inv(), d = L.d();
    need(ctx, x, w, y, 'MONEY', '$' + d.money, '$' + n.cost.money, d.money >= n.cost.money); y += 12; Object.keys(n.cost.mats).forEach(k => { icon(ctx, k, x, y); need(ctx, x + 12, w - 12, y, B.MATERIALS[k].short, inv[k] || 0, n.cost.mats[k], (inv[k] || 0) >= n.cost.mats[k]); y += 12; });
    btn(ctx, x, p.y + p.h - 36, w, 20, 'UPGRADE LABORATORY', () => { if (L.upgradeLab()) { B.sound('bell'); L.say('LABORATORY UPGRADED: ' + C.levels[L.level()].name, GRN); } else B.sound('ui'); }, L.afford(n.cost), '#ffe08a');
  }
  function pTerminal(ctx, g) {
    const p = frame(ctx, 'terminal', 'COMPUTER TERMINAL'); tabs(ctx, p, p.y + 24, [['market', 'MARKET'], ['contracts', 'CONTRACTS'], ['hunt', 'HUNT'], ['champ', 'CHAMPIONSHIP']], ui.tab.terminal, id => { ui.tab.terminal = id; });
    const x = p.x + 10, w = p.w - 20, tab = ui.tab.terminal, d = L.d(); let y = p.y + 46; T(ctx, 'MONEY $' + d.money, x + w - 26, p.y + 8, AMB, { align: 'right' });
    if (tab === 'market') {
      btn(ctx, x, y, 60, 12, 'SELL', () => { ui.tab.mkt = 'sell'; }, true, ui.tab.mkt === 'sell' ? '#ffe08a' : DIM); btn(ctx, x + 62, y, 60, 12, 'BUY', () => { ui.tab.mkt = 'buy'; }, true, ui.tab.mkt === 'buy' ? '#ffe08a' : DIM);
      if (ui.tab.mkt === 'sell') btn(ctx, x + w - 90, y, 90, 12, 'SELL EVERYTHING', () => { const v = L.sellAll(); if (v) { B.sound('loot'); L.say('SOLD EVERYTHING FOR $' + v, GRN); } }, B.MAT_ORDER.some(m => (L.inv()[m] || 0) > 0)); y += 20;
      B.MAT_ORDER.forEach(m => { const n = L.inv()[m] || 0, sell = ui.tab.mkt === 'sell'; icon(ctx, m, x, y + 2); T(ctx, B.MATERIALS[m].name, x + 12, y + 2, TXT); T(ctx, 'HAVE ' + n, x + 152, y + 2, n ? DIM : GRY); T(ctx, '$' + (sell ? B.MATERIALS[m].price : L.buyPrice(m)), x + 212, y + 2, AMB);
        if (sell) { btn(ctx, x + w - 54, y, 24, 13, '1', () => { const v = L.sell(m, 1); if (v) { B.sound('loot'); L.say('SOLD 1 ' + B.MATERIALS[m].short + ' FOR $' + v, GRN); } }, n > 0); btn(ctx, x + w - 28, y, 28, 13, 'ALL', () => { const v = L.sell(m, 9999); if (v) { B.sound('loot'); L.say('SOLD ' + B.MATERIALS[m].short + ' FOR $' + v, GRN); } }, n > 0); }
        else btn(ctx, x + w - 40, y, 40, 13, 'BUY 1', () => { if (L.buy(m)) { B.sound('loot'); L.say('BOUGHT 1 ' + B.MATERIALS[m].short, GRN); } else B.sound('ui'); }, d.money >= L.buyPrice(m)); y += 22; });
      T(ctx, ui.tab.mkt === 'sell' ? 'ALSO USED FOR FEEDING AND EVOLUTION.' : 'BUYING COSTS MORE THAN SELLING.', x, p.y + p.h - 14, GRY);
    } else if (tab === 'contracts') {
      T(ctx, 'ONE ACTIVE CONTRACT AT A TIME.', x, y, GRY); y += 14; const list = L.contractList();
      list.forEach(c => { const st = L.contractState(c); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y - 2, w + 4, 28); T(ctx, c.name, x, y, st === 'done' ? GRY : TXT); T(ctx, c.text + '   $' + c.bonus, x, y + 11, DIM);
        if (st === 'open') btn(ctx, x + w - 56, y + 4, 56, 15, 'ACCEPT', () => { if (L.accept(c.id)) { B.sound('ok'); L.say('CONTRACT ACCEPTED: ' + c.name, GRN); } else { B.sound('ui'); L.say('FINISH YOUR ACTIVE CONTRACT FIRST', RED); } }, !d.contract);
        else if (st === 'active') T(ctx, 'ACTIVE', x + w, y + 8, GRN, { align: 'right' }); else if (st === 'ready') btn(ctx, x + w - 56, y + 4, 56, 15, 'CLAIM', () => { const v = L.claim(c.id); if (v) { B.sound('bell'); L.say('CLAIMED $' + v, AMB); } }, true, '#ffe08a'); else T(ctx, 'DONE', x + w, y + 8, GRY, { align: 'right' }); y += 31; });
      if (!list.length) T(ctx, 'NO CONTRACTS AVAILABLE.', x, y, GRY);
    } else if (tab === 'hunt') {
      const hp = L.hp(); C.sectors.forEach(s => { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y - 2, w + 4, 34); T(ctx, s.name, x, y, s.locked ? GRY : TXT); T(ctx, s.text, x, y + 11, s.locked ? GRY : DIM);
        if (s.locked) T(ctx, 'LOCKED', x + w, y + 9, GRY, { align: 'right' }); else btn(ctx, x + w - 60, y + 8, 60, 16, 'ENTER', () => g.startHunt(), true, '#ffe08a'); y += 40; });
      const ac = L.activeContract(); T(ctx, ac ? 'ACTIVE CONTRACT: ' + ac.name : 'NO ACTIVE CONTRACT', x, y, ac ? GRN : GRY); y += 12; if (hp < 0.5) T(ctx, 'WOUNDED: VISIT THE MEDICAL STATION.', x, y, RED);
    } else {
      L.champEntries().forEach(e => { const ok = L.canEnter(e); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y - 2, w + 4, 36); T(ctx, e.name, x, y, ok ? TXT : GRY); T(ctx, e.text, x, y + 11, GRY);
        if (e.locked) T(ctx, 'LOCKED - STAGE ' + ROMAN[e.minStage] + '+', x, y + 22, GRY); else T(ctx, 'ENTRY $' + e.fee + '  PRIZE $' + L.prize(e) + (d.firstFight === 'won' ? ' (REMATCH)' : ''), x, y + 22, ok ? AMB : GRY);
        if (!e.locked) { if (ok) btn(ctx, x + w - 56, y + 8, 56, 16, 'ENTER', () => g.startFight(e), true, '#ffe08a'); else T(ctx, 'NEED STAGE ' + ROMAN[e.minStage], x + w, y + 9, RED, { align: 'right' }); } else T(ctx, 'LOCKED', x + w, y + 9, GRY, { align: 'right' }); y += 42; });
      T(ctx, 'RECORD  ' + (d.wins || 0) + ' WINS  ' + (d.losses || 0) + ' LOSSES', x, p.y + p.h - 14, DIM);
    }
  }
  function pMenu(ctx, g) {
    const p = frame(ctx, 'menu', 'LABORATORY'); btn(ctx, p.x + 10, p.y + 26, p.w - 20, 14, 'CONTROLS', () => { g.from = 'lab'; g.state = 'controls'; g.sel = 0; }); btn(ctx, p.x + 10, p.y + 44, p.w - 20, 14, 'QUIT TO TITLE', () => g.toTitle());
  }
  L.draw = function (ctx, g) {
    ui.btns = []; L.drawScene(ctx, g, null); header(ctx);
    ui.hover = null; if (!ui.open) Object.keys(ST).forEach(id => { const s = ST[id]; if (ui.mx >= s.x && ui.mx < s.x + s.w && ui.my >= s.y && ui.my < s.y + s.h) ui.hover = id; });
    const hv = ui.hover || (ui.open && ST[ui.open] ? ui.open : null); if (hv) { const s = ST[hv]; ctx.strokeStyle = ui.hover ? AMB : '#a8702a'; ctx.setLineDash([3, 2]); ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); ctx.setLineDash([]); if (ui.hover) { const lw = R.textW(s.label) + 10, lx = Math.max(2, Math.min(K.W - lw - 2, s.x + s.w / 2 - lw / 2)), ly = Math.max(17, s.y - 14); R.panel(ctx, lx, ly, lw, 13); T(ctx, s.label, lx + 5, ly + 3, AMB); } }
    if (!ui.open && L.d().stage === 1 && !L.d().hunts) T(ctx, 'CLICK THE COMPUTER TERMINAL TO ENTER THE FEEDING GROUNDS', 240, 226, AMB, { align: 'center', outline: true });
    ui.alerts = (L.d().claim || []).length > 0;
    const o = ui.open; if (o === 'chamber') pChamber(ctx, g); else if (o === 'analyzer') pAnalyzer(ctx); else if (o === 'medical') pMedical(ctx); else if (o === 'lab') pLab(ctx); else if (o === 'terminal') pTerminal(ctx, g); else if (o === 'menu') pMenu(ctx, g);
    ui.fx = ui.fx.filter(f => { f.t++; T(ctx, f.txt, f.x, f.y - f.t * 0.5, '#9cf0c4', { align: 'center', outline: true }); return f.t < 70; });
    if (ui.msgT > 0) { ui.msgT--; ctx.globalAlpha = Math.min(1, ui.msgT / 30); R.panel(ctx, 100, 250, 280, 16); T(ctx, ui.msg, 240, 255, ui.msgCol || AMB, { align: 'center' }); ctx.globalAlpha = 1; }
  };
  L.drawEvolve = function (ctx, g) {
    const e = g.ev; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); L.drawScene(ctx, g, e); const ph = e.t / e.dur, pulse = Math.sin(ph * Math.PI);
    ctx.fillStyle = `rgba(10,6,8,${0.35 * (1 - pulse)})`; ctx.fillRect(0, 0, K.W, K.H); glow(ctx, 200, 110, 120, '156,240,196', 0.25 + 0.35 * pulse); if (ph > 0.55 && ph < 0.62) { ctx.fillStyle = 'rgba(220,255,235,0.35)'; ctx.fillRect(0, 0, K.W, K.H); }
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, 18); ctx.fillRect(0, 252, K.W, 18);
    T(ctx, 'EVOLUTION', 240, 4, AMB, { font: 'font_big', align: 'center', outline: true }); T(ctx, 'STAGE ' + ROMAN[e.from] + '  >>  STAGE ' + ROMAN[e.to] + '   ' + B.STAGES[e.to].title, 240, 258, TXT, { align: 'center' });
    T(ctx, ph < 0.35 ? 'THE BODY BREAKS DOWN WHAT IT HAS EATEN...' : ph < 0.75 ? 'TISSUE REWRITES ITSELF...' : 'IT STANDS ON NEW LIMBS.', 240, 238, DIM, { align: 'center' }); if (e.skippable) T(ctx, '[CLICK / ENTER / ESC] SKIP', 470, 258, GRY, { align: 'right' });
  };
  L.click = function (g, x, y) {
    ui.mx = x; ui.my = y; for (let i = ui.btns.length - 1; i >= 0; i--) { const b = ui.btns[i]; if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) { if (b.on) b.fn(); else B.sound('ui'); return; } }
    if (ui.open) { const p = panelRect(ui.open); if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return; }
    const id = Object.keys(ST).find(k => { const s = ST[k]; return x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h; }); if (id) { ui.open = id; B.sound('door'); } else ui.open = null;
  };
  L.move = (x, y) => { ui.mx = x; ui.my = y; };
  L.key = function (g, k) { if (k === 'back') { if (ui.open) { ui.open = null; B.sound('ui'); } else { ui.open = 'menu'; B.sound('ui'); } } };
})();
