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
      this.player = B.creatures.specimen007; this.enemy = B.creatures.leech; this.debug = {}; this.speed = 1; this.paused = false; this.stepOnce = false;
      this.title = null; this.match = null; this.ai = null; this.dummy = null; this.hooks = {};
      window.addEventListener('resize', () => this.fit()); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'match') this.pause(); });
      this.fit();
    }
    fit() { const s = this.opts.scale || Math.max(1, Math.floor(Math.min(window.innerWidth / K.W, window.innerHeight / K.H))); this.scale = s; this.canvas.style.width = K.W * s + 'px'; this.canvas.style.height = K.H * s + 'px'; }
    async boot() {
      In.load(); In.attach(window); A.vol = SETTINGS.volume;
      window.addEventListener('keydown', () => A.init(), { once: false });
      requestAnimationFrame(t => this.frame(t));
      await R.loadAll([this.player, this.enemy], p => { this.progress = p; }); R.lift([this.player, this.enemy]);
      this.title = new B.Match(this.player, this.enemy); this.state = this.opts.startState || 'title';
      if (this.opts.onReady) this.opts.onReady(this);
    }
    newMatch(opts) {
      const m = this.match = new B.Match(this.player, this.enemy, Object.assign({ timer: SETTINGS.timer }, opts || {}));
      m.on('sfx', n => { if (!this.muteSfx) B.sound(n); });
      this.ai = new B.AI(m, 1, SETTINGS.difficulty); this.ghost = [1, 1]; this.t = 0; this.state = 'match'; this.menuSel = 0;
      if (this.hooks.newMatch) this.hooks.newMatch(m);
    }
    pause() { if (this.state === 'match' && this.match.phase !== 'over') { this.state = 'pause'; this.menuSel = 0; B.sound('ui'); } }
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
      else if (this.state === 'match') {
        const inp = In.poll(); if (inp.pause) { this.pause(); return; }
        if (this.paused && !this.stepOnce) return; this.stepOnce = false;
        const m = this.match; if (m.phase === 'ko' && m.koT < 70 && this.t % 2) return;     // brief slow motion on the knockout
        const other = this.dummy ? this.dummy(m, 1) : this.ai.input();
        m.step(this.hooks.input ? this.hooks.input(inp) : inp, other);
        if (m.phase === 'over' && this.state === 'match') { this.state = 'end'; this.menuSel = 0; }
      }
    }
    // ------------------------------------------------------------------ menus
    items() {
      if (this.state === 'title') return ['FIGHT', 'DIFFICULTY  < ' + SETTINGS.difficulty.toUpperCase() + ' >', 'CONTROLS', 'VOLUME  < ' + Math.round(SETTINGS.volume * 10) + ' >'];
      if (this.state === 'pause') return ['RESUME', 'REMATCH', 'CONTROLS', 'QUIT TO TITLE'];
      if (this.state === 'end') return ['REMATCH', 'QUIT TO TITLE'];
      return [];
    }
    menuKey(k) {
      if (this.state === 'controls') return this.controlsKey(k);
      const it = this.items(); if (!it.length) return;
      if (k === 'up') { this.menuSel = (this.menuSel + it.length - 1) % it.length; B.sound('ui'); }
      else if (k === 'down') { this.menuSel = (this.menuSel + 1) % it.length; B.sound('ui'); }
      else if (k === 'rematch' && this.state === 'end') { this.newMatch(); }
      else if (k === 'left' || k === 'right') {
        const d = k === 'right' ? 1 : -1;
        if (this.state === 'title' && this.menuSel === 1) { const L = ['easy', 'normal', 'hard']; SETTINGS.difficulty = L[(L.indexOf(SETTINGS.difficulty) + d + 3) % 3]; saveSettings(); B.sound('ui'); }
        if (this.state === 'title' && this.menuSel === 3) { SETTINGS.volume = Math.max(0, Math.min(1, Math.round((SETTINGS.volume + d * 0.1) * 10) / 10)); A.setVol(SETTINGS.volume); saveSettings(); B.sound('ui'); }
      } else if (k === 'ok') {
        B.sound('ok'); const s = it[this.menuSel];
        if (s === 'FIGHT' || s === 'REMATCH') this.newMatch();
        else if (s === 'RESUME') { this.state = 'match'; }
        else if (s === 'CONTROLS') { this.from = this.state; this.state = 'controls'; this.sel = 0; }
        else if (s === 'QUIT TO TITLE') { this.state = 'title'; this.menuSel = 0; this.match = null; }
      } else if (k === 'back') { if (this.state === 'pause') this.state = 'match'; else if (this.state === 'end') { this.state = 'title'; this.menuSel = 0; } }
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
      if (this.state === 'controls') { this.drawScene(ctx, this.title, false); return this.drawControls(ctx); }
      const m = this.match; this.drawScene(ctx, m, true);
      if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90);
      if (this.state === 'end') this.drawEnd(ctx);
    }
    drawScene(ctx, m, hud) {
      let ox = 0, oy = 0; if (m.shakeT > 0 && m.shakeAmp) { ox = ((m.frame * 7) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; oy = ((m.frame * 5) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; }
      ctx.save(); ctx.translate(ox, oy);
      R.arena(ctx, 5);
      const order = m.fighters.slice().sort((a, b) => (a.state === 'ko' ? -1 : 0) - (b.state === 'ko' ? -1 : 0) || (a.state === 'move' ? 1 : 0) - (b.state === 'move' ? 1 : 0));
      order.forEach(f => R.fighter(ctx, f)); R.fx(ctx, m);
      ctx.drawImage(R.img['L6_foreground_pipes_and_barriers'], 0, 0); ctx.drawImage(R.img['L7_lighting_and_environmental_details'], 0, 0); R.lamps(ctx, this.t);
      if (this.debug && (this.debug.hit || this.debug.hurt || this.debug.anchor || this.debug.push)) this.drawDebug(ctx, m);
      ctx.restore();
      if (m.hitstop > 3 && m.shakeAmp >= 3) { ctx.fillStyle = 'rgba(255,230,200,0.08)'; ctx.fillRect(0, 0, K.W, K.H); }
      if (hud) { R.pops(ctx, m); this.hudAndOverlay(ctx, m); }
    }
    drawDebug(ctx, m) {
      const D = this.debug;
      m.fighters.forEach(f => {
        const x = Math.round(f.x), y = Math.round(f.y);
        if (D.hurt) { const h = f.hurt; ctx.strokeStyle = '#4ed08a'; ctx.strokeRect(Math.round(h.x) + 0.5, Math.round(h.y) + 0.5, h.w, h.h); }
        if (D.hit && f.moveDef) { const w = B.boxWorld(f.moveDef.box, f.x, f.y - f.lift, f.facing); ctx.strokeStyle = f.activeNow ? '#ff3a2a' : '#7a3a3a'; ctx.strokeRect(Math.round(w.x) + 0.5, Math.round(w.y) + 0.5, w.w, w.h); }
        if (D.push) { ctx.strokeStyle = '#4a90e0'; ctx.strokeRect(x - f.stats.push + 0.5, y - 8.5, f.stats.push * 2, 8); }
        if (D.anchor) { ctx.fillStyle = '#ffff00'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7); }
      });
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
        const tx = B.Input; R.text(ctx, `${tx.label('atk')} ATTACK   ${tx.label('high')} HIGH   ${tx.label('low')} LOW   ${tx.label('block')} BLOCK   ${tx.label('sp1')}/${tx.label('sp2')} SPECIALS`, 240, 256, '#a8905a', { align: 'center' });
      } else if (m.phase === 'ko' || m.phase === 'over') {
        R.text(ctx, m.result && m.result.timeout ? 'TIME!' : 'K.O.', 240, 96, '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      }
    }
    drawTitle(ctx) {
      this.drawScene(ctx, this.title, false); ctx.fillStyle = 'rgba(10,6,8,0.62)'; ctx.fillRect(0, 0, K.W, K.H);
      R.text(ctx, 'BRED TO KILL', 240, 28, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      R.text(ctx, "CHAMPIONS AREN'T BORN. THEY'RE BRED.", 240, 50, '#d8d0c0', { align: 'center' });
      this.drawMenu(ctx, null, this.items(), 150, 62);
      R.text(ctx, 'COMBAT PROTOTYPE  -  PHASE 1', 240, 250, '#6a5a50', { align: 'center' });
    }
    drawMenu(ctx, title, items, x, y) {
      const w = 180, h = 22 + items.length * 16 + (title ? 16 : 0);
      R.panel(ctx, x, y, w, h); let cy = y + 10;
      if (title) { R.text(ctx, title, x + w / 2, cy, '#f5b53a', { align: 'center' }); cy += 16; }
      items.forEach((s, i) => { const sel = i === this.menuSel; if (sel) R.panel(ctx, x + 8, cy - 3, w - 16, 14, 'sel'); R.text(ctx, s, x + w / 2, cy, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); cy += 16; });
    }
    drawControls(ctx) {
      ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, 100, 14, 280, 242);
      R.text(ctx, 'CONTROLS', 240, 24, '#f5b53a', { align: 'center' });
      const acts = Object.keys(B.ACTION_LABEL); let y = 42;
      acts.forEach((a, i) => { const sel = i === this.sel; if (sel) R.panel(ctx, 108, y - 3, 264, 15, 'sel'); R.text(ctx, B.ACTION_LABEL[a], 118, y, sel ? '#ffe08a' : '#a8905a'); R.text(ctx, In.rebind === a ? 'PRESS A KEY...' : In.label(a), 360, y, In.rebind === a ? '#ff3a2a' : '#d8d0c0', { align: 'right' }); y += 15; });
      const sel = this.sel === acts.length; if (sel) R.panel(ctx, 108, y - 3, 264, 15, 'sel'); R.text(ctx, 'RESET TO DEFAULTS', 240, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' });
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
      this.menuSel = Math.min(this.menuSel, 1); const it = this.items(); y = 212;
      it.forEach((s, i) => { const sel = i === this.menuSel, x = 120 + i * 130; if (sel) R.panel(ctx, x - 6, y - 4, 112, 17, 'sel'); R.text(ctx, i === 0 ? 'REMATCH [R]' : 'TITLE [ESC]', x + 50, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); });
      if (this.menuSel === 0 && false) y = 0;
    }
  }
  B.Game = Game; B.SETTINGS = SETTINGS;
})();
