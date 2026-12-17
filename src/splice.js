/* THE MUTATION CHAMBER: buying a genetic upgrade is a gene splice. A full-screen chamber and a timing bar. Level 1 of a stat takes one hit, level 2 two, level 3 three in a row, each zone narrower and quicker.
   perfect (every hit in the gold): half the money comes back. good: installed. any miss: installed but UNSTABLE (-30% effect) until it is fixed at the analyzer.
   Rules live in lab.js (spliceCommit / stabilize), numbers in data/lab.js (C.splice). Art: assets/mutation/ (sliced from the generated sheet). */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, U = B.UI, L = B.Lab, C = B.LAB, S = {};
  B.Splice = S;
  const BG = 'assets/mutation/bg.png', SHEET = 'assets/mutation/sheet.png';
  const M = { pod0: [0, 0, 46, 95], pod1: [47, 0, 45, 94], pod2: [93, 0, 46, 94], pod3: [140, 0, 45, 94], inj0: [186, 0, 77, 54], inj1: [264, 0, 65, 71], inj2: [330, 0, 73, 80], ico_claw: [0, 96, 41, 42], ico_shield: [42, 96, 41, 42], ico_eye: [84, 96, 41, 42], ico_flesh: [126, 96, 42, 42], ico_spore: [169, 96, 41, 42], ico_flame: [211, 96, 41, 42], slot0: [253, 96, 41, 42], slot1: [295, 96, 41, 42], slot2: [337, 96, 42, 42], bar: [0, 139, 252, 36], needle: [253, 139, 9, 31], sweet: [307, 139, 39, 18], danger: [263, 139, 43, 19] };
  const ICON = { muscle: 'ico_claw', carapace: 'ico_shield', reflex: 'ico_eye', regen: 'ico_flesh', tendril: 'ico_spore', metab: 'ico_flame' };
  const CH = { x: 17, y: 10, w: 218, h: 17 }, BX = 114, BY = 206;      // the channel inside the bar sprite, and where the bar sits on screen
  const T = (ctx, s, x, y, c, o) => R.text(ctx, s, x, y, c, o);
  const GLASS = { x: 176, y: 76, w: 132, h: 102 }, FLOOR = 177;      // the inside of the tank in bg.png (the cylinder's walls and rims stay in front of it)
  /** a soft additive light: the alpha eases to exactly 0 at r, so the square it is painted in never shows */
  const soft = (ctx, x, y, r, rgb, a) => { if (a <= 0.003) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); for (let i = 0; i <= 8; i++) { const k = i / 8; g.addColorStop(k, 'rgba(' + rgb + ',' + (a * Math.pow(1 - k, 2.2)).toFixed(4) + ')'); } ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1); ctx.restore(); };
  const sheet = () => U.lazy(SHEET), bg = () => U.lazy(BG);
  S.preload = () => { sheet(); bg(); };
  const spr = (ctx, n, x, y, w, h) => { const im = sheet(), m = M[n]; if (!im || !m) return false; ctx.drawImage(im, m[0], m[1], m[2], m[3], Math.round(x), Math.round(y), w || m[2], h || m[3]); return true; };
  const tutorial = () => !!(B.Tutorial && B.Tutorial.active(L.d()));
  /** start a splice for adaptation id. cost is only paid when the needle is fired (cancelling is free) */
  S.begin = function (id, fix) {
    const a = C.adapt.find(x => x.id === id), l = L.lvl(id), cfg = C.splice, easy = tutorial() && !fix;
    const step = cfg.ladder[Math.max(0, Math.min(cfg.ladder.length - 1, fix ? l - 1 : l))], need = easy ? 1 : step.hits, zone = easy ? 0.42 : Math.min(0.55, step.zone * (fix ? cfg.fixZoneMul : 1)), c = 0.28 + Math.random() * 0.44;
    L.ui.splice = { fix: !!fix, id, a, l, ph: 'go', t: 0, pt: 0, pos: 0, dir: 1, speed: step.speed, need, hits: [], zone, c, perf: zone * cfg.perfect, laps: 0, grade: null, back: 0, easy, shake: 0, flash: 0, parts: [], hist: [] };
    B.sound('door'); S.preload();
  };
  const leave = sp => { if (sp.ph === 'back' || sp.ph === 'go') return; sp.ph = 'back'; sp.pt = 0; B.sound('door'); };
  const inject = sp => {      // the needle fires: grade the position
    const d = Math.abs(sp.pos - sp.c), g = d <= sp.perf / 2 ? 'perfect' : d <= sp.zone / 2 ? 'good' : 'miss'; sp.pt = 0;
    if (g !== 'miss') sp.hits.push(g);
    if (g !== 'miss' && sp.hits.length < sp.need) { sp.ph = 'lock'; sp.shake = 3; B.sound(g === 'perfect' ? 'evoSparkle' : 'ok'); return; }      // this hit is locked in, the next one follows
    sp.grade = g === 'miss' ? 'miss' : sp.hits.every(h => h === 'perfect') ? 'perfect' : 'good'; sp.ph = 'fire'; B.sound('evoCrackle');
  };
  const finish = (sp, grade) => {
    const g = grade === 'miss' && sp.easy ? 'good' : grade, r = sp.fix ? L.spliceFix(sp.id, g) : L.spliceCommit(sp.id, g);
    if (!r) { sp.ph = 'done'; sp.pt = 0; sp.res = null; B.sound('ui'); return; }
    sp.grade = g; sp.back = r.back; sp.ph = 'result'; sp.pt = 0; sp.res = r; sp.flash = g === 'perfect' ? 1 : g === 'miss' ? 0.8 : 0.5; sp.shake = g === 'miss' ? 10 : 6;
    B.sound(g === 'perfect' ? 'evoBurst' : g === 'miss' ? 'alarm' : 'ok'); if (g === 'perfect') { B.sound('evoSparkle'); B.sound('evoSparkle'); }
    L.ui.flash = 14; if (B.Tutorial) { /* the first upgrade is registered by the tutorial's own tick */ }
    for (let i = 0; i < 26; i++) { const an = Math.random() * 6.28, v = 0.6 + Math.random() * 1.8; sp.parts.push({ x: 240, y: 120, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 0.6, a: 1, c: g === 'perfect' ? '#ffe08a' : g === 'miss' ? '#ff6a40' : '#7affb0' }); }
  };
  const close = () => { const sp = L.ui.splice; if (sp) leave(sp); };
  S.active = () => !!L.ui.splice;
  /** click anywhere: fire the needle while sweeping, dismiss the result */
  S.hit = function () {
    const sp = L.ui.splice; if (!sp) return;
    if (sp.ph === 'sweep') inject(sp); else if (sp.ph === 'result' && sp.pt > 20) close(); else if (sp.ph === 'done') close();
  };
  S.key = function (k) {
    const sp = L.ui.splice; if (!sp) return;
    if (k === 'ok') { if (sp.ph === 'ready') start(sp); else S.hit(); } else if (k === 'back') { if (sp.ph === 'ready' || sp.ph === 'done' || sp.ph === 'result') close(); }
  };
  const price = sp => sp.fix ? L.stabilizeCost(sp.id) : sp.a.cost[sp.l], can = sp => sp.fix ? L.d().money >= price(sp).money : L.afford(price(sp));
  const start = sp => { if (!can(sp)) { B.sound('ui'); return; } sp.ph = 'arm'; sp.pt = 0; B.sound('buy'); };
  const quick = sp => { if (sp.need > 1 || !can(sp)) { B.sound('ui'); return; } finish(sp, 'good'); };
  const step = sp => {
    sp.t++; sp.pt++;
    if (sp.ph === 'go') { if (sp.pt === 18) L.ui.away = true; if (sp.pt >= 52) { sp.ph = 'ready'; sp.pt = 0; } return; }
    if (sp.ph === 'back') { if (sp.pt === 18) L.ui.away = false; if (sp.pt >= 46) { L.ui.splice = null; L.ui.away = false; } return; }
    if (sp.ph === 'arm' && sp.pt >= 34) { sp.ph = 'sweep'; sp.pt = 0; sp.pos = 0; sp.dir = 1; B.sound('heartbeat'); }
    else if (sp.ph === 'lock') { if (sp.pt >= 30) { const cfg = C.splice; sp.zone *= cfg.tighten; sp.perf = sp.zone * cfg.perfect; sp.speed *= cfg.quicken; sp.c = 0.28 + Math.random() * 0.44; sp.ph = 'sweep'; sp.pt = 0; sp.pos = 0; sp.dir = 1; sp.laps = 0; sp.hist = []; B.sound('heartbeat'); } }
    else if (sp.ph === 'sweep') {
      sp.pos += sp.dir * sp.speed; if (sp.pos >= 1) { sp.pos = 1; sp.dir = -1; sp.laps++; } else if (sp.pos <= 0) { sp.pos = 0; sp.dir = 1; sp.laps++; }
      sp.hist.push(sp.pos); if (sp.hist.length > 9) sp.hist.shift(); if (Math.abs(sp.pos - sp.c) <= sp.zone / 2 ? sp.pt % 8 === 0 : sp.pt % 24 === 0) B.sound('ui'); if (sp.laps >= C.splice.tries * 2) inject(sp);
    } else if (sp.ph === 'fire') { if (sp.pt === 1) sp.shake = 4; if (sp.pt >= 26) finish(sp, sp.grade); }
    else if (sp.ph === 'result' && sp.pt > 260) close();
    if (sp.flash > 0) sp.flash = Math.max(0, sp.flash - 0.03); if (sp.shake > 0) sp.shake = Math.max(0, sp.shake - 0.5);
    sp.parts = sp.parts.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.a -= 0.012; return p.a > 0; });
  };
  const specimen = (ctx, sp) => {
    const def = B.STAGES[L.stage()], sh = def && def.sheets && def.sheets.idle; if (!sh) return;
    const a = def.anims.idle, fi = Math.floor(sp.t / (a.ticks || 4)) % a.frames, cw = def.cell[0], ch = def.cell[1], sc = Math.min(1, 100 / def.anchor[1], 120 / (cw * 0.6)), bx = 242, by = FLOOR + (sp.ph === 'fire' ? Math.round(Math.sin(sp.pt) * 1) : 0);
    ctx.save(); ctx.imageSmoothingEnabled = sc < 1; if (def.nativeFacing === -1) { ctx.translate(bx, 0); ctx.scale(-1, 1); ctx.drawImage(sh, fi * cw, 0, cw, ch, -def.anchor[0] * sc, Math.round(by - def.anchor[1] * sc), cw * sc, ch * sc); }
    else ctx.drawImage(sh, fi * cw, 0, cw, ch, Math.round(bx - def.anchor[0] * sc), Math.round(by - def.anchor[1] * sc), cw * sc, ch * sc);
    ctx.restore();
  };
  const GRADE_FIX = { perfect: ['PERFECT STABILIZE', '#ffe08a'], good: ['GENE STABILIZED', '#7affb0'], miss: ['STILL UNSTABLE', '#ff6a40'] }, GRADE = { perfect: ['PERFECT SPLICE', '#ffe08a'], good: ['GENE INSTALLED', '#7affb0'], miss: ['UNSTABLE MUTATION', '#ff6a40'] };
  S.draw = function (ctx, g, ui) {
    const sp = ui.splice; if (!sp) return; ui.modalAt = ui.btns.length; U.clearTips(); step(sp); if (!ui.splice) return;
    const fade = (k, msg) => { ctx.fillStyle = 'rgba(4,2,4,' + Math.max(0, Math.min(1, k)).toFixed(3) + ')'; ctx.fillRect(0, 0, K.W, K.H); if (msg && k > 0.4) T(ctx, msg, 240, 128, '#bfeed4', { align: 'center' }); };
    if (sp.ph === 'go' && sp.pt < 30) { fade(sp.pt / 18, 'MOVING THE SPECIMEN TO THE SPLICING BAY...'); return; }
    if (sp.ph === 'back' && sp.pt >= 18) { fade(1 - (sp.pt - 18) / 28, 'SPECIMEN RETURNED TO CONTAINMENT'); return; }
    const a = sp.a, t = sp.t, ox = sp.shake > 0.3 ? Math.round((Math.random() - 0.5) * sp.shake) : 0, oy = sp.shake > 0.3 ? Math.round((Math.random() - 0.5) * sp.shake) : 0;
    ctx.save(); ctx.translate(ox, oy); const im = bg();
    if (im) ctx.drawImage(im, 0, 0); else { ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); }
    ctx.fillStyle = 'rgba(4,2,4,0.35)'; ctx.fillRect(0, 0, K.W, K.H);
    // the tank: all light is clipped to the glass and eased to nothing at its walls (no rectangle of light ever shows); the specimen stands on the tank floor with a shadow
    const hot = sp.ph === 'fire' || sp.ph === 'result', gcol = sp.grade === 'perfect' ? '255,224,138' : sp.grade === 'miss' ? '255,106,64' : '122,255,176', kHot = sp.ph === 'fire' ? sp.pt / 26 : 1;
    ctx.save(); ctx.beginPath(); ctx.rect(GLASS.x, GLASS.y, GLASS.w, GLASS.h); ctx.clip();
    soft(ctx, 242, 150, 96, '70,255,170', 0.15 + 0.04 * Math.sin(t * 0.05));
    for (let i = 0; i < 8; i++) { const life = ((t * 0.32 + i * 37) % 100) / 100, bx = GLASS.x + 10 + ((i * 47) % (GLASS.w - 20)) + Math.sin(t * 0.04 + i * 2) * 2, by = GLASS.y + GLASS.h - 2 - life * (GLASS.h - 6); ctx.fillStyle = 'rgba(200,255,230,' + (0.5 * Math.sin(life * Math.PI)).toFixed(2) + ')'; ctx.fillRect(Math.round(bx), Math.round(by), 1 + (i % 2), 1); ctx.fillRect(Math.round(bx), Math.round(by) + 1 + (i % 2), 1 + (i % 2), 1); }
    ctx.fillStyle = 'rgba(4,10,8,0.4)'; [[0.72, -1], [1, 0], [0.72, 1]].forEach(([k, r]) => ctx.fillRect(Math.round(242 - 24 * k), FLOOR + 1 + r, Math.round(48 * k), 1));
    specimen(ctx, sp);
    if (hot) soft(ctx, 242, 140, 100, gcol, Math.min(1, 0.5 * kHot + 0.5 * sp.flash));
    ctx.restore();
    // the two injectors are the ones painted on the wall: their needles glow, charge, then a bright thread runs through the glass to the specimen
    [[149, 123], [331, 123]].forEach(([tx, ty], n) => {
      const charge = sp.ph === 'arm' ? sp.pt / 34 : sp.ph === 'sweep' || sp.ph === 'lock' ? 1 : sp.ph === 'ready' ? 0.25 : 0;
      if (charge > 0) soft(ctx, tx, ty, 9, hot ? gcol : '150,255,210', 0.5 * charge * (0.8 + 0.2 * Math.sin(t * 0.3 + n)));
      if (sp.ph === 'fire' || (sp.ph === 'result' && sp.pt < 20)) { const k = sp.ph === 'fire' ? Math.min(1, sp.pt / 8) : 1 - sp.pt / 20; soft(ctx, tx, ty, 14, gcol, 0.8 * k); ctx.fillStyle = 'rgba(' + (hot ? gcol : '190,255,225') + ',' + k.toFixed(2) + ')'; const x1 = 242, y1 = 142, len = Math.round(Math.hypot(x1 - tx, y1 - ty)); for (let i = 0; i < len; i += 1) { const u = i / len; ctx.fillRect(Math.round(tx + (x1 - tx) * u), Math.round(ty + (y1 - ty) * u + Math.sin(i * 0.6 + t * 0.7) * 1.5 * u), 1, 1); } }
    });
    // title
    ctx.fillStyle = 'rgba(8,4,6,0.82)'; ctx.fillRect(0, 0, K.W, 20); ctx.fillStyle = '#4a3326'; ctx.fillRect(0, 20, K.W, 1);
    T(ctx, 'GENE SPLICING BAY', 240, 4, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
    // left: the gene
    const lx = 8, ly = 28, lw = 128, lh = 122, cost = price(sp); R.panel(ctx, lx, ly, lw, lh);
    spr(ctx, 'slot1', lx + 8, ly + 8); spr(ctx, ICON[a.id] || 'ico_flesh', lx + 8, ly + 8);
    T(ctx, U.fitText(a.name, lw - 60), lx + 56, ly + 11, U.C.hi || '#ffe08a'); T(ctx, sp.fix ? 'LEVEL ' + sp.l + ' UNSTABLE' : 'LEVEL ' + sp.l + ' > ' + (sp.l + 1), lx + 56, ly + 23, sp.fix ? '#ff6a40' : U.C.dim); U.pips(ctx, lx + 56, ly + 37, sp.ph === 'result' && !sp.fix ? sp.l + 1 : sp.l, a.val.length, U.C.grn);
    U.wrapLines(sp.fix ? 'Restores +' + Math.round(a.val[sp.l - 1] * 100) + '% ' + a.fx.toLowerCase() + ' (now ' + Math.round(a.val[sp.l - 1] * 70) + '%).' : '+' + Math.round(a.val[sp.l] * 100) + '% ' + a.fx.toLowerCase(), lw - 14).slice(0, 2).forEach((ln, i) => T(ctx, ln, lx + 7, ly + 56 + i * 10, U.C.grn));
    if (sp.fix) T(ctx, 'Combat traits stay on.', lx + 7, ly + 78, U.C.dim); else if (a.combatTip) T(ctx, U.fitText(a.combatTip, lw - 14), lx + 7, ly + 78, sp.l + 1 >= 2 ? U.C.grn : U.C.dim);
    if (sp.fix) T(ctx, 'FEE PER ATTEMPT', lx + 7, ly + 88, U.C.dim);
    { let tx = lx + 7; const cy = ly + 98; ctx.drawImage(U.icon('money'), tx, cy - 2); tx += 12; T(ctx, '$' + cost.money, tx, cy, L.d().money >= cost.money ? U.C.txt : U.C.red); tx += R.textW('$' + cost.money) + 6;
      Object.keys(cost.mats || {}).forEach(m => { ctx.drawImage(U.icon(m), tx, cy - 2); tx += 12; T(ctx, String(cost.mats[m]), tx, cy, (L.inv()[m] || 0) >= cost.mats[m] ? U.C.txt : U.C.red); tx += R.textW(String(cost.mats[m])) + 5; }); }
    // right: helix pod and the three outcomes
    const rx = 344, rw = 128; R.panel(ctx, rx, ly, rw, lh);
    const pod = sp.ph === 'result' ? (sp.grade === 'perfect' ? 'pod3' : sp.grade === 'miss' ? 'pod2' : 'pod1') : sp.ph === 'sweep' || sp.ph === 'lock' || sp.ph === 'arm' || sp.ph === 'fire' ? 'pod1' : 'pod0'; spr(ctx, pod, rx + 8, ly + 12);
    (sp.fix ? [['PERFECT', '#ffe08a', 'HALF BACK'], ['GOOD', '#7affb0', 'STABLE'], ['MISS', '#ff6a40', 'TRY AGAIN']] : [['PERFECT', '#ffe08a', 'HALF BACK'], ['GOOD', '#7affb0', 'INSTALLED'], ['MISS', '#ff6a40', 'UNSTABLE']]).forEach((o, i) => { T(ctx, o[0], rx + 60, ly + 18 + i * 28, o[1]); T(ctx, o[2], rx + 60, ly + 28 + i * 28, U.C.dim); });
    // the timing bar
    spr(ctx, 'bar', BX, BY);
    const chx = BX + CH.x, chy = BY + CH.y;
    {
      const zx = Math.round(chx + (sp.c - sp.zone / 2) * CH.w), zw = Math.round(sp.zone * CH.w);
      { const im = sheet(), m = M.danger; if (im) for (let off = 0, tw = m[2] - 6; off < CH.w; off += tw) { const cw = Math.min(tw, CH.w - off); ctx.drawImage(im, m[0] + 3, m[1], cw, m[3], chx + off, chy, cw, CH.h); } }      // red tiled (not stretched) across the whole channel, no black gaps
      spr(ctx, 'sweet', zx, chy, zw, CH.h);
      ctx.fillStyle = '#ffe08a'; const pw = Math.max(2, Math.round(sp.perf * CH.w)); ctx.fillRect(Math.round(chx + sp.c * CH.w - pw / 2), chy + 1, pw, CH.h - 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(chx + sp.c * CH.w - pw / 2), chy + 1, pw, 2);
      if (sp.ph === 'sweep') {       // an afterimage trail shows which way the needle is going; the zone lights up while the needle is inside it
        sp.hist.forEach((hp, i) => { ctx.fillStyle = 'rgba(255,240,200,' + (0.05 + 0.05 * i).toFixed(2) + ')'; ctx.fillRect(Math.round(chx + hp * CH.w), chy + 2, 1, CH.h - 4); });
        if (Math.abs(sp.pos - sp.c) <= sp.zone / 2) { ctx.fillStyle = 'rgba(255,240,170,' + (0.16 + 0.1 * Math.sin(t * 0.5)).toFixed(2) + ')'; ctx.fillRect(zx, chy, zw, CH.h); }
      }
      const nx = Math.round(chx + (sp.ph === 'ready' || sp.ph === 'arm' ? 0 : sp.pos) * CH.w); spr(ctx, 'needle', nx - 4, chy - 8);
    }
    // one clear line in a dark strip above the bar: what to do now
    const passN = Math.min(C.splice.tries, Math.floor(sp.laps / 2) + 1), where = sp.pos < sp.c ? 'LEFT OF THE ZONE' : 'RIGHT OF THE ZONE';
    const hitN = 'HIT ' + Math.min(sp.need, sp.hits.length + 1) + ' OF ' + sp.need;
    const say = sp.ph === 'ready' ? (sp.need > 1 ? 'LAND ' + sp.need + ' HITS IN A ROW, EACH TIGHTER AND FASTER. ONE MISS FAILS. ALL GOLD IS PERFECT.' : (sp.fix ? 'RE-SPLICE TO STABILIZE. ' : '') + 'PRESS BEGIN, THEN PRESS INJECT WHEN THE NEEDLE IS IN THE GREEN. GOLD IS PERFECT.') : sp.ph === 'lock' ? 'LOCKED IN. ' + hitN + ' IS NEXT...' : sp.ph === 'arm' ? 'ARMING THE INJECTORS...' : sp.ph === 'sweep' ? (sp.need > 1 ? hitN + ': INJECT IN THE GREEN  (SWEEP ' : 'PRESS INJECT WHEN THE NEEDLE IS IN THE GREEN  (SWEEP ') + passN + ' OF ' + C.splice.tries + ')' : sp.ph === 'fire' ? '' : sp.ph === 'done' ? 'The upgrade could not be installed.' : sp.fix ? (sp.grade === 'perfect' ? 'Perfect: $' + sp.back + ' of the fee returned. Full effect restored.' : sp.grade === 'miss' ? 'Missed (' + where + '). Fee spent, still unstable: try again at the analyzer.' : 'Full effect restored.') : sp.grade === 'perfect' ? 'Clean splice: $' + sp.back + ' returned.' : sp.grade === 'miss' ? 'Missed (' + where + '). Installed but UNSTABLE: bonus -30%. Fix it at the analyzer.' : 'Permanent. It will shape the next evolution.';
    const gr = (sp.fix ? GRADE_FIX : GRADE)[sp.grade];
    if (say || (gr && (sp.ph === 'result'))) {      // one dark label above the bar (never loose text on the artwork); after the shot it carries the result title too
      const easyNote = sp.ph === 'ready' && sp.easy, res = sp.ph === 'result' && gr, w = Math.min(448, Math.max(res ? R.textW(gr[0]) * 1.6 : 0, R.textW(say)) + 26), h = res ? 31 : easyNote ? 22 : 13, x0 = Math.round(240 - w / 2), y0 = 203 - h;
      ctx.fillStyle = 'rgba(10,5,6,0.88)'; ctx.fillRect(x0, y0, w, h); ctx.fillStyle = '#4a3326'; ctx.fillRect(x0, y0, w, 1); ctx.fillRect(x0, y0 + h - 1, w, 1); ctx.fillStyle = sp.ph === 'sweep' ? '#8a6a2a' : '#4a3326'; ctx.fillRect(x0, y0, 1, h); ctx.fillRect(x0 + w - 1, y0, 1, h);
      if (res) { ctx.globalAlpha = Math.min(1, sp.pt / 12); T(ctx, gr[0], 240, y0 + 4, gr[1], { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1; T(ctx, say, 240, y0 + 20, '#e8dcc0', { align: 'center', outline: true }); }
      else { T(ctx, say, 240, y0 + 3, sp.ph === 'sweep' ? '#ffe08a' : '#e8dcc0', { align: 'center', outline: true }); if (easyNote) T(ctx, 'FIRST SPLICE: WIDE ZONE. A MISS IS FORGIVEN.', 240, y0 + 12, '#9a8a6a', { align: 'center', shadow: false }); }
    }
    if (sp.need > 1 && (sp.ph === 'sweep' || sp.ph === 'lock' || sp.ph === 'fire')) for (let i = 0, x = 240 - (sp.need * 22 - 4) / 2; i < sp.need; i++, x += 22) {      // one lamp per hit under the bar: green = good, gold = perfect
      const h = sp.hits[i], y = 249; ctx.fillStyle = '#0a0506'; ctx.fillRect(x - 1, y - 1, 20, 8); ctx.fillStyle = h === 'perfect' ? '#ffe08a' : h === 'good' ? '#7affb0' : sp.ph === 'sweep' && i === sp.hits.length && (sp.t >> 3) % 2 ? '#8a6a2a' : '#3a2822'; ctx.fillRect(x, y, 18, 6);
    }
    // prompts and buttons
    ui.modalAt = ui.btns.length;
    if (sp.ph === 'ready') {
      const can = L.afford(cost), why = 'Not enough materials or money.';
      U.btn(ctx, 114, 246, 108, 18, 'BEGIN SPLICE', () => start(sp), { kind: 'primary', on: can, why, id: 'splice' });
      U.btn(ctx, 228, 246, 74, 18, 'QUICK', () => quick(sp), { on: can && sp.need === 1, why: sp.need > 1 ? 'A deeper splice has to be done by hand.' : why, tip: 'Skips the timing: always a plain GOOD splice, no bonus and no risk.', id: 'quick' });
      U.btn(ctx, 308, 246, 58, 18, 'CANCEL', () => { B.sound('ui'); close(); }, { id: 'cancel' });
    } else if (sp.ph === 'sweep' || sp.ph === 'lock') {      // the injector: its own button beside the bar, so nothing has to be clicked over the gauge
      U.btn(ctx, 374, 212, 98, 26, 'INJECT', () => S.hit(), { kind: 'primary', id: 'inject' });
    } else if (sp.ph === 'result' || sp.ph === 'done') {
      U.btn(ctx, 190, 246, 100, 18, 'CONTINUE', () => close(), { kind: 'primary', id: 'splice' });
    }
    sp.parts.forEach(p => { ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, p.a); ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }); ctx.globalAlpha = 1;
    ctx.restore();
    if (sp.ph === 'go') fade(1 - (sp.pt - 30) / 22); else if (sp.ph === 'back') fade(sp.pt / 18);
  };
})();
