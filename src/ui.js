/* UI KIT: the small set of reusable pixel-art interface parts every laboratory / results / hunt screen is built from.
   Everything is drawn on the 480x270 canvas with nearest-neighbour pixels. Icons are authored here as character grids, rasterised once and cached.
   Parts: icons, panelBox (mechanical open), heading, btn (primary / secondary / danger / disabled with reason), bar (animated, ghost preview, ticks),
   tab, req (requirement row), tip (hover tooltip), notice banner, confirm dialog, wrap. Hit rectangles are the drawn rectangles, always. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, U = B.UI = {};
  const C = { amb: '#f5b53a', hi: '#ffe08a', txt: '#ece2c8', dim: '#b09a6a', mute: '#8a7660', red: '#ff6a58', grn: '#78dc98', ink: '#0a0608', steel: '#2a1c1c', plate: '#1a1012' };
  U.C = C;
  // ---------------------------------------------------------------- icons: 10x10 grids. k = outline, a = body, b = shade, h = highlight
  const G = {
    biomass: ['...kkkk...', '..kaaaak..', '.kahhaaak.', '.kahaaaak.', 'kaaaaaaabk', 'kaaaaaabbk', 'kaaaaabbbk', '.kaabbbbk.', '..kkbbkk..', '....kk....'],
    muscle: ['..kkkkkk..', '.kahahahak', 'kahahahabk', 'kahahahabk', 'kahahahabk', 'kahahahabk', 'kahahahabk', 'kabababbbk', '.kkbbbbkk.', '...kkkk...'],
    bone: ['..........', '.kk....kk.', 'kaak..kaak', 'kaaakkkaak', '.kaaaaaabk', '.kaaaaaabk', 'kaaakkkbbk', 'kaak..kbbk', '.kk....kk.', '..........'],
    neural: ['..kkkkkk..', '.kaahaaak.', 'kahaakaaak', 'kaakaaabak', 'kaaaakaabk', 'kakaaabaak', 'kaaakaaabk', '.kabaakabk', '..kkbbbk..', '....kk....'],
    rare: ['..........', '..kkkkkk..', '.khhhaaak.', 'kahhaaaabk', 'kkkkkkkkkk', '.kaaaaabk.', '..kaaabk..', '...kabk...', '....kk....', '..........'],
    scrap: ['...kkkk...', '.k.khak.k.', 'khkkaakkak', '.kaaaaaak.', '.kaakkaak.', '.kaakkabk.', '.kaaaaabk.', 'kakkabkkbk', '.k.kbbk.k.', '...kkkk...'],
    money: ['..kkkkkk..', '.khhhhhhak', 'khaaaaaabk', 'khaakkaabk', 'khaakaaabk', 'khaaakkabk', 'khaaaakabk', 'khaakkaabk', '.kbbbbbbk.', '..kkkkkk..'],
    heart: ['..........', '.kkk..kkk.', 'kahhakaaak', 'kahaaaaabk', 'kaaaaaaabk', '.kaaaaabk.', '..kaaabk..', '...kabk...', '....kk....', '..........'],
    stage: ['....kk....', '...kaak...', '..kahaak..', '.kahaaabk.', 'kahaaaaabk', 'kkkaaabkkk', '..kaaabk..', '..kaaabk..', '..kaaabk..', '..kkkkkk..'],
    carapace: ['kkkkkkkkkk', 'kaaahaaabk', 'kaahaaaabk', 'kaahaaaabk', 'kaaaaaaabk', 'kaaaaaaabk', '.kaaaaabk.', '..kaaabk..', '...kabk...', '....kk....'],
    muscleAd: ['k...kk...k', '.k..ka..k.', '..k.ka.k..', '...kkakk..', 'kkkaaaaakk', 'kkkaaaaakk', '...kkakk..', '..k.ka.k..', '.k..ka..k.', 'k...kk...k'],
    reflex: ['......kkk.', '.....kaak.', '....kaak..', '...kaak...', '..kaaaaak.', '..kkkaak..', '....kaak..', '...kaak...', '...kak....', '...kk.....'],
    tendril: ['..kkkk....', '.kaaaak...', 'kaa..kak..', 'ka....kak.', 'ka.....kak', 'kak...kaak', '.kaakkaak.', '..kaaaak..', '...kkkk...', '..........'],
    regen: ['...kkkk...', '...kaak...', '...kahk...', 'kkkkahkkkk', 'kaaaahaaak', 'kaaaaaaabk', 'kkkkabkkkk', '...kabk...', '...kabk...', '...kkkk...'],
    metab: ['...kkkk...', '...kaak...', '...kaak...', '..kkaakk..', '.kaaaaaak.', 'kaahaaaabk', 'kaaaaaabbk', 'kaaaaabbbk', '.kbbbbbbk.', '..kkkkkk..'],
    lock: ['...kkkk...', '..kaaaak..', '..ka..ak..', '..ka..ak..', '.kkkkkkkk.', '.kaaaaaabk', '.kaaakkabk', '.kaaakkabk', '.kbbbbbbbk', '.kkkkkkkkk'],
    check: ['..........', '.........k', '........ka', '.k.....kak', '.ka...kak.', '..kakkak..', '...kaak...', '....kk....', '..........', '..........'],
    cross: ['..........', '.kk....kk.', '.kak..kak.', '..kakkak..', '...kaak...', '...kaak...', '..kakkak..', '.kak..kak.', '.kk....kk.', '..........'],
    kill: ['k...kk...k', '.k..ka..k.', '..k.ka.k..', '...kkakk..', 'kkkaaaaakk', 'kkkaaaaakk', '...kkakk..', '..k.ka.k..', '.k..ka..k.', 'k...kk...k']
  };
  const PAL = {
    biomass: ['#c8553a', '#8a2a20', '#f09070'], muscle: ['#d4607a', '#8a2a48', '#f0a0b0'], bone: ['#e8dcc0', '#a89878', '#fff8e8'], neural: ['#9a6ad0', '#5a3a90', '#d0b0f0'], rare: ['#f5d060', '#b88a20', '#fff4b0'],
    money: ['#f5b53a', '#a8701a', '#ffe08a'], scrap: ['#9aa4ae', '#59616a', '#d8e0e8'], heart: ['#e04040', '#901c1c', '#ff9090'], stage: ['#f5b53a', '#a8701a', '#ffe08a'],
    carapace: ['#9ab0b8', '#5a7078', '#e0f0f4'], muscleAd: ['#f08a3a', '#a8501a', '#ffc080'], reflex: ['#f5e03a', '#a89a1a', '#fffab0'], tendril: ['#b07ae0', '#6a3aa0', '#e0c0ff'], regen: ['#5fcf8a', '#2a8a58', '#c8ffd8'], metab: ['#4fc8c0', '#2a8a88', '#b8f8f0'],
    lock: ['#8a7660', '#5a4a3a', '#b0a088'], check: ['#78dc98', '#2a8a58', '#c8ffd8'], cross: ['#ff6a58', '#901c1c', '#ffb0a0'], kill: ['#e04040', '#901c1c', '#ff9090']
  };
  const ADAPT_ICON = { carapace: 'carapace', muscle: 'muscleAd', reflex: 'reflex', tendril: 'tendril', regen: 'regen', metab: 'metab' };
  U.adaptIcon = id => ADAPT_ICON[id] || 'metab';
  const cache = {};
  // the generated icon set (assets/ui/icons_kit.png, 32 px cells): used once it has loaded, the hand-drawn 10 px icons above are the fallback
  const KIT = { biomass: 0, muscle: 1, bone: 2, neural: 3, rare: 4, scrap: 5, heart: 6, claws: 7, shield: 8, bolt: 9, spore: 10, flame: 11, coin: 12, lock: 13, check: 14, cross: 15, drone: 16, battery: 17, crate: 18, hull: 19, scanner: 20, arm: 21, coil: 22, mail: 23, warning: 24, skull: 25, star: 26, dna: 27 };
  const KITMAP = { money: 'coin', stage: 'star', carapace: 'shield', muscleAd: 'claws', reflex: 'bolt', tendril: 'spore', regen: 'heart', metab: 'flame', kill: 'skull' };
  U.icon = function (name, grey, size) {
    const kn = KITMAP[name] || name, ki = KIT[kn], sz = size || 12, cell = sz === 16 ? 16 : sz === 12 ? 12 : 32, at = ki !== undefined ? U.lazy('assets/ui/icons_kit' + (cell === 32 ? '' : cell) + '.png') : null;      // 12 and 16 px icons are baked and sharpened offline (tools/ui_kit_slice.py); other sizes scale the 32 px cells
    if (at) { const key = 'k:' + name + sz + (grey ? '!' : ''); if (cache[key]) return cache[key]; const c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d'); g.imageSmoothingEnabled = cell !== sz; g.imageSmoothingQuality = 'high'; g.drawImage(at, (ki % 8) * cell, Math.floor(ki / 8) * cell, cell, cell, 0, 0, sz, sz);
      if (grey) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(30,22,20,0.7)'; g.fillRect(0, 0, sz, sz); } return (cache[key] = c); }
    const key = name + (grey ? '!' : ''); if (cache[key]) return cache[key];
    const rows = G[name], p = PAL[name] || PAL.rare, c = document.createElement('canvas'); c.width = c.height = 10; const g = c.getContext('2d');
    rows.forEach((r, y) => { for (let x = 0; x < 10; x++) { const ch = r[x]; if (ch === '.') continue; g.fillStyle = ch === 'k' ? C.ink : grey ? (ch === 'h' ? '#7a6a5a' : ch === 'b' ? '#3a2e28' : '#56483c') : ch === 'a' ? p[0] : ch === 'b' ? p[1] : p[2]; g.fillRect(x, y, 1, 1); } });
    return (cache[key] = c);
  };
  U.has = n => !!G[n];
  /** icon in a small recessed socket (the "slot" look); s is the socket size (default 14) */
  U.socket = function (ctx, name, x, y, s, grey) {
    s = s || 14; ctx.fillStyle = C.ink; ctx.fillRect(x, y, s, s); ctx.fillStyle = '#2a1c1a'; ctx.fillRect(x + 1, y + 1, s - 2, s - 2); ctx.fillStyle = '#1a1010'; ctx.fillRect(x + 1, y + 1, s - 2, 1); ctx.fillRect(x + 1, y + 1, 1, s - 2);
    { const sz = s >= 18 ? 16 : 12, ic = U.icon(name, grey, sz); ctx.drawImage(ic, x + ((s - ic.width) >> 1), y + ((s - ic.height) >> 1)); }
  };
  // ---------------------------------------------------------------- frame state shared with the screen that is drawing (set by U.begin)
  let S = { btns: [], mx: -1, my: -1 }, tips = [], press = null;
  U.begin = function (ui) { S = ui; tips = []; if (press) press.t++; };
  U.hover = (x, y, w, h) => S.mx >= x && S.mx < x + w && S.my >= y && S.my < y + h;
  /** a tip for screens without the lab's tooltip layer: shown above the pointer once it has rested on the rectangle for `wait` ms, and only while it stays there */
  const DT = { key: null, n: 0 };
  U.delayTip = function (ctx, key, x, y, w, h, text, mx, my, wait) {
    const on = mx >= x && mx < x + w && my >= y && my < y + h; if (!on) { if (DT.key === key) DT.key = null; return; }
    const now = Date.now(); if (DT.key !== key) { DT.key = key; DT.t0 = now; } if (now - DT.t0 < (wait || 1000)) return;
    const maxw = 200, lines = U.wrapLines(text, maxw - 10), tw = Math.min(maxw, Math.max(...lines.map(l => R.textW(l))) + 10), th = lines.length * 10 + 6, tx = Math.min(K.W - tw - 2, Math.max(2, mx - (tw >> 1))), ty = Math.max(2, my - th - 10);
    ctx.fillStyle = C.ink; ctx.fillRect(tx - 1, ty - 1, tw + 2, th + 2); ctx.fillStyle = '#2a1816'; ctx.fillRect(tx, ty, tw, th); ctx.fillStyle = '#6a4a30'; ctx.fillRect(tx, ty, tw, 1);
    lines.forEach((l, j) => R.text(ctx, l, tx + 5, ty + 4 + j * 10, C.txt, { shadow: false }));
  };
  U.clearTips = function () { tips = []; };
  U.tipAt = function (x, y, w, h, text) { if (text) tips.push({ x, y, w, h, text }); };
  U.pressed = (x, y) => press && press.x === x && press.y === y && press.t < 7;
  U.markPress = (x, y) => { press = { x, y, t: 0 }; };
  const T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c || C.txt, o);
  U.text = T;
  /** greedy word wrap; returns the y after the last line */
  U.wrap = function (ctx, str, x, y, w, c, lh) { let line = ''; lh = lh || 10; String(str).split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (R.textW(t) > w && line) { T(ctx, line, x, y, c); y += lh; line = wd; } else line = t; }); if (line) { T(ctx, line, x, y, c); y += lh; } return y; };
  U.wrapLines = function (str, w) { const out = []; let line = ''; String(str).split(' ').forEach(word => { let wd = word; while (R.textW(wd) > w && wd.length > 1) { let n = 1; while (n < wd.length && R.textW(wd.slice(0, n + 1)) <= w) n++; if (line) { out.push(line); line = ''; } out.push(wd.slice(0, n)); wd = wd.slice(n); } const t = line ? line + ' ' + wd : wd; if (R.textW(t) > w && line) { out.push(line); line = wd; } else line = t; }); if (line) out.push(line); return out; };
  U.fitText = (s, w) => { s = String(s); if (R.textW(s) <= w) return s; while (s.length && R.textW(s + '...') > w) s = s.slice(0, -1); return s + '...'; };
  // ---------------------------------------------------------------- panels
  /** industrial plate. open (0..1) shutters the plate open from its centre line */
  U.plate = function (ctx, x, y, w, h, o) { o = o || {}; R.panel(ctx, x, y, w, h, o.kind === 'btn' ? 'btn' : o.kind === 'sel' ? 'sel' : undefined); };
  U.inset = function (ctx, x, y, w, h, tint) { ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h); ctx.fillStyle = tint || '#201414'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillStyle = 'rgba(255,220,160,0.07)'; ctx.fillRect(x + 1, y + h - 2, w - 2, 1); };
  U.heading = function (ctx, s, x, y, w) { T(ctx, s, x, y, C.amb); ctx.fillStyle = '#4a3326'; ctx.fillRect(x, y + 10, w, 1); ctx.fillStyle = 'rgba(245,181,58,0.5)'; ctx.fillRect(x, y + 10, Math.min(w, R.textW(s)), 1); };
  /** main modal plate with a title bar and a close button. returns inner rect. open: 0..1 */
  /** Header plate (generated art): fixed left cap, a seamless tile repeated (never stretched) across the middle, fixed right cap (mirror of the left). 22 px tall; sits inside the panel's 6 px frame. */
  U.titleBar = function (ctx, x, y, w) {
    const L = R.img.tb_l, M = R.img.tb_m, Rr = R.img.tb_r; x = Math.round(x); y = Math.round(y); w = Math.round(w);
    if (!L || !M || !Rr) { ctx.fillStyle = '#2a1618'; ctx.fillRect(x, y, w, 22); return; }
    const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.beginPath(); ctx.rect(x + L.width, y, w - L.width - Rr.width, M.height); ctx.clip();
    for (let tx = x + L.width; tx < x + w - Rr.width; tx += M.width) ctx.drawImage(M, tx, y);
    ctx.restore(); ctx.drawImage(L, x, y); ctx.drawImage(Rr, x + w - Rr.width, y); ctx.imageSmoothingEnabled = sm;
  };
  /** Any-height box in the header plate's style (same caps, rails and tile): top/bottom rows are copied as they are, the flat interior row is repeated, so nothing is distorted. */
  U.plateBox = function (ctx, x, y, w, h) {
    const L = R.img.tb_l, M = R.img.tb_m, Rr = R.img.tb_r; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (!L || !M || !Rr) { U.inset(ctx, x, y, w, h, '#241a10'); return; }
    const T0 = 6, B0 = 5, H = M.height, sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    const band = (im, sx, sw, dx, dw) => { ctx.drawImage(im, sx, 0, sw, T0, dx, y, dw, T0); ctx.drawImage(im, sx, H - B0, sw, B0, dx, y + h - B0, dw, B0); if (h - T0 - B0 > 0) ctx.drawImage(im, sx, 11, sw, 1, dx, y + T0, dw, h - T0 - B0); };
    ctx.save(); ctx.beginPath(); ctx.rect(x + L.width, y, w - L.width - Rr.width, h); ctx.clip();
    for (let tx = x + L.width; tx < x + w - Rr.width; tx += M.width) band(M, 0, M.width, tx, M.width);
    ctx.restore(); band(L, 0, L.width, x, L.width); band(Rr, 0, Rr.width, x + w - Rr.width, Rr.width); ctx.imageSmoothingEnabled = sm;
  };
  /** Close button drawn pixel by pixel (9 x 9, 1 px clear of both rails). (x, y, w, h) is the hit box; the art is centred in it. */
  U.closeGlyph = function (ctx, x, y, w, h, hov, dn) {
    const bx = Math.floor(x + (w - 11) / 2), by = Math.floor(y + (h - 11) / 2) + (dn ? 1 : 0), f = (c, a, b, cw, ch) => { ctx.fillStyle = c; ctx.fillRect(bx + a, by + b, cw, ch); };
    const hi = hov ? '#e0705a' : '#c0523c', body = hov ? '#b83a2e' : '#8e2a24';
    f('#12060a', 0, 0, 11, 11); f(body, 1, 1, 9, 9); f(hi, 1, 1, 9, 1); f(hi, 1, 1, 1, 9); f('#5a1414', 1, 9, 9, 1); f('#5a1414', 9, 1, 1, 9);
    for (let i = 0; i < 7; i++) { f('#f6dcb0', 2 + i, 2 + i, 1, 1); f('#f6dcb0', 8 - i, 2 + i, 1, 1); }
  };
  U.panelBox = function (ctx, x, y, w, h, title, close, open) {
    open = open === undefined ? 1 : open; const mid = y + h / 2, hh = Math.max(4, Math.round(h * Math.min(1, open))), y0 = Math.round(mid - hh / 2);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y0, w, hh); ctx.clip();
    R.panel(ctx, x, y, w, h); U.titleBar(ctx, x + 6, y + 6, w - 12);
    T(ctx, title, close ? x + 22 : x + Math.round((w - R.textW(title)) / 2), y + 13, C.amb, { font: 'font_small' });      // panels without a close button centre their title
    if (close) U.btn(ctx, x + w - 33, y + 7, 15, 19, 'X', close, { kind: 'danger', clip: true, id: 'close' });
    return { x: x + 10, y: y + 28, w: w - 20, h: h - 36, clip: open >= 1 ? null : true, restore: () => ctx.restore(), done: () => ctx.restore() };
  };
  // ---------------------------------------------------------------- compact 3x5 label font: used where the normal font would crowd a button plate or a tab
  const TINY = {'A':'010101111101101','B':'110101110101110','C':'011100100100011','D':'110101101101110','E':'111100110100111','F':'111100110100100','G':'011100101101011','H':'101101111101101','I':'111010010010111','J':'001001001101010','K':'101101110101101','L':'100100100100111','M':'101111111101101','N':'110101101101101','O':'010101101101010','P':'110101110100100','Q':'010101101111011','R':'110101110101101','S':'011100010001110','T':'111010010010010','U':'101101101101111','V':'101101101101010','W':'101101111111101','X':'101101010101101','Y':'101101010010010','Z':'111001010100111','0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110','4':'101101111001001','5':'111100110001110','6':'011100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001110','-':'000000111000000','.':'000000000000010',':':'000010000010000','/':'001001010100100','+':'000010111010000','!':'010010010000010','?':'110001010000010',"'":'010010000000000',',':'000000000010100','(':'001010010010001',')':'100010010010100','*':'101010111010101','%':'101001010100101','#':'101111101111101','<':'001010100010001','>':'100010001010100','=':'000111000111000','$':'011110010011110','&':'010101010101011'};
  U.tinyW = s => { s = String(s).toUpperCase(); return Math.max(0, s.length * 4 - 1); };
  U.tiny = function (ctx, s, x, y, col, shadow) { s = String(s).toUpperCase(); const put = (ox, oy, c) => { ctx.fillStyle = c; for (let i = 0; i < s.length; i++) { const g = TINY[s[i]]; if (!g) continue; for (let k = 0; k < 15; k++) if (g[k] === '1') ctx.fillRect(x + i * 4 + (k % 3) + ox, y + ((k / 3) | 0) + oy, 1, 1); } }; if (shadow !== false) put(1, 1, 'rgba(10,4,6,0.85)'); put(0, 0, col); };
  // a 4x5 face, two pixels shorter than the normal font: the terminal's tab names (and nothing else)
  const SMALL = { A: '0110100111111001' + '1001', C: '0111100010001000' + '0111', D: '1110100110011001' + '1110', E: '1111100011101000' + '1111', G: '0111100010111001' + '0111', H: '1001100111111001' + '1001', I: '1110010001000100' + '1110', K: '1001101011001010' + '1001', L: '1000100010001000' + '1111', M: '1001111111111001' + '1001', N: '1001110110111001' + '1001', O: '0110100110011001' + '0110', P: '1110100111101000' + '1000', R: '1110100111101010' + '1001', S: '0111100001100001' + '1110', T: '1111011001100110' + '0110', X: '1001100101101001' + '1001', '*': '0000101001001010' + '0000', ' ': '' };
  U.smallW = s => Math.max(0, [...String(s)].reduce((a, ch) => a + (ch === ' ' ? 3 : 5), 0) - 1);
  U.small = function (ctx, s, x, y, col) { const put = (ox, oy, c) => { ctx.fillStyle = c; let cx = x; for (const ch of String(s)) { const g = SMALL[ch] || ''; for (let k = 0; k < g.length; k++) if (g[k] === '1') ctx.fillRect(cx + (k % 4) + ox, y + ((k / 4) | 0) + oy, 1, 1); cx += ch === ' ' ? 3 : 5; } }; put(1, 1, 'rgba(10,4,6,0.85)'); put(0, 0, col); };
  /** the name of the thing under the pointer: a small dark tag with a copper rim and a notch pointing down at it */
  U.nameTag = function (ctx, label, cx, y) {
    const w = R.textW(label) + 12, x = Math.round(Math.max(3, Math.min(K.W - w - 3, cx - w / 2))), f = (c, a, b, cw, ch) => { ctx.fillStyle = c; ctx.fillRect(a, b, cw, ch); };
    f('#0e0708', x, y - 1, w, 15); f('#0e0708', x - 1, y, w + 2, 13); f('#c8844a', x, y, w, 13); f('#241612', x + 1, y + 1, w - 2, 11);
    const nx = Math.round(Math.max(x + 5, Math.min(x + w - 6, cx))); for (let i = 0; i < 3; i++) { f('#0e0708', nx - 3 + i, y + 13 + i, 7 - i * 2, 1); if (i < 2) f('#c8844a', nx - 2 + i, y + 13 + i, 5 - i * 2, 1); }
    T(ctx, label, x + 6, y + 3, C.amb, { shadow: false });
  };
  /** a button label: always the normal font when it fits inside the plate's rim; the compact 3x5 face only as a last resort (it is hard to read: M looks like N) */
  U.label = function (ctx, label, x, y, w, h, col, shadow, iw) {
    iw = iw || 0; const tw = R.textW(label);
    if (tw + iw > w - 6 && label !== 'X') { const tx = x + Math.round((w - U.tinyW(label) - iw) / 2) + iw; U.tiny(ctx, label, tx, y + Math.round((h - 5) / 2), col, shadow); return tx; }
    const tx = x + Math.round((w - tw - iw) / 2) + iw; T(ctx, label, tx, y + Math.round((h - 7) / 2), col, { shadow }); return tx;
  };
  /** a lab button comes alive: primary buttons breathe a warm edge, a hovered one lights up and a pressed one dims */
  U.fx = function (ctx, x, y, w, h, pri, hov, dn, on) {
    if (!on) return; const t = Date.now() / 1000, r = Math.min(5, (h - 4) / 2), ix = x + 2, iy = y + 2, iw = w - 4, ih = h - 4;
    const path = () => { ctx.beginPath(); ctx.moveTo(ix + r, iy); ctx.arcTo(ix + iw, iy, ix + iw, iy + ih, r); ctx.arcTo(ix + iw, iy + ih, ix, iy + ih, r); ctx.arcTo(ix, iy + ih, ix, iy, r); ctx.arcTo(ix, iy, ix + iw, iy, r); ctx.closePath(); };
    ctx.save(); path(); ctx.clip();      // everything below stays inside the plate's rounded outline
    if (pri && !dn) { ctx.globalAlpha = 0.14 + 0.14 * (0.5 + 0.5 * Math.sin(t * 2.6)); ctx.strokeStyle = '#ffb848'; ctx.lineWidth = 2; path(); ctx.stroke(); }
    if (hov && !dn) { ctx.globalAlpha = 0.10 + 0.04 * Math.sin(t * 9); ctx.fillStyle = '#ffd890'; ctx.fillRect(ix, iy, iw, ih); const sx = ix + ((t * 40) % (iw + 20)) - 10; ctx.globalAlpha = 0.14; ctx.fillStyle = '#fff0c0'; ctx.fillRect(sx, iy, 2, ih); }
    else if (dn) { ctx.globalAlpha = 0.18; ctx.fillStyle = '#000'; ctx.fillRect(ix, iy, iw, ih); }
    ctx.restore();
  };
  // ---------------------------------------------------------------- buttons
  /** kind: primary (amber on burgundy), secondary, danger. o.on false = disabled; o.why = reason shown on hover; o.icon = icon name */
  U.btn = function (ctx, x, y, w, h, label, fn, o) {
    o = o || {}; const on = o.on !== false, hov = on && U.hover(x, y, w, h), dn = on && U.pressed(x, y), kind = o.kind || 'secondary', oy = dn ? 1 : 0;
    if (label === 'X' && kind === 'danger' && o.id === 'close' && on) { U.closeGlyph(ctx, x, y, w, h, hov, dn);
      S.btns.push({ x, y, w, h, fn: () => { U.markPress(x, y); fn(); }, on, why: o.why, id: o.id }); return hov; }
    if (o.flat) {      // simplified copper-bordered button: ink outline, 1 px lit/shaded copper edge, flat fill. normal / hover / pressed / disabled
      const pr = kind === 'primary', fill = !on ? '#1c1413' : dn ? '#2a1210' : hov ? (pr ? '#6e3322' : '#4a2c22') : (pr ? '#4e2218' : '#33201c'), lit = !on ? '#3a2a26' : dn ? '#5a3220' : hov ? '#f0b46a' : '#c8844a', sh = !on ? '#2a1e1c' : dn ? '#c8844a' : '#6a3a20';
      ctx.fillStyle = '#0e0708'; ctx.fillRect(x, y, w, h); ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.fillStyle = lit; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2); ctx.fillStyle = sh; ctx.fillRect(x + 1, y + h - 2, w - 2, 1); ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
      U.label(ctx, label, x, y + oy, w, h, !on ? C.mute : hov ? '#fff0c0' : C.hi, on); U.fx(ctx, x, y, w, h, pr, hov, dn, on);
      S.btns.push({ x, y, w, h, fn: () => { U.markPress(x, y); fn(); }, on, why: o.why, id: o.id }); if (!on && o.why) U.tipAt(x, y, w, h, o.why); return hov;
    }
    if ((o.art !== undefined ? o.art : h >= 20 && w >= 32 && kind !== 'danger') && R.img.btn_buy) {      // the generated BUY plate: 4 states, 9 px corners kept whole, live text on top
      R.slice(ctx, R.img[!on ? 'btn_buy_dis' : dn ? 'btn_buy_dn' : hov ? 'btn_buy_hov' : 'btn_buy'], x, y, w, h, 9);
      U.label(ctx, label, x, y + oy, w, h, !on ? C.mute : kind === 'primary' || o.art ? '#fff0c0' : hov ? C.hi : C.txt, on); U.fx(ctx, x, y, w, h, kind === 'primary', hov, dn, on);
      S.btns.push({ x, y, w, h, fn: () => { U.markPress(x, y); fn(); }, on, why: o.why, id: o.id }); if (!on && o.why) U.tipAt(x, y, w, h, o.why); return hov;
    }
    const pri = kind === 'primary', skin = !on ? (pri ? 'button_pridis' : 'button_dis') : dn ? (pri ? 'button_pridn' : 'button_dn') : pri ? (hov ? 'button_prihov' : 'button_pri') : hov ? 'button_sel' : 'button';      // the generated button kit: normal, hover, pressed, disabled, in both flavours
    R.panel(ctx, x, y, w, h, skin);
    const col = !on ? C.mute : kind === 'danger' ? (hov ? '#ffb0a0' : C.red) : kind === 'primary' ? C.hi : hov ? C.hi : C.txt;
    const iw = o.icon ? 12 : 0, tx = U.label(ctx, label, x, y + oy, w, h, col, on, iw);
    if (o.icon) ctx.drawImage(U.icon(o.icon, !on), tx - 12, y + oy + Math.round((h - 10) / 2));
    U.fx(ctx, x, y, w, h, pri, hov, dn, on);
    S.btns.push({ x, y, w, h, fn: () => { U.markPress(x, y); fn(); }, on, why: o.why, id: o.id });
    if (!on && o.why) U.tipAt(x, y, w, h, o.why); else if (o.tip) U.tipAt(x, y, w, h, o.tip);
    return hov;
  };
  /** Text-only tab sitting in a slot of a generated bezel. face = [top y, left, right, inset per row]: the plate's own cut-corner shape, so the light follows its curves. Selected = warm lit plate with an amber label, hover = a fainter light. */
  U.slotTab = function (ctx, x, y, w, h, label, cur, fn, id, face) {
    const hov = U.hover(x, y, w, h);
    if (cur || hov) {
      const [top, x0, x1, ins] = face || [y, x, x + w - 1, new Array(h).fill(0)], n = ins.length;
      ins.forEach((d, i) => {      // row by row: brighter low in the plate, like a lamp behind it, with a lit rim following the outline
        const rx = x0 + d, rw = x1 - x0 + 1 - d * 2, k = i / (n - 1);
        ctx.fillStyle = cur ? 'rgba(214,120,36,' + (0.20 + 0.34 * k).toFixed(3) + ')' : 'rgba(255,180,90,' + (0.06 + 0.10 * k).toFixed(3) + ')'; ctx.fillRect(rx, top + i, rw, 1);
        if (!cur) return; ctx.fillStyle = 'rgba(255,196,96,0.55)';
        if (i === 0 || i === n - 1) ctx.fillRect(rx, top + i, rw, 1);
        else { const e = Math.max(1, Math.abs((ins[i - 1] || 0) - d), Math.abs((ins[i + 1] || 0) - d)); ctx.fillRect(rx, top + i, e, 1); ctx.fillRect(rx + rw - e, top + i, e, 1); }
      });
    }
    U.small(ctx, label, x + Math.round((w - U.smallW(label)) / 2), y + Math.round((h - 5) / 2), cur ? '#fff4cc' : hov ? C.txt : C.dim); S.btns.push({ x, y, w, h, fn, on: true, id });
  };
  U.tab = function (ctx, x, y, w, h, label, cur, fn, id) {
    const hov = U.hover(x, y, w, h);
    if (R.img.tab) R.slice(ctx, R.img[cur ? 'tab_on' : hov ? 'tab_hov' : 'tab'], x, y, w, h + 2, 5);
    else if (cur) { R.panel(ctx, x, y, w, h + 2, 'sel'); ctx.fillStyle = C.amb; ctx.fillRect(x + 3, y + h, w - 6, 1); } else { ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h); ctx.fillStyle = hov ? '#3a2620' : '#2a1c1a'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); }
    T(ctx, label, x + Math.round((w - R.textW(label)) / 2), y + Math.round((h - 7) / 2) + 1, cur ? C.hi : hov ? C.txt : C.dim); S.btns.push({ x, y, w, h, fn, on: true, id });
  };
  // ---------------------------------------------------------------- bars
  const anim = {};
  /** fill bar. cols = [dark, mid, light]. ghost = preview fraction drawn lighter beyond frac. key animates the fill smoothly. */
  U.bar = function (ctx, x, y, w, h, frac, cols, o) {
    o = o || {}; frac = Math.max(0, Math.min(1, frac || 0)); const k = o.key || (x + ',' + y); const cur = anim[k] === undefined ? (anim[k] = frac) : (anim[k] += (frac - anim[k]) * 0.25); if (Math.abs(frac - anim[k]) < 0.004) anim[k] = frac;
    if (R.img.bar_frame && o.frame !== false) { R.slice(ctx, R.img.bar_frame, x - 3, y - 3, w + 6, h + 6, 5); ctx.fillStyle = '#1a0e10'; ctx.fillRect(x, y, w, h); } else { ctx.fillStyle = C.ink; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#2a1618'; ctx.fillRect(x, y, w, h); }
    const n = Math.round(w * cur); cols = cols || ['', '#7a2a24', '#e0584a'];
    const rounded = R.img.bar_frame && o.frame !== false && h >= 5; if (rounded) { ctx.save(); ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.lineTo(x + w - 1, y); ctx.lineTo(x + w - 1, y + 1); ctx.lineTo(x + w, y + 1); ctx.lineTo(x + w, y + h - 1); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + w - 1, y + h); ctx.lineTo(x + 1, y + h); ctx.lineTo(x + 1, y + h - 1); ctx.lineTo(x, y + h - 1); ctx.lineTo(x, y + 1); ctx.lineTo(x + 1, y + 1); ctx.closePath(); ctx.clip(); }
    if (o.ghost !== undefined && o.ghost > frac) { const gn = Math.round(w * Math.min(1, o.ghost)); ctx.fillStyle = 'rgba(255,240,180,0.45)'; ctx.fillRect(x + n, y, Math.max(0, gn - n), h); }
    ctx.fillStyle = cols[1]; ctx.fillRect(x, y, n, h); ctx.fillStyle = cols[2]; ctx.fillRect(x, y, n, Math.max(1, h >> 1)); if (h >= 6) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, n, 1); }
    if (rounded) ctx.restore();
    if (o.ticks) { ctx.fillStyle = 'rgba(10,6,8,0.7)'; for (let i = 1; i < o.ticks; i++) ctx.fillRect(x + Math.round(w * i / o.ticks), y, 1, h); }
  };
  U.GREEN = ['', '#2a7a4a', '#7adc9a']; U.RED = ['', '#8a2a24', '#e8584a']; U.BLUE = ['', '#2a6a8a', '#9cd8f0']; U.AMBER = ['', '#9a6a1a', '#f5b53a'];
  // ---------------------------------------------------------------- requirement row: status icon, label, have/need, and when missing an instruction line
  U.req = function (ctx, x, y, w, ok, label, have, need, hint, icon) {
    ctx.drawImage(U.icon(ok ? 'check' : 'cross'), x, y - 1); if (icon) ctx.drawImage(U.icon(icon), x + 13, y - 1);
    const lx = x + (icon ? 26 : 14); T(ctx, label, lx, y, ok ? C.grn : C.txt); if (need !== undefined) T(ctx, have + ' / ' + need, x + w, y, ok ? C.grn : C.red, { align: 'right' });
    if (!ok && hint) { const end = U.wrap(ctx, hint, lx, y + 10, w - (lx - x), C.mute, 9); return end - y + 2; } return 13;
  };
  // ---------------------------------------------------------------- tooltips (drawn last, one at a time)
  U.drawTips = function (ctx) {
    for (let i = tips.length - 1; i >= 0; i--) {
      const t = tips[i]; if (!U.hover(t.x, t.y, t.w, t.h)) continue; const maxw = 168, lines = U.wrapLines(t.text, maxw - 10), w = Math.min(maxw, Math.max(...lines.map(l => R.textW(l))) + 10), h = lines.length * 10 + 6;
      if (S.open && t.y < 21) { const help = U.wrapLines(t.text, 433); ctx.fillStyle = C.ink; ctx.fillRect(2, 1, 448, 19); ctx.fillStyle = '#2a1816'; ctx.fillRect(3, 2, 446, 17); help.slice(0, 2).forEach((line, j) => T(ctx, line, 8, 3 + j * 8, C.txt, { shadow: false })); return; }
      let x = Math.min(K.W - w - 2, Math.max(2, t.x + (t.w >> 1) - (w >> 1))), y = t.y + t.h + 3; if (y + h > K.H - 2) y = t.y - h - 3; y = Math.max(2, Math.min(K.H - h - 2, y));
      ctx.fillStyle = C.ink; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#2a1816'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#6a4a30'; ctx.fillRect(x, y, w, 1);
      lines.forEach((l, j) => T(ctx, l, x + 5, y + 4 + j * 10, j === 0 && lines.length > 1 && /:/.test(l) ? C.hi : C.txt, { shadow: false })); return;
    }
  };
  // ---------------------------------------------------------------- notification banner (queued, slides in, fades)
  const notes = [];
  U.notify = (text, col, icon) => { notes.push({ text, col: col || C.amb, icon, t: 0 }); if (notes.length > 3) notes.shift(); };
  U.hasNote = () => notes.length > 0;
  U.drawNotes = function (ctx) {
    const n = notes[0]; if (!n) return; n.t++; const life = 190, a = n.t < 10 ? n.t / 10 : n.t > life - 25 ? Math.max(0, (life - n.t) / 25) : 1; if (n.t > life) { notes.shift(); return; }
    // a metal plate sized to its text (wrapped when it is long); it rides the bottom edge, or sits just above (below) the tutorial plate so the two never overlap
    let at = U.notePos || { x: K.W / 2, y: null, max: K.W - 16 }; const cr = U.coachRect, beside = !U.notePos && cr && cr.y >= 200 ? K.W - 6 - (cr.x + cr.w + 6) : 0;
    if (beside >= 150) at = { x: K.W - 6 - beside / 2, y: null, max: beside };      // the tutorial plate is on the bottom row: the notice takes the free space beside it
    const maxw = Math.min(at.max || 330, K.W - 16), ix = n.icon ? 14 : 0, tw = R.textW(n.text) + 32 + ix, lines = tw > maxw ? U.wrapLines(n.text, maxw - 32 - ix) : [n.text];
    const w = Math.min(maxw, Math.max(...lines.map(l => R.textW(l))) + 32 + ix), h = 22 + (lines.length - 1) * 10, x = Math.round(at.x - w / 2);
    let y = at.y != null ? at.y : K.H - 3 - h; if (at.y == null && cr && beside < 150) { if (cr.y - h - 2 >= 24) y = cr.y - h - 2; else if (cr.y + cr.h + 2 + h <= K.H) y = cr.y + cr.h + 2; }
    if (y > K.H - 6 - h) y += Math.round((1 - Math.min(1, n.t / 8)) * 12);
    ctx.globalAlpha = a; U.plateBox(ctx, x, y, w, h); if (n.icon) ctx.drawImage(U.icon(n.icon), x + 10, y + 7); lines.forEach((l, i) => T(ctx, l, x + 12 + ix, y + 8 + i * 10, n.col)); ctx.globalAlpha = 1;
  };
  // ---------------------------------------------------------------- confirmation dialog: owner keeps ui.confirm = { text, ok, fn }
  U.confirm = function (ctx, ui) {
    const c = ui.confirm; if (!c) return; ui.btns.length = 0; ctx.fillStyle = 'rgba(6,3,4,0.62)'; ctx.fillRect(0, 0, K.W, K.H);
    if (c.skill) return skill(ctx, ui, c);
    if (c.note) return note(ctx, ui, c);
    const w = 220, lines = U.wrapLines(c.text, w - 24), h = 52 + lines.length * 10, x = (K.W - w) >> 1, y = (K.H - h) >> 1;
    R.panel(ctx, x, y, w, h); T(ctx, c.title || 'CONFIRM', x + w / 2, y + 9, C.amb, { align: 'center' }); lines.forEach((l, i) => T(ctx, l, x + w / 2, y + 24 + i * 10, C.txt, { align: 'center' }));
    U.btn(ctx, x + 14, y + h - 22, 92, 15, c.ok || 'CONFIRM', () => { const f = c.fn; ui.confirm = null; f(); }, { kind: 'primary' }); U.btn(ctx, x + w - 106, y + h - 22, 92, 15, 'CANCEL', () => { ui.confirm = null; B.sound('ui'); });
  };
  /** a new lineage ability (src/abilities.js): what it is, how to use it, and a way to skip the lesson */
  function skill(ctx, ui, c) {
    const w = 300, h = 144, x = (K.W - w) >> 1, y = (K.H - h) >> 1;
    R.panel(ctx, x, y, w, h); T(ctx, c.title, x + w / 2, y + 9, C.amb, { align: 'center' });
    B.Abilities.drawItem(ctx, U, c.item, x + 18, y + 24, w - 36); T(ctx, c.text, x + w / 2, y + h - 36, C.dim, { align: 'center', shadow: false });
    U.btn(ctx, x + 18, y + h - 22, 100, 15, c.ok, () => { ui.confirm = null; c.fn(); }, { kind: 'primary', id: 'ok' });
    U.btn(ctx, x + w - 128, y + h - 22, 110, 15, 'SKIP TUTORIAL', () => { ui.confirm = null; c.skip(); }, { id: 'skip' });
  }
  /** a message to the player themselves (not part of the story): heading, one line, two routes, a closing line and a single button */
  function note(ctx, ui, c) {
    const w = 280, inner = w - 32, routes = c.routes.map(r => [r[0], U.wrapLines(r[1], inner)]), tail = U.wrapLines(c.text, inner);
    const h = 70 + routes.reduce((a, r) => a + 15 + r[1].length * 10, 0) + tail.length * 10, x = (K.W - w) >> 1, y = (K.H - h) >> 1; let cy = y + 10;
    R.panel(ctx, x, y, w, h); T(ctx, c.title, x + w / 2, cy, C.amb, { align: 'center' }); cy += 16; T(ctx, c.intro, x + w / 2, cy, C.txt, { align: 'center' }); cy += 16;
    routes.forEach(([name, lines]) => { T(ctx, name, x + w / 2, cy, C.hi, { align: 'center' }); cy += 11; lines.forEach(l => { T(ctx, l, x + w / 2, cy, C.txt, { align: 'center' }); cy += 10; }); cy += 4; });
    tail.forEach(l => { T(ctx, l, x + w / 2, cy, C.dim, { align: 'center', shadow: false }); cy += 10; });
    U.btn(ctx, x + (w - 92 >> 1), y + h - 22, 92, 15, c.ok, () => { ui.confirm = null; c.fn(); }, { kind: 'primary' });
  }
  // ---------------------------------------------------------------- pips (difficulty / levels)
  U.pips = function (ctx, x, y, n, of, col) { for (let i = 0; i < of; i++) { ctx.fillStyle = C.ink; ctx.fillRect(x + i * 7, y, 6, 6); ctx.fillStyle = i < n ? col || C.amb : '#2e211e'; ctx.fillRect(x + i * 7 + 1, y + 1, 4, 4); } };
  /** a lazily-loaded image (environment previews); returns the Image once ready, else null */
  const lazy = {};
  U.lazy = function (src) { let l = lazy[src]; if (!l) { l = lazy[src] = { img: new Image(), ok: false }; l.img.onload = () => { l.ok = true; }; l.img.src = src + '?v=' + B.VERSION; } return l.ok ? l.img : null; };
})();
