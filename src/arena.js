/* Living championship arenas (data/arenas.js). The painted world is one cached image; only the regions that move are redrawn on top, at native resolution, nearest-neighbour:
   containment tank bodies (hand-authored pose frames, irregular twitching), bubbles, suspended motes, glass glints, gauges, CRT screens, warning lights, steam from real pipe outlets,
   drips, chains (hollow), spectators (hollow) and the big ring lamp. Combat events (B.Arena.event) disturb them for a moment; nothing here touches collision or damage.
   Draw order inside a tank: fluid + body frame, bubbles and motes, front tint, glass glints (frame and glass stay in the world image above/around the interior rect). */
(function () {
  const B = window.BTK, A = B.Arena = { id: null, def: null, img: {}, ready: false, t: 0, paused: false, show: { world: 1, tanks: 1, fx: 1, props: 1, steam: 1, chains: 1, crowd: 1, lights: 1 }, last: 0, loading: null };
  const W = 480, H = 270, GROUND = 236, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
  const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing asset ' + src)); i.src = src + '?v=' + (B.VERSION || 1); });
  const fl = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  /** load (once) and activate an arena; resolves when its images are ready */
  A.use = function (id) {
    if (!B.ARENAS || !B.ARENAS[id]) { A.id = null; A.def = null; A.ready = false; return Promise.resolve(false); }
    if (A.id === id && A.ready) return Promise.resolve(true);
    const d = B.ARENAS[id]; A.id = id; A.def = d; A.ready = false; A.t = 0; A.last = 0;
    const jobs = [load(d.dir + 'world.png').then(i => { A.img.world = i; }), load(d.dir + 'bodies.png').then(i => { A.img.bodies = i; }, () => { A.img.bodies = null; })];
    if (id === 'hollow') jobs.push(load(d.dir + 'chains.png').then(i => { A.img.chains = i; }));
    return (A.loading = Promise.all(jobs).then(() => { init(d); A.ready = true; if (B.Audio && d.amb) B.Audio.setScene(d.amb); return true; }));
  };
  A.stop = function () { A.id = null; A.def = null; A.ready = false; };
  function pixels(im) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g; }
  function init(d) {
    const S = A.s = { tanks: [], steam: [], puffs: [], drips: [], dust: [], flare: 0, wave: 0, sway: 0, mon: [], steamAt: d.steam.map((_, i) => 200 + i * 90 + R() * 400), px: pixels(A.img.world), shake: 0 };
    d.tanks.forEach((k, i) => S.tanks.push({ k, frame: 0, hold: 0, nextTw: 240 + R() * 900 * (1 / (k.calm || 1)), per: 280 + R() * 180, ph: R() * 400, bub: [], motes: Array.from({ length: 6 }, () => ({ x: R() * (k.w - 8) + 4, y: R() * (k.h - 8) + 4, vx: (R() - 0.5) * 0.08, vy: -0.03 - R() * 0.08 })), agit: 0, glint: 600 + R() * 900, sheen: -999, burst: 0, seq: null }));
    d.drips.forEach(p => S.drips.push({ p, y: -1, next: 120 + R() * 400, splash: 0 }));
    (d.monitors || []).forEach((m, i) => S.mon.push({ m, mode: 0, next: 200 + R() * 500, flick: 0, face: sampleFace(S.px, m) }));
    S.gauge = (d.gauges || []).map(g => ({ g, face: sampleFace(S.px, { x: g.x - 2, y: g.y + 2, w: 4, h: 3 }), v: R(), tv: R(), next: 60 }));
    if (d.crowd) S.crowd = d.crowd.map(r => crowdMake(S.px, r));
    S.chains = (d.id === 'hollow' && A.s) ? [] : [];
  }
  const sampleFace = (px, m) => { const d = px.getImageData(m.x, m.y, Math.max(1, m.w), Math.max(1, m.h)).data, n = d.length / 4; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]; };
  /** spectator silhouettes: the dark pixels of a gallery region are lifted into 4 px slices that rise by a pixel on their own phase (a wave rolls through them on big hits) */
  function crowdMake(g, r) {
    const im = g.getImageData(r.x, r.y, r.w, r.h), d = im.data; for (let i = 0; i < d.length; i += 4) { const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (lum > 46) d[i + 3] = 0; }
    const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(im, 0, 0);
    const slices = []; for (let x = 0; x + 4 <= r.w; x += 4) { let n = 0; for (let y = 0; y < r.h - 3; y++) for (let k = 0; k < 4; k++) if (d[((y * r.w) + x + k) * 4 + 3]) n++; if (n > 5) slices.push(x); }
    return { r, c, slices };
  }
  /** a combat event: kind 'hit' (power 1-4), 'slam' (ground), 'ko'. x is the world x of the contact. Reactions are brief and local. */
  A.event = function (kind, power, x) {
    const S = A.s; if (!A.ready || !S) return; power = power || 1; x = x == null ? 600 : x;
    S.flare = Math.max(S.flare, Math.min(1, 0.2 * power)); S.sway = Math.min(3, S.sway + 0.35 * power); if (power >= 3) S.wave = 1;
    S.tanks.forEach(T => { const dist = Math.abs(T.k.x + T.k.w / 2 - x), k = clamp(1 - dist / 520, 0, 1) * (kind === 'ko' ? 2 : 1); if (k > 0.1) { T.agit = Math.min(1.6, T.agit + 0.3 * power * k); for (let n = 0; n < Math.round(power * k * 2); n++) spawnBub(T, true); } });
    if (kind === 'slam' || power >= 3) for (let n = 0; n < 6 + power * 2; n++) if (S.dust.length < 40) S.dust.push({ x: x + (R() - 0.5) * 50, y: GROUND + 1 + R() * 3, vx: (R() - 0.5) * 0.7, vy: -0.25 - R() * 0.4, a: 1 });
    if (kind === 'ko') { S.shake = 1; S.wave = 1.5; S.steamAt = S.steamAt.map(() => A.t + 5 + R() * 40); if (B.Audio && B.Audio.play) B.Audio.play('pressure'); }
    if (power >= 3 && B.Audio && B.Audio.play && A.def.amb === 'hollow') B.Audio.play('chain');
  };
  function spawnBub(T, burst) { if (T.bub.length > 22) return; const k = T.k; T.bub.push({ x: 4 + R() * (k.w - 8), y: k.h - 3 - R() * 3, v: 0.25 + R() * 0.45 + (burst ? 0.3 : 0), r: R() < 0.3 ? 2 : 1, s: R() * 6 }); }
  /** advance the simulation clock: 60 Hz, never while paused, never more than 4 steps per drawn frame */
  function advance() {
    const now = performance.now() / 16.667; if (A.paused) { A.last = now; return; } if (!A.last) A.last = now; let n = Math.min(4, Math.floor(now - A.last)); A.last += n; while (n-- > 0) { A.t++; step(); }
  }
  A.stepOnce = function () { if (A.ready) { A.t++; step(); } };
  function step() {
    const S = A.s, d = A.def, t = A.t; if (!S) return;
    S.flare *= 0.94; S.sway *= 0.985; S.wave *= 0.97; S.shake *= 0.9;
    S.tanks.forEach((T, i) => {
      const k = T.k; T.agit *= 0.985;
      if (T.hold > 0) { if (--T.hold === 0) { if (T.seq && T.seq.length) { const q = T.seq.shift(); T.frame = q[0]; T.hold = q[1]; } else T.frame = 0; } }
      else {
        const br = Math.sin((t + T.ph) / T.per * Math.PI * 2) > 0.25 ? 1 : 0; T.frame = br;                                                    // slow breathing
        if (t >= T.nextTw) {
          const r = R(); T.nextTw = t + (500 + R() * 1500) / (k.calm || 1) * (k.central ? 1.6 : 1);
          if (r < 0.14) { T.seq = [[7, 10], [2, 4], [0, 6]]; T.frame = 7; T.hold = 9; for (let n = 0; n < 9; n++) spawnBub(T, true); T.agit = 1.2; if (B.Audio && B.Audio.play && Math.abs(T.k.x - 600) < 520) B.Audio.play('spasm'); if (k.central) S.flare = Math.max(S.flare, 0.7); }   // the rare strong spasm, then a burst of bubbles
          else if (r < 0.45) { const a = 2 + Math.floor(R() * 2); T.seq = [[0, 5], [a, 7], [0, 4]]; T.frame = a === 2 ? 3 : 2; T.hold = 8; }                    // head tilt and back
          else if (r < 0.78) { const a = 4 + Math.floor(R() * 2); T.frame = a; T.hold = 6 + Math.floor(R() * 6); if (R() < 0.4) T.seq = [[0, 4], [a, 5]]; }       // an arm contracts, sometimes twice
          else { T.frame = 6; T.hold = 12 + Math.floor(R() * 10); }                                                                                // legs
        }
      }
      if (R() < 0.012 + 0.05 * T.agit) spawnBub(T);
      T.bub = T.bub.filter(b => (b.y -= b.v) > 1);
      T.motes.forEach(m => { m.x += m.vx; m.y += m.vy; if (m.y < 3) { m.y = k.h - 5; m.x = 4 + R() * (k.w - 8); } if (m.x < 3 || m.x > k.w - 3) m.vx = -m.vx; });
      if (t >= T.glint) { T.sheen = t; T.glint = t + 700 + R() * 1400; }
    });
    // steam: believable outlets only, a faint wisp all the time and a stronger release now and then
    d.steam.forEach((o, i) => {
      if (S.puffs.length < 46 && R() < 0.018) S.puffs.push({ x: o.x, y: o.y, vx: o.vx + (R() - 0.5) * 0.05, vy: -0.22 - R() * 0.12, a: 0.5, s: 1, big: false });
      if (t >= S.steamAt[i]) { S.steamAt[i] = t + 900 + R() * 1800; for (let n = 0; n < 12 && S.puffs.length < 60; n++) S.puffs.push({ x: o.x + (R() - 0.5) * 2, y: o.y, vx: o.vx * 2 + (R() - 0.5) * 0.18, vy: -0.4 - R() * 0.3, a: 0.7, s: 1, big: true, delay: n * 4 }); if (Math.abs(o.x - 600) < 540 && B.Audio && B.Audio.play && i === 0) B.Audio.play('steam'); }
    });
    S.puffs = S.puffs.filter(p => { if (p.delay > 0) { p.delay--; return true; } p.x += p.vx; p.y += p.vy; p.vy *= 0.997; p.a -= p.big ? 0.0075 : 0.011; p.s += 0.02; return p.a > 0; });
    S.dust = S.dust.filter(p => { p.x += p.vx; p.y += p.vy; p.a -= 0.035; return p.a > 0; });
    S.drips.forEach(dr => { if (dr.y >= 0) { dr.y += 1.4; if (dr.y > dr.p.fall) { dr.y = -1; dr.splash = 8; } } else if (--dr.next <= 0) { dr.y = 0; dr.next = 150 + R() * 420; } if (dr.splash > 0) dr.splash--; });
    S.mon.forEach(m => { if (--m.next <= 0) { m.mode = (m.mode + 1) % 3; m.next = 260 + R() * 500; } m.flick = R() < 0.03 ? 3 : Math.max(0, m.flick - 1); });
    S.gauge.forEach(g => { if (--g.next <= 0) { g.tv = 0.2 + R() * 0.7; g.next = 80 + R() * 260; } g.v += (g.tv - g.v) * 0.04; });
  }
  const sprites = {};                                                        // one soft round light per colour, drawn stretched
  function soft(col) { const key = col.join(); if (!sprites[key]) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, rgba(col, 1)); q.addColorStop(0.5, rgba(col, 0.4)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); sprites[key] = c; } return sprites[key]; }
  /** breathing glows, drifting floor mist and spores (data: glows, mist, spores). Everything is worked out from the tick, nothing is stored */
  function living(ctx, d, S, t, vis, sh) {
    ctx.save();
    if (d.mist) { const im = soft(d.mist.col); for (let i = 0; i < 22; i++) { const w = 70 + hash(i) * 90, x = ((hash(i + 40) * 1360 + t * (0.05 + hash(i + 7) * 0.12) * (i % 2 ? 1 : -1)) % 1360 + 1360) % 1360 - 80, y = d.mist.y + (hash(i + 3) - 0.5) * 12 + Math.sin(t * 0.012 + i) * 2, h = 12 + hash(i + 9) * 10; if (!vis(x - w / 2, w)) continue; ctx.globalAlpha = 0.1 + 0.06 * Math.sin(t * 0.009 + i * 2.1); ctx.drawImage(im, x - w / 2, y - h / 2, w, h); } }
    ctx.globalCompositeOperation = 'lighter';
    (d.glows || []).forEach((g, i) => { if (!vis(g.x - g.rx, g.rx * 2)) return; let a = g.a + (g.amp ? g.amp * Math.sin(t / g.per * Math.PI * 2 + i * 1.3) : 0); if (g.flick) a *= hash(Math.floor(t / 4) + i * 31) > 0.93 ? 0.45 : 0.92 + 0.08 * Math.sin(t * 0.07 + i); ctx.globalAlpha = clamp(a + S.flare * 0.12, 0, 1); ctx.drawImage(soft(g.col), g.x - g.rx, g.y - g.ry, g.rx * 2, g.ry * 2); });
    if (sh.fx && d.spores) { const c = d.spores.col; d.spores.at.forEach((p, i) => { if (!vis(p[0] - 14, 28)) return; for (let k = 0; k < 5; k++) { const life = 260 + hash(i * 7 + k) * 200, age = (t * (1 + S.sway * 0.8) + hash(i * 13 + k * 5) * life) % life, f = age / life; const x = p[0] + (hash(i + k * 11) - 0.5) * 14 + Math.sin(age * 0.028 + k + i) * 4 * f + (hash(k + i * 3) - 0.5) * 12 * f, y = p[1] - f * (20 + hash(i + k) * 26); ctx.globalAlpha = 0.75 * Math.sin(f * Math.PI); ctx.fillStyle = rgba(c, 1); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); if (k === 0) { ctx.globalAlpha *= 0.35; ctx.drawImage(soft(c), x - 3, y - 3, 7, 7); } } }); }
    ctx.restore();
  }
  function drawArena(ctx, camX) {
    if (!A.ready) { ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, W, H); return; }
    advance(); const S = A.s, d = A.def, t = A.t, cx = Math.round(camX), sh = A.show; ctx.save();
    if (sh.world) ctx.drawImage(A.img.world, -cx, 0); else { ctx.fillStyle = '#101010'; ctx.fillRect(0, 0, W, H); }
    ctx.translate(-cx, 0);
    const vis = (x, w) => x + w > cx - 4 && x < cx + W + 4;
    // chains (hollow): rows of the lifted chain sprite swing from the top with a phase that travels down; heavy hits add a swing for a while
    if (sh.chains && A.img.chains && d.id === 'hollow' && A.chainMeta) {
      A.chainMeta.forEach((c, i) => { if (!vis(c.x, c.w + 6)) return; const amp = 0.6 + 2.2 * S.sway; for (let y = 0; y < c.h; y += 2) { const k = y / c.h, dx = Math.round(amp * k * Math.sin(t * 0.03 + i * 1.7 + y * 0.045)); ctx.drawImage(A.img.chains, c.sx, y, c.w, 2, c.x + dx, c.y + y, c.w, 2); } });
    }
    if (sh.crowd && S.crowd) S.crowd.forEach((cr, ci) => { if (!vis(cr.r.x, cr.r.w)) return; cr.slices.forEach(x => { const s = x / 4 + ci * 7; let up = Math.sin(t * 0.045 + s * 1.9) > 0.55 ? 1 : 0; if (S.wave > 0.35 && Math.sin(t * 0.16 - s * 0.3 + ci) > 0.4) up += 1; if (up) ctx.drawImage(cr.c, x, 0, 4, cr.r.h, cr.r.x + x, cr.r.y - up, 4, cr.r.h); }); });
    // tanks
    if (sh.tanks) S.tanks.forEach(T => {
      const k = T.k; if (!vis(k.x, k.w)) return; ctx.drawImage(A.img.bodies, T.frame * k.w, k.sy, k.w, k.h, k.x, k.y, k.w, k.h);
      if (!sh.fx) return; const fc = d.fluid;
      T.motes.forEach(m => { ctx.fillStyle = rgba(fc, 0.35 + 0.15 * Math.sin(t * 0.03 + m.x)); ctx.fillRect(k.x + Math.round(m.x), k.y + Math.round(m.y), 1, 1); });
      T.bub.forEach(b => { const bx = k.x + Math.round(b.x + Math.sin(b.y * 0.3 + b.s)), by = k.y + Math.round(b.y); ctx.fillStyle = rgba(fc, 0.75); ctx.fillRect(bx, by, b.r, b.r); ctx.fillStyle = 'rgba(255,255,235,0.8)'; ctx.fillRect(bx, by, 1, 1); });
      ctx.fillStyle = rgba(fc, 0.05); ctx.fillRect(k.x, k.y, k.w, k.h);                                                              // front fluid tint
      ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(k.x + 3, k.y + 3, 2, k.h - 7);                                         // glass reflection
      const sg = (t - T.sheen) / 40; if (sg >= 0 && sg < 1) { ctx.fillStyle = `rgba(255,255,255,${(0.2 * Math.sin(sg * Math.PI)).toFixed(3)})`; ctx.fillRect(k.x + 7 + Math.round(sg * (k.w - 16)), k.y + 4, 1, k.h - 9); }   // a glint crossing the glass now and then
    });
    if (sh.lights && (d.glows || d.spores || d.mist)) living(ctx, d, S, t, vis, sh);
    // lights and screens
    if (sh.lights) { (d.lights || []).forEach((l, i) => { if (!vis(l.x - 8, 16)) return; let a = l.mode === 'blink' ? ((t + i * 37) % 110 < 14 ? 1 : 0.18) : l.mode === 'blink2' ? ((t + i * 53) % 170 < 22 ? 1 : 0.15) : (hash(Math.floor(t / 3) + i * 9) > 0.86 ? 0.35 : 0.9); a = Math.min(1, a + S.flare * 0.6); const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 10); g.addColorStop(0, rgba(l.col, 0.5 * a)); g.addColorStop(1, rgba(l.col, 0)); ctx.fillStyle = g; ctx.fillRect(l.x - 10, l.y - 10, 20, 20); ctx.fillStyle = rgba(l.col, a); ctx.fillRect(l.x, l.y, 1, 1); });
      if (d.ring) { const r = d.ring, a = 0.07 + 0.06 * Math.sin(t * 0.04) + S.flare * 0.12 + (S.tanks.some(T => T.agit > 0.9 && T.k.central) ? 0.05 : 0); if (vis(r.x - r.rx, r.rx * 2)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(r.x, r.y); ctx.scale(1, r.ry / r.rx); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r.rx); g.addColorStop(0, rgba(r.col, a)); g.addColorStop(1, rgba(r.col, 0)); ctx.fillStyle = g; ctx.fillRect(-r.rx, -r.rx, r.rx * 2, r.rx * 2); ctx.restore(); } }
    }
    if (sh.props) {
      S.mon.forEach(M => { const m = M.m; if (!vis(m.x, m.w) || M.mode === 0) { if (M.flick && vis(m.x, m.w)) fl(ctx, 'rgba(0,0,0,0.25)', m.x, m.y, m.w, m.h); return; }
        ctx.fillStyle = '#2a0e06'; ctx.fillRect(m.x, m.y, m.w, m.h); ctx.fillStyle = d.id === 'hollow' ? '#e2602a' : '#ff9a3a';
        if (M.mode === 1) { for (let i = 0; i < 4; i++) { const hh = 2 + Math.floor((Math.sin(t * 0.04 * (1 + i * 0.5) + i * 2) * 0.5 + 0.5) * (m.h - 5)); ctx.fillRect(m.x + 2 + i * Math.max(2, Math.floor((m.w - 3) / 4)), m.y + m.h - 2 - hh, Math.max(1, Math.floor((m.w - 3) / 4) - 1), hh); } }
        else { const sc = Math.floor(t / 7); for (let r = 0; r < Math.floor((m.h - 2) / 3); r++) { const w = 3 + Math.floor(hash(sc + r * 3.1) * (m.w - 6)); ctx.fillRect(m.x + 1, m.y + 1 + r * 3, w, 1); } if ((t >> 4) % 2) ctx.fillRect(m.x + 1, m.y + m.h - 3, 2, 2); }
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = m.y + 1; y < m.y + m.h; y += 2) ctx.fillRect(m.x, y, m.w, 1); if (M.flick) { ctx.fillStyle = 'rgba(255,200,120,0.15)'; ctx.fillRect(m.x, m.y, m.w, m.h); } });
      S.gauge.forEach(G => { const g = G.g; if (!vis(g.x - 6, 12)) return; const f = G.face; ctx.fillStyle = `rgb(${f[0]},${f[1]},${f[2]})`; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) ctx.fillRect(g.x + x, g.y + y, 1, 1);
        const a = Math.PI * (0.85 + 1.3 * G.v) + (S.sway > 0.3 ? Math.sin(t * 0.7) * 0.15 : 0); ctx.fillStyle = '#2a1408'; for (let n = 0; n <= 4; n++) ctx.fillRect(Math.round(g.x + Math.cos(a) * n * 0.95), Math.round(g.y + Math.sin(a) * n * 0.95), 1, 1); ctx.fillStyle = '#6a3a18'; ctx.fillRect(g.x, g.y, 1, 1); });
      S.drips.forEach(dr => { const p = dr.p; if (!vis(p.x, 4)) return; const c = d.fluid || [150, 20, 20]; if (dr.y >= 0) { ctx.fillStyle = rgba(c, 0.9); ctx.fillRect(p.x, p.y + Math.round(dr.y), 1, 2); } if (dr.splash > 0) { ctx.fillStyle = rgba(c, 0.7); ctx.fillRect(p.x - 1, p.y + p.fall, 3, 1); if (dr.splash > 4) ctx.fillRect(p.x, p.y + p.fall - 1, 1, 1); } });
    }
    if (sh.steam) S.puffs.forEach(p => { if (p.delay > 0 || !vis(p.x - 4, 8)) return; const c = d.id === 'hollow' ? '200,160,150' : '220,214,190', s = Math.max(1, Math.round(p.s)); ctx.fillStyle = `rgba(${c},${(0.3 * p.a).toFixed(3)})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s); if (p.a > 0.4) { ctx.fillStyle = `rgba(${c},${(0.18 * p.a).toFixed(3)})`; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 1, s + 2, s); } });
    S.dust.forEach(p => { ctx.fillStyle = `rgba(150,130,110,${(0.5 * p.a).toFixed(3)})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); });
    ctx.restore();
  }
  /** a failure in one arena effect must never take the picture down with it: the canvas state is put back and the error is reported once (the V262 slaughterhouse drip bug left save() unbalanced and every later frame drew off screen) */
  A.draw = function (ctx, camX) {
    ctx.save();
    try { drawArena(ctx, camX); }
    catch (e) { ctx.restore(); if (!A.errored) { A.errored = true; console.error('Arena draw failed (' + A.id + '):', e); } }
    ctx.restore();
  };
  // chain placement metadata comes from tools/build_arena_layers.py (tanks.json); the five numbers are small and fixed, so they live here
  A.chainMeta = [{ x: 170, y: 0, w: 26, h: 90, sx: 0 }, { x: 8, y: 0, w: 16, h: 86, sx: 28 }, { x: 1003, y: 0, w: 26, h: 90, sx: 46 }, { x: 1175, y: 0, w: 16, h: 86, sx: 74 }];
})();
