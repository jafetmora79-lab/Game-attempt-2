/* The Training Chamber: the Stage I creature hunts one small, reusable training organism, feeds on the carcass and fills the biomass bar.
   Uses the same Fighter rules as a real match (movement, bite, stamina, hitboxes, hurtboxes, pushboxes), just against a simple prey object. */
(function () {
  const B = window.BTK, K = B.K;
  B.TRAIN = { goal: 80, perKill: 10, feedRate: 0.28, respawn: 100 };
  class Training {
    constructor(def, opts) {
      this.cfg = { infiniteHp: [false], infiniteSt: [false], stMul: 1, dmgMul: 1, timer: 999, aerial: false }; this.bounds = { l: 90, r: 1110 }; this.startGap = 0; this.listeners = {};
      Object.assign(this, { def, biomass: (opts && opts.biomass) || 0, kills: 0, frame: 0, particles: [], pops: [], shakeT: 0, shakeAmp: 0, hitstop: 0, phase: 'fight', msg: '', msgT: 0, ready: false, faint: 0, fed: 0 });
      this.f = new B.Fighter(def, 0, this); this.fighters = [this.f]; this.f.x = 600; this.f.state = 'idle'; this.f.facing = 1; this.f.bio = 0;
      this.org = { x: 760, y: K.GROUND, vx: 0, hp: 10, max: 10, state: 'wander', dir: -1, t: 0, flash: 0, cd: 0, stun: 0, carcass: 0, respawn: 0, wig: 0 };
    }
    on(n, f) { (this.listeners[n] = this.listeners[n] || []).push(f); } emit(n, ...a) { (this.listeners[n] || []).forEach(f => f(...a)); }
    sfx(n, v) { this.emit('sfx', n, v); } tele() {} evaded() {} other() { return this.org; }
    pop(f, text, col) { this.pops.push({ x: f.x, y: f.y - 70, text, col, life: 50 }); }
    shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); this.shakeT = 6; }
    say(t) { this.msg = t; this.msgT = 150; }
    get orgRect() { const o = this.org; return { x: o.x - 10, y: o.y - 13 - (o.state === 'dead' ? -8 : 0), w: 20, h: o.state === 'dead' ? 5 : 13 }; }
    get carcassNear() { const o = this.org; return o.state === 'dead' && o.carcass > 0 && Math.abs(o.x - this.f.x) < 34; }
    burst(x, y, dir, n, col, size) { for (let i = 0; i < n; i++) this.particles.push({ x, y, vx: dir * (0.5 + Math.random() * 1.8) + (Math.random() - 0.5), vy: -(Math.random() * 2 + 0.3), life: 18 + Math.random() * 14, col, s: Math.random() < 0.3 ? size + 1 : size }); }
    step(inp) {
      this.frame++; const f = this.f, o = this.org;
      this.particles = this.particles.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.97; if (p.y > K.GROUND + 6) { p.y = K.GROUND + 6; p.vy = 0; p.vx *= 0.5; } return --p.life > 0; });
      this.pops = this.pops.filter(p => { p.y -= 0.25; return --p.life > 0; }); if (this.shakeT > 0 && --this.shakeT === 0) this.shakeAmp = 0; if (this.msgT > 0) this.msgT--;
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.faint > 0) { if (--this.faint === 0) { f.hp = f.stats.hp * 0.6; f.state = 'idle'; f.x = 600; this.say('YOU RECOVER'); } return; }
      f.queue(inp);
      // feeding: hold the feed key beside the carcass
      const feeding = inp.feed && this.carcassNear && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch');
      const use = feeding ? Object.assign(B.emptyInput(), { crouch: true }) : inp;
      f.update(use, o); this.fighterBounds();
      if (feeding) {
        const take = Math.min(B.TRAIN.feedRate, o.carcass); o.carcass -= take; this.biomass = Math.min(B.TRAIN.goal, this.biomass + take); this.fed += take;
        f.hp = Math.min(f.stats.hp, f.hp + take * 0.5); if (this.frame % 14 === 0) { this.burst(o.x + (f.facing * -4), K.GROUND - 8, f.facing, 2, '#9c1c1c', 1); this.sfx('ui'); }
        if (o.carcass <= 0) { o.state = 'gone'; o.respawn = B.TRAIN.respawn; this.pop(f, 'FED', '#3fbf80'); }
      }
      this.hitOrganism(); this.organism();
      if (this.biomass >= B.TRAIN.goal && !this.ready) { this.ready = true; this.say('FULLY FED - PRESS [' + B.Input.label('evolve') + '] TO EVOLVE'); this.sfx('ok'); }
    }
    fighterBounds() { const f = this.f; f.x = Math.max(this.bounds.l, Math.min(this.bounds.r, f.x)); }
    hitOrganism() {
      const f = this.f, o = this.org; if (!f.activeNow || f.moveHit || o.state === 'dead' || o.state === 'gone') return;
      const wb = B.boxWorld(f.moveDef.box, f.x, f.y - f.lift, f.facing), r = this.orgRect;
      if (!(wb.x < r.x + r.w && wb.x + wb.w > r.x && wb.y < r.y + r.h && wb.y + wb.h > r.y)) return;
      f.moveHit = true; const mv = f.moveDef, d = Math.max(2, mv.dmg * 1.1); o.hp -= d; o.flash = 4; o.state = 'hit'; o.stun = 14; o.vx = f.facing * 2.4; this.hitstop = 3; this.shake(1);
      this.burst(o.x, o.y - 7, f.facing, 7, '#4ed08a', 1); this.sfx('hit'); f.bio = Math.min(f.stats.bio, f.bio + 2);
      if (o.hp <= 0) { o.state = 'dead'; o.carcass = B.TRAIN.perKill; o.vx = f.facing * 1.6; this.kills++; this.burst(o.x, o.y - 6, f.facing, 14, '#4ed08a', 2); this.pop(f, 'KILL', '#f5b53a'); this.sfx('hitheavy'); this.shake(2); if (this.kills === 1) this.say('HOLD [' + B.Input.label('feed') + '] BESIDE THE CARCASS TO FEED'); }
    }
    organism() {
      const f = this.f, o = this.org; if (o.flash > 0) o.flash--; o.wig++;
      if (o.state === 'gone') { if (--o.respawn <= 0) { const side = f.x > 600 ? -1 : 1; o.x = Math.max(this.bounds.l + 20, Math.min(this.bounds.r - 20, f.x + side * (230 + Math.random() * 120))); o.hp = o.max; o.state = 'wander'; o.t = 0; this.burst(o.x, o.y - 4, 1, 6, '#4ed08a', 1); } return; }
      o.x += o.vx; o.vx *= 0.82; if (Math.abs(o.vx) < 0.05) o.vx = 0; o.x = Math.max(this.bounds.l, Math.min(this.bounds.r, o.x));
      if (o.state === 'dead') return;
      if (o.state === 'hit') { if (--o.stun <= 0) o.state = 'wander'; return; }
      const dx = f.x - o.x, ad = Math.abs(dx); if (o.cd > 0) o.cd--;
      const cornered = o.x <= this.bounds.l + 14 || o.x >= this.bounds.r - 14;
      if (ad < 95 && !cornered) { o.dir = dx > 0 ? -1 : 1; o.x += o.dir * 0.82; o.state = 'flee'; }
      else if (ad < 95 && cornered) { o.state = 'fight'; if (ad > 18) o.x += Math.sign(dx) * 0.5; }
      else { o.state = 'wander'; if (--o.t <= 0) { o.t = 40 + Math.random() * 70; o.dir = Math.random() < 0.5 ? -1 : 1; o.still = Math.random() < 0.3; } if (!o.still) o.x += o.dir * 0.4; }
      o.x = Math.max(this.bounds.l, Math.min(this.bounds.r, o.x));
      // it bites back when you are right on it
      if (ad < 22 && o.cd <= 0 && f.invuln <= 0 && f.state !== 'ko') {
        o.cd = 70; const blocked = f.state === 'block'; const d = blocked ? 0.3 : 2;
        f.hp -= d; this.pop(f, blocked ? 'BLOCKED' : '-' + d, blocked ? '#8fb4e0' : '#ff3a2a'); this.sfx(blocked ? 'block' : 'hit');
        if (!blocked) { f.state = 'hit'; f.stun = 10; f.setAnim('hit'); f.vx = -f.facing * 1.4; f.flash = 3; f.moveId = null; f.lift = 0; }
        if (f.hp <= 0) { f.hp = 1; this.faint = 110; f.state = 'ko'; f.setAnim('ko'); this.say('YOU PASS OUT - THE SPECIMEN IS TOO QUICK. TRY BLOCKING.'); }
      }
    }
  }
  B.Training = Training;
})();
