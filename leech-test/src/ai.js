/* Opponent AI: a lightweight utility AI. It produces the same input object a player would (obeys the same rules: buffer, stamina, bio, startup, recovery) and only
   perceives what is visible on screen, after a reaction delay - never raw inputs and never the live state of the opponent.

   Pipeline every tick:  observe (delayed snapshot) -> habit tracker -> [reaction to a visible attack] -> [commitment of the current action] -> score the LEGAL, AFFORDABLE
   actions -> weighted random pick (difficulty sharpness) -> execute the action as inputs.
   Personalities are data (data/ai_profiles.js). Difficulty is data (B.DIFFICULTY). Public interface kept: new B.AI(match, side, level), .set(level), .rng, .input(). */
(function () {
  const B = window.BTK, K = B.K;
  /** [damage dealt by the player, damage dealt by the opponent] in a campaign fight */
  B.PROLOGUE = { sideDmg: [1.6, 0.4] };      // the first bout: [your damage, their damage]
  B.ASSIST = { easy: [1.2, 0.75], normal: [0.9, 1], hard: [0.8, 1.1] };
  B.DIFFICULTY = {
    easy:   { reaction: 30, think: 22, aggression: 0.3, block: 0.28, mistake: 0.3, sharp: 0.9, learn: 0.2, predict: 0, combo: 0.1, anti: 0.2 },
    normal: { reaction: 16, think: 13, aggression: 0.55, block: 0.6,  mistake: 0.12, sharp: 2.0, learn: 0.6,  predict: 0.5, combo: 0.5, anti: 0.6 },
    hard:   { reaction: 9,  think: 8,  aggression: 0.8,  block: 0.82, mistake: 0.05, sharp: 3.2, learn: 1.0,  predict: 1, combo: 0.85, anti: 0.9 }
  };
  /** THE LADDER: how well each champion fights, 0 (the first bout's level) to 1 (the champion of champions). The Options difficulty shifts the whole ladder, each new round adds a step
      and a champion under 30% health rages. read = the n-th identical attack in a row gets parried; armor = a jab does not stop its heavy swing; launch = it can throw you up and follow.
      hp / dmg = how much more health it has and how much harder it hits than its creature data (not on easy). The first and third fights need no help. */
  B.CHAMPION = {
    leech: { t: 0, read: 4 }, spitter: { t: 0.2, read: 4, hp: 1.35, dmg: 1.3 }, butcher: { t: 0.3, read: 3 }, vesper: { t: 0.45, read: 2, armor: true, hp: 1.4, dmg: 1.3 },
    bastion: { t: 0.8, guard: 0.1, press: 0.25, read: 2, armor: true, hp: 2, dmg: 1.55 }, ravager: { t: 0.9, guard: 0.1, press: 0.2, read: 2, armor: true, launch: true, hp: 1.6, dmg: 1.3 },
    myceliarch: { t: 1, guard: 0.1, press: 0.25, read: 2, armor: true, launch: true, hp: 2.4, dmg: 2 }, sovereign: { t: 1.15, guard: 0.1, press: 0.25, read: 2, armor: true, launch: true, hp: 2.2, dmg: 1.75 } };
  B.LADDER = { shift: { easy: -0.35, normal: 0, hard: 0.35 }, perRound: 0.12, rage: 0.2, rageHp: 0.3,
    from: { reaction: 18, think: 14, aggression: 0.5, block: 0.5, mistake: 0.16, sharp: 1.8, learn: 0.5, predict: 0.4, combo: 0.4, anti: 0.5 },
    to:   { reaction: 8, think: 6, aggression: 0.8, block: 0.86, mistake: 0.03, sharp: 3.4, learn: 1, predict: 1, combo: 0.9, anti: 0.95 } };
  B.ladderSkill = t => { const L = B.LADDER, k = Math.max(-0.35, Math.min(1.3, t)), o = {}; Object.keys(L.from).forEach(n => { o[n] = L.from[n] + (L.to[n] - L.from[n]) * k; });
    o.reaction = Math.max(6, Math.round(o.reaction)); o.think = Math.max(5, Math.round(o.think)); o.block = Math.min(0.9, o.block); o.mistake = Math.max(0.02, o.mistake); o.predict = Math.min(1, o.predict); o.combo = Math.min(0.95, o.combo); o.anti = Math.min(0.98, o.anti); return o; };
  /** the neutral personality, also the fallback when a creature has no profile of its own (the player-side AI used by the balance tools) */
  const BASE = { name: 'BALANCED', enabled: true, aggression: 0, learn: 0.5, retreatHp: 0.18, range: 0.78, engage: null, woundedAggro: 0, patience: 1,
    w: { approach: 1, hold: 0.7, retreat: 0.6, reg: 1, high: 0.8, low: 0.8, antiair: 1, aerial: 0.45, special1: 0.9, special2: 0.9, recover: 0.8, bait: 0.35, punish: 1.1, evade: 0.6 } };
  B.AI_PROFILES = B.AI_PROFILES || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = (a, i, j) => { let s = 0; for (let k = i; k < j && k < a.length; k++) s += a[k]; return s; };
  const GRAV = 0.4, FREE = ['idle', 'walk', 'crouch', 'block'];
  /** what is visible on screen about a fighter in one tick */
  const snap = f => ({ x: f.x, y: f.y, fa: f.facing, state: f.state, crouch: f.crouching, blockLow: f.blockLow, move: f.moveId ? f.moveDef : null, moveId: f.moveId, seq: f.seq, active: f.activeNow, st: f.st / f.stats.stamina, hp: f.hp / f.stats.hp, bio: f.bio / f.stats.bio, air: f.airborne });

  class AI {
    constructor(match, side, level, profile) {
      this.m = match; this.side = side; this.rng = Math.random; this.hist = []; this.prev = {}; this.held = {}; this.profileId = profile || null; this.set(level); this.reset();
      const me = match.fighters && match.fighters[side]; if (me) { me.stats.jumpV = me.def.stats.jumpV; me.noRun = true; }      // the player's extra jump height (agility) is not the computer's: its tactics were tuned around the old arc
    }
    /** forget everything learned about the opponent (a new match starts from a clean tactical memory) */
    reset() {
      Object.assign(this, { pj: [], flee: 0, cur: null, think: 0, t: 0, cd: {}, ev: [], adapt: { antiAir: 0, crouch: 0, stand: 0, pressure: 0, mixup: 0, bait: 0 }, seen: 0, age: 0, lastMove: null, reacted: null, lastHp: null, myMoveWas: null, dbg: { action: '-', scores: [], obs: {}, res: {}, why: '' } });
    }
    set(level) { this.level = level; this.p = B.DIFFICULTY[level] || B.DIFFICULTY.normal; this.ladder = null; }
    /** make this the championship opponent `id` (B.CHAMPION) at the Options difficulty: its skill and the rules that come with it */
    setChampion(id, level) {
      const c = B.CHAMPION[id]; if (!c) return false; this.level = level; this.ladder = { t: c.t + (B.LADDER.shift[level] || 0), raged: 0, rage: false, guard: level === 'easy' ? 0 : c.guard || 0, press: level === 'easy' ? 0 : c.press || 0 };
      const cfg = this.m.cfg, mine = v => [0, 1].map(i => (i === this.side ? v : 0)); cfg.read = mine(c.read + (level === 'easy' ? 1 : 0)); cfg.armor = mine(!!c.armor && level !== 'easy'); cfg.launch = mine(!!c.launch && level !== 'easy'); cfg.stun = [0, 1].map(i => (i === this.side && level !== 'easy' ? 1 - 0.3 * c.t : 1)); cfg.breakHits = mine(c.t >= 0.45 && level !== 'easy' ? 4 : 0); this.tune(); this.toughen(c, level);      // later champions also shake a hit off sooner return true;
    }
    /** a champion's extra health and damage; safe to call again (both start from the untouched values) */
    toughen(c, level) {
      const cfg = this.m.cfg, f = this.m.fighters[this.side], on = level !== 'easy'; if (!f || !f.def) return;
      this.baseDmg = this.baseDmg || cfg.sideDmg.slice(); cfg.sideDmg = this.baseDmg.slice(); cfg.sideDmg[this.side] *= on && c.dmg || 1;
      f.stats.hp = Math.round(f.def.stats.hp * (on && c.hp || 1)); f.hp = f.stats.hp;
    }
    tune() { const L = this.ladder; if (!L) return; const p = this.p = B.ladderSkill(L.t + B.LADDER.perRound * ((this.m.round || 1) - 1) + (L.rage ? B.LADDER.rage : 0)); p.block = Math.min(0.95, p.block + L.guard); p.aggression = Math.min(0.95, p.aggression + L.press); }      // the later champions guard more and come forward more
    /** round steps and the low-health rage (shown: a shout, a shake and sparks off the body) */
    escalate(me) {
      const L = this.ladder, m = this.m; if (!L) return; L.rage = me.hp > 0 && me.hp / me.stats.hp < B.LADDER.rageHp; this.tune();
      if (!L.rage || m.phase !== 'fight') return; if (L.raged !== m.round) { L.raged = m.round; m.callout('RAGE', '#ff5040', 3); m.sfx('guardbreak'); m.shake(3); }
      if (m.frame % 5 === 0 && m.burst) m.burst(me.x + (this.rng() - 0.5) * 30, me.y - 20 - this.rng() * 50, 0, 1, '#ff5040', 1);
    }
    /** the two things a champion does on sight: punish a parried repeat, and follow up its own launch */
    pounce(me, op) {
      const m = this.m; if (!this.ladder) return null; const free = FREE.includes(me.state);
      if (m.readAt && m.readAt[this.side] >= 0 && m.frame - m.readAt[this.side] < 40 && free && this.answered !== m.readAt[this.side]) { this.answered = m.readAt[this.side]; this.cur = { id: 'atk:attack', mv: 'attack', ttl: 24, t: 0, t0: this.t, commit: false }; }
      if (!m.cfg.launch || !m.cfg.launch[this.side]) return null; const toward = op.x >= me.x ? 'right' : 'left';
      if (!op.launched) { this.juggle = null; return null; }
      if (!this.juggle) this.juggle = { go: this.rng() < this.p.combo, wait: 0 }; if (!this.juggle.go) return null; this.cur = null;
      if (me.state === 'air' || me.state === 'move') return { atk: this.t % 4 < 2, [toward]: true };
      if (free && op.y < op.ground - 20 && ++this.juggle.wait >= 3) return { jump: true, atk: true, [toward]: true };
      return {};
    }
    setProfile(id) { this.profileId = id; }
    /** the personality for this fighter: explicit id, else the creature's own, else balanced */
    profile(def) {
      const id = this.profileId || def.aiProfile || (Object.keys(B.creatures || {}).find(k => B.creatures[k] === def)), P = B.AI_PROFILES[id] || B.AI_PROFILES[(B.AI_ALIAS || {})[id]] || BASE;
      return Object.assign({}, BASE, P, { w: Object.assign({}, BASE.w, P.w || {}) });
    }
    // ------------------------------------------------------------------ geometry from the move data (static, public information: the player sees the same sprites)
    info(def, id) {
      const c = def._ai || (def._ai = {}); if (c[id]) return c[id]; const m = def.moves[id]; if (!m) return null;
      const su = sum(m.ticks, 0, m.active[0]), ac = sum(m.ticks, m.active[0], m.active[1] + 1), tot = sum(m.ticks, 0, m.ticks.length), trav = m.vx ? m.vx.reduce((a, v, i) => a + v * (i <= m.active[1] ? m.ticks[i] : 0), 0) : 0;
      return (c[id] = { id, m, su, ac, tot, rec: tot - su - ac, far: m.box.x + m.box.w + (m.air ? 0 : trav), near: m.box.x, top: m.box.y, bot: m.box.y + m.box.h, dmg: m.dmg, level: m.level || 'mid', st: m.stamina, bc: m.bioCost || 0, trav });
    }
    reach(def, id) { const i = this.info(def, id); return i ? i.far : 0; }
    /** would my move connect with the (observed, optionally extrapolated) opponent? uses the real boxes: my hitbox at the active frame vs their hurtboxes */
    wouldHit(me, o, id, vx, vy, predict) {
      const i = this.info(me.def, id); if (!i) return false; const lag = predict ? i.su : 0; let ox = o.x + vx * lag, oy = o.y;
      if (predict && o.air) { const t = lag; oy = Math.min(K.GROUND, o.y + vy * t + 0.5 * GRAV * t * t); }
      const dir = o.x >= me.x ? 1 : -1, mx = me.x + dir * (i.m.air ? 0 : i.trav * 0.5), my = me.y, wb = B.boxWorld(i.m.box, mx, my, dir), hs = (o.crouch ? o.def.col.hurt.crouch : o.def.col.hurt.stand);
      return hs.some(h => { const b = B.boxWorld(h, ox, oy, o.fa); return wb.x < b.x + b.w && wb.x + wb.w > b.x && wb.y < b.y + b.h && wb.y + wb.h > b.y; });
    }
    // ------------------------------------------------------------------ the habit tracker: what the opponent visibly does, learned gradually
    track(o, p) {
      if (!p) return; const E = this.ev, add = (k, extra) => { E.push(Object.assign({ k, t: this.t }, extra || {})); if (E.length > 40) E.shift(); };
      if (!p.air && o.air) add('jump', { toward: Math.sign(o.x - p.x) !== Math.sign(o.x - (this.m.fighters[this.side].x)) });
      if (o.state === 'move' && (p.state !== 'move' || p.moveId !== o.moveId)) add(o.moveId === 'attack' ? 'reg' : o.moveId === 'high' ? 'high' : o.moveId === 'low' ? 'low' : o.moveId === 'aerial' ? 'aerial' : 'special');
      if (o.state === 'block' && p.state !== 'block') add('block', { low: o.blockLow });
      if (o.crouch && !p.crouch && o.state === 'crouch') add('crouch');
      this.age++;
      if (this.age % 18 === 0 && this.lastX != null) { const me = this.m.fighters[this.side], away = Math.sign(o.x - me.x) * (o.x - this.lastX); if (o.state === 'walk' || o.state === 'idle') { if (away > 16) add('retreat'); else if (away < -16) add('approach'); } }
      if (this.age % 18 === 0) this.lastX = o.x;
    }
    /** gradual adaptation targets from the last observations: nothing moves until there are enough observations, and each step is small */
    learn(P, D) {
      const E = this.ev.slice(-24), n = E.length, cnt = k => E.filter(e => e.k === k).length, rate = 0.1 * (P.learn || 0) * (D.learn || 0), A = this.adapt;
      const tgt = (c, base, min) => c < min ? 0 : clamp((c / Math.max(1, n) - base) / (1 - base), 0, 1);
      const goal = { antiAir: tgt(cnt('jump'), 0.12, 3), crouch: tgt(cnt('low'), 0.2, 3), stand: tgt(cnt('high') + cnt('reg'), 0.45, 5), pressure: tgt(cnt('block') + cnt('crouch'), 0.2, 3), mixup: tgt(cnt('block'), 0.15, 3), bait: tgt(cnt('retreat'), 0.1, 2) };
      Object.keys(goal).forEach(k => { A[k] += (goal[k] - A[k]) * rate; });
    }
    // ------------------------------------------------------------------ main entry
    input() {
      const me = this.m.fighters[this.side], op = this.m.fighters[1 - this.side], def = me.def, A = def.ai || {}, r = this.rng;
      this.hist.push(snap(op)); if (this.hist.length > 80) this.hist.shift();
      { let np = null; (this.m.projectiles || []).forEach(p => { if (p.side !== this.side && (p.vx * (me.x - p.x) > 0) && (!np || Math.abs(me.x - p.x) < Math.abs(me.x - np.x))) np = p; }); this.pj.push(np ? { uid: np.uid, x: np.x, y: np.y, vx: np.vx, vy: np.vy, g: np.g, level: np.level, h: np.h } : null); if (this.pj.length > 80) this.pj.shift(); }      // visible globs, like the fighters, are only seen through the reaction delay
      this.escalate(me); const D = this.p, P = this.profile(def), react = D.reaction + (A.think ? 0 : 0), L = this.hist.length;
      const o = Object.assign({ def: op.def }, this.hist[Math.max(0, L - 1 - react)]), prevO = this.hist[Math.max(0, L - 2 - react)];
      if (this.seen !== this.t) { this.track(o, prevO); } this.seen = this.t;      // (one observation per tick)
      if (this.m.phase !== 'fight' || me.state === 'ko' || me.state === 'win') { this.t++; return this.emit({}); }
      this.t++; Object.keys(this.cd).forEach(k => { if (this.cd[k] > 0) this.cd[k]--; });
      const aggr = clamp(D.aggression + (A.aggression || 0) + P.aggression + (me.hp / me.stats.hp < 0.4 ? P.woundedAggro * (1 - me.hp / me.stats.hp) : 0), 0.05, 0.98), block = clamp(D.block + (A.block || 0), 0, 0.95);
      const vxO = this.hist.length > react + 4 ? (o.x - this.hist[Math.max(0, L - 5 - react)].x) / 4 : 0, vyO = this.hist.length > react + 4 ? (o.y - this.hist[Math.max(0, L - 5 - react)].y) / 4 : 0;
      const dx = Math.abs(o.x - me.x), dir = o.x >= me.x ? 1 : -1, toward = dir > 0 ? 'right' : 'left', away = dir > 0 ? 'left' : 'right';
      const F = { me, op, o, dx, dir, toward, away, vxO, vyO, aggr, block, D, P, A, r, cornered: me.x < this.m.bounds.l + 70 || me.x > this.m.bounds.r - 70, opCornered: o.x < this.m.bounds.l + 70 || o.x > this.m.bounds.r - 70,
        myHp: me.hp / me.stats.hp, mySt: me.st / me.stats.stamina, opHp: o.hp, opSt: o.st, free: FREE.includes(me.state) };
      if (P.engage) { const e = this.eng = this.eng || { mode: 'on', until: this.t + P.engage.on[0], n: 0 }; if (this.t >= e.until) { e.mode = e.mode === 'on' ? 'off' : 'on'; e.n = 0; const [a, b] = P.engage[e.mode]; e.until = this.t + a + Math.floor(r() * (b - a)); } }
      { const p = this.pounce(me, op); if (p) return this.emit(p); }
      this.learn(P, D); this.perceive(F);
      this.dbg.res = { hp: Math.round(F.myHp * 100), st: Math.round(F.mySt * 100), bio: Math.round(me.bio) }; this.dbg.obs = { dx: Math.round(dx), state: o.state, move: o.moveId || '-', air: !!o.air, delay: react, threat: !!F.threat, recovery: F.opRec };
      // hold the guard through blockstun so the block continues when the stun ends
      if (!F.free) { const w = {}; if (this.cur && /^block/.test(this.cur.id)) { w.block = true; if (this.cur.id === 'blockLow') w.crouch = true; } if (me.state === 'move' && me.moveHit && this.cur && this.cur.combo) { const c = this.cur.combo; if (c && !this.cur.comboDone && r() < D.combo) { this.cur.comboDone = true; w[c] = true; } } return this.emit(w); }
      // 1. reaction to a visible attack (after the delay), unless committed to one of our own moves
      if (F.threat && this.reacted !== F.threatId && (!this.cur || !this.cur.commit)) { this.reacted = F.threatId; const rc = this.react(F); if (rc) { this.cur = rc; this.think = Math.max(rc.ttl, 6); } }
      if (F.pthreat && this.reacted !== 'p' + F.pthreat.uid && (!this.cur || !this.cur.commit)) { this.reacted = 'p' + F.pthreat.uid; const rc = this.reactProj(F); if (rc) { this.cur = rc; this.think = Math.max(rc.ttl, 6); } }
      // 2. choose a new action when the current one is over
      if (!this.cur || this.cur.ttl <= 0 || (this.think-- <= 0 && !this.cur.commit)) { this.cur = this.decide(F); this.think = D.think + Math.floor(r() * D.think * 0.6); }
      return this.emit(this.run(F));
    }
    /** derive what is visible about the opponent's attack and recovery from the delayed snapshot */
    perceive(F) {
      const o = F.o, me = F.me, m = o.move; F.threat = false; F.opRec = 0; F.opMoveAge = 0; F.pthreat = null;
      { const L = this.pj.length, pj = this.pj[Math.max(0, L - 1 - F.D.reaction)]; if (pj) { const tti = Math.abs(me.x - pj.x) / Math.max(0.1, Math.abs(pj.vx)) - F.D.reaction; if (tti >= 3 && tti <= 42 && pj.y > me.y - 130) F.pthreat = Object.assign({ tti }, pj); } }
      if (o.state === 'move' && m) {
        const i = this.info(o.def, o.moveId) || { su: 6, ac: 4 }, ahead = sum(m.ticks, o.seq, m.ticks.length), act1 = sum(m.ticks, 0, m.active[1] + 1), done = sum(m.ticks, 0, o.seq);
        F.opMoveAge = done; F.opToActive = o.seq <= m.active[0] ? sum(m.ticks, o.seq, m.active[0]) : 0; F.opRec = Math.max(0, ahead - Math.max(0, act1 - done));
        // visible anticipation: the wind-up has to have been on screen for 2 ticks, and the strike must still be ahead of or inside its active frames
        if (done >= 2 && o.seq <= (m.active2 || m.active)[1] && F.dx < i.far + 26 + (m.air ? 20 : 0)) { F.threat = true; F.threatId = o.moveId + ':' + (this.t - done); }
        F.opActive = o.seq >= m.active[0] && o.seq <= m.active[1]; if (o.seq > m.active[1]) F.opRec = ahead; else F.opRec = 0;
      } else if (o.state === 'land') F.opRec = 6; else if (o.state === 'guardbreak') F.opRec = 30; else if (o.state === 'hit' || o.state === 'blockstun') F.opRec = 0;
      F.opStun = o.state === 'hit' || o.state === 'guardbreak'; F.opBlock = o.state === 'block' || o.state === 'blockstun'; F.opAir = !!o.air;
    }
    /** a short reaction to a visible attack: block at the right height, crouch under a high, jump a low, or step back out of range */
    react(F) {
      const { me, o, r, D, P, block } = F, lvl = o.move.level || 'mid', st = this.mySt(me), W = P.w, A = this.adapt, canJump = me.st >= me.stats.jumpCost;
      const opts = [], mv = o.move, ttl = Math.max(8, Math.min(44, sum(mv.ticks, o.seq, mv.active[1] + 1) - D.reaction + 12));
      const cost = mv.dmg * 1.5 + 4 + (mv.guardDmg || 0), afford = me.st >= cost + 6;       // blocking is paid in stamina: a guard that cannot be afforded is a guard break waiting to happen
      opts.push({ id: lvl === 'low' ? 'blockLow' : 'block', s: block * (1 + (lvl === 'low' ? A.crouch : A.stand) * 0.3) * (afford ? 1 : 0.2), ttl });
      if (lvl === 'high' && !me.def.noCrouch) opts.push({ id: 'crouchEvade', s: 0.4 * W.evade * D.anti, ttl: 22 });
      if (lvl === 'low' && canJump) opts.push({ id: 'jumpEvade', s: 0.45 * W.evade * D.anti * (1 + A.crouch * 0.4), ttl: 40 });
      if (!F.cornered) opts.push({ id: 'retreat', s: (afford ? 0.18 : 0.6) * W.retreat * (F.o.move && F.o.move.ticks.length ? 1 : 1), ttl: 14 });
      // a mistake: freeze or do nothing (the readable error of a lower difficulty)
      if (r() < D.mistake) return null;
      return this.pick(opts, F, 'react ' + o.moveId);
    }
    /** a visible projectile on its way: guard at the right height (a stamina cost), jump it, or step out of its path. Limited by the same reaction delay, and by the mistake rate. */
    reactProj(F) {
      const { me, r, D, P, block } = F, pj = F.pthreat, W = P.w, lvl = pj.level || 'mid', canJump = me.st >= me.stats.jumpCost && me.state !== 'air', opts = [];
      opts.push({ id: lvl === 'low' ? 'blockLow' : 'block', s: block * 0.9, ttl: Math.max(10, Math.round(pj.tti) + 12) });
      if (canJump && lvl !== 'high') opts.push({ id: 'jumpEvade', s: 0.3 * W.evade * D.anti, ttl: 40 });
      if (!F.cornered) opts.push({ id: 'retreat', s: 0.15 * W.retreat, ttl: 16 });
      if (r() < D.mistake) return null;
      return this.pick(opts, F, 'projectile');
    }
    mySt(me) { return me.st / me.stats.stamina; }
    pick(opts, F, why) {
      const D = F.D, r = F.r, live = opts.filter(o => o.s > 0.001); if (!live.length) return null; this.dbg.scores = live.map(o => ({ id: o.id, s: Math.round(o.s * 100) / 100 })).sort((a, b) => b.s - a.s).slice(0, 6); this.dbg.why = why;
      let ch; if (r() < D.mistake * 0.5) ch = live[Math.floor(r() * live.length)];
      else { const ws = live.map(o => Math.pow(o.s, D.sharp)), tot = ws.reduce((a, b) => a + b, 0); let x = r() * tot; ch = live[live.length - 1]; for (let i = 0; i < live.length; i++) { x -= ws[i]; if (x <= 0) { ch = live[i]; break; } } }
      this.dbg.action = ch.id; return Object.assign({ t0: this.t, t: 0 }, ch);
    }
    /** score every legal, affordable action for this moment */
    decide(F) {
      const { me, o, dx, r, D, P, aggr } = F, W = P.w, A = this.adapt, def = me.def, opts = [], inf = id => this.info(def, id), pay = id => { const i = inf(id); return !!i && me.st >= i.st * this.m.cfg.stMul && me.bio >= i.bc; };
      const pred = D.predict > r(), vx = pred ? F.vxO : 0, vy = pred ? F.vyO : 0, ideal = (P.range * (inf('attack') ? inf('attack').far : 80)), mySt = F.mySt;
      const startAir = () => { const j = def.stats.jumpCost; return !!def.moves.aerial && me.st >= j + def.moves.aerial.stamina + 8; };
      const hits = id => this.wouldHit(me, o, id, vx, vy, pred);
      const near = id => { const i = inf(id); return i && dx <= i.far - 2 && dx >= Math.max(0, i.near - 18); };
      const cd = id => (this.cd[id] || 0) <= 0;
      const stunBonus = o.state === 'guardbreak' ? 0.8 : F.opStun ? 0.35 : 0, recBonus = 0;
      // whiff / recovery punish: the opponent's recovery is public frame data, and the AI knows how stale its view is, so it counts the reaction delay off it
      const rb = id => { const i = inf(id); if (!i || F.opRec <= 0 || F.opAir) return 0; const left = F.opRec - D.reaction, walk = Math.max(0, dx - i.far) / Math.max(0.5, def.stats.speed); return left >= i.su + walk ? 0.9 : left >= i.su + walk - 6 ? 0.3 : 0; };
      // movement
      if (dx > ideal + 14) opts.push({ id: 'approach', s: (0.25 + clamp((dx - ideal) / 180, 0, 0.9)) * W.approach * (0.5 + aggr) * (P.patience > 1 ? 0.8 : 1), ttl: 22 });
      if (dx <= ideal + 40) opts.push({ id: 'hold', s: 0.28 * W.hold * (1.2 - aggr * 0.6) * P.patience, ttl: 14 });
      opts.push({ id: 'retreat', s: ((mySt < 0.25 ? 0.8 : 0) + (F.myHp < P.retreatHp ? 0.7 : 0) + (dx < ideal * 0.5 ? 0.2 : 0) + (F.threat ? 0.3 : 0) - (F.cornered ? 0.35 : 0)) * W.retreat * (1.1 - aggr * 0.5), ttl: 20 });
      if (mySt < 0.55 && dx > 90 && !F.threat) opts.push({ id: 'recover', s: (0.55 - mySt) * 2.2 * W.recover, ttl: 30 });
      if (cd('bait') && dx > ideal * 0.9 && dx < ideal * 1.9 && (W.bait > 0)) opts.push({ id: 'bait', s: 0.22 * W.bait * (1 + A.bait * 1.2) * (0.6 + 0.6 * (1 - aggr)), ttl: 26 });
      // a guard raised on habit, not on a read: the opponent has been attacking a lot and is inside the reach of what it can do
      { const E = this.ev.slice(-16), atkN = E.filter(e => e.k === 'reg' || e.k === 'high' || e.k === 'low' || e.k === 'special' || e.k === 'aerial').length, rate = E.length ? atkN / E.length : 0.3, lowR = E.filter(e => e.k === 'low').length, hiR = E.filter(e => e.k === 'high' || e.k === 'reg').length;
        const od = o.def, rc = od._ai && od._ai.reach != null ? od._ai.reach : (od._ai = od._ai || {}, od._ai.reach = Math.max.apply(null, Object.keys(od.moves).map(k => this.info(od, k) ? this.info(od, k).far : 0)));
        if (F.free && dx < rc + 14 && !F.opStun && mySt > 0.1) opts.push({ id: lowR > hiR ? 'blockLow' : 'block', s: (0.1 + rate * 0.8) * F.block * 0.8 * (1 + (lowR > hiR ? A.crouch : A.stand) * 0.4), ttl: 18 }); }
      // short engagements (the Leech): a burst of attacks, then it disengages for a while
      const eng = P.engage, off = eng && this.eng && this.eng.mode === 'off'; if (off) opts.forEach(x => { if (x.mv || x.id === 'aerial') x.s *= 0.15; if (x.id === 'retreat' || x.id === 'hold') x.s *= 1.8; });
      // attacks: legal = affordable and either in reach now or close enough to step in during the action
      const atk = (id, key, base, extra) => { const i = inf(id); if (!i || !pay(id)) return; const inR = near(id), step = !inR && dx > i.far - 2 && dx < i.far + 38; if (!inR && !step) return; const hit = inR && hits(id);
        let s = (base + extra + (hit ? 0.25 : -0.1) + (inR ? 0.15 : -0.15)) * W[key] * (0.45 + aggr);
        if (F.threat && (F.opToActive || 0) - D.reaction < i.su + 2) s *= clamp(1 - D.block, 0.1, 0.6);      // a swing is already coming and mine would be late: respect it
        if (s > 0) opts.push({ id: 'atk:' + id, mv: id, s, ttl: 60, commit: false }); };
      const okAir = F.opAir ? 0 : 1;
      atk('attack', 'reg', 0.5 * okAir + stunBonus + rb('attack') * W.punish - (o.crouch ? 0.6 : 0), F.opBlock ? -0.2 : 0);
      atk('high', 'high', 0.28 * okAir + (o.crouch || o.blockLow ? 0.7 + A.mixup * 0.5 : 0) + stunBonus * 0.8 + rb('high') * W.punish, 0);
      atk('low', 'low', 0.3 * okAir + (F.opBlock && !o.blockLow ? 0.6 + A.mixup * 0.5 : 0) + (o.state === 'idle' || o.state === 'walk' ? 0.1 : 0) + stunBonus * 0.7 + rb('low') * W.punish, 0);
      if (def.moves.special1) atk('special1', 'special1', (F.opStun ? 0.9 : 0) + (F.opBlock && F.opSt < 0.45 ? 0.8 : 0) + (dx > ideal ? 0.35 : 0.1) + rb('special1') * 0.5 + A.bait * 0.5, 0);
      if (def.moves.special2) atk('special2', 'special2', (F.opStun ? 0.8 : 0) + (F.opBlock ? 0.4 : 0) + 0.25 + rb('special2') * 0.5, 0);
      // anti-air: pick the grounded attack whose real box meets the jumper where it is going to be
      if (F.opAir && o.y < K.GROUND - 14) { ['high', 'attack', 'special1', 'special2'].forEach(id => { const i = inf(id); if (!i || !def.moves[id] || !pay(id) || id === 'low') return; if (this.wouldHit(me, o, id, vx, vy, true)) opts.push({ id: 'atk:' + id, mv: id, s: (0.9 + A.antiAir * 1.3 + (id === 'high' ? 0.15 : 0)) * W.antiair * D.anti, ttl: 50, wait: true }); }); }
      // aerial attack: a jump-in, best against a crouching guard, a retreating or recovering opponent
      if (startAir() && !F.opAir && cd('aerial') && dx > 50 && dx < (inf('attack').far + 70)) opts.push({ id: 'aerial', s: (0.2 + (o.crouch || o.blockLow ? 0.5 : 0) + (F.opRec > 14 ? 0.4 : 0) + A.mixup * 0.3 - A.antiAir * 1.1) * W.aerial * (0.4 + aggr), ttl: 60, commit: false });
      if (P.zoner) this.zone(F, opts, pay, near, hits); if (P.flyer) this.fly(F, opts, pay, near, hits);
      this.finishing(F, opts, pay, near);      // it only re-weighs the legal actions above: the same weighted pick still decides
      return this.pick(opts, F, 'neutral') || { id: 'hold', s: 0, ttl: 10, t: 0, t0: this.t };
    }
    // ------------------------------------------------------------------ FINISHING INSTINCT: what would end the round, judged from the delayed view
    /** would this move knock the opponent out if it landed now? Public numbers only: my own move data and their visible health bar. A guard that stops it means no */
    lethal(F, id) {
      const i = this.info(F.me.def, id); if (!i) return false; const o = F.o, c = this.m.cfg;
      if (F.opBlock && (i.level === 'mid' || (i.level === 'high') === !o.blockLow)) return false;
      return i.dmg * (c.dmgMul || 1) * (c.sideDmg ? c.sideDmg[this.side] : 1) * (1 - (F.op.stats.armor || 0)) >= o.hp * F.op.stats.hp;      // one hit only: a second strike is a bonus, not counted on
    }
    finishing(F, opts, pay, near) {
      const { me, r, D, dx } = F, def = me.def, ids = ['attack', 'high', 'low', 'special1', 'special2'].filter(id => def.moves[id] && pay(id) && this.lethal(F, id));
      if (!ids.length || r() >= 0.35 + 0.6 * D.combo) return;      // nothing that kills, or it did not see it (weaker fighters often do not)
      const reachable = x => x.mv && ids.includes(x.mv) && (near(x.mv) || !!def.moves[x.mv].proj), now = opts.filter(reachable), free = now.some(x => !this.info(def, x.mv).bc);
      const open = id => F.opStun || (F.opRec > 0 && !F.opAir && F.opRec - D.reaction >= this.info(def, id).su);      // a punish window: stunned, or still recovering after my delay
      now.forEach(x => {
        const bc = this.info(def, x.mv).bc; if (bc && free) return;      // a free hit does the job: keep the BIO
        x.s *= 1 + (open(x.mv) ? 1.3 : 0.4) * (bc ? 1 - 0.4 * Math.min(1, bc / def.stats.bio) : 1);
      });
      // the killing special is affordable but not there yet: do not spend its BIO on something that will not finish
      const keep = ids.map(id => this.info(def, id)).filter(i => i.bc && dx < i.far + 90);
      if (keep.length && !now.length) { const need = Math.min.apply(null, keep.map(i => i.bc)); opts.forEach(x => { if (!x.mv || ids.includes(x.mv)) return; const i = this.info(def, x.mv); if (i && i.bc && me.bio - i.bc < need) x.s *= 0.35; }); }
    }
    /** FLYER personality (Vesper): grounded blade work at a close, varied tempo; a wing-borne dive and a crossover glide used sparingly (own cooldowns, bio and stamina costs, long landing recovery).
        She recognises an exposed opponent (recovering from a missed heavy, stunned, blocking) and dives onto it; she crosses over to escape a corner or to re-spawn pressure; she never leaves the fight
        for long (no flight state outside those two moves) and every aerial move ends in a landing the player can punish. Decided from the delayed, visible snapshot only. */
    fly(F, opts, pay, near, hits) {
      const Z = F.P.flyer, { me, o, dx, r, aggr } = F, W = F.P.w, A = this.adapt, cd = k => (this.cd[k] || 0) <= 0;
      const keep = opts.filter(x => !(x.id === 'atk:special1' || x.id === 'atk:special2')); opts.length = 0; keep.forEach(x => opts.push(x));
      const exposed = (F.opRec > 12 ? 0.5 : 0) + (F.opStun ? 0.3 : 0) + (F.opBlock ? 0.25 : 0) + (o.crouch ? 0.1 : 0) + (o.state === 'idle' || o.state === 'walk' ? 0.1 : 0);
      if (cd('z:special1') && cd('z:any') && pay('special1') && !F.opAir && dx >= Z.dive[0] && dx <= Z.dive[1] && me.state !== 'air') opts.push({ id: 'atk:special1', mv: 'special1', s: (0.28 + exposed + A.pressure * 0.2 + A.bait * 0.15) * W.special1 * (0.5 + aggr), ttl: 90 });
      const crossing = cd('z:special2') && cd('z:any') && pay('special2') && dx >= Z.glide[0] && dx <= Z.glide[1];
      if (crossing) opts.push({ id: 'atk:special2', mv: 'special2', s: ((F.cornered ? 0.95 : 0.14 + (dx < 70 ? 0.22 : 0)) + (F.opCornered ? 0.05 : 0) + (F.threat ? 0.1 : 0) + A.pressure * 0.2) * W.special2, ttl: 70 });
    }
    /** ZONER personality (The Spitter): it wants distance. It spits from the middle of the arena, barrages a passive opponent, steps back when pressed (never for long) and bites only
        when the opponent is on top of it or it is cornered. Everything is decided from the delayed, visible snapshot `o` (no raw input, no perfect aim): the glob is only offered when
        the delayed opponent would meet it, and each projectile has its own randomized cooldown, so it can never spam. */
    zone(F, opts, pay, near, hits) {
      const Z = F.P.zoner, { me, o, dx, r, aggr } = F, W = F.P.w, A = this.adapt, cd = k => (this.cd[k] || 0) <= 0, away = F.away;
      const keep = opts.filter(x => !(x.id.startsWith('atk:') && !x.wait)); opts.length = 0; keep.forEach(x => opts.push(x));
      opts.forEach(x => { if (x.id === 'approach') x.s *= dx < Z.spit[1] - 30 ? 0.15 : 1; if (x.id === 'hold') x.s *= 0.7; });
      const closing = F.vxO * F.dir > 0.45;            // the opponent has visibly been walking at it
      if (dx < Z.keepAway && !F.cornered && cd('flee') && !F.opStun) opts.push({ id: 'retreat', s: (0.5 + (closing ? 0.45 : 0) + (F.threat ? 0.2 : 0)) * W.retreat, ttl: 30 });
      const bit = this.info(me.def, 'attack');
      if (bit && pay('attack') && dx <= bit.far - 2 && dx >= bit.near - 18 && (F.cornered || dx < Z.bite)) opts.push({ id: 'atk:attack', mv: 'attack', s: (F.cornered ? 1.5 : 0.7) + (F.opRec > 14 ? 0.5 : 0) + (F.opStun ? 0.4 : 0), ttl: 60 });
      const exposed = (F.opRec > 10 ? 0.45 : 0) + (F.opStun ? 0.35 : 0) + (F.opBlock ? 0.2 : 0) + (o.state === 'idle' || o.state === 'walk' ? 0.12 : 0) + (o.crouch ? 0.1 : 0);
      if (cd('z:high') && cd('z:any') && pay('high') && !F.opAir && dx >= Z.spit[0] && dx <= Z.spit[1] && hits('high')) opts.push({ id: 'atk:high', mv: 'high', s: (0.5 + exposed + A.pressure * 0.2 - (closing ? 0.15 : 0)) * W.high * (0.5 + aggr), ttl: 70 });
      if (cd('z:special1') && cd('z:any') && pay('special1') && !F.opAir && dx >= Z.barrage[0] && dx <= Z.barrage[1]) opts.push({ id: 'atk:special1', mv: 'special1', s: (0.3 + exposed * 0.8 + (F.opBlock ? 0.25 : 0) + A.pressure * 0.3 + A.bait * 0.2) * W.special1 * (0.5 + aggr), ttl: 90 });
      if (cd('z:repo')) opts.push({ id: 'reposition', s: 0.2 * (dx > Z.spit[0] && dx < Z.spit[1] ? 0.7 : 1.2), ttl: 26 });
      return opts;
    }
    // ------------------------------------------------------------------ executing the chosen action as an input frame
    run(F) {
      const c = this.cur, { me, o, dx, toward, away, P } = F, w = {}; if (!c) return w; c.t++; c.ttl = (c.ttl == null ? 10 : c.ttl) - 1;
      const id = c.id;
      switch (id) {
        case 'approach': w[toward] = true; if (dx < P.range * (this.info(me.def, 'attack') ? this.info(me.def, 'attack').far : 80)) c.ttl = 0; break;
        case 'hold': { const ideal = P.range * (this.info(me.def, 'attack') ? this.info(me.def, 'attack').far : 80); if (dx < ideal - 14) w[away] = true; else if (dx > ideal + 14) w[toward] = true; break; }
        case 'retreat': if (F.cornered && dx < 60) { c.ttl = 0; this.cd.corner = 30; w[toward] = false; } else w[away] = true;
          break;
        case 'reposition': if (c.t === 1) { this.cd['z:repo'] = 120 + Math.floor(this.rng() * 120); c.go = F.cornered || dx > P.zoner.spit[1] - 60 ? toward : (dx < P.zoner.keepAway + 40 || this.rng() < 0.5 ? away : toward); } w[c.go] = true; if (F.cornered && c.go === away) c.ttl = 0; break;
        case 'recover': w.crouch = true; if (F.mySt > 0.62 || F.threat) c.ttl = 0; break;
        case 'bait': if (c.t < 10) w[toward] = true; else w[away] = true; if (c.t === 1) this.cd.bait = 150; break;
        case 'block': w.block = true; break;
        case 'blockLow': w.block = true; w.crouch = true; break;
        case 'crouchEvade': w.crouch = true; break;
        case 'jumpEvade': if (c.t === 1) { w.jump = true; w[away] = this.rng() < 0.5; if (!w[away]) w[toward] = this.rng() < 0.5; this.cd.evade = 40; } else if (me.state !== 'air') c.ttl = Math.min(c.ttl, 4); break;
        case 'aerial': if (c.t === 1) { w.jump = true; w.atk = true; w[toward] = true; this.cd.aerial = 110; c.commit = true; } else if (me.state === 'idle' || c.t > 50) c.ttl = Math.min(c.ttl, 2); break;
        default:
          if (c.mv) {
            const i = this.info(me.def, c.mv), canH = this.wouldHit(me, o, c.mv, c.wait ? F.vxO : 0, c.wait ? F.vyO : 0, true);
            if (!c.pressed) {
              const key = { attack: 'atk', high: 'high', low: 'low', special1: 'sp1', special2: 'sp2' }[c.mv];
              if (!F.free) break;
              if (c.wait && !canH) { if (c.t > 24) c.ttl = 0; break; }
              if (dx <= i.far - 2 && dx >= Math.max(0, i.near - 18)) { w[key] = true; c.pressed = true; c.commit = true; c.press = this.t; this.cd['atk:' + c.mv] = 10; c.ttl = i.tot + 6; { const ZZ = P.zoner || P.flyer; if (ZZ) { const z = ZZ.cd && ZZ.cd[c.mv]; if (z) this.cd['z:' + c.mv] = z[0] + Math.floor(this.rng() * (z[1] - z[0])); if (ZZ.gapOn && ZZ.gapOn.includes(c.mv)) this.cd['z:any'] = ZZ.gap[0] + Math.floor(this.rng() * (ZZ.gap[1] - ZZ.gap[0])); } } c.combo = this.comboKey(me, c.mv, F);
                this.myMoveWas = c.mv; if (P.engage && this.eng && ++this.eng.n >= (P.engage.burst || 2)) { this.eng.mode = 'off'; this.eng.until = this.t + P.engage.off[0] + Math.floor(this.rng() * (P.engage.off[1] - P.engage.off[0])); } }
              else if (dx > i.far - 2) { w[toward] = true; if (c.t > 40) c.ttl = 0; } else { w[away] = true; if (c.t > 30) c.ttl = 0; }
            } else if (me.state !== 'move' && me.state !== 'air') { c.ttl = Math.min(c.ttl, 1); c.commit = false; }
          }
      }
      if (F.me.state === 'air' || F.me.state === 'move') delete w[away];
      if (P.zoner) { if (w[away] && F.me.state !== 'move') this.flee++; else if (!w[away]) this.flee = Math.max(0, this.flee - 2); if (this.flee > P.zoner.fleeMax) { this.cd.flee = P.zoner.fleeCd; this.flee = 0; } if ((this.cd.flee || 0) > 0 && w[away] && id !== 'block' && id !== 'blockLow') delete w[away]; }      // never an endless retreat: after a short backward run it must stand and act
      return w;
    }
    /** after a regular attack lands, a short follow-up the move's cancel list allows (the AI may only use what a player could) */
    comboKey(me, mvId, F) {
      const mv = me.def.moves[mvId]; if (!mv || !mv.cancel || !mv.cancel.length) return null; const o = F.o, opts = [];
      mv.cancel.forEach(id => { const i = this.info(me.def, id); if (!i || me.st < i.st + 4 || me.bio < i.bc) return; const k = { high: 'high', low: 'low', special1: 'sp1', special2: 'sp2' }[id]; opts.push({ k, s: (id === 'high' && (o.crouch || o.blockLow) ? 1.2 : id === 'low' && F.opBlock && !o.blockLow ? 1.2 : 0.6) * (id.startsWith('special') ? 1.1 : 1) }); });
      if (!opts.length) return null; opts.sort((a, b) => b.s - a.s); return opts[0].k;
    }
    emit(want) {
      const i = B.emptyInput(); B.ACTIONS.forEach(a => { i[a] = !!want[a]; i.pressed[a] = !!want[a] && !this.prev[a]; });
      this.prev = Object.assign({}, i); this.prev.pressed = undefined; this.held = want; return i;
    }
  }
  B.AI = AI;
})();
