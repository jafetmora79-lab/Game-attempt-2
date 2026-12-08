/* The Feeding Grounds hunting scene: one player creature in a side-scrolling level with solid ground, one-way platforms, a follow camera and a
   five-layer parallax. The player is a normal Fighter (same moves, hitboxes, hurtboxes), driven in free-facing mode. Enemies plug in through `this.enemies`. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render;
  // ---------------------------------------------------------------- camera: follow with dead zone, look-ahead, vertical tracking
  class HuntCamera {
    constructor(level) { this.lv = level; this.x = 0; this.y = 0; this.look = 0; this.dead = 24; this.lookDist = 40; this.k = 0.14; this.vmax = 7; this.vdead = 14; this.minY = level.top; this.maxY = level.maxY || 0; this.feet = level.camFeet || 200; this.bias = level.camBias || null; this.maxX = level.width; }
    snap(f) { this.look = 0; this.x = this.clampX(f.x - K.W / 2); this.y = this.goalY(f, this.y, true); }
    clampX(x) { return Math.max(0, Math.min(this.maxX - K.W, x)); }
    goalY(f, cur, force) { let bias = 0; if (this.bias) for (const z of this.bias) if (f.x >= z.x0 && f.x <= z.x1) bias = z.dy; const g = Math.max(this.minY, Math.min(this.maxY, f.y - this.feet + bias)); return force || Math.abs(g - cur) > this.vdead ? g : cur; }
    update(f) {
      if (f.state !== 'air' && f.state !== 'ko') this.stand = f.y;
      const moving = Math.abs(f.vx) > 0.2 || f.state === 'walk', lt = moving ? f.facing * this.lookDist : this.look * 0.98; this.look += (lt - this.look) * 0.04;
      const tgt = f.x + this.look, c = this.x + K.W / 2; let goal = this.x;
      if (tgt - c > this.dead) goal = tgt - this.dead - K.W / 2; else if (c - tgt > this.dead) goal = tgt + this.dead - K.W / 2;
      let d = (this.clampX(goal) - this.x) * this.k; d = Math.max(-this.vmax, Math.min(this.vmax, d)); this.x = this.clampX(this.x + d);
      const gy = this.goalY({ x: f.x, y: this.stand != null ? this.stand : f.y }, this.y); this.y += Math.max(-4, Math.min(4, (gy - this.y) * 0.08));
    }
    get ix() { return Math.round(this.x); } get iy() { return Math.round(this.y); }
  }
  // ---------------------------------------------------------------- the hunt
  const CFG = { koLoss: 0.4, invulnAfterHit: 50, maxAttackers: 2, koTicks: 110 };
  B.HUNT_CFG = CFG;
  class Hunt {
    constructor(def, level, opts) {
      opts = opts || {}; B.activeAtlas = B[(level.art && level.art.atlas) || 'feedingAtlas']; this.lv = level; this.def = def; this.cfg = { infiniteHp: [false], infiniteSt: [false], stMul: 0.35, dmgMul: 1.5, aerial: false }; this.startGap = 0; this.listeners = {};
      this.bounds = { l: level.bounds.l, r: level.bounds.r }; this.freeFacing = true; this.gateOpen = false; this.frame = 0; this.particles = []; this.pops = []; this.shakeT = 0; this.shakeAmp = 0; this.hitstop = 0;
      this.enemies = []; this.drop = 0; this.dropSurface = null; this.prompt = ''; this.zoneName = ''; this.loot = []; this.held = {}; this.kills = {}; this.blocks = 0; this.surviveT = 0; this.notice = { text: '', t: 0 };
      this.diff = opts.diff || 1; this.lootMul = opts.lootMul != null ? opts.lootMul : 1; this.stage = opts.stage || 1; this.pending = []; this.waveState = level.waves.map(() => ({ started: false, spawned: 0, cleared: false })); this.harvested = {}; this.harvest = null;
      this.sold = 0; this.ko = null; this.koCount = 0; this.extracted = false; this.contractDone = false; this.contract = opts.contract ? Object.assign({}, opts.contract) : null; this.cprog = 0; this.mat = {}; this.hitSet = new Set(); this.ambientT = 0; this.motes = [];
      for (let i = 0; i < 14; i++) this.motes.push({ x: Math.random() * K.W, y: Math.random() * K.H, vx: 0.05 + Math.random() * 0.1, vy: -0.03 - Math.random() * 0.05 });
      // geo 2 levels (Drainage Works) carry absolute deck heights, sloped stair flights and a terrain profile; level.geo undefined keeps the original behaviour exactly
      this.platforms = level.geo === 2 ? level.platforms.map(p => ({ id: p.id, x0: p.x, x1: p.x + p.w, x: p.x, w: p.w, top: B.drainGeo.deckTop(p), y: p.y, y0: p.y0, y1: p.y1, flat: p.y0 == null, kind: p.kind, baseY: level.ground })) : level.platforms.map(p => { const r = p.w ? [0, 0, p.w, 0] : B.activeAtlas.rects.terrain[p.sprite]; return { id: p.id, x0: p.x + 3, x1: p.x + r[2] - 3, top: level.ground - p.h, sprite: p.sprite, x: p.x, w: r[2], h: p.h }; });
      // decks laid end to end are one continuous walkway: close the inset gaps so walking along them never drops you through a seam
      if (level.geo !== 2) this.platforms.slice().sort((a, b) => a.x0 - b.x0).forEach((p, i, arr) => { const q = arr.slice(i + 1).find(o => o.top === p.top && o.x0 - p.x1 < 16 && o.x0 >= p.x0); if (q && q.x0 > p.x1) { const m = Math.round((p.x1 + q.x0) / 2); p.x1 = m; q.x0 = m; } });
      const surf = id => id === 'floor' ? level.ground : (this.platforms.find(p => p.id === id) || {}).top;
      if (level.geo !== 2) this.platforms.forEach(p => { const b = level.platforms.find(q => q.id === p.id).base; p.baseY = b ? surf(b) : level.ground; });
      this.ladders = (level.ladders || []).map(l => level.geo === 2 ? { id: l.id, x: l.x, bottom: l.y0, top: l.y1, exit: l.exit || 0 } : ({ id: l.id, x: l.x, bottom: surf(l.from), top: surf(l.to), from: l.from, to: l.to })); this.climb = null;
      this.ent = {}; Object.keys(level.entrances || {}).forEach(k => { this.ent[k] = { t: 0, state: 'idle', kind: level.entrances[k].kind, n: 0 }; }); this.spawnQ = [];
      this.brk = (level.breakables || []).map(b => Object.assign({ hpNow: b.hp, dead: false, flash: 0 }, b)); this.stat = { smashed: 0, rare: 0, kills: 0 };
      this.f = new B.Fighter(def, 0, this); this.fighters = [this.f]; this.f.state = 'idle'; this.f.x = opts.x || level.start.x; this.f.facing = 1; this.f.bio = 0; if (level.geo === 2) this.f.y = this.floorAt(this.f);
      const sm = this.f.startMove.bind(this.f); this.f.startMove = id => { sm(id); this.hitSet = new Set(); };
      this.cam = new HuntCamera(level); this.cam.snap(this.f); if (level.openAtStart) this.openGate(true); if (B.Audio) B.Audio.sector = level.renderer === 'drain' ? 'drain' : null; this.target = { x: 0, y: K.GROUND, state: 'idle' };
      this.say(level.quiet ? (level.intro || level.name) : 'HUNT THE CONTAINMENT BREACH - ' + level.name, level.quiet ? 180 : 220);
    }
    on(n, f) { (this.listeners[n] = this.listeners[n] || []).push(f); } emit(n, ...a) { (this.listeners[n] || []).forEach(f => f(...a)); }
    sfx(n, v) { this.emit('sfx', n, v); }
    // older builds of main.js assigned the telemetry object to `tele`, which replaced this method; keep that harmless
    get tele() { return this._tele; } set tele(v) { this.tl = v; }
    _tele(e) { if (!e || typeof e !== "object") return; this.sfx('windup'); this.pop({ x: e.x, y: e.y + 16 }, '!', '#ff3a2a'); } evaded() {} other() { return null; }
    pop(f, text, col) { this.pops.push({ x: f.x, y: f.y - 70, text, col, life: 50 }); }
    say(t, n) { this.notice = { text: t, t: n || 150 }; }
    shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); this.shakeT = 6; }
    burst(x, y, dir, n, col, size) { for (let i = 0; i < n; i++) this.particles.push({ x, y, vx: dir * (0.5 + Math.random() * 1.8) + (Math.random() - 0.5), vy: -(Math.random() * 2 + 0.3), life: 18 + Math.random() * 14, col, s: Math.random() < 0.3 ? (size || 1) + 1 : (size || 1) }); }
    openGate(open) { this.gateOpen = open; this.bounds.r = open ? this.lv.bounds.deepR : this.lv.bounds.r; }
    /** Drainage Works: ground = terrain profile, or a deck (sloped for stairs) that is at or just above the feet. Grounded fighters may step up onto a surface up to 8 px higher (ramps, stair feet). */
    floorAt2(f) {
      const lv = this.lv, G = B.drainGeo, px = f.x, grounded = f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block' || f.state === 'land', tol = grounded ? 8 : 1; let g = G.terrainY(lv, px);
      for (const p of this.platforms) { if (px < p.x0 || px > p.x1) continue; if (p === this.dropSurface && this.drop > 0) continue; const top = p.flat ? p.top : G.deckY(p, px); if (top >= f.y - tol && top < g) g = top; }
      return g;
    }
    /** side collision: a terrain face taller than a step stops a walker (the body is ~14 px each side of x); an airborne fighter above the ledge passes */
    solidX(f, nx) { if (this.lv.geo !== 2 || nx === f.x) return nx; const dir = nx > f.x ? 1 : -1; return B.drainGeo.terrainY(this.lv, nx + dir * 14) < f.y - 12 ? f.x : nx; }
    floorAt(f) {
      if (this.lv.geo === 2) return this.floorAt2(f);
      let g = this.lv.ground; const px = f.x;
      for (const p of this.platforms) { if (px < p.x0 || px > p.x1) continue; if (p === this.dropSurface && this.drop > 0) continue; if (p.top >= f.y - 1 && p.top < g) g = p.top; }
      return g;
    }
    zone() { const x = this.f.x; return this.lv.zones.find(z => x >= z.x0 && x < z.x1) || this.lv.zones[0]; }
    propX(p) { return p.x + B.activeAtlas.rects.props[p.s][2] / 2; }
    nearby(kind, r) { return this.lv.props.find(p => { if (!p[kind] || Math.abs(this.f.x - this.propX(p)) >= (r || 40)) return false; const base = (p.y != null ? p.y : this.lv.ground - B.activeAtlas.rects.props[p.s][3]) + B.activeAtlas.rects.props[p.s][3]; return Math.abs(this.f.y - base) < 22; }); }
    /** only a couple of organisms may be committed to an attack at once (no stun-lock gang-ups) */
    attackSlot(e) { return this.enemies.filter(o => o !== e && !o.dead && (o.attacking || o.state === 'leap')).length < CFG.maxAttackers; }
    // ---------------------------------------------------------------- spawning, waves
    /** an organism arrives through an entrance: the entrance plays its warning first (door slides up, vent rattles, nest swells, tank glows), then it comes out */
    spawn(type, id, wave, bonus, variant) {
      const en = this.lv.entrances[id]; if (!en) { const e = new B.Enemy(type, this.f.x + 200, this, { dir: -1, wave, bonus, hpMul: this.diff }); this.enemies.push(e); return e; }
      const E = this.ent[id]; E.state = 'warn'; E.t = 0; E.n++; const at = { door: 38, vent: 48, nest: 44, tank: 46 }[en.kind] || 24;
      this.spawnQ.push({ type, id, wave, bonus, variant, t: 0, at }); this.sfx(en.kind === 'door' ? 'door' : en.kind === 'vent' ? 'vent' : en.kind === 'tank' ? 'crack' : 'nest'); return null;
    }
    entW(kind) { return { door: 51, vent: 45, nest: 56, tank: 48 }[kind] || 40; }
    stepEntrances() {
      for (const k in this.ent) { const E = this.ent[k]; if (E.state === 'idle') continue; E.t++; if (E.state === 'open' && E.t > 120) { E.state = 'idle'; E.t = 0; } }
      this.spawnQ = this.spawnQ.filter(q => {
        q.t++; const en = this.lv.entrances[q.id], E = this.ent[q.id], cx = en.x + this.entW(en.kind) / 2, g = this.lv.ground;
        if (q.t % 5 === 0 && q.t < q.at) { if (en.kind === 'vent') this.particles.push({ x: cx + (Math.random() - 0.5) * 30, y: en.y + 34, vx: 0, vy: 0.3, life: 24, col: 'rgba(170,160,140,0.6)', s: 1 });
          else if (en.kind === 'nest') this.particles.push({ x: cx + (Math.random() - 0.5) * 40, y: g - 14, vx: (Math.random() - 0.5) * 0.4, vy: -0.7, life: 22, col: '#b8402e', s: 1 });
          else if (en.kind === 'tank') this.particles.push({ x: cx + (Math.random() - 0.5) * 30, y: g - 30 - Math.random() * 40, vx: 0, vy: -0.5, life: 30, col: 'rgba(190,255,200,0.8)', s: 1, bubble: true });
          else this.particles.push({ x: cx + (Math.random() - 0.5) * 36, y: g - 3, vx: 0, vy: -0.2, life: 18, col: 'rgba(200,225,205,0.5)', s: 2, bubble: true }); }
        if (q.t < q.at) return true;
        const x = cx, e = new B.Enemy(q.type, x, this, { dir: this.f.x < x ? -1 : 1, wave: q.wave, bonus: q.bonus, hpMul: this.diff });
        if (en.kind === 'vent') { e.y = en.y + 36; e.air = true; e.vy = 0; this.sfx('land'); for (let i = 0; i < 8; i++) this.particles.push({ x: cx + (Math.random() - 0.5) * 30, y: en.y + 34, vx: (Math.random() - 0.5) * 1.4, vy: Math.random() * 0.6, life: 30, col: 'rgba(120,110,95,0.8)', s: 2 }); }
        if (en.kind === 'tank') { this.burst(cx, g - 40, 0, 22, '#9cf0c4', 1); this.burst(cx, g - 50, 0, 10, '#e8f4e8', 2); this.shake(2); this.sfx('hitheavy'); }
        if (en.kind === 'nest') { this.burst(cx, g - 14, 0, 18, '#b8402e', 2); this.sfx('hit'); }
        if (en.kind === 'door') this.sfx('step');
        E.state = en.kind === 'door' ? 'open' : 'spent'; E.t = 0; if (q.variant === 'rare') { B.Enemy.makeRare(e); this.say('RARE VARIANT HAS ESCAPED CONTAINMENT', 120); this.sfx('bell'); }
        this.enemies.push(e); return false; });
    }
    startWave(i) {
      const w = this.lv.waves[i], ws = this.waveState[i]; ws.started = true; ws.t = 0; this.say(w.name, 180);
      let extra = this.diff > 1 ? Math.round((this.diff - 1) * 4) : 0; this.pending.push(...w.spawns.map(([door, type, delay, variant]) => ({ wave: i, door, type, at: delay, variant })));
      for (let k = 0; k < extra; k++) this.pending.push({ wave: i, door: w.spawns[k % w.spawns.length][0], type: 'crawler', at: 60 + k * 50 });
    }
    updateWaves() {
      const f = this.f; this.lv.waves.forEach((w, i) => {
        const ws = this.waveState[i]; if (!ws.started && f.x >= w.x && (!w.deep || this.gateOpen) && (i === 0 || this.waveState[i - 1].cleared || w.deep)) this.startWave(i);
        if (!ws.started || ws.cleared) return; ws.t++;
        this.pending = this.pending.filter(p => { if (p.wave !== i || ws.t < p.at) return true; this.spawn(p.type, p.door, i + 1, w.bonus || 1, p.variant); ws.spawned++; return false; });
        if (!this.pending.some(p => p.wave === i) && !this.spawnQ.some(q => q.wave === i + 1) && !this.enemies.some(e => e.wave === i + 1 && !e.dead)) {
          ws.cleared = true; this.sfx('bell');
          if (i === (this.lv.gateAfter != null ? this.lv.gateAfter : 1)) { this.openGate(true); this.say('SECTOR CLEAR - DEEP CONTAINMENT UNLOCKED. EXTRACT OR PUSH DEEPER', 260); }
          else if (w.deep) this.say('HUNT COMPLETE - EXTRACT', 260); else this.say(w.name.split(' - ')[0] + ' CLEAR - EXTRACT OR CONTINUE', 220);
        }
      });
    }
    // ---------------------------------------------------------------- loot
    dropLoot(e) {
      const lm = Math.min(1, this.lootMul) * e.bonus; if (e.rare) this.stat.rare++; (B.DROPS[e.type] || []).concat(e.rare ? [['rare', 0.7], ['muscle', 0.6]] : []).forEach(([kind, ch]) => {
        if (ch >= 1 || Math.random() < ch * lm) this.loot.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y - 10, vx: (Math.random() - 0.5) * 2.4, vy: -2.4 - Math.random() * 1.5, kind, t: 0, rest: false });
      });
    }
    stepLoot() {
      const f = this.f; this.loot = this.loot.filter(l => {
        l.t++; if (l.rest) this.loot.forEach(o => { if (o !== l && o.rest && Math.abs(o.x - l.x) < 9 && Math.abs(o.y - l.y) < 6) l.x += (l.x >= o.x ? 0.4 : -0.4); }); if (!l.rest) { l.x += l.vx; l.y += l.vy; l.vy += 0.25; l.vx *= 0.97; const g = this.floorAt({ x: l.x, y: l.y - 4 }); if (l.vy > 0 && l.y >= g) { l.y = g; l.vy = 0; l.vx = 0; l.rest = true; } }
        const dx = f.x - l.x, dy = (f.y - 8) - l.y;
        if (l.t > 20 && f.state !== 'ko' && Math.abs(dx) < 46 && Math.abs(dy) < 40) { l.x += Math.sign(dx) * Math.min(Math.abs(dx), 1.6); if (l.rest && dy < -8) l.y -= 0.4; }
        if (l.t > 18 && Math.abs(dx) < 11 && Math.abs(dy) < 28 && f.state !== 'ko') { this.held[l.kind] = (this.held[l.kind] || 0) + 1; this.mat[l.kind] = (this.mat[l.kind] || 0) + 1; this.pop({ x: f.x, y: f.y + 6 }, '+1 ' + B.MATERIALS[l.kind].short, B.MATERIALS[l.kind].col); this.sfx(l.kind === 'rare' ? 'rare' : l.kind === 'neural' ? 'neural' : 'loot'); this.burst(f.x, f.y - 14, 0, l.kind === 'rare' ? 10 : 4, B.MATERIALS[l.kind].col, 1); if (l.kind === 'rare') this.say('RARE ORGANIC SAMPLE ACQUIRED  +$' + B.MATERIALS.rare.price, 120); return false; }
        return true;
      });
    }
    get heldCount() { return B.MAT_ORDER.reduce((n, k) => n + (this.held[k] || 0), 0); }
    get heldValue() { return B.MAT_ORDER.reduce((n, k) => n + (this.held[k] || 0) * B.MATERIALS[k].price, 0); }
    // ---------------------------------------------------------------- combat
    playerHits() {
      const f = this.f; if (!f.activeNow) return; const mv = f.moveDef, wb0 = B.boxWorld(mv.box, f.x, f.y - f.lift, f.facing), wb = { x: wb0.x - (f.facing < 0 ? 12 : 0), y: wb0.y - 8, w: wb0.w + 12, h: wb0.h + 16 };   // generous reach: biting a fleeing organism has to feel fair
      for (const e of this.enemies) {
        if (this.hitSet.has(e.id) || e.dead) continue; const hb0 = e.hurt(), sh = e.sealed ? e.shell() : null, pad = b => b && { x: b.x - 7, y: b.y - 10, w: b.w + 14, h: b.h + 18 }, hb = pad(hb0);
        if (hb && B.boxOverlap(wb, hb)) {
          this.hitSet.add(e.id); if (this.tl) { const id = f.moveId; if (id === 'special1' || id === 'special2') this.tl.special++; else if (id === 'attack') this.tl.regular++; } const dmg = mv.dmg * this.cfg.dmgMul, dead = e.damage(dmg, f.facing); this.hitstop = 3; this.shake(dead ? 2 : 1); f.bio = Math.min(f.stats.bio, f.bio + 2);
          this.burst(e.x, e.y - 14, f.facing, dead ? 14 : 7, e.type === 'skitter' ? '#a02870' : '#9c1c1c', dead ? 2 : 1); this.sfx(dead ? 'hitheavy' : 'hit'); this.pop(e, '-' + dmg, '#ffe08a');
          if (dead) this.killed(e);
        } else if (sh && B.boxOverlap(wb, sh)) {      // hits glance off a sealed shell
          this.hitSet.add(e.id); this.sfx('block'); this.pop(e, 'CLANK', '#8fb4e0'); this.burst(e.x + f.facing * -14, e.y - 22, -f.facing, 5, '#e8d4a0', 1); f.vx = -f.facing * 1.4; this.shake(1);
        }
      }
      this.smashBreakables(wb, f);
    }
    smashBreakables(wb, f) {
      const g = this.lv.ground; for (const b of this.brk) {
        if (b.dead || this.hitSet.has('b' + b.id)) continue; const r = B.activeAtlas.rects.props[b.s], bb = { x: b.x - 6, y: g - r[3] - 8, w: r[2] + 12, h: r[3] + 8 }; if (Math.abs(f.y - g) > 30 || !B.boxOverlap(wb, bb)) continue;
        this.hitSet.add('b' + b.id); b.hpNow--; b.flash = 5; this.sfx('hit'); this.burst(b.x + r[2] / 2, g - r[3] / 2, f.facing, 5, '#a08a60', 1);
        if (b.hpNow <= 0) { b.dead = true; this.stat.smashed++; this.sfx('smash'); this.burst(b.x + r[2] / 2, g - r[3] / 2, 0, 16, '#8a6a40', 2); this.pop({ x: b.x + r[2] / 2, y: g + 30 }, b.name + ' SMASHED', '#e8d4a0'); this.shake(1);
          b.loot.forEach(([kind, ch]) => { if (ch >= 1 || Math.random() < ch) this.loot.push({ x: b.x + r[2] / 2 + (Math.random() - 0.5) * 18, y: g - r[3] / 2, vx: (Math.random() - 0.5) * 2.2, vy: -2.2 - Math.random(), kind, t: 0, rest: false }); }); } }
    }
    killed(e) {
      this.stat.kills++; this.kills[e.type] = (this.kills[e.type] || 0) + 1; this.dropLoot(e); this.emit('kill', e);
      if (this.contract && !this.contractDone) { const c = this.contract; if (c.kind === 'kill' && c.type === e.type) this.progress(1); }
    }
    progress(n) {
      const c = this.contract; this.cprog = Math.min(c.n, this.cprog + n);
      if (this.cprog >= c.n && !this.contractDone) { this.contractDone = true; this.sfx('bell'); this.say('CONTRACT COMPLETE: ' + c.name + '  +$' + c.bonus, 240); this.emit('contract', c); }
    }
    enemiesHit() {
      const f = this.f; if (f.state === 'ko' || this.ko) return;
      for (const e of this.enemies) {
        const hb = e.hit(); if (e.wasAtk && !hb && !e.struck && !e.dead && Math.abs(e.x - f.x) < e.def.atk.range * 1.6 && f.state !== 'ko' && this.tl) this.tl.evade++; e.wasAtk = !!hb; if (!hb || e.struck) continue; const hurts = f.hurts.map(r => ({ x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }));
        if (!hurts.some(r => B.boxOverlap(hb, r))) continue; if (f.invuln > 0) continue; e.struck = true; const dir = e.dir, dmg = Math.max(1, Math.round(e.def.atk.dmg * (1 - (f.stats.armor || 0))));
        const blocking = (f.state === 'block' || f.state === 'blockstun') && (e.x - f.x) * f.facing > 0;
        if (blocking) { f.hp = Math.max(1, f.hp - dmg * 0.1); f.st = Math.max(0, f.st - dmg * 1.6); f.state = 'blockstun'; f.stun = 8; f.vx = dir * 1.2; this.blocks++; if (this.tl) this.tl.block++; this.pop(f, 'BLOCKED', '#8fb4e0'); this.sfx('block'); if (this.contract && this.contract.kind === 'block' && !this.contractDone) this.progress(1); if (f.st <= 0) f.guardBreak(); continue; }
        f.hp -= dmg; if (this.tl) this.tl.taken += dmg; f.state = 'hit'; f.stun = 14; f.setAnim('hit'); f.vx = dir * 1.7; f.flash = 3; f.moveId = null; f.lift = 0; f.invuln = CFG.invulnAfterHit; this.hitstop = 3; this.shake(2);
        this.pop(f, '-' + dmg, '#ff3a2a'); this.sfx('hit'); this.burst(f.x, f.y - 16, dir, 6, '#9c1c1c', 1); if (f.hp <= 0) this.knockout();
      }
    }
    /** knocked out: the specimen is rescued, loses part of what it carried, and wakes at the entry. Never a game over. */
    knockout() {
      const f = this.f; f.hp = 0; f.state = 'ko'; f.setAnim('ko'); f.animT = 0; f.vx = 0; this.ko = { t: 0 }; this.koCount++; this.sfx('ko'); this.say('KNOCKED OUT - THE LAB IS RECOVERING YOU', 150);
    }
    rescue() {
      const f = this.f, lost = []; B.MAT_ORDER.forEach(k => { const n = this.held[k] || 0, l = Math.round(n * CFG.koLoss); if (l > 0) { this.held[k] = n - l; lost.push(l + ' ' + B.MATERIALS[k].short); } });
      f.hp = f.stats.hp * 0.6; f.st = f.stats.stamina; f.state = 'idle'; this.climb = null; f.vx = 0; f.vy = 0; f.x = this.lv.start.x; f.y = this.lv.geo === 2 ? this.floorAt(f) : this.lv.ground; f.invuln = 120; f.setAnim('idle'); this.cam.snap(f); this.ko = null;
      this.enemies.forEach(e => { if (!e.dead && Math.abs(e.x - f.x) < 160) e.x += 200; });
      this.say(lost.length ? 'RESCUED - LOST ' + lost.join(', ') : 'RESCUED - NOTHING LOST', 200);
    }
    separate() {
      const f = this.f; for (const e of this.enemies) { if (e.dead || e.air || e.state === 'spawn' || f.y < e.y - 14) continue; const gap = Math.abs(e.x - f.x), min = e.def.push + 6;
        if (gap < min) { const s = e.x >= f.x ? 1 : -1, push = (min - gap) * 0.5; e.x += s * push * 0.7; f.x -= s * push * 0.3; } }
    }
    // ---------------------------------------------------------------- atmosphere (cheap, engine-driven)
    ambient() {
      const cx = this.cam.ix, t = this.frame;
      if (t % 7 === 0) this.lv.props.forEach(p => { if (p.sample && Math.abs(this.propX(p) - cx - 240) < 300) this.particles.push({ x: this.propX(p) + (Math.random() - 0.5) * 22, y: this.lv.ground - 20 - Math.random() * 14, vx: 0, vy: -0.45, life: 36 + Math.random() * 20, col: 'rgba(190,255,200,0.75)', s: 1, bubble: true }); });
      if (t % 5 === 0) (this.lv.steam || []).forEach(s => { if (Math.abs(s.x - cx - 240) < 300 && (Math.floor(t / 140 + s.x) % 3 === 0)) this.particles.push({ x: s.x + (Math.random() - 0.5) * 4, y: s.y, vx: 0.1 + Math.random() * 0.2, vy: -0.5 - Math.random() * 0.3, life: 30 + Math.random() * 20, col: 'rgba(200,225,205,0.35)', s: 2, bubble: true }); });
      if (!this.lv.quiet) { if (t % 420 === 0) this.sfx('hum'); if (t % 1100 === 700) this.sfx('growl'); if (t % 900 === 450 && this.lv.steam) this.sfx('steam'); }
      if (['walk'].includes(this.f.state) && t % 17 === 0 && (this.lv.geo === 2 || this.f.y >= this.lv.ground - 40)) this.sfx('step');
    }
    step(inp) {
      this.frame++; const f = this.f;
      this.particles = this.particles.filter(p => { p.x += p.vx; p.y += p.vy; if (!p.bubble) { p.vy += 0.2; p.vx *= 0.97; } return --p.life > 0; });
      this.pops = this.pops.filter(p => { p.y -= 0.25; return --p.life > 0; }); if (this.shakeT > 0 && --this.shakeT === 0) this.shakeAmp = 0; if (this.notice.t > 0) this.notice.t--;
      this.lv.props.forEach(p => { if (p.open > 0) p.open--; }); this.ambient(); if (this.lv.hazards && this.lv.hazards.length && this.stepHazards) this.stepHazards();
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.ko) { f.update(B.emptyInput(), this.target); this.enemies.forEach(e => e.step(this, { x: f.x + 9999, y: f.y })); if (++this.ko.t >= CFG.koTicks) this.rescue(); this.cam.update(f); return; }
      if (this.drop > 0) this.drop--;
      this.brk.forEach(b => { if (b.flash > 0) b.flash--; }); this.stepEntrances();
      // ladders: jump key (up) with no direction grabs a nearby rail; crouch key at the top climbs down; direction + jump leaps off
      if (this.climb && (f.state === 'hit' || f.state === 'ko' || f.state === 'move')) this.climb = null;
      if (!this.climb && ['idle', 'walk', 'crouch'].includes(f.state)) {
        const L = this.ladders.find(l => Math.abs(f.x - l.x) < 9 && f.y <= l.bottom + 1 && f.y >= l.top - 1);
        if (L && ((inp.pressed.jump && !inp.left && !inp.right && f.y >= L.bottom - 2) || (inp.crouch && f.y <= L.top + 1))) { this.climb = L; f.y = Math.max(L.top + 0.01, Math.min(L.bottom - 0.01, f.y + (f.y <= L.top + 1 ? 2 : -1))); f.buffer = f.buffer.filter(b => b.a !== 'jump'); inp = Object.assign({}, inp, { pressed: Object.assign({}, inp.pressed, { jump: false }) }); }
      }
      if (this.climb) {
        const L = this.climb, up = inp.jump, dn = inp.crouch; f.vx = 0; f.vy = 0; f.x += (L.x - f.x) * 0.35; f.y += (dn && !up ? 1.5 : 0) - (up && !dn ? 1.5 : 0); f.state = 'idle'; f.lift = 0; f.moveId = null; f.setAnim(up !== dn ? 'walk' : 'idle'); f.animT += up !== dn ? 1 : 0;
        if (inp.pressed.jump && (inp.left || inp.right)) { this.climb = null; f.state = 'air'; f.vy = -f.stats.jumpV * 0.8; f.vx = (inp.right ? 1 : -1) * f.stats.speed; f.facing = inp.right ? 1 : -1; f.setAnim('jump'); f.animT = 0; this.sfx('jump'); }
        else if (f.y <= L.top) { f.y = L.top; if (L.exit) f.x = L.x + L.exit; this.climb = null; this.sfx('step'); } else if (f.y >= L.bottom) { f.y = L.bottom; this.climb = null; }
        this.target.x = f.x + f.facing * 60; this.target.y = f.y; this.updateWaves(); this.enemies.forEach(e => e.step(this, f)); this.separate(); this.enemiesHit(); this.stepLoot(); this.cam.update(f); this.zoneName = this.zone().name; this.prompt = ''; return;
      }
      if (inp.crouch && inp.pressed.jump && f.y < this.lv.ground - 0.5 && ['idle', 'walk', 'crouch'].includes(f.state)) {
        const p = this.platforms.find(q => f.x >= q.x0 && f.x <= q.x1 && Math.abs(q.top - f.y) < 1.5); if (p) { this.dropSurface = p; this.drop = 14; f.y += 2; inp = Object.assign({}, inp, { pressed: Object.assign({}, inp.pressed, { jump: false }) }); f.buffer = f.buffer.filter(b => b.a !== 'jump'); }
      }
      // harvest a sample site: hold the feed key beside the tank
      const site = this.nearby('sample', 34), kind = site && this.lv.samples[site.sample]; const canHarvest = site && !this.harvested[site.sample] && ['idle', 'crouch', 'walk'].includes(f.state);
      if (canHarvest && inp.feed) { this.harvest = this.harvest && this.harvest.id === site.sample ? this.harvest : { id: site.sample, t: 0 }; this.harvest.t++; inp = Object.assign(B.emptyInput(), { crouch: true });
        if (this.harvest.t % 14 === 0) this.sfx('ui');
        if (this.harvest.t >= 70) { this.harvested[site.sample] = true; this.harvest = null; this.loot.push({ x: this.propX(site), y: this.lv.ground - 24, vx: 0, vy: -2.5, kind, t: 0, rest: false }); this.sfx('ok'); this.pop(f, 'SAMPLE', '#9cf0c4'); } } else this.harvest = null;
      if (f.state !== 'move' && f.state !== 'ko') f.st = Math.min(f.stats.stamina, f.st + 0.14); f.queue(inp); this.target.x = f.x + f.facing * 60; this.target.y = f.y; f.update(inp, this.target);
      f.x = Math.max(this.bounds.l, Math.min(this.bounds.r, f.x)); if (!this.gateOpen && f.x > this.lv.bounds.r) f.x = this.lv.bounds.r;
      if (this.lv.geo === 2 && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block')) { const g = this.floorAt(f); if (g !== f.y && Math.abs(g - f.y) <= 10) f.y = g; }      // follow ramps and stair flights without hopping
      this.updateWaves(); this.enemies.forEach(e => e.step(this, f)); this.separate(); this.playerHits(); this.enemiesHit(); this.stepLoot();
      this.enemies = this.enemies.filter(e => !(e.dead && e.t > 260));
      if (this.enemies.some(e => !e.dead) || this.waveState.some(w => w.started && !w.cleared)) this.surviveT++;
      if (this.contract && this.contract.kind === 'survive' && !this.contractDone) { this.cprog = Math.min(this.contract.n, Math.floor(this.surviveT / 60)); if (this.cprog >= this.contract.n) this.progress(0); }
      if (f.hp <= 0 && f.state !== 'ko') this.knockout();
      this.cam.update(f); this.zoneName = this.zone().name;
      const x = this.nearby('extract'), cs = this.waveState.some(w => w.started && !w.cleared);
      this.prompt = x ? (this.heldCount ? 'EXTRACT [' + B.Input.label('evolve') + '] - BANK ' + this.heldCount + ' ITEMS' : 'EXTRACT [' + B.Input.label('evolve') + ']') : (canHarvest ? 'HOLD [' + B.Input.label('feed') + '] HARVEST ' + B.MATERIALS[kind].short : '');
      { const ln = this.ladders.find(l => Math.abs(f.x - l.x) < 18 && f.y <= l.bottom + 1 && f.y >= l.top - 1 && ['idle', 'walk', 'crouch'].includes(f.state)); if (ln && !this.prompt) this.prompt = f.y >= ln.bottom - 2 ? 'LADDER  [' + B.Input.label('jump') + '] CLIMB' : 'LADDER  [' + B.Input.label('crouch') + '] CLIMB DOWN'; }
      this.extractNear = !!x; if (x && inp.pressed.evolve && !this.extracted) { this.extracted = true; this.emit('extract', x); }
    }
  }
  B.activeAtlas = B.feedingAtlas; B.Hunt = Hunt; B.HuntCamera = HuntCamera;
  // ---------------------------------------------------------------- rendering
  R.hunt = { layers: [true, true, true, true, true], names: ['far', 'mid', 'rear', 'world', 'fg'] };
  /** load one sector's painted set (data/<sector>.js `art`): atlas image + four parallax layers. Only S01 exists today; a new sector just supplies its own art block. */
  R.loadSector = async function (lv) {
    const art = lv.art || { dir: 'assets/feeding', layers: ['layer1_far', 'layer2_mid', 'layer3_rear', 'layer5_fg'] };
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src + '?v=' + B.VERSION; });
    [R.fAtlas, R.fFar, R.fMid, R.fRear, R.fFg] = await Promise.all(['atlas'].concat(art.layers).map(n => load(`${art.dir}/${n}.png`)));
  };
  R.loadFeeding = () => R.loadSector(B.feedingLevel);
  const spr = (ctx, kind, id, x, y, flip) => { const r = B.activeAtlas.rects[kind][id]; if (flip) { ctx.save(); ctx.translate(x + r[2], y); ctx.scale(-1, 1); ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); } else ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  const strip = (ctx, im, f, cam, yOff) => { const W = im.width, ox = -(Math.round(cam.x * f) % W) - (cam.x * f < 0 ? W : 0), oy = Math.round(-cam.y * f) + (yOff || 0); for (let x = ox; x < K.W; x += W) ctx.drawImage(im, x, oy); };
  /** a 1 px coloured silhouette around a sprite, so things you can use stand out from the painted wall behind them */
  const OUT = {};
  const outlined = (kind, id, col) => { const k = kind + id + col; if (OUT[k]) return OUT[k]; const r = B.activeAtlas.rects[kind][id], c = document.createElement('canvas'); c.width = r[2] + 4; c.height = r[3] + 4; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([dx, dy]) => g.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], 2 + dx, 2 + dy, r[2], r[3])); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return (OUT[k] = c); };
  const glow = (ctx, x, y, rx, ry, rgb, a) => { for (let i = 3; i >= 1; i--) { ctx.fillStyle = `rgba(${rgb},${(a / 3).toFixed(3)})`; ctx.fillRect(Math.round(x - rx * i / 3), Math.round(y - ry * i / 3), Math.round(rx * 2 * i / 3), Math.round(ry * 2 * i / 3)); } };
  R.huntScene = function (ctx, h, t, o) {
    if (h.lv.renderer === 'drain' && R.drainScene) return R.drainScene(ctx, h, t, o);
    o = o || {}; const lv = h.lv, cam = h.cam, cx = cam.ix, cy = cam.iy, L = R.hunt.layers, P = lv.parallax;
    ctx.fillStyle = '#0c2619'; ctx.fillRect(0, 0, K.W, K.H);
    if (L[0]) { strip(ctx, R.fFar, P.far, cam, 0); const oy = Math.round(-cam.y * P.far) + R.fFar.height; if (oy < K.H) { ctx.fillStyle = '#0c3326'; ctx.fillRect(0, oy, K.W, K.H - oy); } ctx.fillStyle = 'rgba(10,22,20,0.50)'; ctx.fillRect(0, 0, K.W, K.H); }       // distant hall: darker and greyer
    if (L[1]) { strip(ctx, R.fMid, P.mid, cam, 0); ctx.fillStyle = 'rgba(8,18,16,0.30)'; ctx.fillRect(0, 0, K.W, K.H); }
    // the painted `rear` strip (valves and pipes attached to nothing) is retired: every pipe now lives on the gameplay plane and connects to something
    if (L[3]) {
      ctx.save(); ctx.translate(-cx, -cy); const g = lv.ground, T = lv.tile, i0 = Math.max(0, Math.floor(cx / T) - 1), i1 = Math.ceil((cx + K.W) / T) + 1;
      // back props + platforms with their supports
      R.ceilings(ctx, lv, cx); R.walls(ctx, lv, cx);
      lv.walls.forEach(w => { if (w.x1 < cx || w.x0 > cx + K.W) return; const hh = w.rows * 47 + 27; ctx.fillStyle = 'rgba(4,10,8,0.34)'; ctx.fillRect(w.x0, g - hh, w.x1 - w.x0, hh); });   // push the wall back: the plane you walk on reads brighter than the wall behind it
      R.structure(ctx, lv, h, cx, t);
      Object.keys(lv.entrances || {}).forEach(id => { const en = lv.entrances[id]; if (en.x + 70 < cx || en.x > cx + K.W) return; R.entrance(ctx, lv, en, h.ent[id], t); });
      lv.props.forEach(p => { if (p.layer !== 'back' || p.sample) return; const r = B.activeAtlas.rects.props[p.s]; if (p.x + r[2] < cx - 4 || p.x > cx + K.W + 4) return; spr(ctx, 'props', p.s, p.x, p.y != null ? p.y : g - r[3]); });
      h.brk.forEach(b => { const r = B.activeAtlas.rects.props[b.s]; if (b.x + r[2] < cx - 4 || b.x > cx + K.W + 4) return;
        if (b.dead) { ctx.fillStyle = '#3a2a1c'; ctx.fillRect(b.x + 6, g - 3, r[2] - 12, 3); ctx.fillStyle = '#6a4a2c'; ctx.fillRect(b.x + 10, g - 5, 9, 2); ctx.fillRect(b.x + r[2] - 22, g - 4, 8, 2); return; }
        const bx = b.x + (b.flash > 0 ? (b.flash % 2 ? 1 : -1) : 0), pul = 0.55 + 0.35 * Math.sin(t * 0.08 + b.x), near = Math.abs(h.f.x - (b.x + r[2] / 2)) < 70 && Math.abs(h.f.y - g) < 30;
        ctx.globalAlpha = b.flash > 0 ? 1 : near ? 0.95 : pul; ctx.drawImage(outlined('props', b.s, '#ffc83a'), bx - 2, g - r[3] - 2); ctx.globalAlpha = 1;
        spr(ctx, 'props', b.s, bx, g - r[3]);
        if (b.hpNow < b.hp) { ctx.fillStyle = '#120a06'; const cx0 = b.x + (r[2] >> 1), cy0 = g - r[3] + 6; [[0, 0, 1, 9], [-1, 3, 1, 3], [1, 5, 1, 4], [-2, 8, 1, 3], [2, 2, 1, 3]].forEach(([dx, dy, w2, h2]) => ctx.fillRect(cx0 + dx, cy0 + dy, w2, h2)); }
        if (near) { R.text(ctx, 'BITE x' + Math.max(0, b.hpNow), b.x + r[2] / 2, g - r[3] - 12, '#ffc83a', { align: 'center', outline: true }); } });
      h.ladders.forEach(L => { if (L.x + 14 < cx || L.x - 14 > cx + K.W) return; ctx.save(); ctx.beginPath(); ctx.rect(L.x - 12, L.top - 3, 24, L.bottom - L.top + 3); ctx.clip(); for (let y = L.bottom; y > L.top - 36; y -= 36) spr(ctx, 'terrain', 33, L.x - 10, y - 39); ctx.restore(); });
      h.platforms.forEach(p => { const base = p.baseY != null ? p.baseY : g, sp = base - p.top; for (let y = base - 44; y > p.top + 20; y -= 44) { spr(ctx, 'terrain', 25, p.x + 6, Math.max(y, p.top + 26)); if (p.w > 100) spr(ctx, 'terrain', 25, p.x + p.w - 28, Math.max(y, p.top + 26)); }
        if (sp > 36) { const sx = p.x + (p.w > 100 ? 12 : p.w / 2 - 11); for (let y = p.top + sp - 44 + 2; y > p.top + 20; y -= 44) spr(ctx, 'terrain', 25, sx, y); } spr(ctx, 'terrain', p.sprite, p.x, p.top); });
      lv.railings.forEach(r => spr(ctx, 'terrain', r.s, r.x, g + r.y));
      for (let i = i0; i < i1; i++) { if (i * T >= lv.width) break; const id = lv.floorVariants[i] != null ? lv.floorVariants[i] : (i % 2 ? 1 : 0); spr(ctx, 'terrain', id, i * T, g); }
      ctx.fillStyle = 'rgba(255,214,140,0.55)'; ctx.fillRect(cx - 4, g, K.W + 8, 1); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(cx - 4, g - 1, K.W + 8, 1);
      h.platforms.forEach(p => { if (p.x1 < cx - 4 || p.x0 > cx + K.W + 4) return; ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(p.x0 - 3, p.top + 9, p.x1 - p.x0 + 6, 6); ctx.fillStyle = 'rgba(255,214,140,0.7)'; ctx.fillRect(p.x0 - 2, p.top, p.x1 - p.x0 + 4, 1); });
      // harvest tanks: drawn after the decks so no rim covers them; a pulsing outline and a bobbing marker until the sample is taken
      lv.props.forEach(p => { if (!p.sample) return; const r = B.activeAtlas.rects.props[p.s]; if (p.x + r[2] < cx - 4 || p.x > cx + K.W + 4) return; const py = p.y != null ? p.y : g - r[3], done = h.harvested[p.sample];
        if (!done) { ctx.globalAlpha = 0.55 + 0.4 * Math.sin(t * 0.09 + p.x); ctx.drawImage(outlined('props', p.s, '#9cf0c4'), p.x - 2, py - 2); ctx.globalAlpha = 1; }
        spr(ctx, 'props', p.s, p.x, py);
        if (done) { ctx.fillStyle = 'rgba(6,14,10,0.62)'; ctx.fillRect(p.x + 3, py + 8, r[2] - 6, r[3] - 14); }
        else { const mx = Math.round(p.x + r[2] / 2), my = py - 14 + Math.round(Math.sin(t * 0.1 + p.x) * 2); ctx.fillStyle = '#0c0608'; ctx.fillRect(mx - 8, my - 1, 16, 12); ctx.fillStyle = '#9cf0c4'; ctx.fillRect(mx - 7, my, 14, 10); R.text(ctx, 'F', mx, my + 1, '#0c0608', { align: 'center' }); ctx.fillStyle = '#9cf0c4'; ctx.fillRect(mx - 1, my + 11, 2, 2); } });
      R.exits(ctx, lv, h, cx, t);
      if (!h.gateOpen) { for (let y = 0; y < 80; y += 20) spr(ctx, 'terrain', 16, lv.solids[0].x - 8, g - 27 - y); }
      R.gate(ctx, lv, h, t);
      (o.world || []).forEach(fn => fn(ctx));
      lv.props.forEach(p => { if (p.layer === 'front') { const r = B.activeAtlas.rects.props[p.s]; spr(ctx, 'props', p.s, p.x, p.y); } });
      ctx.restore();
    }
    R.huntMotes(ctx, h);
    if (L[4]) strip(ctx, R.fFg, P.fg, cam, 0);
  };

  // ---------------------------------------------------------------- enemies, loot, atmosphere
  R.loadEnemies = async function () {
    const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src + '?v=' + B.VERSION; });
    R.eSheets = {}; const A = B.enemyAtlas;
    await Promise.all(Object.keys(A).map(async c => { R.eSheets[c] = {}; await Promise.all(Object.keys(A[c].anims).map(async a => { R.eSheets[c][a] = await load(`assets/enemies/${c}_${a}.png`); })); }));
  };
  const ICON = { biomass: ['..rRRr..', '.rRrrRr.', 'rRrRRrRr', 'RrRRRRrR', 'rRRrrRRr', '.rRRRRr.', '..rrrr..'], muscle: ['.pPPPp..', 'pPPpPPp.', 'PPpPPPPp', 'pPPPPpPP', '.pPPpPPp', '..pPPPp.', '...pp...'],
    bone: ['bb....bb', 'bBb..bBb', '.bBbbBb.', '..bBBb..', '.bBbbBb.', 'bBb..bBb', 'bb....bb'], neural: ['..vVVv..', '.vVuuVv.', 'vVuVVuVv', 'VuVvvVuV', 'vVuVVuVv', '.vVuuVv.', '..vvvv..'],
    rare: ['...yy...', '..yYYy..', '.yYwwYy.', 'yYwWWwYy', '.yYwwYy.', '..yYYy..', '...yy...'] };
  const PAL = { r: '#7a2418', R: '#c8553a', p: '#8a2c44', P: '#d4607a', b: '#a08a60', B: '#e8d4a0', v: '#5a2a78', V: '#b070d0', u: '#e8b8ff', y: '#a07018', Y: '#ffd040', w: '#fff0b0', W: '#ffffff' };
  R.icons = {}; if (typeof document !== 'undefined') Object.keys(ICON).forEach(k => { const c = document.createElement('canvas'); c.width = 10; c.height = 9; const g = c.getContext('2d'); g.fillStyle = '#0c0608';
    ICON[k].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => g.fillRect(x + 1 + dx, y + 1 + dy, 1, 1)); } }));
    ICON[k].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = PAL[ch]; g.fillRect(x + 1, y + 1, 1, 1); } })); R.icons[k] = c; });
  R.enemy = function (ctx, e) {
    const sheet = R.eSheets && R.eSheets[e.type] && R.eSheets[e.type][e.anim], meta = B.enemyAtlas[e.type]; if (!sheet) return; const a = meta.anims[e.anim], [cw, ch] = meta.cell;
    const fi = e.frame(a.n, a.fps, a.loop), x = Math.round(e.x), y = Math.round(e.y), flip = e.dir < 0 ? false : true; // art faces right
    ctx.fillStyle = 'rgba(8,4,6,0.5)'; const rx = e.def.shadow, gy = Math.round(e.air ? e.h.floorAt({ x: e.x, y: e.y - 8 }) : e.y), sc = e.air ? 0.7 : 1;
    if (!e.dead || e.type !== 'shellback') { ctx.fillRect(x - Math.round(rx * sc), gy, Math.round(rx * sc) * 2, 1); ctx.fillRect(x - Math.round(rx * 0.6 * sc), gy + 1, Math.round(rx * 1.2 * sc), 1); }
    const draw = (c, ox, oy) => { c.save(); c.translate(ox, oy); if (e.dir < 0) { c.scale(-1, 1); } c.drawImage(sheet, fi * cw, 0, cw, ch, -Math.floor(cw / 2), -ch, cw, ch); c.restore(); };
    if (e.dead && e.t > 200) ctx.globalAlpha = Math.max(0, 1 - (e.t - 200) / 60);
    draw(ctx, x, y);
    const overlay = (col, al) => { const fc = R.eFlash || (R.eFlash = document.createElement('canvas')); if (fc.width !== cw + 8) { fc.width = cw + 8; fc.height = ch + 8; } const g = fc.getContext('2d'); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, fc.width, fc.height); draw(g, Math.floor(fc.width / 2), ch + 4); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, fc.width, fc.height); ctx.globalAlpha = al; ctx.drawImage(fc, x - Math.floor(fc.width / 2), y - ch - 4); };
    if (e.rare && !e.dead) overlay('#ffd040', 0.30 + 0.12 * Math.sin(e.at * 0.12));
    if (e.flash > 0) overlay('#fff', 0.7);
    ctx.globalAlpha = 1;
    if (!e.dead && e.hp < e.max) { const w = 22; ctx.fillStyle = '#1b0e10'; ctx.fillRect(x - 11, y - ch - 5, w, 3); ctx.fillStyle = '#b8402e'; ctx.fillRect(x - 11, y - ch - 5, Math.round(w * Math.max(0, e.hp) / e.max), 3); }
  };
  const LOOTCOL = { biomass: '255,110,80', muscle: '255,110,160', bone: '255,235,170', neural: '200,140,255', rare: '255,220,70' };
  R.loot = function (ctx, h) { h.loot.forEach(l => { const ic = R.icons[l.kind], bob = l.rest ? Math.round(Math.sin((h.frame + l.x) * 0.1) * 2) : 0, x = Math.round(l.x), gy = Math.round(h.floorAt({ x: l.x, y: l.y - 4 })), col = LOOTCOL[l.kind], pul = 0.5 + 0.5 * Math.sin((h.frame + l.x) * 0.12);
    if (l.rest) { ctx.fillStyle = `rgba(${col},${(0.10 + 0.10 * pul).toFixed(2)})`; ctx.fillRect(x - 3, gy - 34, 6, 34); ctx.fillStyle = `rgba(${col},0.22)`; ctx.fillRect(x - 1, gy - 34, 2, 34); }      // a thin beam of light so a drop reads from across the room
    glow(ctx, x, l.y - 3 + bob, 11, 8, col, 0.10 + 0.12 * pul); ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(x - 5, gy, 10, 1); ctx.fillRect(x - 3, gy + 1, 6, 1);
    ctx.drawImage(ic, 0, 0, 10, 9, x - 8, Math.round(l.y) - 16 + bob, 16, 14);
    if (l.rest && (h.frame + (l.x | 0)) % 60 < 4) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 4, Math.round(l.y) - 14 + bob, 2, 2); } }); };
  /** emergency-light flicker, door glow, drifting dust: drawn over the world, under the foreground silhouettes */
  R.huntAtmos = function (ctx, h, t) {
    const lv = h.lv;
    lv.props.forEach((p, i) => {
      if (p.s === 7 || p.s === 8) { const r = B.activeAtlas.rects.props[p.s], cx = p.x + r[2] / 2, cy = (p.y != null ? p.y : lv.ground - r[3]) + r[3] / 2; const fl = 0.07 + 0.04 * Math.sin(t * 0.09 + i * 2) + (((t + i * 53) % 233) < 4 ? -0.06 : 0);
        ctx.fillStyle = `rgba(255,70,40,${Math.max(0, fl)})`; ctx.fillRect(cx - 12, cy - 10, 24, 20); ctx.fillRect(cx - 20, cy - 14, 40, 28); }
    });
  };
  // ---------------------------------------------------------------- structure: wall bands, entrances
  const WSET = { clean: [[48, 49, 45, 46], [49, 48, 46, 45]], chamber: [[44, 46, 47, 45], [45, 47, 48, 46]], pipes: [[45, 50, 52, 51], [51, 45, 52, 50], [50, 52, 45, 46]], damaged: [[44, 46, 47, 50], [46, 44, 50, 47]], deep: [[44, 47, 52, 50], [46, 52, 44, 51], [47, 50, 44, 52]] };
  const WTINT = { chamber: 'rgba(10,60,30,0.14)', damaged: 'rgba(170,20,10,0.17)', deep: 'rgba(0,0,0,0.30)' };
  const sprTo = (g, kind, id, x, y) => { const r = B.activeAtlas.rects[kind][id]; g.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  const G_GROUND = 236;
  const wallCanvas = seg => {
    if (seg._cv) return seg._cv; const S = WSET[seg.style], H = seg.rows * 47 + 27, W = seg.x1 - seg.x0, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; const T = B.activeAtlas.rects.terrain;
    for (let r = 0; r < seg.rows; r++) { let x = 0, i = 0; const y = H - (r + 1) * 47, row = S[r % S.length]; while (x < W) { const id = row[(i * 3 + r * 2 + (seg.x0 / 20 | 0)) % row.length]; sprTo(g, 'terrain', id, x, y); x += T[id][2] - 1; i++; } }
    const pil = x => { for (let k = 0; k * 44 < seg.rows * 47 + 4; k++) sprTo(g, 'terrain', 25, x, H - (k + 1) * 44 + 2); };
    pil(0); pil(W - 22); for (let x = 150; x < W - 60; x += 170 + ((x * 7) % 40)) pil(x);
    let x = 0, i = 0; const cor = [10, 11, 12]; while (x < W) { const id = cor[(i + (seg.x0 / 20 | 0)) % 3]; sprTo(g, 'terrain', id, x, 0); x += T[id][2] - 1; i++; }
    if (WTINT[seg.style]) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = WTINT[seg.style]; g.fillRect(0, 0, W, H); }
    const T0 = G_GROUND - H; (window.BTK.feedingLevel.windows || []).forEach(w => { if (w.x0 >= seg.x0 && w.x1 <= seg.x1) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(w.x0 - seg.x0, w.y0 - T0, w.x1 - w.x0, w.y1 - w.y0); g.globalCompositeOperation = 'source-over'; } });
    return (seg._cv = cv);
  };
  R.walls = function (ctx, lv, cx) { lv.walls.forEach(seg => { if (seg.x1 < cx || seg.x0 > cx + K.W) return; const cv = wallCanvas(seg); ctx.drawImage(cv, seg.x0, lv.ground - cv.height); }); };
  // ---------------------------------------------------------------- architecture: ceilings, columns, doorways, pipes, exits
  const stackV = (ctx, kind, id, x, y0, y1, step) => { const r = B.activeAtlas.rects[kind][id]; ctx.save(); ctx.beginPath(); ctx.rect(x - 1, y0, r[2] + 2, y1 - y0); ctx.clip(); for (let y = y1 - r[3]; y > y0 - r[3]; y -= (step || r[3] - 2)) spr(ctx, kind, id, x, y); ctx.restore(); };
  const tileH = (ctx, id, x0, x1, y) => { const r = B.activeAtlas.rects.props[id]; ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 1, x1 - x0, r[3] + 2); ctx.clip(); for (let x = x0; x < x1; x += r[2] - 6) spr(ctx, 'props', id, x, y); ctx.restore(); };
  R.ceilings = function (ctx, lv, cx) {
    lv.rooms.forEach(r => { if (r.x1 < cx || r.x0 > cx + K.W) return; const w = r.x1 - r.x0, y0 = -140;
      ctx.fillStyle = '#0b0807'; ctx.fillRect(r.x0, y0, w, r.ceil - y0);
      for (let x = r.x0 + 10; x < r.x1; x += 64) { ctx.fillStyle = '#17100c'; ctx.fillRect(x, y0, 7, r.ceil - y0); ctx.fillStyle = '#26180f'; ctx.fillRect(x, y0, 1, r.ceil - y0); }
      ctx.fillStyle = '#2a190f'; ctx.fillRect(r.x0, r.ceil - 5, w, 3); ctx.fillStyle = '#5a3a1e'; ctx.fillRect(r.x0, r.ceil - 6, w, 1); ctx.fillStyle = '#0a0605'; ctx.fillRect(r.x0, r.ceil - 2, w, 2);       // girder lip
      for (let x = r.x0 + 12; x < r.x1; x += 24) { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x, r.ceil - 4, 1, 1); } });
  };
  R.structure = function (ctx, lv, h, cx, t) {
    const g = lv.ground, rm = x => lv.rooms.find(r => x >= r.x0 && x < r.x1) || lv.rooms[lv.rooms.length - 1], cy = Math.round(h.cam.y);
    // window frames: sill, lintel, mullions every 40 px, a faint glass sheen
    (lv.windows || []).forEach(w => { if (w.x1 < cx || w.x0 > cx + K.W) return; const ww = w.x1 - w.x0, hh = w.y1 - w.y0;
      ctx.fillStyle = 'rgba(120,200,170,0.07)'; ctx.fillRect(w.x0, w.y0, ww, hh); ctx.fillStyle = 'rgba(190,240,215,0.07)'; for (let k = 0; k < ww; k += 22) ctx.fillRect(w.x0 + k, w.y0, 4, hh);
      ctx.fillStyle = '#1a0f0a'; ctx.fillRect(w.x0 - 3, w.y0 - 3, ww + 6, 3); ctx.fillRect(w.x0 - 3, w.y1, ww + 6, 4); ctx.fillRect(w.x0 - 3, w.y0 - 3, 3, hh + 7); ctx.fillRect(w.x1, w.y0 - 3, 3, hh + 7);
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(w.x0 - 3, w.y0 - 4, ww + 6, 1); ctx.fillRect(w.x0 - 3, w.y1 + 4, ww + 6, 1); ctx.fillStyle = '#3a2418'; for (let k = 40; k < ww - 8; k += 40) ctx.fillRect(w.x0 + k, w.y0, 3, hh); });
    // pipes: horizontal runs and risers, with joint collars where they meet
    lv.pipes.forEach(q => { if (q.x1 < cx || q.x0 > cx + K.W) return; tileH(ctx, 13, q.x0, q.x1, q.y); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(q.x0, q.y + 23, q.x1 - q.x0, 2); });
    lv.risers.forEach(q => { if (q.x + 19 < cx || q.x > cx + K.W) return; stackV(ctx, 'props', 19, q.x, q.y0, q.y1, 36); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(q.x + 19, q.y0, 2, q.y1 - q.y0); });
    // columns: braced full-height supports from the floor to the ceiling of the room they stand in
    lv.columns.forEach(x => { if (x + 20 < cx || x - 20 > cx + K.W) return; const top = Math.min(rm(x - 2).ceil, rm(x + 2).ceil); stackV(ctx, 'terrain', 26, x - 16, top, g, 41); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 17, top, 3, g - top); });
    // doorways: a real opening in the wall: dark room beyond, posts, hazard lintel, the door leaf retracted into the lintel, emergency lamps beside it
    lv.doorways.forEach(d => { if (d.x + 60 < cx || d.x - 60 > cx + K.W) return; const x = d.x, ow = 52, top = g - 72;
      ctx.fillStyle = '#050d09'; ctx.fillRect(x - ow / 2, top, ow, 72); ctx.fillStyle = 'rgba(156,240,196,0.05)'; ctx.fillRect(x - ow / 2, top, ow, 72); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - ow / 2, g - 3, ow, 3);
      ctx.save(); ctx.beginPath(); ctx.rect(x - ow / 2, top, ow, 72); ctx.clip(); spr(ctx, 'props', 3, x - 25, top - (d.damaged ? 46 : 52)); ctx.restore();
      stackV(ctx, 'terrain', 24, x - ow / 2 - 20, top, g, 40); stackV(ctx, 'terrain', 24, x + ow / 2, top, g, 40);
      spr(ctx, 'props', 12, x - 30, top - 19); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 30, top, 61, 2);
      const blink = Math.floor(t / 14) % 2; ctx.fillStyle = d.damaged ? (blink ? '#ff3a2a' : '#5a1410') : '#f5b53a'; ctx.fillRect(x - 3, top - 24, 6, 3);
      if (d.damaged) { spr(ctx, 'props', 29, x - 18, g - 16); spr(ctx, 'props', 31, x + 6, top - 12); }
      if (d.gantry) { const gt = g - 84, gt0 = gt - 66; ctx.fillStyle = '#050d09'; ctx.fillRect(x - ow / 2, gt0, ow, 66); ctx.fillStyle = 'rgba(156,240,196,0.05)'; ctx.fillRect(x - ow / 2, gt0, ow, 66); spr(ctx, 'props', 12, x - 30, gt0 - 19); stackV(ctx, 'terrain', 24, x - ow / 2 - 20, gt0, gt - 2, 40); stackV(ctx, 'terrain', 24, x + ow / 2, gt0, gt - 2, 40); } });
  };
  /** the blast gate between the research chamber and the deep annex: frame, lintel, a light that is red while it is locked and green once open */
  R.gate = function (ctx, lv, h, t) {
    const g = lv.ground, x = lv.solids[0].x + 7, top = g - 84; stackV(ctx, 'terrain', 24, x - 30, top, g, 40); stackV(ctx, 'terrain', 24, x + 10, top, g, 40); spr(ctx, 'props', 12, x - 30, top - 19);
    ctx.fillStyle = h.gateOpen ? '#7affb0' : (Math.floor(t / 20) % 2 ? '#ff3a2a' : '#6a1410'); ctx.fillRect(x - 4, top - 6, 8, 3); if (h.gateOpen) { ctx.fillStyle = 'rgba(122,255,176,0.10)'; ctx.fillRect(x - 12, top, 24, g - top); }
  };
  /** extraction bays: a lit doorway with an EXIT sign and green chevrons on the floor that lead toward it */
  R.exits = function (ctx, lv, h, cx, t) {
    const g = lv.ground; lv.props.forEach(p => { if (!p.extract) return; const r = B.activeAtlas.rects.props[p.s], mx = p.x + r[2] / 2; if (mx + 90 < cx || mx - 90 > cx + K.W) return; const pul = 0.5 + 0.5 * Math.sin(t * 0.08);
      ctx.fillStyle = 'rgba(122,255,176,' + (0.05 + 0.05 * pul).toFixed(3) + ')'; ctx.fillRect(p.x - 6, g - r[3] - 4, r[2] + 12, r[3] + 4);
      ctx.fillStyle = '#0c0608'; ctx.fillRect(mx - 20, g - r[3] - 34, 40, 11); ctx.fillStyle = 'rgba(122,255,176,' + (0.7 + 0.3 * pul).toFixed(2) + ')'; ctx.fillRect(mx - 19, g - r[3] - 33, 38, 9); R.text(ctx, 'EXIT', mx, g - r[3] - 32, '#0c2a18', { align: 'center', shadow: false });
      for (let k = 0; k < 4; k++) for (const side of [-1, 1]) { const dx = side * (28 + k * 12), on = ((Math.floor(t / 8) + k) % 4) === 0, a = on ? 0.95 : 0.35, x = mx + dx; ctx.fillStyle = 'rgba(122,255,176,' + a + ')'; ctx.fillRect(x - side * 1, g + 6, 2, 1); ctx.fillRect(x, g + 5, 2, 1); ctx.fillRect(x + side * 1, g + 4, 2, 1); ctx.fillRect(x, g + 3, 2, 1); ctx.fillRect(x - side * 1, g + 2, 2, 1); } });
  };
  /** doors slide up, vents rattle then drop their grate, nests swell and burst, tanks glow, crack and shatter */
  R.entrance = function (ctx, lv, en, E, t) {
    const g = lv.ground, warn = E.state === 'warn', k = E.t, P = (kind, id) => B.activeAtlas.rects[kind][id];
    if (en.kind === 'door') {
      const open = warn ? Math.min(1, k / 26) : E.state === 'open' ? (E.t < 80 ? 1 : Math.max(0, 1 - (E.t - 80) / 20)) : 0;
      ctx.fillStyle = '#26160e'; ctx.fillRect(en.x - 4, g - 68, 59, 68); ctx.fillStyle = '#050d09'; ctx.fillRect(en.x - 1, g - 65, 53, 65);
      if (open > 0) { ctx.fillStyle = 'rgba(156,240,196,' + (0.10 + 0.22 * open) + ')'; ctx.fillRect(en.x - 1, g - 65, 53, 65); ctx.fillStyle = 'rgba(156,240,196,0.5)'; ctx.fillRect(en.x + 6, g - 2, 39, 2); }
      ctx.save(); ctx.beginPath(); ctx.rect(en.x - 1, g - 65, 53, 65); ctx.clip(); spr(ctx, 'props', 3, en.x, g - 63 - Math.round(open * 58)); ctx.restore();
      if (warn || E.state === 'open') { ctx.fillStyle = Math.floor(t / 6) % 2 ? '#ff3a2a' : '#6a1410'; ctx.fillRect(en.x + 22, g - 72, 8, 3); }
    } else if (en.kind === 'vent') {
      const sx = warn ? (k % 4 < 2 ? 1 : -1) : 0;
      if (E.state === 'spent' || (E.state === 'warn' && k > 40)) { ctx.fillStyle = '#26160e'; ctx.fillRect(en.x - 1, en.y - 1, 47, 37); ctx.fillStyle = '#050d09'; ctx.fillRect(en.x + 2, en.y + 2, 41, 31); ctx.fillStyle = 'rgba(156,240,196,0.12)'; ctx.fillRect(en.x + 2, en.y + 2, 41, 31); }
      else spr(ctx, 'props', 9, en.x + sx, en.y);
    } else if (en.kind === 'nest') {
      const pulse = warn ? 1 + Math.round(Math.sin(k * 0.5) * 2 + k / 20) : Math.round(Math.sin(t * 0.06 + en.x) * 1), r = P('props', 28);
      if (E.state === 'spent') { ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], en.x, g - 14, r[2], 14); }
      else { ctx.drawImage(R.fAtlas, r[0], r[1], r[2], r[3], en.x - (pulse > 0 ? 1 : 0), g - r[3] - pulse, r[2] + (pulse > 0 ? 2 : 0), r[3] + pulse); if (warn) { ctx.fillStyle = 'rgba(255,60,40,' + (0.12 + 0.12 * Math.sin(k * 0.6)) + ')'; ctx.fillRect(en.x - 6, g - 34, 68, 34); } }
    } else if (en.kind === 'tank') {
      if (E.state === 'spent') { spr(ctx, 'props', 1, en.x - 2, g - P('props', 1)[3]); ctx.fillStyle = 'rgba(156,240,196,0.25)'; ctx.fillRect(en.x - 4, g - 2, 56, 2); }
      else { spr(ctx, 'props', 0, en.x + (warn && k > 30 ? (k % 2 ? 1 : -1) : 0), g - P('props', 0)[3]); if (warn) { ctx.fillStyle = 'rgba(190,255,200,' + (0.10 + 0.25 * (k / 46)) + ')'; ctx.fillRect(en.x + 4, g - 78, 40, 76); if (k > 30) { ctx.fillStyle = '#e8f4e8'; ctx.fillRect(en.x + 14, g - 60, 1, 22); ctx.fillRect(en.x + 15, g - 40, 6, 1); ctx.fillRect(en.x + 30, g - 52, 1, 18); } } }
    }
  };
  R.huntMotes = function (ctx, h) { h.motes.forEach(m => { m.x = (m.x + m.vx - h.cam.ix * 0.0 + K.W) % K.W; m.y += m.vy; if (m.y < 0) m.y = K.H; ctx.fillStyle = 'rgba(190,230,170,0.3)'; ctx.fillRect(Math.round((m.x - h.cam.x * 0.25 % K.W + K.W) % K.W), Math.round(m.y), 1, 1); }); };
})();
