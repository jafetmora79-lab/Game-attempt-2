/* The Feeding Grounds hunting scene: one player creature in a side-scrolling level with solid ground, one-way platforms, a follow camera and a
   five-layer parallax. The player is a normal Fighter (same moves, hitboxes, hurtboxes), driven in free-facing mode. Enemies plug in through `this.enemies`. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render;
  // ---------------------------------------------------------------- camera: follow with dead zone, look-ahead, vertical tracking
  class HuntCamera {
    constructor(level) { this.lv = level; this.x = 0; this.y = 0; this.look = 0; this.dead = 24; this.lookDist = 40; this.k = 0.14; this.vmax = 7; this.vdead = 14; this.minY = level.top; this.maxX = level.width; }
    snap(f) { this.look = 0; this.x = this.clampX(f.x - K.W / 2); this.y = this.goalY(f, this.y, true); }
    clampX(x) { return Math.max(0, Math.min(this.maxX - K.W, x)); }
    goalY(f, cur, force) { const g = Math.max(this.minY, Math.min(0, f.y - 200)); return force || Math.abs(g - cur) > this.vdead ? g : cur; }
    update(f) {
      const moving = Math.abs(f.vx) > 0.2 || f.state === 'walk', lt = moving ? f.facing * this.lookDist : this.look * 0.98; this.look += (lt - this.look) * 0.04;
      const tgt = f.x + this.look, c = this.x + K.W / 2; let goal = this.x;
      if (tgt - c > this.dead) goal = tgt - this.dead - K.W / 2; else if (c - tgt > this.dead) goal = tgt + this.dead - K.W / 2;
      let d = (this.clampX(goal) - this.x) * this.k; d = Math.max(-this.vmax, Math.min(this.vmax, d)); this.x = this.clampX(this.x + d);
      const gy = this.goalY(f, this.y); this.y += Math.max(-4, Math.min(4, (gy - this.y) * 0.08));
    }
    get ix() { return Math.round(this.x); } get iy() { return Math.round(this.y); }
  }
  // ---------------------------------------------------------------- the hunt
  class Hunt {
    constructor(def, level, opts) {
      opts = opts || {}; this.lv = level; this.def = def; this.cfg = { infiniteHp: [false], infiniteSt: [false], stMul: 1, dmgMul: 1 }; this.startGap = 0; this.listeners = {};
      this.bounds = { l: level.bounds.l, r: level.bounds.r }; this.freeFacing = true; this.gateOpen = false; this.frame = 0; this.particles = []; this.pops = []; this.shakeT = 0; this.shakeAmp = 0; this.hitstop = 0;
      this.enemies = []; this.drop = 0; this.dropSurface = null; this.prompt = ''; this.zoneName = '';
      this.platforms = level.platforms.map(p => { const r = B.feedingAtlas.rects.terrain[p.sprite]; return { id: p.id, x0: p.x + 3, x1: p.x + r[2] - 3, top: level.ground - p.h, sprite: p.sprite, x: p.x, w: r[2], h: p.h }; });
      this.f = new B.Fighter(def, 0, this); this.fighters = [this.f]; this.f.state = 'idle'; this.f.x = opts.x || level.start.x; this.f.facing = 1; this.f.bio = 0;
      this.cam = new HuntCamera(level); this.cam.snap(this.f); this.target = { x: 0, y: K.GROUND, state: 'idle' };
    }
    on(n, f) { (this.listeners[n] = this.listeners[n] || []).push(f); } emit(n, ...a) { (this.listeners[n] || []).forEach(f => f(...a)); }
    sfx(n, v) { this.emit('sfx', n, v); } tele() {} evaded() {} other() { return null; }
    pop(f, text, col) { this.pops.push({ x: f.x, y: f.y - 70, text, col, life: 50 }); }
    shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); this.shakeT = 6; }
    openGate(open) { this.gateOpen = open; this.bounds.r = open ? this.lv.bounds.deepR : this.lv.bounds.r; }
    /** the surface under a fighter: the nearest platform top at or below the feet (one-way), else the floor */
    floorAt(f) {
      let g = this.lv.ground; const px = f.x;
      for (const p of this.platforms) { if (px < p.x0 || px > p.x1) continue; if (p === this.dropSurface && this.drop > 0) continue; if (p.top >= f.y - 1 && p.top < g) g = p.top; }
      return g;
    }
    zone() { const x = this.f.x; return this.lv.zones.find(z => x >= z.x0 && x < z.x1) || this.lv.zones[0]; }
    nearby(kind) { return this.lv.props.find(p => p[kind] && Math.abs(this.f.x - (p.x + (B.feedingAtlas.rects.props[p.s][2]) / 2)) < 40); }
    step(inp) {
      this.frame++; const f = this.f;
      this.particles = this.particles.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.vx *= 0.97; return --p.life > 0; });
      this.pops = this.pops.filter(p => { p.y -= 0.25; return --p.life > 0; }); if (this.shakeT > 0 && --this.shakeT === 0) this.shakeAmp = 0;
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.drop > 0) this.drop--;
      // drop through a platform: crouch + jump while standing on one
      if (inp.crouch && inp.pressed.jump && f.y < this.lv.ground - 0.5 && ['idle', 'walk', 'crouch'].includes(f.state)) {
        const p = this.platforms.find(q => f.x >= q.x0 && f.x <= q.x1 && Math.abs(q.top - f.y) < 1.5); if (p) { this.dropSurface = p; this.drop = 14; f.y += 2; inp = Object.assign({}, inp, { pressed: Object.assign({}, inp.pressed, { jump: false }) }); f.buffer = f.buffer.filter(b => b.a !== 'jump'); }
      }
      f.queue(inp); this.target.x = f.x + f.facing * 60; this.target.y = f.y; f.update(inp, this.target);
      f.x = Math.max(this.bounds.l, Math.min(this.bounds.r, f.x));
      if (!this.gateOpen && f.x > this.lv.bounds.r) f.x = this.lv.bounds.r;
      this.cam.update(f); this.zoneName = this.zone().name;
      const x = this.nearby('extract'), s = this.nearby('sample'); this.prompt = x ? 'EXTRACT [E]' : s ? 'SAMPLE SITE' : '';
      this.extractNear = !!x; if (x && inp.pressed.evolve) this.emit('extract', x);
    }
  }
  B.Hunt = Hunt; B.HuntCamera = HuntCamera;
  // ---------------------------------------------------------------- rendering
  R.hunt = { layers: [true, true, true, true, true], names: ['far', 'mid', 'rear', 'world', 'fg'] };
  R.loadFeeding = async function () {
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src + '?v=' + B.VERSION; });
    [R.fAtlas, R.fFar, R.fMid, R.fRear, R.fFg] = await Promise.all(['atlas', 'layer1_far', 'layer2_mid', 'layer3_rear', 'layer5_fg'].map(n => load(`assets/feeding/${n}.png`)));
  };
  const spr = (ctx, kind, id, x, y, flip) => { const r = B.feedingAtlas.rects[kind][id]; if (flip) { ctx.save(); ctx.translate(x + r[2], y); ctx.scale(-1, 1); ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); } else ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  const strip = (ctx, im, f, cam, yOff) => { const W = im.width, ox = -(Math.round(cam.x * f) % W) - (cam.x * f < 0 ? W : 0), oy = Math.round(-cam.y * f) + (yOff || 0); for (let x = ox; x < K.W; x += W) ctx.drawImage(im, x, oy); };
  R.huntScene = function (ctx, h, t, o) {
    o = o || {}; const lv = h.lv, cam = h.cam, cx = cam.ix, cy = cam.iy, L = R.hunt.layers, P = lv.parallax;
    ctx.fillStyle = '#0c2619'; ctx.fillRect(0, 0, K.W, K.H);
    if (L[0]) { strip(ctx, R.fFar, P.far, cam, 0); const oy = Math.round(-cam.y * P.far) + R.fFar.height; if (oy < K.H) { ctx.fillStyle = '#0c3326'; ctx.fillRect(0, oy, K.W, K.H - oy); } }
    if (L[1]) strip(ctx, R.fMid, P.mid, cam, 0);
    if (L[2]) strip(ctx, R.fRear, P.rear, cam, 0);
    if (L[3]) {
      ctx.save(); ctx.translate(-cx, -cy); const g = lv.ground, T = lv.tile, i0 = Math.max(0, Math.floor(cx / T) - 1), i1 = Math.ceil((cx + K.W) / T) + 1;
      // back props + platforms with their supports
      lv.props.forEach(p => { if (p.layer !== 'back') return; const r = B.feedingAtlas.rects.props[p.s]; if (p.x + r[2] < cx - 4 || p.x > cx + K.W + 4) return; spr(ctx, 'props', p.s, p.x, p.y != null ? p.y : g - r[3]); });
      h.platforms.forEach(p => { for (let y = g - 44; y > p.top + 20; y -= 44) { spr(ctx, 'terrain', 25, p.x + 6, Math.max(y, p.top + 26)); if (p.w > 100) spr(ctx, 'terrain', 25, p.x + p.w - 28, Math.max(y, p.top + 26)); }
        if (p.h > 36) { const sx = p.x + (p.w > 100 ? 12 : p.w / 2 - 11); for (let y = p.top + p.h - 44 + 2; y > p.top + 20; y -= 44) spr(ctx, 'terrain', 25, sx, y); } spr(ctx, 'terrain', p.sprite, p.x, p.top); });
      lv.railings.forEach(r => spr(ctx, 'terrain', r.s, r.x, g + r.y));
      for (let i = i0; i < i1; i++) { if (i * T >= lv.width) break; const id = lv.floorVariants[i] != null ? lv.floorVariants[i] : (i % 2 ? 1 : 0); spr(ctx, 'terrain', id, i * T, g); }
      if (!h.gateOpen) { for (let y = 0; y < 80; y += 20) spr(ctx, 'terrain', 16, lv.solids[0].x - 8, g - 27 - y); }
      (o.world || []).forEach(fn => fn(ctx));
      lv.props.forEach(p => { if (p.layer === 'front') { const r = B.feedingAtlas.rects.props[p.s]; spr(ctx, 'props', p.s, p.x, p.y); } });
      ctx.restore();
    }
    if (L[4]) strip(ctx, R.fFg, P.fg, cam, 0);
  };
})();
