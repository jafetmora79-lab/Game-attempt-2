/* How the specimen lives in its tank: a slow tank idle, a few actions that fit its line (data/tank_anims.js), pacing, and now and then a slam
   at the glass. Every position is worked out from the glass of the active scene and the real width of each animation, so no form leaves its tank. */
(() => {
  const B = window.BTK, T = B.TankPet = {}, CACHE = {};
  const key = d => d && d.dir ? d.dir.replace(/\/$/, '').split('/').pop() : '';
  const meta = d => (B.TANK_ANIMS || {})[key(d)];

  /** tank strips are fetched the first time a form is shown; the plain idle stands in until they are all there */
  function sheets(d) {
    const k = key(d), M = meta(d); if (!M || typeof Image === 'undefined') return null;
    let c = CACHE[k];
    if (!c) {
      c = CACHE[k] = { im: {}, left: Object.keys(M.anims).length };
      Object.keys(M.anims).forEach(a => { const im = new Image(); im.onload = () => {
        let s = im; if (d.bright) { s = document.createElement('canvas'); s.width = im.width; s.height = im.height; const g = s.getContext('2d'); g.filter = `brightness(${d.bright}) saturate(1.12)`; g.drawImage(im, 0, 0); }
        c.im[a] = s; c.left--; }; im.src = d.dir + a + '.png?v=' + (B.VERSION || 1); });
    }
    return c.left ? null : c.im;
  }

  const fresh = k => ({ key: k, x: 0, dir: -1, steps: [], sub: 0, wait: 150, clock: 0, bag: [], imp: [], morsel: null });
  const rnd = (a, b) => a + Math.random() * (b - a);
  /** how it feels right now, read from the save: temperament by lineage, hurt, fresh from a win, close to evolving. Only timing and the choice of actions change; no art is touched.
      rest = multiplier on the pause between actions, walk = pace speed, calm = no slams at the glass, extra = actions added to the shuffle once more */
  function mood() {
    const L = B.Lab, d = B.Save && B.Save.data, m = { rest: 1, walk: 0.65, calm: false, extra: [] }; if (!L || !d) return m;
    try {
      const lin = d.lineage; if (lin === 'nightmare') { m.rest *= 0.6; m.walk = 0.8; m.extra.push('slam', 'pace'); } else if (lin === 'juggernaut') { m.rest *= 1.5; m.walk = 0.5; m.calm = true; } else if (lin === 'devourer') { m.rest *= 0.85; m.extra.push('curious'); }
      if (L.hp() < 0.5) { m.rest *= 1.6; m.walk *= 0.65; m.calm = true; m.extra = m.extra.filter(a => a !== 'slam'); }      // wounded: slow, careful, no throwing itself at the glass
      else if (d.lastResult === 'win') m.rest *= 0.75;      // fresh from a victory
      if (L.growthFull && L.growthFull()) { m.rest *= 0.7; m.extra.push('pace'); }      // about to evolve: restless
    } catch (e) { }
    return m;
  }

  /** how much a specimen must shrink to sit inside the glass with a little liquid around it (1 = as painted) */
  const fit = (G, M) => { const a = M.anims.tank_idle; return Math.min(1, (G.r.h - 9) / a.top, (G.r.w - 8) / (a.left + a.right)); };
  const sized = (A, k) => k === 1 ? A : Object.assign({}, A, { left: A.left * k, right: A.right * k, top: A.top * k });
  /** where the feet may stand, as an offset from the tank centre, for an animation facing dir (-1 = left, as painted) */
  function span(G, M, a, dir) {
    const A = sized(M.anims[a], fit(G, M)), toL = dir < 0 ? A.left : A.right, toR = dir < 0 ? A.right : A.left;
    const lo = G.r.x + 2 + toL - G.cx, hi = G.r.x + G.r.w - 2 - toR - G.cx;
    return lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2];
  }
  const clamp = (v, s) => Math.max(s[0], Math.min(s[1], v));

  /** the next thing it does. Actions come out of a shuffled bag so all of them are seen before one repeats. */
  function plan(P, d, M, G) {
    const mo = mood(), acts = Object.keys(M.anims).filter(a => a !== 'tank_idle'); P.mood = mo;
    if (!P.bag.length) P.bag = acts.concat(['pace', 'slam']).concat(mo.extra.reduce((o, a) => o.concat(a === 'curious' ? acts.filter(x => x !== 'peer' && x !== 'startle') : [a]), [])).filter(a => !(mo.calm && a === 'slam')).map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    const what = P.bag.pop(), side = Math.random() < 0.5 ? -1 : 1, home = clamp(0, span(G, M, 'tank_idle', -1)), walks = !!(d.sheets && d.sheets.walk), st = [];
    const go = x => { if (walks) st.push({ a: 'go', x }); };   // arriving where it already stands ends the step at once
    if (what === 'pace') {
      const s = span(G, M, 'tank_idle', -1), q = Math.min(30, (s[1] - s[0]) / 2);
      if (q > 5) { go(home + q * side); st.push({ a: 'wait', n: 50, dir: side }); go(home - q * side); st.push({ a: 'wait', n: 60, dir: -side }); go(home); }
      else st.push({ a: 'wait', n: 40, dir: 1 }, { a: 'wait', n: 90, dir: -1 });
    } else if (what === 'slam') {
      if (walks && d.sheets.attack) { const half = d.cell[0] * 0.3 + 6, x = side < 0 ? G.r.x + half - G.cx : G.r.x + G.r.w - half - G.cx; go(side < 0 ? Math.min(home, x) : Math.max(home, x)); st.push({ a: 'slam', side }, { a: 'wait', n: 20, dir: side }); go(home); }
    } else if (M.anims[what].glass) {
      const s = span(G, M, what, side); go(side < 0 ? s[0] : s[1]); st.push({ a: 'act', name: what, side }, { a: 'wait', n: 20, dir: side }); go(home);
    } else st.push({ a: 'act', name: what, side: -1 });
    P.steps = st; P.sub = 0;
  }

  function ripple(G, P, x, y, side, size, scratch) { P.imp.push({ x, y, side, size, t: 0, scratch: !!scratch }); }
  function bubbles(G, x, y, n, spread) { for (let i = 0; i < n; i++) G.ui.bub.push({ x: x + rnd(-spread, spread), y: y + rnd(-spread, spread), v: rnd(0.4, 1), r: Math.random() < 0.4 ? 2 : 1 }); }
  const sound = n => { try { B.sound(n); } catch (e) { } };

  /** what an action does to the tank on the frame it lands */
  function event(G, P, M, name, ev, side) {
    const A = sized(M.anims[name], fit(G, M)), glass = side < 0 ? G.r.x + 3 : G.r.x + G.r.w - 3, mid = G.base - A.top * 0.45;
    const front = G.cx + P.x + side * (A.left - 6);
    if (ev === 'impact') { ripple(G, P, glass, mid + rnd(-6, 6), side, 1); bubbles(G, glass - side * 6, mid, 7, 8); G.ui.flash = Math.max(G.ui.flash || 0, 7); sound('hit'); }
    else if (ev === 'tap' || ev === 'touch') { ripple(G, P, glass, mid + rnd(-12, 8), side, 0.5); bubbles(G, glass - side * 5, mid, 2, 5); }
    else if (ev === 'scrape') ripple(G, P, glass, mid - 16 + P.sub / (A.frames * A.ticks) * 40, side, 0.25, true);
    else if (ev === 'stamp') { ripple(G, P, front, G.base - 2, 0, 1); bubbles(G, front, G.base - 6, 8, 18); G.ui.flash = Math.max(G.ui.flash || 0, 5); sound('hit'); }
    else if (ev === 'snap') { const m = P.morsel; if (m) { ripple(G, P, m.x, m.y, 0, 0.35); bubbles(G, m.x, m.y, 6, 4); P.morsel = null; } }
  }

  /** advances one tick and says which strip and frame to draw */
  function step(P, d, M, G) {
    P.clock++;
    const st = P.steps[0], idle = M.anims.tank_idle, rest = () => ({ anim: 'tank_idle', fi: Math.floor(P.clock / idle.ticks) % idle.frames });
    if (!st) { if (--P.wait <= 0) plan(P, d, M, G); else P.dir = -1; return rest(); }
    const done = () => { P.steps.shift(); P.sub = 0; if (!P.steps.length) { P.wait = rnd(200, 420) * ((P.mood && P.mood.rest) || 1); P.dir = -1; } };
    if (st.a === 'go') {
      const dx = st.x - P.x; P.dir = dx > 0 ? 1 : -1;
      if (Math.abs(dx) <= 0.8) { P.x = st.x; done(); return rest(); }
      P.x += Math.sign(dx) * ((P.mood && P.mood.walk) || 0.65); return { anim: 'walk', fi: Math.floor(P.clock / (d.anims.walk.ticks || 4)) % d.anims.walk.frames };
    }
    if (st.a === 'wait') { P.dir = st.dir; const r = rest(); if (++P.sub >= st.n) done(); return r; }
    if (st.a === 'slam') {
      const n = d.anims.attack.frames, fi = Math.min(n - 1, Math.floor(P.sub / 3)); P.dir = st.side;
      if (fi === Math.floor(n * 0.5) && !st.hit) { st.hit = true; const gx = st.side > 0 ? G.r.x + G.r.w - 3 : G.r.x + 3, y = G.r.y + G.r.h * rnd(0.5, 0.65); ripple(G, P, gx, y, st.side, 1); bubbles(G, gx - st.side * 7, y, 6, 10); G.ui.flash = Math.max(G.ui.flash || 0, 6); sound('hit'); }
      if (++P.sub >= n * 3) done();
      return { anim: 'attack', fi };
    }
    const A = M.anims[st.name], fi = Math.min(A.frames - 1, Math.floor(P.sub / A.ticks)); P.dir = st.side; P.x = clamp(P.x, span(G, M, st.name, st.side));
    if (P.sub === 0 && (st.name === 'track' || st.name === 'snap')) { const x = G.cx + P.x + st.side * (A.left + 2); P.morsel = { x: Math.max(G.r.x + 6, x), y: G.base - A.top * (st.name === 'snap' ? 0.55 : 0.3), v: st.name === 'snap' ? 0.05 : 0.3, life: A.frames * A.ticks }; }
    if (P.sub % A.ticks === 0 && A.events[fi]) event(G, P, M, st.name, A.events[fi], st.side);
    if (++P.sub >= A.frames * A.ticks) done();
    return { anim: st.name, fi };
  }

  function effects(ctx, P) {
    const m = P.morsel;
    if (m) { m.y -= m.v; if (--m.life <= 0) P.morsel = null; const x = Math.round(m.x + Math.sin(m.life * 0.12) * 2), y = Math.round(m.y); ctx.fillStyle = 'rgba(190,255,220,0.8)'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 1, 1, 1); }
    P.imp = P.imp.filter(im => {
      im.t++; const k = im.t / (im.scratch ? 70 : 30); if (k >= 1) return false;
      ctx.strokeStyle = `rgba(225,255,238,${(0.75 * (1 - k)).toFixed(2)})`; ctx.lineWidth = 1; ctx.beginPath();
      if (im.scratch) { const x = Math.round(im.x - im.side * 2) + 0.5, y = Math.round(im.y); ctx.moveTo(x, y); ctx.lineTo(x - im.side, y + 7); ctx.moveTo(x - im.side * 3, y + 2); ctx.lineTo(x - im.side * 4, y + 8); ctx.stroke(); return true; }
      const s = im.size; if (im.side) ctx.ellipse(im.x, im.y, (2 + k * 7) * s, (3 + k * 22) * s, 0, 0, 7); else ctx.ellipse(im.x, im.y, (3 + k * 22) * s, (2 + k * (s < 0.5 ? 18 : 3)) * s, 0, 0, 7); ctx.stroke();
      if (im.side && s >= 1 && k < 0.5) for (let c = 0; c < 5; c++) { const a = (c - 2) * 0.55, l = 6 + (c % 2) * 5; ctx.beginPath(); ctx.moveTo(im.x, im.y + 0.5); ctx.lineTo(Math.round(im.x - im.side * Math.cos(a) * l), Math.round(im.y + Math.sin(a) * l * 1.6) + 0.5); ctx.stroke(); }
      return true;
    });
  }

  /** G: { r: glass interior, cx, base, ui }. live: the specimen in the room itself; otherwise (a side panel) it only breathes. false = nothing drawn. */
  T.draw = function (ctx, d, t, G, live) {
    const S = sheets(d), M = S && meta(d); if (!M) return false;
    let anim = 'tank_idle', fi = Math.floor(t / M.anims.tank_idle.ticks) % M.anims.tank_idle.frames, x = 0, dir = -1, P = null;
    if (live) {
      P = G.ui.pet; if (!P || P.key !== key(d)) P = G.ui.pet = fresh(key(d));
      ({ anim, fi } = step(P, d, M, G));
      x = P.x; dir = P.dir;
    }
    if (anim === 'tank_idle') x = clamp(x, span(G, M, anim, dir));
    const own = !!M.anims[anim], sh = own ? S[anim] : d.sheets[anim], [cw, ch] = own ? M.cell : d.cell, [ax, ay] = own ? M.anchor : d.anchor, px = Math.round(G.cx + x);
    const base = G.base - (key(d) === 'stage1' ? (anim === 'walk' ? 7 : 5) : 0);      // the hatchling stands clear of the curved glass floor (its walk frames hang 2 px lower)
    const k = fit(G, M); ctx.save(); ctx.translate(px, base); ctx.scale(dir > 0 ? -k : k, k); ctx.drawImage(sh, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); ctx.restore();
    if (P) effects(ctx, P);
    return true;
  };
  /** development: play one named action now (the preview tool and the browser console) */
  T.play = function (ui, d, name, side) { const P = ui.pet; if (!P || !meta(d).anims[name]) return false; P.steps = [{ a: 'act', name, side: side || -1 }]; P.sub = 0; return true; };
})();
