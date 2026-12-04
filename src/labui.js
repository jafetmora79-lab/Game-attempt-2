/* Laboratory screen: one static pixel-art room (drawn once into a cache) with independently animated equipment and clickable stations.
   Stations open compact panels (chamber, analyzer, medical, generator, terminal). Mouse driven; Esc closes the open panel. Rules live in lab.js, numbers in data/lab.js. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, L = B.Lab, C = B.LAB;
  const AMB = '#f5b53a', TXT = '#d8d0c0', DIM = '#a8905a', RED = '#ff3a2a', GRN = '#3fbf80', GRY = '#6a5a4a', ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  const ST = {
    analyzer: { x: 8, y: 60, w: 130, h: 116, label: 'GENETIC ANALYZER', side: 'right' }, medical: { x: 140, y: 118, w: 34, h: 58, label: 'MEDICAL STATION', side: 'right' },
    chamber: { x: 174, y: 10, w: 136, h: 180, label: 'CONTAINMENT CHAMBER', side: 'right' }, lab: { x: 324, y: 105, w: 42, h: 78, label: 'LAB UPGRADES', side: 'left' },
    terminal: { x: 368, y: 98, w: 102, h: 86, label: 'COMPUTER TERMINAL', side: 'left' } };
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
  function buildBG() { const cv = document.createElement('canvas'); cv.width = K.W; cv.height = K.H; cv.getContext('2d').drawImage(R.img.labbg, 0, 0); return cv; }   // PixelLab wall + equipment, composed by tools/build_pl_env.py
  const tankRect = { x: 186, y: 72, w: 118, h: 100 }, TCX = 245, TBASE = 172;
  const ui = L.ui = { open: null, tab: { chamber: 'status', terminal: 'market', mkt: 'sell' }, btns: [], fx: [], bub: [], t: 0, msg: '', msgT: 0, mx: -1, my: -1, flash: 0, hover: null, heat: {}, pulse: { heal: 0, feed: 0 }, steam: [] };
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
    let s = ST.analyzer;      // DNA monitor: scan line sweeps the screen
    ctx.fillStyle = 'rgba(190,255,220,0.22)'; ctx.fillRect(82, 92 + ((t >> 1) % 34), 48, 2);
    s = ST.medical; const pk = 0.5 + 0.5 * Math.sin(t * 0.08); ctx.fillStyle = `rgba(255,60,60,${0.08 + 0.2 * pk})`; ctx.fillRect(s.x + 11, s.y + 13, 14, 16); glow(ctx, s.x + 17, s.y + 21, 16, '255,60,60', 0.08 + 0.12 * pk);
    s = ST.lab; for (let i = 0; i < 3; i++) { ctx.fillStyle = i < lv ? '#f5b53a' : '#2a1a14'; ctx.fillRect(s.x + 6 + i * 7, s.y + 56, 4, 4); }
    ctx.fillStyle = (t >> 4) % 2 ? 'rgba(255,60,60,0.35)' : 'rgba(255,60,60,0.12)'; ctx.fillRect(s.x + 30, s.y + 11, 12, 10);
    s = ST.terminal; for (let i = 0; i < 5; i++) { const w = 10 + ((i * 37 + (t >> 4) * 11) % 28); ctx.fillStyle = i === 4 && (t >> 4) % 2 ? '#d8ffe8' : 'rgba(10,90,42,0.8)'; ctx.fillRect(390, 109 + i * 6, w, 2); }
    ctx.fillStyle = 'rgba(200,255,220,0.14)'; ctx.fillRect(386, 106 + ((t >> 1) % 30), 70, 2);
    if (ui.alerts) { ctx.fillStyle = (t >> 4) % 2 ? '#ff3a2a' : '#7a1c20'; ctx.fillRect(s.x + 4, s.y + 4, 4, 4); }
  }
  function chamber(ctx, g, t, evo) {
    const r = tankRect, d = evo ? null : B.STAGES[L.stage()], glowK = 0.5 + 0.5 * Math.sin(t * 0.02) + (ui.flash > 0 ? ui.flash / 20 : 0) + (evo ? Math.sin(evo.t / evo.dur * Math.PI) * 1.4 : 0);
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = `rgba(4,40,24,${0.22 + 0.04 * Math.min(2, glowK)})`; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(8,4,6,0.45)'; ctx.fillRect(r.x + 20, r.y + r.h - 4, r.w - 40, 2);
    if (evo) { const fr = Math.min(12, Math.floor(evo.t / C.evolveTicks)), im = R.img['evolve' + evo.from]; ctx.drawImage(im, fr * 148, 0, 148, 112, TCX - 73, TBASE - 106, 148, 112); }
    else { const sh = d.sheets.idle, a = d.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, [cw, ch] = d.cell, [ax, ay] = d.anchor; ctx.drawImage(sh, fi * cw, 0, cw, ch, TCX - ax, TBASE - ay, cw, ch); }
    ctx.fillStyle = 'rgba(40,200,120,0.14)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ui.bub.forEach(b => { ctx.fillStyle = 'rgba(190,255,220,0.6)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), b.r, b.r); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(b.x + Math.sin(b.y * 0.15) * 2), Math.round(b.y), 1, 1); });
    ctx.fillStyle = 'rgba(200,255,230,0.10)'; ctx.fillRect(r.x + 8, r.y + 4, 4, r.h - 12); ctx.fillRect(r.x + 16, r.y + 8, 1, r.h - 20); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(r.x + r.w - 6, r.y, 6, r.h);
    ctx.restore();
    glow(ctx, TCX, 122, 80, '63,191,128', Math.min(0.55, 0.14 + 0.1 * glowK));
  }
  // per-station reactions. heat[id] eases 0..1 while the pointer is over (or the panel is open at) the station; everything is drawn as small pixel marks, never a full-screen layer
  function reacts(ctx, t, evo) {
    const H = id => ui.heat[id] || 0, A = (v, k) => Math.max(0, Math.min(1, v)) * (k || 1), pf = ui.pulse.feed > 0 ? ui.pulse.feed / 90 : 0, ph = ui.pulse.heal > 0 ? Math.min(1, ui.pulse.heal / 40) : 0;
    ui.pulse.feed = Math.max(0, ui.pulse.feed - 1); ui.pulse.heal = Math.max(0, ui.pulse.heal - 1);
    // GENETIC ANALYZER: DNA strands scroll on the monitor, status lights blink faster when hot
    let s = ST.analyzer, h = H('analyzer'), cx = 106;
    ctx.fillStyle = `rgba(160,255,200,${0.05 + 0.1 * h})`; ctx.fillRect(84, 94, 44, 30);
    for (let y = 96; y < 122; y += 2) { const a = Math.sin(y * 0.32 + t * (0.05 + 0.08 * h)) * 9, al = 0.35 + 0.5 * h; ctx.fillStyle = `rgba(120,255,190,${al})`; ctx.fillRect(Math.round(cx + a), y, 2, 1); ctx.fillStyle = `rgba(90,200,255,${al})`; ctx.fillRect(Math.round(cx - a), y, 2, 1); if ((y >> 1) % 3 === 0) { ctx.fillStyle = `rgba(200,255,230,${0.18 + 0.3 * h})`; ctx.fillRect(Math.round(cx - Math.abs(a)), y, Math.round(Math.abs(a) * 2), 1); } }
    for (let i = 0; i < 4; i++) { const on = ((t >> (h > 0.3 ? 3 : 5)) + i * 3) % 7 < 3; ctx.fillStyle = on ? (i % 2 ? '#7affb0' : '#f5b53a') : '#241a14'; ctx.fillRect(s.x + 14 + i * 7, s.y + 6, 3, 3); }
    if (h > 0.05) glow(ctx, cx, 108, 40, '120,255,190', 0.16 * h);
    // MEDICAL STATION: cross pulse and a heartbeat trace that jumps on healing
    s = ST.medical; h = H('medical'); const hb = ph ? 28 : 56, beat = (t % hb) / hb;
    ctx.fillStyle = 'rgba(8,16,12,0.85)'; ctx.fillRect(s.x + 5, s.y + 36, 24, 12);
    for (let i = 0; i < 24; i++) { const u = ((t * 0.9 + i) % 40) / 40; let v = 0; if (u > 0.55 && u < 0.62) v = -2; else if (u >= 0.62 && u < 0.68) v = 5; else if (u >= 0.68 && u < 0.74) v = -3; else if (u > 0.82 && u < 0.9) v = -1; ctx.fillStyle = ph ? '#9cf0c4' : `rgba(255,${90 + 100 * h | 0},${90 + 80 * h | 0},${0.55 + 0.4 * h})`; ctx.fillRect(s.x + 5 + (23 - i), s.y + 42 + v, 1, 1); }
    const bp = beat < 0.12 ? 1 - beat / 0.12 : 0; glow(ctx, s.x + 17, s.y + 21, 20, ph ? '90,255,160' : '255,60,60', 0.1 * bp + 0.18 * h + 0.25 * ph);
    if (ph) for (let i = 0; i < 3; i++) { const y = s.y + 20 - ((t * 0.6 + i * 9) % 22); ctx.fillStyle = `rgba(160,255,190,${0.8 * ph})`; ctx.fillRect(s.x + 8 + i * 9, Math.round(y), 1, 3); ctx.fillRect(s.x + 7 + i * 9, Math.round(y) + 1, 3, 1); }
    // CONTAINMENT CHAMBER: glass rim glow, side tubes pulse, extra bubbles; stronger while feeding or evolving
    h = Math.max(H('chamber'), pf, evo ? 1 : 0); const r = tankRect;
    if (h > 0.02) { ctx.fillStyle = `rgba(120,255,200,${0.1 + 0.3 * h})`; ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, 1); ctx.fillRect(r.x - 1, r.y + r.h, r.w + 2, 1); ctx.fillRect(r.x - 1, r.y, 1, r.h); ctx.fillRect(r.x + r.w, r.y, 1, r.h); glow(ctx, TCX, 122, 90, '90,255,180', 0.12 * h); }
    for (const tx of [r.x - 8, r.x + r.w + 7]) for (let y = r.y + 4; y < r.y + r.h - 2; y += 6) { const k = (Math.sin((y - t * (0.9 + 2 * h)) * 0.12) + 1) / 2; ctx.fillStyle = `rgba(90,255,170,${0.1 + 0.55 * k * (0.35 + 0.65 * h)})`; ctx.fillRect(tx, y, 2, 4); }
    if (Math.random() < 0.18 * H('chamber') + 0.3 * pf && ui.bub.length < 30) bubble();
    if (pf > 0.05) for (let i = 0; i < 4; i++) { const a = t * 0.1 + i * 1.6; ctx.fillStyle = `rgba(200,255,225,${pf})`; ctx.fillRect(Math.round(TCX + Math.cos(a) * 40), Math.round(130 - ((t * 0.8 + i * 20) % 70)), 1, 1); }
    // LAB UPGRADES: a piston and gear tick; the level lamps already show progress
    s = ST.lab; h = H('lab'); const px = Math.round(Math.sin(t * (0.05 + 0.1 * h)) * 4); ctx.fillStyle = '#6a5348'; ctx.fillRect(s.x + 10 + px, s.y + 36, 6, 3); ctx.fillStyle = '#241a18'; ctx.fillRect(s.x + 10, s.y + 39, 22, 1);
    const gt = (t >> (h > 0.3 ? 1 : 3)) % 4; ctx.fillStyle = '#8a6a48'; ctx.fillRect(s.x + 28 + (gt === 0 || gt === 2 ? 1 : 0), s.y + 34, 1, 5); ctx.fillRect(s.x + 26, s.y + 36 + (gt === 1 ? 1 : 0), 5, 1);
    if (h > 0.05) glow(ctx, s.x + 21, s.y + 30, 28, '245,181,58', 0.16 * h);
    // TERMINAL: CRT bloom, scanline roll and a blinking cursor
    s = ST.terminal; h = H('terminal'); ctx.fillStyle = `rgba(120,255,170,${0.04 + 0.1 * h + (t % 97 < 3 ? 0.05 : 0)})`; ctx.fillRect(386, 106, 70, 32);
    for (let y = 106; y < 138; y += 3) { ctx.fillStyle = 'rgba(0,20,8,0.18)'; ctx.fillRect(386, y, 70, 1); }
    if ((t >> 4) % 2) { ctx.fillStyle = '#d8ffe8'; ctx.fillRect(390, 134, 4, 2); }
    if (h > 0.05) glow(ctx, 421, 122, 48, '120,255,170', 0.18 * h);
    // steam from the two overhead pipes
    if (t % 14 === 0 && ui.steam.length < 14) ui.steam.push({ x: 150, y: 58, vx: 0.15, a: 1 }, ...(t % 28 === 0 ? [{ x: 336, y: 100, vx: -0.1, a: 1 }] : []));
    ui.steam = ui.steam.filter(p => { p.y -= 0.35; p.x += p.vx + Math.sin(p.y * 0.2) * 0.1; p.a -= 0.014; if (p.a <= 0) return false; ctx.fillStyle = `rgba(210,220,215,${0.28 * p.a})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.a > 0.5 ? 2 : 1, p.a > 0.5 ? 2 : 1); return true; });
  }
  L.drawScene = function (ctx, g, evo) {
    const t = g.t; ui.t = t; if (!BG) BG = buildBG(); ctx.drawImage(BG, 0, 0);
    if (Math.random() < (evo ? 0.5 : 0.08) && ui.bub.length < (evo ? 60 : 16)) bubble(); ui.bub = ui.bub.filter(b => (b.y -= b.v * (evo ? 3 : 1)) > tankRect.y + 2);
    if (ui.flash > 0) ui.flash--;
    const lv = L.level(), flick = (t % 400 > 380 && (t >> 1) % 2) ? 0.1 : 1; glow(ctx, 64, 40, 48, '245,181,58', 0.22 * flick); glow(ctx, 380, 40, 48, '245,181,58', 0.22 * (t % 530 > 515 ? 0.1 : 1));
    equipment(ctx, t, lv); chamber(ctx, g, t, evo); reacts(ctx, t, evo);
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
  const feed = (g, m, n) => { let got = 0, used = 0; for (let i = 0; i < n && (L.inv()[m] || 0) > 0; i++) { got += L.feed(m); used++; } if (!used) return; got = Math.round(got * 10) / 10; B.sound('loot'); ui.flash = 18; ui.pulse.feed = 90; ui.fx.push({ txt: '-' + used + ' ' + B.MATERIALS[m].short + '  +' + got + ' GROWTH', x: 200, y: 120, t: 0 }); L.say('FED ' + used + ' ' + B.MATERIALS[m].short + ': +' + got + ' GROWTH', GRN); for (let i = 0; i < 8; i++) bubble(); };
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
    btn(ctx, x, y + 34, w, 18, hp >= C.medical.basicFloor ? 'ALREADY STABLE' : 'BASIC RECOVERY', () => { if (L.basicHeal()) { ui.pulse.heal = 70; B.sound('ok'); L.say('BASIC RECOVERY COMPLETE', GRN); } }, hp < C.medical.basicFloor); y += 66;
    const cc = L.completeCost(); T(ctx, 'COMPLETE RECOVERY - $' + cc, x, y, AMB); T(ctx, 'FULL HEALTH.', x, y + 11, GRY);
    btn(ctx, x, y + 24, w, 18, hp >= 0.999 ? 'AT FULL HEALTH' : 'COMPLETE RECOVERY', () => { if (L.completeHeal()) { ui.pulse.heal = 110; B.sound('ok'); L.say('FULLY RECOVERED', GRN); } else B.sound('ui'); }, hp < 0.999 && L.d().money >= cc);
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
      B.MAT_ORDER.forEach(m => { const n = L.inv()[m] || 0, sell = ui.tab.mkt === 'sell'; icon(ctx, m, x, y + 2); T(ctx, R.textW(B.MATERIALS[m].name) > 136 ? B.MATERIALS[m].short : B.MATERIALS[m].name, x + 12, y + 2, TXT); T(ctx, 'HAVE ' + n, x + 152, y + 2, n ? DIM : GRY); T(ctx, '$' + (sell ? B.MATERIALS[m].price : L.buyPrice(m)), x + 212, y + 2, AMB);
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
    Object.keys(ST).forEach(id => { const tgt = id === ui.hover || id === ui.open ? 1 : 0; ui.heat[id] = (ui.heat[id] || 0) + (tgt - (ui.heat[id] || 0)) * 0.15; });
    if (ui.hover) { const s = ST[ui.hover], lw = R.textW(s.label) + 10, lx = Math.max(2, Math.min(K.W - lw - 2, s.x + s.w / 2 - lw / 2)), ly = Math.max(17, s.y - 14); R.panel(ctx, lx, ly, lw, 13); T(ctx, s.label, lx + 5, ly + 3, AMB); }
    if (!ui.open && L.d().stage === 1 && !L.d().hunts) T(ctx, 'CLICK THE COMPUTER TERMINAL TO ENTER THE FEEDING GROUNDS', 240, 226, AMB, { align: 'center', outline: true });
    ui.alerts = (L.d().claim || []).length > 0;
    const o = ui.open; if (o === 'chamber') pChamber(ctx, g); else if (o === 'analyzer') pAnalyzer(ctx); else if (o === 'medical') pMedical(ctx); else if (o === 'lab') pLab(ctx); else if (o === 'terminal') pTerminal(ctx, g); else if (o === 'menu') pMenu(ctx, g);
    ui.fx = ui.fx.filter(f => { f.t++; T(ctx, f.txt, f.x, f.y - f.t * 0.5, '#9cf0c4', { align: 'center', outline: true }); return f.t < 70; });
    if (ui.msgT > 0) { ui.msgT--; ctx.globalAlpha = Math.min(1, ui.msgT / 30); R.panel(ctx, 100, 250, 280, 16); T(ctx, ui.msg, 240, 255, ui.msgCol || AMB, { align: 'center' }); ctx.globalAlpha = 1; }
  };
  L.drawEvolve = function (ctx, g) {
    const e = g.ev; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); L.drawScene(ctx, g, e); const ph = e.t / e.dur, pulse = Math.sin(ph * Math.PI);
    ctx.fillStyle = `rgba(10,6,8,${0.35 * (1 - pulse)})`; ctx.fillRect(0, 0, K.W, K.H); glow(ctx, TCX, 120, 120, '156,240,196', 0.25 + 0.35 * pulse); if (ph > 0.55 && ph < 0.62) { ctx.fillStyle = 'rgba(220,255,235,0.35)'; ctx.fillRect(0, 0, K.W, K.H); }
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
