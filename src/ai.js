/* Opponent AI. It produces the same input object a player would, and only sees what is observable on screen
   (position, state, move in progress) after a reaction delay - never the opponent's raw inputs. */
(function () {
  const B = window.BTK, K = B.K;
  B.DIFFICULTY = {
    easy:   { reaction: 26, think: 20, aggression: 0.35, block: 0.35, mistake: 0.22 },
    normal: { reaction: 16, think: 13, aggression: 0.55, block: 0.6, mistake: 0.12 },
    hard:   { reaction: 9,  think: 8,  aggression: 0.8,  block: 0.82, mistake: 0.05 }
  };
  const snap = f => ({ x: f.x, y: f.y, state: f.state, crouch: f.crouching, blockLow: f.blockLow, move: f.moveId ? f.moveDef : null, moveId: f.moveId, seq: f.seq, active: f.activeNow, st: f.st });
  class AI {
    constructor(match, side, level) {
      this.m = match; this.side = side; this.set(level); this.hist = []; this.plan = 'wait'; this.planT = 0; this.held = {}; this.prev = {}; this.rng = Math.random;
    }
    set(level) { this.level = level; this.p = B.DIFFICULTY[level] || B.DIFFICULTY.normal; }
    reach(def, id) { const m = def.moves[id]; return m ? (m.box.x + m.box.w) + (m.vx ? m.vx.reduce((a, v, i) => a + v * m.ticks[i], 0) : 0) : 0; }
    input() {
      const me = this.m.fighters[this.side], op = this.m.fighters[1 - this.side], def = me.def, A = def.ai || {}, r = this.rng;
      const P = A.aggression || A.block || A.think ? Object.assign({}, this.p, { aggression: Math.min(0.95, this.p.aggression + (A.aggression || 0)), block: Math.min(0.95, this.p.block + (A.block || 0)), think: this.p.think + (A.think || 0) }) : this.p;       // per-creature personality (data/butcher.js)
      this.hist.push(snap(op)); if (this.hist.length > 60) this.hist.shift();
      const o = this.hist[Math.max(0, this.hist.length - 1 - P.reaction)];       // what the opponent looked like a reaction-time ago
      const want = {}; const dir = o.x >= me.x ? 1 : -1, dx = Math.abs(o.x - me.x), toward = dir > 0 ? 'right' : 'left', away = dir > 0 ? 'left' : 'right';
      if (this.m.phase !== 'fight' || me.state === 'ko' || me.state === 'win') return this.emit({});
      const idleNow = me.state === 'idle' || me.state === 'walk' || me.state === 'crouch' || me.state === 'block';
      // 1. react to a visible attack
      if (o.move && this.planT > -1 && (o.state === 'move') && dx < this.reach(op.def, o.moveId) + 26 && o.seq <= o.move.active[1]) {
        if (r() < P.block && me.st > 8) {
          want.block = true; if (o.move.level === 'low') want.crouch = true;
          this.plan = 'guard'; this.planT = 10; return this.emit(want);
        }
        if (r() < 0.5 && o.move.level !== 'low') want.crouch = o.move.level === 'high'; else if (o.move.level === 'low' && r() < 0.5 * P.aggression + 0.2) { want.jump = true; want[toward] = false; }
        if (Object.keys(want).length) { this.planT = 8; return this.emit(want); }
      }
      if (--this.planT > 0 && this.plan === 'guard') { want.block = true; if (this.held.crouch) want.crouch = true; return this.emit(want); }
      // 2. decide a plan now and then
      if (this.planT <= 0) {
        this.planT = P.think + Math.floor(r() * P.think);
        const tired = me.st < 22, near = dx < this.reach(def, 'attack') + 8, mid = dx < 120;
        const lungeOK = def.moves.special1 && me.bio >= (def.moves.special1.bioCost || 0) && me.st > 18;
        const lungeRange = def.moves.special1 ? this.reach(def, 'special1') : 0;
        if (r() < P.mistake) this.plan = ['approach', 'retreat', 'whiff', 'wait'][Math.floor(r() * 4)];
        else if (tired) this.plan = dx < 90 ? 'retreat' : 'wait';
        else if (lungeOK && dx > 60 && dx < lungeRange + 20 && r() < 0.5 * P.aggression + 0.1 && o.state !== 'block') this.plan = 'lunge';
        else if (near || dx < 80) this.plan = r() < P.aggression ? 'poke' : (r() < 0.5 ? 'retreat' : 'wait');
        else if (mid) this.plan = r() < 0.7 ? 'approach' : 'wait';
        else this.plan = 'approach';
        if (op.state === 'guardbreak' || op.state === 'hit' && dx < 110) this.plan = 'poke';
      }
      // 3. act on the plan
      const standBlock = o.state === 'block' && !o.blockLow, crouchBlock = o.state === 'block' && o.blockLow;
      switch (this.plan) {
        case 'approach': want[toward] = dx > 40; break;
        case 'retreat': want[away] = true; break;
        case 'lunge': want.sp1 = true; this.plan = 'wait'; this.planT = 20; break;
        case 'whiff': if (dx > 40) want.atk = true; this.plan = 'wait'; break;
        case 'poke': {
          const rr = this.reach(def, 'attack'), rl = this.reach(def, 'low');
          if (dx > Math.max(rr, rl) + 6) { want[toward] = true; break; }
          const pick = standBlock ? 'low' : crouchBlock ? 'high' : (o.crouch ? 'atk' : (A.pick || ['atk', 'high', 'low'])[Math.floor(r() * (A.pick || [0, 0, 0]).length)]);
          if (dx <= this.reach(def, pick === 'atk' ? 'attack' : pick) + 4) { want[{ atk: 'atk', high: 'high', low: 'low' }[pick]] = true; this.plan = 'wait'; this.planT = 12 + Math.floor(r() * 10); }
          else want[toward] = true;
          break; }
        default: break;
      }
      return this.emit(want);
    }
    emit(want) {
      const i = B.emptyInput(); B.ACTIONS.forEach(a => { i[a] = !!want[a]; i.pressed[a] = !!want[a] && !this.prev[a]; });
      this.prev = Object.assign({}, i); this.prev.pressed = undefined; this.held = want; return i;
    }
  }
  B.AI = AI;
})();
