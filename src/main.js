/* Game shell: loop, screens (title, controls, match, pause, end), overlays. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, In = B.Input, A = B.Audio;
  const SETTINGS = { difficulty: 'normal', volume: 0.5, timer: 60 };
  try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('btk.settings') || '{}')); } catch (e) {}
  const saveSettings = () => { try { localStorage.setItem('btk.settings', JSON.stringify(SETTINGS)); } catch (e) {} };

  class Game {
    constructor(canvas, opts) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.ctx.imageSmoothingEnabled = false; this.opts = opts || {};
      this.state = 'loading'; this.t = 0; this.acc = 0; this.last = 0; this.sel = 0; this.menuSel = 0; this.progress = 0; this.fps = { dt: 0, avg: 16.7, worst: 0, frames: 0 };
      this.player = B.creatures.stage2; this.enemy = B.creatures.leechFirst; this.cam = new B.Camera(); this.mode = 'free'; this.debug = {}; this.speed = 1; this.paused = false; this.stepOnce = false;
      this.title = null; this.match = null; this.ai = null; this.dummy = null; this.hooks = {};
      window.addEventListener('resize', () => this.fit()); document.addEventListener('visibilitychange', () => { if (document.hidden && (this.state === 'match' || this.state === 'training')) this.pause(); });
      this.fit();
    }
    fit() { const s = this.opts.scale || Math.max(1, Math.floor(Math.min(window.innerWidth / K.W, window.innerHeight / K.H))); this.scale = s; this.canvas.style.width = K.W * s + 'px'; this.canvas.style.height = K.H * s + 'px'; }
    async boot() {
      In.load(); In.attach(window); A.vol = SETTINGS.volume;
      window.addEventListener('keydown', () => A.init(), { once: false });
      requestAnimationFrame(t => this.frame(t));
      B.Save.load(); const all = Object.values(B.creatures).filter((d, i, a) => a.indexOf(d) === i);
      await R.loadAll(all, p => { this.progress = p; }); R.lift(all); await R.loadFeeding(); await R.loadEnemies();
      this.title = new B.Match(B.creatures.stage2, B.creatures.leechFirst); this.cam.snap(this.title.fighters); this.state = this.opts.startState || 'title';
      if (this.opts.onReady) this.opts.onReady(this);
    }
    // ---- the story: Training -> Evolution -> first official fight -> reward
    S() { return B.Save.data; }
    startTraining() {
      const d = this.S(); this.mode = 'training'; const tr = this.train = new B.Training(B.STAGES[1], { biomass: d.biomass });
      tr.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); tr.say('HUNT THE SPECIMEN: [' + In.label('atk') + '] BITE, [' + In.label('high') + '/' + In.label('low') + '] HIGH/LOW, [' + In.label('block') + '] BLOCK');
      this.cam.snap([tr.f]); this.state = 'training'; this.menuSel = 0; this.t = 0; this.back = 'training';
    }
    startHunt(def, o) {
      o = o || {}; const d = this.S(), lv = B.feedingLevel; def = def || B.STAGES[Math.max(1, d.stage)]; const stage = Math.max(1, B.STAGES.indexOf(def)); this.mode = 'hunt';
      const h = this.hunt = new B.Hunt(def, lv, { stage, contract: B.nextContract(stage, d.contractsDone), lootMul: Math.max(0.35, 1 - 0.3 * (d.hunts || 0)), diff: o.diff || 1 });
      h.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); h.on('extract', () => this.extract()); h.on('contract', c => { d.money += c.bonus; (d.contractsDone = d.contractsDone || []).push(c.id); B.Save.save(); });
      this.state = 'hunt'; this.back = 'hunt'; this.t = 0; this.menuSel = 0;
    }
    // ---- extraction: bank what the hunt carried, then the laboratory exchange
    extract() {
      const h = this.hunt, d = this.S(), n = h.heldCount; d.inv = d.inv || {}; B.MAT_ORDER.forEach(k => { d.inv[k] = (d.inv[k] || 0) + (h.held[k] || 0); }); d.hunts = (d.hunts || 0) + 1; d.extractions = (d.extractions || 0) + 1; B.Save.save();
      this.lab = { sel: 0, qty: {}, msg: n ? 'EXTRACTED - ' + n + ' ITEMS BANKED' : 'EXTRACTED' }; this.state = 'lab'; this.menuSel = 0; B.sound('ok');
    }
    surplus(k) { const d = this.S(), req = B.EVO_REQ[d.stage] || {}; return Math.max(0, ((d.inv || {})[k] || 0) - (req[k] || 0)); }
    canEvolve() { const d = this.S(), req = B.EVO_REQ[d.stage]; return !!req && Object.keys(req).every(k => ((d.inv || {})[k] || 0) >= req[k]); }
    labActions() {
      const d = this.S(), a = [{ id: 'surplus', label: 'SELL ALL SURPLUS (KEEPS WHAT EVOLUTION NEEDS)', on: B.MAT_ORDER.some(k => this.surplus(k) > 0) }];
      if (d.stage === 1) a.push({ id: 'evolve', label: this.canEvolve() ? 'EVOLVE: STAGE I -> STAGE II' : 'EVOLVE: NEED ' + Object.keys(B.EVO_REQ[1]).map(k => B.EVO_REQ[1][k] + ' ' + B.MATERIALS[k].short).join(' + '), on: this.canEvolve() });
      else if (d.firstFight !== 'won') a.push({ id: 'fight', label: 'FIRST OFFICIAL CONTRACT: FIGHT THE LEECH', on: true });
      a.push({ id: 'hunt', label: 'RETURN TO THE FEEDING GROUNDS', on: true }); return a;
    }
    labKey(k) {
      const lab = this.lab, acts = this.labActions(), n = 5 + acts.length, d = this.S(); d.inv = d.inv || {};
      if (k === 'up') lab.sel = (lab.sel + n - 1) % n; else if (k === 'down') lab.sel = (lab.sel + 1) % n; else if (k === 'back') return this.startHunt();
      else if ((k === 'left' || k === 'right') && lab.sel < 5) { const m = B.MAT_ORDER[lab.sel], have = d.inv[m] || 0; lab.qty[m] = Math.max(1, Math.min(have || 1, (lab.qty[m] || 1) + (k === 'right' ? 1 : -1))); }
      else if (k === 'ok') {
        if (lab.sel < 5) { const m = B.MAT_ORDER[lab.sel], q = Math.min(lab.qty[m] || 1, d.inv[m] || 0); if (q > 0) { const req = (B.EVO_REQ[d.stage] || {})[m] || 0, cut = Math.max(0, req - ((d.inv[m] || 0) - q)); d.inv[m] -= q; d.money += q * B.MATERIALS[m].price; lab.msg = 'SOLD ' + q + ' ' + B.MATERIALS[m].short + ' FOR $' + q * B.MATERIALS[m].price + (cut ? ' - NOW SHORT FOR EVOLUTION' : ''); B.sound('loot'); lab.qty[m] = 1; B.Save.save(); } }
        else { const a = acts[lab.sel - 5]; if (!a || !a.on) { B.sound('ui'); return; }
          if (a.id === 'surplus') { let tot = 0; B.MAT_ORDER.forEach(m => { const s = this.surplus(m); if (s > 0) { d.inv[m] -= s; tot += s * B.MATERIALS[m].price; } }); d.money += tot; lab.msg = 'SOLD SURPLUS FOR $' + tot; B.sound('loot'); B.Save.save(); }
          else if (a.id === 'evolve') this.evolveFromLab(); else if (a.id === 'fight') this.startFight(); else this.startHunt(); }
      }
    }
    evolveFromLab() { const d = this.S(), req = B.EVO_REQ[d.stage]; Object.keys(req).forEach(k => { d.inv[k] -= req[k]; }); d.biomass = req.biomass || 0; B.Save.save(); this.startEvolve(); }
    startEvolve() {
      const d = this.S(); this.ev = { t: 0, dur: 13 * 40, from: d.biomass || B.TRAIN.goal }; this.state = 'evolve'; B.sound('guardbreak');
    }
    finishEvolve() {
      const d = this.S(); d.stage = 2; d.biomass = 0; d.evolved = true; d.firstFight = 'pending'; d.unlocked.stages = [1, 2]; B.Save.save(); this.state = 'card'; this.menuSel = 0; B.sound('ok');
    }
    startFight() {
      const d = this.S(); this.mode = 'story'; this.player = B.STAGES[d.stage]; this.enemy = B.creatures.leechFirst; this.newMatch({ story: true }); this.back = 'match';
    }
    storyEnd() {
      const m = this.match, d = this.S(), won = m.result && m.result.winner === 0; if (this.rewarded) return; this.rewarded = true;
      if (won) { d.firstFight = 'won'; d.wins++; d.money += 150; this.reward = 150; } else { d.losses++; this.reward = 0; }
      B.Save.save();
    }
    newMatch(opts) {
      this.rewarded = false; if (!(opts && opts.story)) this.mode = 'free';
      const m = this.match = new B.Match(this.player, this.enemy, Object.assign({ timer: SETTINGS.timer }, opts || {})); this.cam.snap(m.fighters);
      m.on('sfx', n => { if (!this.muteSfx) B.sound(n); });
      this.ai = new B.AI(m, 1, SETTINGS.difficulty); this.ghost = [1, 1]; this.t = 0; this.state = 'match'; this.menuSel = 0;
      if (this.hooks.newMatch) this.hooks.newMatch(m);
    }
    pause() { if ((this.state === 'match' && this.match.phase !== 'over') || this.state === 'training' || this.state === 'hunt') { this.back = this.state; this.state = 'pause'; this.menuSel = 0; B.sound('ui'); } }
    // ------------------------------------------------------------------ loop
    frame(now) {
      requestAnimationFrame(t => this.frame(t));
      const dt = Math.min(100, now - (this.last || now)); this.last = now;
      this.fps.dt = dt; this.fps.avg += (dt - this.fps.avg) * 0.05; this.fps.worst = Math.max(dt, this.fps.worst * 0.99);
      this.acc += dt * this.speed; let n = 0;
      while (this.acc >= 1000 / 60 && n < 6) { this.acc -= 1000 / 60; this.tick(); n++; }
      if (this.acc > 1000) this.acc = 0;
      const t0 = performance.now(); this.draw(); this.fps.draw = performance.now() - t0;
    }
    tick() {
      if (this.hooks.tick && this.hooks.tick()) return;
      this.t++; let k; while ((k = In.menu())) this.menuKey(k);
      if (this.state === 'title') { const m = this.title; m.step(B.emptyInput(), B.emptyInput()); if (m.phase !== 'intro') { m.phase = 'intro'; m.pt = 0; } }
      else if (this.state === 'training') {
        const inp = In.poll(); if (inp.pause) { this.pause(); return; } const tr = this.train; tr.step(inp); this.cam.update([tr.f]);
        if (tr.ready && inp.pressed.evolve) { const d = this.S(); d.biomass = tr.biomass; B.Save.save(); this.startEvolve(); }
        if (tr.frame % 120 === 0) { this.S().biomass = tr.biomass; B.Save.save(); }
      } else if (this.state === 'hunt') { const inp = In.poll(); if (inp.pause) { this.pause(); return; } if (this.paused && !this.stepOnce) return; this.stepOnce = false; this.hunt.step(inp);
      } else if (this.state === 'lab') { const inp = In.poll(); if (inp.pressed.evolve && this.canEvolve()) this.evolveFromLab();
      } else if (this.state === 'evolve') { if (++this.ev.t >= this.ev.dur) this.finishEvolve(); }
      else if (this.state === 'match') {
        const inp = In.poll(); if (inp.pause) { this.pause(); return; }
        if (this.paused && !this.stepOnce) return; this.stepOnce = false;
        const m = this.match; if (m.phase === 'ko' && m.koT < 70 && this.t % 2) return;     // brief slow motion on the knockout
        const other = this.dummy ? this.dummy(m, 1) : this.ai.input();
        m.step(this.hooks.input ? this.hooks.input(inp) : inp, other); this.cam.update(m.fighters);
        if (m.phase === 'over' && this.state === 'match') { this.state = 'end'; this.menuSel = 0; if (this.mode === 'story') this.storyEnd(); }
      }
    }
    // ------------------------------------------------------------------ menus
    items() {
      if (this.state === 'title') { const d = ['DIFFICULTY  < ' + SETTINGS.difficulty.toUpperCase() + ' >', 'CONTROLS', 'VOLUME  < ' + Math.round(SETTINGS.volume * 10) + ' >']; return (B.Save.has() ? ['CONTINUE', 'NEW GAME'] : ['NEW GAME']).concat(d); }
      if (this.state === 'pause') return this.back === 'training' || this.back === 'hunt' ? ['RESUME', 'CONTROLS', 'QUIT TO TITLE'] : ['RESUME', 'REMATCH', 'CONTROLS', 'QUIT TO TITLE'];
      if (this.state === 'end') return this.mode === 'story' ? ['REMATCH', 'BACK TO THE LAB', 'QUIT TO TITLE'] : ['REMATCH', 'QUIT TO TITLE'];
      if (this.state === 'card') return ['BEGIN THE FIRST FIGHT'];
      return [];
    }
    again() { if (this.mode === 'story') this.startFight(); else this.newMatch(); }
    menuKey(k) {
      if (this.state === 'controls') return this.controlsKey(k); if (this.state === 'lab') return this.labKey(k);
      const it = this.items(); if (!it.length) return;
      if (k === 'up') { this.menuSel = (this.menuSel + it.length - 1) % it.length; B.sound('ui'); }
      else if (k === 'down') { this.menuSel = (this.menuSel + 1) % it.length; B.sound('ui'); }
      else if (k === 'rematch' && this.state === 'end') { this.again(); }
      else if (k === 'left' || k === 'right') {
        const d = k === 'right' ? 1 : -1, s = it[this.menuSel] || '';
        if (this.state === 'title' && s.startsWith('DIFFICULTY')) { const L = ['easy', 'normal', 'hard']; SETTINGS.difficulty = L[(L.indexOf(SETTINGS.difficulty) + d + 3) % 3]; saveSettings(); B.sound('ui'); }
        if (this.state === 'title' && s.startsWith('VOLUME')) { SETTINGS.volume = Math.max(0, Math.min(1, Math.round((SETTINGS.volume + d * 0.1) * 10) / 10)); A.setVol(SETTINGS.volume); saveSettings(); B.sound('ui'); }
      } else if (k === 'ok') {
        B.sound('ok'); const s = it[this.menuSel];
        if (s === 'NEW GAME') { B.Save.reset(); this.startHunt(); }
        else if (s === 'CONTINUE') { const n = B.Save.next(); if (n === 'hunt') this.startHunt(); else if (n === 'fight') { this.lab = { sel: 0, qty: {}, msg: '' }; this.state = 'lab'; this.menuSel = 0; } else this.startFight(); }
        else if (s === 'BACK TO THE LAB') { this.lab = { sel: 0, qty: {}, msg: '' }; this.state = 'lab'; this.menuSel = 0; }
        else if (s === 'BEGIN THE FIRST FIGHT') this.startFight();
        else if (s === 'REMATCH') this.again();
        else if (s === 'RESUME') { this.state = this.back || 'match'; }
        else if (s === 'CONTROLS') { this.from = this.state; this.state = 'controls'; this.sel = 0; }
        else if (s === 'QUIT TO TITLE') { this.state = 'title'; this.menuSel = 0; this.match = null; this.train = null; this.cam.snap(this.title.fighters); }
      } else if (k === 'back') { if (this.state === 'pause') this.state = this.back || 'match'; else if (this.state === 'end') { this.state = 'title'; this.menuSel = 0; this.cam.snap(this.title.fighters); } }
    }
    controlsKey(k) {
      const acts = Object.keys(B.ACTION_LABEL), n = acts.length + 1;
      if (k === 'up') this.sel = (this.sel + n - 1) % n; else if (k === 'down') this.sel = (this.sel + 1) % n;
      else if (k === 'ok') { if (this.sel < acts.length) In.rebind = acts[this.sel]; else In.reset(); B.sound('ok'); }
      else if (k === 'back') { this.state = this.from || 'title'; }
    }
    // ------------------------------------------------------------------ drawing
    draw() {
      if (this.hooks.draw && this.hooks.draw(this.ctx)) return;
      const ctx = this.ctx; ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H);
      if (this.state === 'loading') { R.img.font_small ? R.text(ctx, 'LOADING ' + Math.round(this.progress * 100) + '%', 240, 130, '#f5b53a', { align: 'center' }) : null; ctx.fillStyle = '#f5b53a'; ctx.fillRect(140, 146, Math.round(200 * this.progress), 3); return; }
      if (this.state === 'title') return this.drawTitle(ctx);
      if (this.state === 'controls') { if (this.from === 'pause' && this.back === 'hunt') this.drawHunt(ctx); else if (this.from === 'pause' && this.back === 'training') this.drawTraining(ctx); else if (this.from === 'pause' && this.match) this.drawScene(ctx, this.match, false); else this.drawScene(ctx, this.title, false); return this.drawControls(ctx); }
      if (this.state === 'hunt' || (this.state === 'pause' && this.back === 'hunt')) { this.drawHunt(ctx); if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90); return; }
      if (this.state === 'lab') return R.lab(ctx, this);
      if (this.state === 'evolve') return this.drawEvolve(ctx);
      if (this.state === 'card') return this.drawCard(ctx);
      if (this.state === 'training' || (this.state === 'pause' && this.back === 'training')) { this.drawTraining(ctx); if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90); return; }
      const m = this.match; this.drawScene(ctx, m, true);
      if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90);
      if (this.state === 'end') this.drawEnd(ctx);
    }
    /** camera-space scene: slow back layers, then the world (fighters, fx, debug) translated by the camera, then the foreground */
    drawScene(ctx, m, hud) {
      let ox = 0, oy = 0; if (m.shakeT > 0 && m.shakeAmp) { ox = ((m.frame * 7) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; oy = ((m.frame * 5) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; }
      const cx = this.cam.ix; ctx.save(); ctx.translate(ox, oy);
      R.arena(ctx, cx, 0, 5);
      ctx.save(); ctx.translate(-cx, 0);
      const order = m.fighters.slice().sort((a, b) => (a.state === 'ko' ? -1 : 0) - (b.state === 'ko' ? -1 : 0) || (a.state === 'move' ? 1 : 0) - (b.state === 'move' ? 1 : 0));
      order.forEach(f => R.fighter(ctx, f)); R.fx(ctx, m); ctx.restore();
      R.arena(ctx, cx, 5, 7); ctx.save(); ctx.translate(-cx, 0); R.lamps(ctx, this.t); ctx.restore();
      if (this.debug && (this.debug.hit || this.debug.hurt || this.debug.anchor || this.debug.push || this.debug.cam)) { ctx.save(); ctx.translate(-cx, 0); this.drawDebug(ctx, m.fighters, m); ctx.restore(); }
      ctx.restore();
      if (m.hitstop > 3 && m.shakeAmp >= 3) { ctx.fillStyle = 'rgba(255,230,200,0.08)'; ctx.fillRect(0, 0, K.W, K.H); }
      if (hud) { ctx.save(); ctx.translate(-cx, 0); R.pops(ctx, m); ctx.restore(); this.hudAndOverlay(ctx, m); }
    }
    /** the three collision systems, drawn separately: PUSH blue, HURT green, HIT red (dim before/after the active frames) */
    drawDebug(ctx, fighters, m) {
      const D = this.debug, rect = (r, col, dash) => { ctx.strokeStyle = col; ctx.setLineDash(dash || []); ctx.strokeRect(Math.round(r.x0) + 0.5, Math.round(r.y0) + 0.5, Math.round(r.x1 - r.x0), Math.round(r.y1 - r.y0)); ctx.setLineDash([]); };
      fighters.forEach(f => {
        if (D.push) rect(f.pushRect, '#4a90e0');
        if (D.hurt) f.hurts.forEach(h => rect(h, '#4ed08a'));
        if (D.hit && f.moveDef) { const r = f.hitRect; rect(r, f.activeNow ? '#ff3a2a' : '#7a3a3a', f.activeNow ? null : [2, 2]); }
        if (D.anchor) { const x = Math.round(f.x), y = Math.round(f.y); ctx.fillStyle = '#ffff00'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7); }
      });
      if (D.cam) { ctx.strokeStyle = '#f0c030'; const c = this.cam; ctx.strokeRect(Math.round(c.x) + 0.5, 0.5, K.W - 1, K.H - 1); ctx.strokeStyle = '#a06020'; ctx.strokeRect(K.LEFT + 0.5, 4.5, K.RIGHT - K.LEFT, K.H - 8); if (m && m.bounds) { ctx.strokeStyle = '#ff8040'; ctx.strokeRect(m.bounds.l + 0.5, 8.5, m.bounds.r - m.bounds.l, K.H - 16); } }
    }
    drawHunt(ctx) {
      const h = this.hunt, f = h.f; let ox = 0, oy = 0; if (h.shakeT > 0 && h.shakeAmp) { ox = (h.frame * 7) % (h.shakeAmp * 2 + 1) - h.shakeAmp; oy = (h.frame * 5) % (h.shakeAmp * 2 + 1) - h.shakeAmp; }
      ctx.save(); ctx.translate(ox, oy);
      R.huntScene(ctx, h, this.t, { world: [c => { R.huntAtmos(c, h, h.frame); R.loot(c, h); h.enemies.slice().sort((p, q) => (q.dead ? 1 : 0) - (p.dead ? 1 : 0)).forEach(e => R.enemy(c, e)); R.fighter(c, f); R.fx(c, h); R.pops(c, h);
        if (this.debug && (this.debug.hurt || this.debug.hit)) h.enemies.forEach(e => { const hb = e.hurt(), at = e.hit(); if (this.debug.hurt && hb) { c.strokeStyle = '#4ed08a'; c.strokeRect(hb.x + 0.5, hb.y + 0.5, hb.w - 1, hb.h - 1); } if (this.debug.hurt && e.sealed) { const s = e.shell(); c.strokeStyle = '#8fb4e0'; c.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); } if (this.debug.hit && at) { c.strokeStyle = '#ff3a2a'; c.strokeRect(at.x + 0.5, at.y + 0.5, at.w - 1, at.h - 1); } });
        const D = this.debug; if (D && (D.hit || D.hurt || D.push || D.anchor || D.terrain || D.cam)) { { const od = this.debug; this.debug = Object.assign({}, od, { cam: false }); this.drawDebug(c, [f], null); this.debug = od; }
          if (D.terrain) { c.strokeStyle = '#f0c030'; h.platforms.forEach(p => c.strokeRect(p.x0 + 0.5, p.top + 0.5, p.x1 - p.x0, 3)); c.strokeStyle = '#ff8040'; c.beginPath(); c.moveTo(0, h.lv.ground + 0.5); c.lineTo(h.lv.width, h.lv.ground + 0.5); c.stroke(); if (!h.gateOpen) c.strokeRect(h.lv.solids[0].x + 0.5, h.lv.ground - 80 + 0.5, h.lv.solids[0].w, 80); c.strokeStyle = '#4ed08a'; c.strokeRect(h.bounds.l + 0.5, 4.5, h.bounds.r - h.bounds.l, 10); }
          if (D.cam) { c.strokeStyle = '#f0c030'; c.strokeRect(h.cam.x + 0.5, h.cam.y + 0.5, K.W - 1, K.H - 1); c.strokeStyle = '#a06020'; c.strokeRect(h.cam.x + K.W / 2 - h.cam.dead + 0.5, h.cam.y + 20.5, h.cam.dead * 2, K.H - 40); } } }] });
      ctx.restore(); R.huntHud(ctx, this);
    }
    drawTraining(ctx) {
      const tr = this.train, f = tr.f, o = tr.org, cx = this.cam.ix; let ox = 0, oy = 0; if (tr.shakeT > 0 && tr.shakeAmp) { ox = (tr.frame * 7) % (tr.shakeAmp * 2 + 1) - tr.shakeAmp; oy = (tr.frame * 5) % (tr.shakeAmp * 2 + 1) - tr.shakeAmp; }
      ctx.save(); ctx.translate(ox, oy); R.arena(ctx, cx, 0, 5); ctx.save(); ctx.translate(-cx, 0);
      if (o.state !== 'gone') R.organism(ctx, o, this.t);
      R.fighter(ctx, f); R.fx(ctx, tr); ctx.restore(); R.arena(ctx, cx, 5, 7); ctx.save(); ctx.translate(-cx, 0); R.lamps(ctx, this.t); R.pops(ctx, tr);
      if (this.debug && (this.debug.hit || this.debug.hurt || this.debug.anchor || this.debug.push || this.debug.cam)) { this.drawDebug(ctx, [f], null); const r = tr.orgRect; ctx.strokeStyle = '#4ed08a'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h); }
      if (tr.carcassNear && !tr.ready) { R.text(ctx, '[' + In.label('feed') + '] HOLD TO FEED', o.x, o.y - 22, '#3fbf80', { align: 'center', outline: true }); }
      ctx.restore(); ctx.restore(); R.trainHud(ctx, this);
    }
    drawEvolve(ctx) {
      const e = this.ev, t = e.t, fr = Math.min(12, Math.floor(t / 40)), im = R.img.evolve1, ph = t / e.dur;
      ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); R.arena(ctx, 480, 0, 5);
      ctx.fillStyle = `rgba(10,6,8,${0.55 + 0.25 * Math.sin(t / 22)})`; ctx.fillRect(0, 0, K.W, K.H);
      const glow = Math.sin(ph * Math.PI); ctx.fillStyle = `rgba(63,191,128,${0.10 + 0.22 * glow})`; ctx.fillRect(0, 150, K.W, 90);
      ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, 20); ctx.fillRect(0, 250, K.W, 20);
      const ex = 240 - 74, ey = 130 - 56 + 20; ctx.drawImage(im, fr * 148, 0, 148, 112, ex, ey, 148, 112);
      for (let i = 0; i < 14; i++) { const a = (t * 0.03 + i) * 1.7, r = 40 + (t * 0.7 + i * 23) % 70; ctx.fillStyle = i % 2 ? '#3fbf80' : '#9cf0c4'; ctx.fillRect(Math.round(240 + Math.cos(a) * r), Math.round(200 - ((t * 0.9 + i * 31) % 120)), 2, 2); }
      R.text(ctx, 'EVOLUTION', 240, 30, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      R.text(ctx, 'STAGE I  SPECIMEN   >>   STAGE II  ADAPTATION', 240, 52, '#d8d0c0', { align: 'center' });
      const spent = Math.round(e.from * (1 - ph)); R.text(ctx, 'BIOMASS CONSUMED  ' + (Math.round(e.from) - spent) + ' / ' + Math.round(e.from), 240, 232, '#3fbf80', { align: 'center' });
      R.bar(ctx, 140, 244, 200, 4, 1 - ph, ['#1f6a46', '#3fbf80', '#9cf0c4'], false);
      R.text(ctx, ph < 0.35 ? 'THE BODY BREAKS DOWN WHAT IT HAS EATEN...' : ph < 0.75 ? 'TISSUE REWRITES ITSELF...' : 'IT STANDS ON NEW LIMBS.', 240, 70, '#a8905a', { align: 'center' });
    }
    drawCard(ctx) {
      ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); R.arena(ctx, 480, 0, 5); ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, K.W, K.H);
      R.panel(ctx, 70, 18, 340, 234); R.text(ctx, 'STAGE II  -  ADAPTATION', 240, 28, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      const d = B.STAGES[2], im = d.sheets.idle, fi = Math.floor(this.t / 4) % d.anims.idle.frames; ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(240 - 28, 119, 56, 2);
      ctx.drawImage(im, fi * d.cell[0], 0, d.cell[0], d.cell[1], 240 - d.anchor[0], 118 - d.anchor[1], d.cell[0], d.cell[1]);
      const lines = [['YOU HAVE EVOLVED.', '#3fbf80'], ['NEW:  LEAP - CROUCH - HIGH/LOW STRIKES - BLOCKS', '#d8d0c0'], ['', 0], ['THE FIRST OFFICIAL FIGHT:  YOU AGAINST THE LEECH.', '#d8d0c0'], ['IT IS FASTER AND HEAVIER. YOU ARE THE UNDERDOG.', '#a8905a'], ['WATCH ITS TELLS. BLOCK, THEN STRIKE BACK.', '#a8905a']];
      let y = 134; lines.forEach(([l, c]) => { if (l) R.text(ctx, l, 240, y, c, { align: 'center' }); y += 11; });
      this.drawMenu(ctx, null, this.items(), 150, 212);
    }
    hudAndOverlay(ctx, m) {
      R.hud(ctx, this);
      const f = m.fighters;
      if (m.phase === 'intro') {
        const k = Math.min(1, m.pt / 22), e = 1 - Math.pow(1 - k, 3), out = m.pt > 108 ? (m.pt - 108) / 22 : 0;
        const lx = -150 + (60 + 150) * e - out * 200, rx = 480 + 150 - (60 + 150 + 0) * e + out * 200;
        ctx.fillStyle = 'rgba(10,6,8,0.55)'; ctx.fillRect(0, 92, 480, 54);
        R.text(ctx, f[0].def.name, lx, 98, '#f5b53a', { font: 'font_big', outline: true }); R.text(ctx, f[1].def.name, rx, 122, '#d8d0c0', { font: 'font_big', align: 'right', outline: true });
        if (m.pt > 24 && m.pt < 112) R.text(ctx, 'VS', 240, 104, '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      } else if (m.phase === 'count') {
        const n = 3 - Math.floor(m.pt / 60), s = m.pt >= 180 ? 'FIGHT!' : String(Math.max(1, n));
        if (m.pt < 180 || true) R.text(ctx, m.pt >= 120 ? 'FIGHT!' : String(3 - Math.floor(m.pt / 60)), 240, 90, m.pt >= 120 ? '#ff3a2a' : '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      } else if (m.phase === 'fight' && m.fightFrames < 420) {
        const tx = B.Input; const sp = f[0].def.moves.special1 ? `   ${tx.label('sp1')}/${tx.label('sp2')} SPECIALS` : ''; R.text(ctx, `${tx.label('atk')} ATTACK   ${tx.label('high')} HIGH   ${tx.label('low')} LOW   ${tx.label('block')} BLOCK   ${tx.label('crouch')} CROUCH${sp}`, 240, 256, '#a8905a', { align: 'center' });
      } else if (m.phase === 'ko' || m.phase === 'over') {
        R.text(ctx, m.result && m.result.timeout ? 'TIME!' : 'K.O.', 240, 96, '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      }
    }
    drawTitle(ctx) {
      this.cam.snap(this.title.fighters); this.drawScene(ctx, this.title, false); ctx.fillStyle = 'rgba(10,6,8,0.62)'; ctx.fillRect(0, 0, K.W, K.H);
      R.text(ctx, 'BRED TO KILL', 240, 28, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      R.text(ctx, "CHAMPIONS AREN'T BORN. THEY'RE BRED.", 240, 50, '#d8d0c0', { align: 'center' });
      this.drawMenu(ctx, null, this.items(), 150, B.Save.has() ? 58 : 66);
      R.text(ctx, 'EARLY PROGRESSION  -  PHASE 1B', 240, 250, '#6a5a50', { align: 'center' });
    }
    drawMenu(ctx, title, items, x, y) {
      const w = 180, h = 22 + items.length * 16 + (title ? 16 : 0);
      R.panel(ctx, x, y, w, h); let cy = y + 10;
      if (title) { R.text(ctx, title, x + w / 2, cy, '#f5b53a', { align: 'center' }); cy += 16; }
      items.forEach((s, i) => { const sel = i === this.menuSel; if (sel) R.panel(ctx, x + 8, cy - 3, w - 16, 14, 'sel'); R.text(ctx, s, x + w / 2, cy, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); cy += 16; });
    }
    drawControls(ctx) {
      ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, 100, 10, 280, 250);
      R.text(ctx, 'CONTROLS', 240, 24, '#f5b53a', { align: 'center' });
      const acts = Object.keys(B.ACTION_LABEL); let y = 36;
      acts.forEach((a, i) => { const sel = i === this.sel; if (sel) R.panel(ctx, 108, y - 3, 264, 13, 'sel'); R.text(ctx, B.ACTION_LABEL[a], 118, y, sel ? '#ffe08a' : '#a8905a'); R.text(ctx, In.rebind === a ? 'PRESS A KEY...' : In.label(a), 360, y, In.rebind === a ? '#ff3a2a' : '#d8d0c0', { align: 'right' }); y += 13; });
      const sel = this.sel === acts.length; if (sel) R.panel(ctx, 108, y - 3, 264, 13, 'sel'); R.text(ctx, 'RESET TO DEFAULTS', 240, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' });
      R.text(ctx, 'ENTER: CHANGE KEY    ESC: BACK', 240, 242, '#6a5a50', { align: 'center' });
    }
    drawEnd(ctx) {
      const m = this.match, r = m.result || {}, win = r.winner === 0, draw = r.winner === -1;
      ctx.fillStyle = 'rgba(10,6,8,0.72)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, 50, 18, 380, 234);
      R.text(ctx, draw ? 'DRAW' : win ? 'VICTORY' : 'DEFEAT', 240, 26, draw ? '#d8d0c0' : win ? '#f5b53a' : '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      R.text(ctx, (r.timeout ? 'TIME OVER  -  ' : 'KNOCKOUT  -  ') + 'FIGHT LASTED ' + (m.fightFrames / 60).toFixed(1) + 's', 240, 48, '#a8905a', { align: 'center' });
      const rows = [['', m.fighters[0].def.short, m.fighters[1].def.short], ['REGULAR HITS', 'hits.atk'], ['HIGH HITS', 'hits.high'], ['LOW HITS', 'hits.low'], ['SPECIAL HITS', 'hits.special'], ['BLOCKS', 'blocks'], ['EVASIONS', 'evades'], ['GUARD BREAKS', 'guardBreaks'], ['SPECIALS USED', 'specials'], ['DAMAGE DEALT', 'dealt'], ['DAMAGE TAKEN', 'taken'], ['HEALTH DRAINED', 'healed']];
      let y = 62; const get = (s, p) => p.split('.').reduce((o, k) => o[k], s);
      rows.forEach((r2, i) => {
        if (i === 0) { R.text(ctx, r2[1], 330, y, '#f5b53a', { align: 'right' }); R.text(ctx, r2[2], 400, y, '#d8d0c0', { align: 'right' }); y += 12; return; }
        R.text(ctx, r2[0], 70, y, '#a8905a'); [0, 1].forEach(s => { let v = get(m.stats[s], r2[1]); R.text(ctx, typeof v === 'number' && v % 1 ? v.toFixed(0) : String(v), s ? 400 : 330, y, '#d8d0c0', { align: 'right' }); }); y += 11;
      });
      if (this.mode === 'story') { const d = this.S(); R.text(ctx, win ? 'FIRST FIGHT WON:  +' + (this.reward || 0) + ' MONEY  (TOTAL ' + d.money + ')' : 'THE LEECH WINS THIS ONE. BLOCK ITS TELLS, THEN STRIKE BACK.', 240, 197, win ? '#f5b53a' : '#a8905a', { align: 'center' }); }
      this.menuSel = Math.min(this.menuSel, 1); const it = this.items(); y = 212;
      it.forEach((s, i) => { const sel = i === this.menuSel, x = 120 + i * 130; if (sel) R.panel(ctx, x - 6, y - 4, 112, 17, 'sel'); R.text(ctx, i === 0 ? 'REMATCH [R]' : 'TITLE [ESC]', x + 50, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); });
      if (this.menuSel === 0 && false) y = 0;
    }
  }
  B.Game = Game; B.SETTINGS = SETTINGS;
})();
