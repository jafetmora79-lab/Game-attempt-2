/* PROMO TRAILER renderer. Load it into the running game page (index.html) and call TR.run(from, to, true): it stops the game's own loop, steps the real game
   one tick per output frame (60 fps, deterministic timeline), composes each frame at 1920x1080 (the 480x270 game canvas at exactly 4x with swift zooms, whip cuts
   and letterbox) and lays full-screen diagonal steel banners over it, lettered with the game's own forged-steel font. Each frame is posted as raw RGBA to an ffmpeg
   pipe (port 8199). */
(function () {
  const B = BTK, R = B.Render, g = window.game, W = 1920, H = 1080, FPS = 60, S = 4;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const O = out.getContext('2d');
  const src = document.createElement('canvas'); src.width = 480; src.height = 270; const SC = src.getContext('2d'); SC.imageSmoothingEnabled = false;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), lerp = (a, b, t) => a + (b - a) * t;
  const sec = s => Math.round(s * FPS), sleep = ms => new Promise(r => setTimeout(r, ms));
  const img = {}; const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const TR = window.TR = { f: 0, cam: { x: 240, y: 135, z: 1 }, shake: 0, flash: 0, banners: [], whip: 0 };

  // ---------------------------------------------------------------- the banners
  const hires = {};      // lettering rendered once at game resolution, then enlarged 4x with hard pixels
  function steelText(text, k) {
    const key = 's|' + text + '|' + k; if (hires[key]) return hires[key];
    const c = document.createElement('canvas'); c.width = 960; c.height = 70; const x = c.getContext('2d'); B.TitleArt.steel(x, text, 480, 12, k);
    const d = x.getImageData(0, 0, 960, 70).data; let x0 = 960, x1 = 0, y0 = 70, y1 = 0; for (let yy = 0; yy < 70; yy++) for (let xx = 0; xx < 960; xx++) if (d[(yy * 960 + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, o = document.createElement('canvas'); o.width = w * S; o.height = h * S; const q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, x0, y0, w, h, 0, 0, w * S, h * S);
    return (hires[key] = o);
  }
  function fontText(text, font, col, sc) {
    const key = 'f|' + text + '|' + font + '|' + col + '|' + sc; if (hires[key]) return hires[key];
    const w = R.textW(text, font) + 4, h = font === 'font_big' ? 24 : 14, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); R.text(x, text, 1, 1, col, { font, outline: font === 'font_big' });
    const o = document.createElement('canvas'); o.width = w * sc; o.height = h * sc; const q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, w * sc, h * sc); return (hires[key] = o);
  }
  /** one diagonal banner across the whole frame: a crimson back band, a forged-steel front band with inlay and rivets, steel lettering, a caption tab and a scrolling ticker strip */
  function banner(b, f) {
    const a = f - b.t0, dur = b.dur; if (a < 0 || a > dur) return;
    const Hb = b.h || 176, ang = (b.ang == null ? -8 : b.ang) * Math.PI / 180, dir = b.dir || 1, span = 1900, skew = 90;
    const inP = ease(a / 15), outP = ease((a - (dur - 13)) / 13); let lo = -span + 2 * span * outP, hi = -span + 2 * span * inP; if (dir < 0) { const t = lo; lo = -hi; hi = -t; }
    O.save(); O.translate(W / 2, b.cy); O.rotate(ang);
    O.beginPath(); O.moveTo(lo + skew, -Hb * 0.5 - 140); O.lineTo(hi + skew, -Hb * 0.5 - 140); O.lineTo(hi - skew, Hb * 0.5 + 150); O.lineTo(lo - skew, Hb * 0.5 + 150); O.closePath(); O.clip();
    const X0 = -2300, XW = 4600, back = b.back || ['#c8452c', '#9c2d1c', '#4f140c'];
    // back band, offset down
    let gr = O.createLinearGradient(0, -Hb / 2 + 40, 0, Hb / 2 + 40); gr.addColorStop(0, back[0]); gr.addColorStop(0.2, back[1]); gr.addColorStop(1, back[2]); O.fillStyle = gr; O.fillRect(X0, -Hb / 2 + 40, XW, Hb);
    // ticker strip above
    if (b.ticker) { const ty = -Hb / 2 - 62, th = 50; O.fillStyle = '#100c0b'; O.fillRect(X0, ty, XW, th); O.fillStyle = '#f5b53a'; O.fillRect(X0, ty, XW, 3); O.fillRect(X0, ty + th - 3, XW, 3);
      const t = fontText(b.ticker, 'font_big', '#f5b53a', 2), step = t.width + 80, off = (a * 5 * dir) % step; O.save(); O.beginPath(); O.rect(X0, ty + 3, XW, th - 6); O.clip(); for (let x = -2400 + (off % step) - step; x < 2400; x += step) O.drawImage(t, Math.round(x), ty + 4); O.restore(); }
    // front band with shadow
    O.save(); O.shadowColor = 'rgba(0,0,0,0.65)'; O.shadowBlur = 36; O.shadowOffsetY = 16; O.fillStyle = '#231c1a'; O.fillRect(X0, -Hb / 2, XW, Hb); O.restore();
    gr = O.createLinearGradient(0, -Hb / 2, 0, Hb / 2); [[0, '#7c7068'], [0.07, '#554b46'], [0.45, '#352d2a'], [0.9, '#1c1615'], [1, '#100c0b']].forEach(([p, c]) => gr.addColorStop(p, c)); O.fillStyle = gr; O.fillRect(X0, -Hb / 2, XW, Hb);
    O.fillStyle = '#f5b53a'; O.fillRect(X0, -Hb / 2 + 14, XW, 4); O.fillRect(X0, Hb / 2 - 18, XW, 4); O.fillStyle = '#7a5520'; O.fillRect(X0, -Hb / 2 + 18, XW, 3); O.fillRect(X0, Hb / 2 - 21, XW, 3);
    for (let x = -2200; x < 2200; x += 170) { [-Hb / 2 + 32, Hb / 2 - 32].forEach(y => { O.fillStyle = '#10090a'; O.beginPath(); O.arc(x + 2, y + 2, 7, 0, 7); O.fill(); O.fillStyle = '#9a8a70'; O.beginPath(); O.arc(x, y, 7, 0, 7); O.fill(); O.fillStyle = '#d8cbb0'; O.beginPath(); O.arc(x - 2, y - 2, 2.5, 0, 7); O.fill(); }); }
    O.fillStyle = 'rgba(255,255,255,0.045)'; for (let i = 0; i < 70; i++) O.fillRect(-2200 + ((i * 331 + 91) % 4400), -Hb / 2 + 30 + (i * 13) % (Hb - 60), 90 + (i * 29) % 200, 2);
    // lettering
    const tx = steelText(b.text, b.k || 3), ta = ease((a - 6) / 12) * (1 - ease((a - (dur - 12)) / 9)), sl = (1 - ease((a - 4) / 16)) * -260 * dir; O.globalAlpha = ta;
    const fit = Math.min(b.sc || 1, 1380 / tx.width), tw0 = tx.width * fit, th0 = tx.height * fit; O.drawImage(tx, Math.round(-tw0 / 2 + sl + (b.tx || 0)), Math.round(-th0 / 2 + 2), tw0, th0); O.globalAlpha = 1;
    // caption tab
    if (b.sub) { const t = fontText(b.sub, 'font_small', '#f5e6c8', 4), tw = t.width + 56, sa = ease((a - 14) / 10) * (1 - ease((a - (dur - 12)) / 8)); O.globalAlpha = sa; const bx = Math.round(-tx.width * Math.min(1, 1380 / tx.width) / 2 + (b.tx || 0)), by = Hb / 2 + 14 + (1 - sa) * -20;
      O.fillStyle = '#0d0a09'; O.fillRect(bx, by, tw, 64); O.fillStyle = '#f5b53a'; O.fillRect(bx, by + 61, tw, 3); O.fillRect(bx, by, 3, 64); O.drawImage(t, bx + 28, by + 8); O.globalAlpha = 1; }
    // glint
    const ga = (a - 16) / 26; if (ga > 0 && ga < 1) { const gx = lerp(-1300, 1300, ga) * dir; O.fillStyle = 'rgba(255,240,205,0.22)'; O.beginPath(); O.moveTo(gx, -Hb / 2); O.lineTo(gx + 70, -Hb / 2); O.lineTo(gx + 10, Hb / 2); O.lineTo(gx - 60, Hb / 2); O.fill(); O.fillStyle = 'rgba(255,240,205,0.1)'; O.fillRect(gx + 84, -Hb / 2, 26, Hb); }
    O.restore();
  }
  function add(text, t0, t1, o) { TR.banners.push(Object.assign({ text, t0: sec(t0), dur: sec(t1 - t0) }, o)); }

  // ---------------------------------------------------------------- the real game, stepped by hand
  const keys = new Set();
  function key(code, on) { if (on === keys.has(code)) return; on ? keys.add(code) : keys.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true })); }
  function steer(l, r, u, d) { key('ArrowLeft', l); key('ArrowRight', r); key('ArrowUp', u); key('ArrowDown', d); }
  function release() { for (const k of [...keys]) key(k, false); }
  function tick(n) { for (let i = 0; i < (n || 1); i++) g.tick(); g.draw(); }
  function grab() { SC.clearRect(0, 0, 480, 270); SC.drawImage(g.canvas, 0, 0, 480, 270); }
  function still(im, k, px, py) { SC.fillStyle = '#000'; SC.fillRect(0, 0, 480, 270); const sc = Math.max(480 / im.width, 270 / im.height) * (k || 1), w = im.width * sc, h = im.height * sc; SC.drawImage(im, 240 - w * (px == null ? 0.5 : px), 135 - h * (py == null ? 0.5 : py), w, h); }
  const input = (...acts) => { const i = B.emptyInput(); acts.forEach(a => { i[a] = true; i.pressed[a] = true; }); return i; };
  async function freshLab(stage) { B.Save.reset(); const d = B.Save.data; d.stage = stage || 2; d.tut = null; d.money = 9999; g.toLab(); const iv = B.Lab.inv(); Object.keys(B.MATERIALS || {}).forEach(k => { iv[k] = 30; }); await sleep(700); }

  const sceneList = [];
  function scene(t0, t1, o) { sceneList.push(Object.assign({ t0: sec(t0), t1: sec(t1) }, o)); }

  // 1 - the opening: two stills of the introduction
  scene(0, 2.6, {
    async enter() { for (const n of ['cinematic_discovery', 'cinematic_experiment']) img[n] = img[n] || await load('assets/cine/' + n + '.webp'); },
    step(f) { const second = f >= 78, k = second ? (f - 78) / 78 : f / 78; still(img[second ? 'cinematic_experiment' : 'cinematic_discovery'], 1.02 + 0.18 * ease(k), second ? 0.5 : 0.35, second ? 0.5 : 0.6); TR.cam = { x: 240, y: 135, z: 1 + 0.1 * k }; if (f === 77) { TR.whip = 6; TR.flash = 0.5; } }
  });
  // 2 - EXPLORE. EVOLVE.: the evolution, zooming in on the specimen
  scene(2.6, 6.8, {
    async enter() { release(); g.exp = null; await freshLab(2); g.ev = B.Lab.newEvo(2, 3, true); g.state = 'evolve'; g.ev.t = 70; },
    step(f) { tick(2); grab(); const z = 1.05 + 0.9 * ease(f / 70) - 0.55 * ease((f - 170) / 60); TR.cam = { x: 240, y: 142, z }; if (f === 128) { TR.flash = 0.95; TR.shake = 5; } }
  });
  // 3 - the expedition: take one thing, take another, a monster attacks
  scene(6.8, 15.0, {
    async enter() { release(); g.startExpedition({ level: 2, intro: false, seed: 777, single: true }); await sleep(3500); for (let i = 0; i < 90; i++) tick(1); const run = g.exp; run.enemies = []; run.boss = null; run.lock = null; run.sealed.clear(); run.relays = []; this.hit = false; this.struck = 0; this.got = 0; this.rel = 0; this.moved = false; this.from = null; },
    step(f) {
      const run = g.exp; if (!run) return; run.robot.battery = run.S.battery; if (!this.hit) run.robot.hull = run.S.hull;
      const got = Object.values(run.cargo).reduce((x, y) => x + y, 0); if (got > (this.got || 0)) this.rel = f + 10; this.got = got;      // let go of the key between two pickups
      if (got > 0 && !this.moved) { this.moved = true; const r = run.robot, n = run.nodes.filter(q => !q.depleted && !q.cache).sort((p, q) => Math.hypot(p.x - r.x, p.y - r.y) - Math.hypot(q.x - r.x, q.y - r.y))[0], spot = [[46, 0], [-46, 0], [0, 40], [0, -40], [36, 26], [-36, 26]].find(([dx, dy]) => !run.solidAt(r.x + dx, r.y + dy) && !run.solidAt(r.x + dx / 2, r.y + dy / 2)); if (n && spot) { n.x = r.x + spot[0]; n.y = r.y + spot[1]; } }      // the second find lies close by: the trailer has no time for a walk
      if (f === 280 && !this.hit) { this.hit = true; const r = run.robot, p = { x: r.x + 52, y: r.y }; const e = run.spawn({ id: run.enemies.length, room: (run.roomAt(r.x, r.y) || { id: 0 }).id, kind: 'predator', x: (p || r).x, y: (p || r).y }); e.state = 'chase'; e.hx = r.x; e.hy = r.y; e.stuck = 0; e.calm = 0; run.enemies.push(e); }
      if (g.state === 'exped' && !g.expIn) {
        const r = run.robot, want = this.targetOf(run);
        if (f > 280 && this.hit) { steer(0, 0, 0, 0); key('KeyE', false); if (!this.struck && (run.robot.hull < run.S.hull || f > 372)) this.struck = f; key('Space', !!this.struck && f === this.struck + 34); const e = run.enemies[0]; if (e && (!this.struck || f < this.struck + 34)) { if (!this.from) this.from = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => [16, 32, 48, 64].every(d => !run.solidAt(r.x + dx * d, r.y + dy * d))) || [1, 0]; const d = Math.max(11, 68 - (f - 280) * 0.75); e.x = r.x + this.from[0] * d; e.y = r.y + this.from[1] * d; e.state = 'chase'; e.stun = 0; e.hx = r.x; e.hy = r.y; run.vis[Math.floor(e.y / 16) * run.world.cols + Math.floor(e.x / 16)] = 1; run.seen[Math.floor(e.y / 16) * run.world.cols + Math.floor(e.x / 16)] = 1; } if (this.struck === f) { TR.shake = 9; TR.flash = 0.5; this.danger = true; } }
        else if (want) { const dx = want.x - r.x, dy = want.y - r.y, d = Math.hypot(dx, dy); if (d < 14) { steer(0, 0, 0, 0); key('KeyE', !(this.rel > f)); } else { key('KeyE', false); const way = this.way(run, want.x, want.y); steer(way.x < r.x - 3, way.x > r.x + 3, way.y < r.y - 3, way.y > r.y + 3); } }
      }
      tick(1); grab(); const r = run.robot, ZM = B.EXPEDITION.zoom || 1.5, rx = (r.x - g.expCam.x) * ZM, ry = (r.y - g.expCam.y - 6) * ZM; TR.cam = { x: rx, y: ry, z: 1.5 + 0.2 * Math.sin(f / 60) + (f > 300 ? 0.3 * ease((f - 300) / 20) : 0) }; 
    },
    targetOf(run) { const n = run.nodes.filter(n => !n.depleted && !n.cache).sort((a, b) => Math.hypot(a.x - run.robot.x, a.y - run.robot.y) - Math.hypot(b.x - run.robot.x, b.y - run.robot.y))[0]; return n || run.world.pad; },
    way(run, tx, ty) {
      const w = run.world, C = w.cols, T = 16, sx = Math.floor(run.robot.x / T), sy = Math.floor(run.robot.y / T), gx = Math.floor(tx / T), gy = Math.floor(ty / T), prev = new Int32Array(C * w.rows).fill(-2), q = [sy * C + sx]; prev[q[0]] = -1;
      for (let i = 0; i < q.length; i++) { const c = q[i]; if (c === gy * C + gx) break; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = (c % C) + dx, ny = ((c / C) | 0) + dy, k = ny * C + nx; if (nx < 0 || ny < 0 || nx >= C || ny >= w.rows || prev[k] !== -2 || run.solidAt(nx * T + 8, ny * T + 8)) continue; prev[k] = c; q.push(k); } }
      let c = gy * C + gx; if (prev[c] === -2) return { x: tx, y: ty }; while (prev[c] >= 0 && prev[prev[c]] >= 0) c = prev[c]; return { x: (c % C) * T + 8, y: ((c / C) | 0) * T + 8 };
    }
  });
  // 4 - the splice: the needle sweeps, the player injects
  scene(15.0, 19.6, {
    async enter() { release(); g.exp = null; await freshLab(2); const L = B.Lab; L.ui.open = 'analyzer'; B.Splice.begin('muscle'); },
    step(f) {
      const sp = B.Lab.ui.splice; if (sp) { if (sp.ph === 'ready' && sp.pt > 10) B.Splice.key('ok'); if (sp.ph === 'sweep' && sp.pt > 55 && (Math.abs(sp.pos - sp.c) < sp.speed * 1.2 || sp.pt > 110)) B.Splice.hit(); }
      tick(1); grab(); const k = f / 276; TR.cam = { x: 240, y: 135, z: 1.0 + 0.25 * Math.sin(Math.min(1, k) * 3.1) + 0.5 * (sp && (sp.ph === 'fire' || sp.ph === 'result') ? ease(sp.pt / 20) : 0) }; if (sp && sp.ph === 'result' && sp.pt === 1) { TR.flash = 0.8; TR.shake = 5; }
    }
  });
  // 5 - three lineages: the same specimen, three ways to grow
  const lines = ['devourer', 'juggernaut', 'nightmare'];
  lines.forEach((lin, i) => scene(19.6 + i * 2.0, 21.6 + i * 2.0, {
    async enter() { release(); g.exp = null; B.Lab.ui.splice = null; await freshLab(2); B.Lineage.startMutation(g, lin, true); g.mu.t = 470; },
    step(f) { tick(1); grab(); TR.cam = { x: 240, y: 135, z: 1.0 + 0.45 * ease(f / 40) }; }
  }));
  // 6 - the fight: a hit, a special, a block
  scene(25.6, 34.4, {
    async enter() {
      release(); g.hooks.input = null; const entry = B.LAB.champ.find(c => c.id === 'vesper'), def = B.creatures[entry.creature]; if (!def._loaded && def.lazy) await R.loadOpponent(def, entry); if (entry.arena) await B.Arena.use(entry.arena);
      B.Save.reset(); B.Save.data.tut = null; g.mode = 'story'; g.player = g.heroDef(4); g.enemy = def; g.newMatch({ story: true, rounds: 1, timer: 99 }); const m = g.match; m.phase = 'fight'; m.pt = 0; m.fighters.forEach(q => { q.state = 'idle'; });
      this.cnt = [0, 0, 0]; this.said = {}; this.punch = 0; this.f = 0; this.hp = m.fighters.map(q => q.hp); g.cam.snap(m.fighters); const self = this; g.hooks.input = () => self.script(self.f);
      const brain = g.ai, own = brain.input.bind(brain); g.ai = { input: () => { const q = m.fighters, gap = Math.abs(q[0].x - q[1].x); if (self.f >= 300 && self.f < 390) return B.emptyInput(); if (self.f >= 400 && self.f < 510) return gap > 120 ? input(q[1].x > q[0].x ? 'left' : 'right') : (self.f % 34 < 3 ? input('atk') : B.emptyInput()); return own(); } };      // the opponent holds still for the special, then swings into the block
    },
    script(f) {
      const m = g.match, a = m.fighters[0], b = m.fighters[1], gap = Math.abs(a.x - b.x);
      if (f < 40) return B.emptyInput(); if (gap > 120 && f < 330) return input('right');
      if (f >= 330 && f < 345) return input('sp1'); if (f >= 345 && f < 420) return gap > 100 ? input('right') : B.emptyInput();
      if (f >= 420 && f < 520) return input('block'); if (gap > 110) return input('right');
      const ph = f % 40; return ph < 3 ? input('atk') : ph === 20 ? input('high') : B.emptyInput();
    },
    step(f) {
      this.f = f; const m = g.match; if (!m) return; m.fighters[0].bio = 100; m.fighters[0].st = m.fighters[0].stats.stamina; if (f < 420) m.fighters[1].hp = Math.max(m.fighters[1].hp, 40); const st = m.stats; const c = [st[0].hits.atk + st[0].hits.high + st[0].hits.low, st[0].specials, st[1].blocks + st[0].blocks];
      const hpNow = m.fighters.map(q => q.hp), dmg = hpNow.map((h, k) => this.hp[k] - h); this.hp = hpNow; if (dmg.some(d => d > 0.5)) { this.punch = 1; TR.shake = Math.max(TR.shake, 3 + Math.min(4, Math.max(...dmg) / 5)); } this.punch *= 0.88;
      if (c[0] > this.cnt[0]) this.chip('CHAIN COMBOS.', '#f5b53a', f); if (c[1] > this.cnt[1]) this.chip('UNLEASH SPECIALS.', '#ff7a3a', f); if (c[2] > this.cnt[2] && f >= 400) this.chip('PERFECT BLOCK.', '#4f94e0', f); this.cnt = c;
      tick(1); grab(); const A = m.fighters[0], Bf = m.fighters[1], mx = (A.x + Bf.x) / 2 - g.cam.x, near = Math.abs(A.x - Bf.x); TR.cam = { x: clamp(mx, 120, 360), y: 160, z: 1.0 + clamp((240 - near) / 240, 0, 1) * 0.3 + 0.16 * this.punch };
    },
    chip(text, col, f) { if (this.said[text]) return; this.said[text] = 1; TR.banners.push({ text, t0: TR.f, dur: sec(1.3), cy: 925, ang: -3, h: 128, k: 3, sc: 0.8, dir: 1, back: [col, col, '#2a0d08'] }); }
  });
  // 7 - the animated title screen: the monitor warms up, the words slam in, the blood runs, the tagline types; "PLAY FREE NOW" takes the place of "PRESS ANY KEY"
  scene(34.4, 41.4, {
    enter() { release(); g.hooks.input = null; g.match = null; B.Arena && B.Arena.stop && B.Arena.stop(); g.state = 'title'; g.tsub = 'splash'; g.menuSel = 0; g.titleAge = 0; },
    step(f) {
      tick(1); if (g.titleAge > 110) { g.titleAge = 110; g.draw(); }      // held just before the key prompt would appear
      grab();
      if (f > 130) { SC.globalAlpha = clamp((f - 130) / 20, 0, 1); R.text(SC, 'PLAY FREE NOW', 239, 152, Math.floor(f / 24) % 2 ? '#ffe08a' : '#f5b53a', { align: 'center', font: 'font_big' }); SC.globalAlpha = 1; }
      TR.cam = { x: 240, y: 135, z: 1.12 - 0.12 * ease(f / 80) };
    }
  });

  // ---------------------------------------------------------------- the editorial layer
  function plan() {
    TR.banners = [];
    add('STRAIN 7', 0.9, 2.5, { cy: 760, ang: -6, h: 160, k: 3, sub: 'BORN FROM FAILURE' });
    add('BREED A MONSTER.', 2.9, 6.6, { cy: 800, h: 132, ang: -6, ticker: 'FEED + ADAPT + EVOLVE + ', sub: 'TURN A FAILED EXPERIMENT INTO A WEAPON' });      // along the bottom: the creature in the tank stays in view
    add('EXPLORE THE UNKNOWN.', 7.1, 11.0, { cy: 300, ang: 7, dir: -1, ticker: 'DISCOVER + HARVEST + EXTRACT + ', sub: 'DESCEND INTO ABANDONED LABORATORIES', back: ['#3f8fa6', '#245a6b', '#0e2a33'] });
    add('IT BITES BACK.', 12.0, 14.8, { cy: 850, ang: -5, k: 3, h: 150, back: ['#ff6a5a', '#b83a30', '#4a120e'] });
    add('REWRITE ITS DNA.', 15.3, 18.9, { cy: 262, ang: -6, ticker: 'EXPERIMENT + MUTATE + ', sub: 'SPLICE GENES. UNLOCK NEW ABILITIES.', back: ['#7ac86a', '#3f8a3c', '#17391a'] });
    add('CHOOSE YOUR EVOLUTION.', 19.9, 25.2, { cy: 200, h: 132, ang: -5, ticker: 'YOUR GENES. YOUR WEAPON. + ', sub: 'THREE DISTINCT EVOLUTIONARY PATHS' });
    const cols = { devourer: ['#f5b53a', '#b47a1c', '#4a2c08'], juggernaut: ['#9ab0b8', '#5d7480', '#232f35'], nightmare: ['#ff6a5a', '#b83a30', '#4a120e'] };
    lines.forEach((lin, i) => add(lin.toUpperCase(), 19.9 + i * 2.0 + 0.05, 21.55 + i * 2.0, { cy: 885, ang: -5, h: 150, k: 3, dir: i % 2 ? -1 : 1, back: cols[lin] }));
    add('ENTER THE PIT.', 25.9, 29.2, { cy: 232, h: 132, ang: 7, dir: -1, ticker: 'COMBO + COUNTER + DOMINATE + ', sub: 'FIGHT IN THE UNDERGROUND ARENA' });
  }

  let cur = -1;
  TR.frame = async function (f) {
    TR.f = f; const idx = sceneList.findIndex(s => f >= s.t0 && f < s.t1); const s = sceneList[idx]; if (!s) return false;
    if (idx !== cur) { cur = idx; if (s.enter) await s.enter(); TR.whip = 7; TR.flash = Math.max(TR.flash, idx === 0 ? 0 : 0.35); }
    TR.shake *= 0.86; TR.flash *= 0.84; if (TR.whip > 0) TR.whip--;
    s.step(f - s.t0);
    O.setTransform(1, 0, 0, 1, 0, 0); O.globalAlpha = 1; O.fillStyle = '#000'; O.fillRect(0, 0, W, H); O.imageSmoothingEnabled = false;
    const z = Math.max(1, TR.cam.z), sw = 480 / z, sh = 270 / z, shx = (Math.random() - 0.5) * TR.shake, shy = (Math.random() - 0.5) * TR.shake;
    const sx = clamp(TR.cam.x - sw / 2 + shx, 0, 480 - sw), sy = clamp(TR.cam.y - sh / 2 + shy, 0, 270 - sh);
    if (TR.whip > 0) { const n = 5, span = TR.whip * 5; O.globalAlpha = 1 / n + 0.15; for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * span; O.drawImage(src, sx, sy, sw, sh, o * S, 0, W, H); } O.globalAlpha = 1; } else O.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    const vg = O.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); O.fillStyle = vg; O.fillRect(0, 0, W, H);
    O.imageSmoothingEnabled = true; TR.banners.forEach(b => banner(b, f)); O.imageSmoothingEnabled = false;
    const bar = Math.round(H * 0.07 * ease(f / 30) * (1 - ease((f - sec(34.4)) / 30)));      // the bars open for the title screen
    O.fillStyle = '#000'; O.fillRect(0, 0, W, bar); O.fillRect(0, H - bar, W, bar);
    if (TR.flash > 0.02) { O.fillStyle = 'rgba(255,244,220,' + TR.flash + ')'; O.fillRect(0, 0, W, H); }
    const total = sec(41.4), fa = f < 20 ? 1 - f / 20 : f > total - 26 ? (f - (total - 26)) / 26 : 0; if (fa > 0) { O.fillStyle = 'rgba(0,0,0,' + fa + ')'; O.fillRect(0, 0, W, H); }
    return true;
  };
  /** the video's thumbnail: a clean fight frame, the title logo and one ribbon (which also hides the HUD button at the bottom) */
  TR.thumb = async function (url) {
    const bg = await load(url), c = document.createElement('canvas'); c.width = 480; c.height = 270; B.TitleArt.logo(c.getContext('2d'), 5, 0);
    O.setTransform(1, 0, 0, 1, 0, 0); O.globalAlpha = 1; O.imageSmoothingEnabled = false; O.drawImage(bg, 0, 0);
    let v = O.createRadialGradient(W / 2, H * 0.6, H * 0.4, W / 2, H * 0.6, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.7)'); O.fillStyle = v; O.fillRect(0, 0, W, H);
    v = O.createLinearGradient(0, 0, 0, 420); v.addColorStop(0, 'rgba(0,0,0,0.8)'); v.addColorStop(1, 'rgba(0,0,0,0)'); O.fillStyle = v; O.fillRect(0, 0, W, 420);
    O.drawImage(c, 0, 0, W, H);
    O.imageSmoothingEnabled = true; banner({ text: 'BREED. EVOLVE. FIGHT.', t0: 0, dur: 1000, cy: 996, ang: -3, h: 112, k: 3, sc: 0.74 }, 500); O.imageSmoothingEnabled = false;
  };
  TR.post = async function () { const id = O.getImageData(0, 0, W, H); await fetch('http://localhost:8199/f', { method: 'POST', body: id.data.buffer }); };
  TR.init = function () { g.frame = function () { }; g.speed = 1; plan(); cur = -1; };
  TR.run = async function (a, b, save) { for (let f = a; f < b; f++) { if (!(await TR.frame(f))) break; if (save) await TR.post(); } return TR.f; };
  /** the insert that closes the explore section: the drone refit (MK II to MK III) in 4.8 s, spliced into the finished trailer at 11.2 s.
      TR.droneClip(true) posts its frames; TR.droneClip(false, n) just draws frame n for a look. */
  TR.droneClip = async function (save, only) {
    const T0 = 11.2, T1 = 16.0, done = B.DroneUp.T.done;
    TR.init(); sceneList.length = 0; TR.banners = [];
    scene(T0, T1, {
      async enter() { release(); g.exp = null; g.hooks.input = null; await freshLab(2); const ui = B.Lab.ui; ui.open = null; ui.droneUp = B.DroneUp.start(2, 3); await sleep(2000); tick(2); },
      step(f) {
        const ui = B.Lab.ui, u = ui.droneUp, t = f < 244 ? 20 + (done - 20) * f / 244 : done + (f - 244);      // the whole refit, then a beat on the finished drone
        g.tick(); u.t0 = ui.t - t / B.DroneUp.SPEED; g.draw(); grab();
        TR.cam = { x: 240, y: 135, z: 1.12 - 0.12 * ease(f / 70) };
        if (f === 244) { TR.flash = 0.6; TR.shake = 5; }
      }
    });
    add('UPGRADE YOUR DRONE.', T0 + 0.25, T0 + 3.9, { cy: 930, h: 112, ang: -3, sc: 0.8, ticker: 'ARMOR + BATTERY + CARGO + ', back: ['#3f8fa6', '#245a6b', '#0e2a33'] });
    for (let f = sec(T0); f < sec(T1); f++) { await TR.frame(f); if (only != null && f - sec(T0) >= only) break; if (save) await TR.post(); }
    return TR.f - sec(T0);
  };
  TR.out = out; TR.total = sec(41.4);
})();
