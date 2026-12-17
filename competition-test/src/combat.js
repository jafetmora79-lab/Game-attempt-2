/* Fixed-timestep (60 Hz) combat simulation. No drawing here. Fighters are driven only by input objects, so the player,
   the AI, the training dummy and the dev room all go through the same rules. */
(function () {
  const B = window.BTK;
  // W/H = what the player sees (view); WW = the whole arena (world). MAXSEP keeps both fighters inside one view.
  const K = B.K = { W: 480, H: 270, WW: 1200, GROUND: 236, LEFT: 40, RIGHT: 1160, MAXSEP: 380, BUF: 6, LAND: 4, COMBO_LIMIT: 3, RUN: { mul: 1.9, cost: 0.4, tap: 14, minSt: 12, stop: 3 }, GB_FRAMES: 46,
    // stamina is a rhythm, not a fuel tank: attacks and jumps are cheap, breath returns fast after a short pause, and a blow that lands gives most of its cost back
    ST: { cost: 0.65, regen: 2.6, rest: 18, refund: 0.5 },
    READ_STUN: 28, PUNISH_WINDOW: 12,   // how long a parried repeat leaves the attacker open
    SIMUL: 3,        // two buttons pressed within this many ticks count as ONE gesture (jump + attack = aerial attack)
    AIR_MIN: 10,     // an aerial attack needs this much height under the feet, so it can never start on the floor
    AIR_PEND: 30 };  // a jump + attack gesture keeps its aerial attack pending this long
  K.POLISH = { enabled: true, bioCancelCost: 20, extendedComboLimit: 6, perfectBlockWindow: 5, perfectBlockRearm: 18, perfectBlockRefund: 4, perfectBlockCounterStun: 11 };
  /** LAUNCHER (Phase D): a clean opening heavy from an advanced form pops the opponent up once per combo; the follow-up is an ordinary aerial and counts against the combo budget */
  K.LAUNCH = { enabled: true, minStage: 4, move: 'high', vy: 7.4, vx: 0.9, landInvuln: 18, maxAir: 110, float: 0.25, maxHits: 4, pop: 3.8, hop: 3.6, leap: 7.4, getUp: 32, again: 420 };      // getUp: protected ticks after landing from a launch; again: ticks before the same body can be launched a second time      // float: share of gravity a launched body ignores; pop/hop: the bounce an air hit gives target and attacker
  /** BREAK FREE: the combo cap alone resets whenever stun ends, so re-hitting at once could pin a fighter forever. Clean hits also add up across combos until the victim blocks,
      strikes back or gets `calm` ticks of peace; at `hits` the next recovery shoves the attacker off and makes the victim untouchable for a moment. Same rule for both sides. */
  K.BREAK = { hits: 5, calm: 40, invuln: 36, stagger: 18, push: 4.2, breath: 0.45 };      // breath: share of stamina handed back after a guard break, so an empty fighter is not broken again at once
  const ACTIONS = ['left', 'right', 'jump', 'crouch', 'atk', 'high', 'low', 'block', 'sp1', 'sp2', 'feed', 'evolve', 'sprint'];
  B.emptyInput = () => { const i = { pressed: {} }; ACTIONS.forEach(a => { i[a] = false; i.pressed[a] = false; }); return i; };
  const MOVE_OF = { atk: 'attack', high: 'high', low: 'low', sp1: 'special1', sp2: 'special2' };
  const AIRATK = ['atk', 'high', 'low'];          // the three attack buttons all mean "the aerial attack" while airborne
  const startupOf = m => m.ticks.slice(0, m.active[0]).reduce((a, b) => a + b, 0);
  /** Move rules layered over the generated form data (kept here, not in data/forms.js, because that file is generated). Idempotent, runs once per definition.
        aerial  : ONE aerial attack per combat form, built from that form's own regular-attack animation (no new art). Overhead-level, preserves jump momentum, costs extra stamina,
                  has landing recovery (long on a whiff, short on a hit) and may be used once per jump. Needs a form that has the full move set (Stage II and up, the Leech, the Butcher).
        cancel  : which moves a connected (hit or blocked) regular attack / sweep may cancel into. Only moves that start up faster than the stun they cause are allowed, so
                  fast forms get real short strings while slow heavies (the Butcher) get none; heavies and specials never cancel. */
  /** What each form trades for what it gains (applied once per definition, on top of data/forms.js). Stage II is the reference body the first fight was balanced on.
        landLag = landing recovery after a jump; armor = share of damage ignored; blockDrain = stamina drained per tick of holding guard. Larger bodies already have larger hurtboxes and pushboxes
        from their art, so the cost of size is paid here: slower, costlier jumps, longer landings, hungrier moves. */
  B.FORM_TRADEOFF = {
    stage3: { stats: { jumpCost: 9, landLag: 5 }, tag: 'STRIKER: first special, but a heavier jump' },
    stage4: { stats: { speed: 1.22, backSpeed: 0.95, jumpV: 6.2, jumpCost: 11, staminaRegen: 0.12, blockDrain: 0.1, armor: 0.08, landLag: 6 }, tag: 'ARMORED: natural armor, cheap guard; slow, heavy, short of breath' },
    jug3: { stats: { landLag: 6 }, moveStamina: { attack: 1 }, tag: 'JUGGERNAUT: heavy armour and Carapace Guard; slow and short-reaching' },
    nm3: { stats: { landLag: 3 }, tag: 'NIGHTMARE: fast, aerial and Predatory Dash; fragile' },
    jug4: { stats: { landLag: 6 }, moveStamina: { attack: 1 }, tag: 'JUGGERNAUT: armoured; Seismic Slam shakes the floor' },
    jug5: { stats: { landLag: 6 }, moveStamina: { attack: 1, high: 1, low: 1 }, tag: 'JUGGERNAUT: heavier armour; Bone Breaker wrecks guards' },
    jug6: { stats: { landLag: 7 }, moveStamina: { attack: 2, high: 2, low: 2 }, tag: 'JUGGERNAUT: living fortress; nearly immovable, slow to turn' },
    nm4: { stats: { landLag: 3 }, tag: 'NIGHTMARE: Aerial Rend leaps over low attacks' },
    nm5: { stats: { landLag: 3 }, tag: 'NIGHTMARE: Phantom Strike slips through attacks' },
    nm6: { stats: { landLag: 3 }, tag: 'NIGHTMARE: winged apex; Apex Predator feeds on its prey' },
    stage5: { stats: { staminaRegen: 0.12, jumpCost: 9, landLag: 5 }, moveStamina: { attack: 2, high: 2, low: 2 }, tag: 'APEX: most health and reach; every swing costs more stamina' }
  };
  B.tuneDef = def => {
    if (def._tuned) return def; def._tuned = true;
    const T = B.FORM_TRADEOFF[def.id]; if (T) { Object.assign(def.stats, T.stats); Object.keys(T.moveStamina || {}).forEach(k => { if (def.moves[k]) def.moves[k].stamina += T.moveStamina[k]; }); def.tradeoff = T.tag; }
    Object.values(def.moves).forEach(mv => { if (mv.carapace) mv.carapace = [0, mv.carapace[1]]; });      // JUGGERNAUT: the shell closes on the press, so a committed guard beats a hit already on its way
    const M = def.moves, a = M.attack; if (!a || !M.high || !M.low || !def.anims.jump) return def;
    let tk = a.ticks.slice(); const tot = tk.reduce((x, y) => x + y, 0), cap = tot > 30 ? 28 : 24;
    if (tot > cap) tk = tk.map(t => Math.max(1, Math.round(t * cap / tot)));
    M.aerial = { air: true, anim: a.anim, seq: a.seq.slice(), ticks: tk, active: a.active.slice(), level: 'high', box: { x: a.box.x, y: a.box.y + 12, w: a.box.w, h: Math.min(a.box.h + 22, 20 - (a.box.y + 12)) },
      dmg: Math.max(1, Math.round(a.dmg * 0.85)), hitstun: a.hitstun + 4, blockstun: Math.max(6, a.blockstun - 3), kb: a.kb, hitstop: a.hitstop, stamina: a.stamina + 5, bio: a.bio, landLag: 10, landLagHit: 5 };
    a.cancel = ['high', 'low', 'special1', 'special2'].filter(k => M[k] && startupOf(M[k]) <= a.hitstun - 1);
    M.low.cancel = ['attack', 'special1', 'special2'].filter(k => M[k] && startupOf(M[k]) <= M.low.hitstun - 1);
    a.bioCancel = ['high', 'low'].filter(k => M[k] && startupOf(M[k]) <= a.hitstun - 1);
    M.low.bioCancel = ['attack'].filter(k => startupOf(M[k]) <= M.low.hitstun - 1);
    const dash = M.special1; if (dash && dash.name === 'PREDATORY DASH') dash.cancel = ['attack', 'low'].filter(k => startupOf(M[k]) <= dash.hitstun - 1);      // NIGHTMARE: a dash that connects flows straight into the next hit
    return def;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const world = (b, x, y, f) => ({ x: f > 0 ? x + b.x : x - b.x - b.w, y: y + b.y, w: b.w, h: b.h });
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  B.boxWorld = world;
  const rectOf = (b, x, y, f) => { const w = world(b, x, y, f); return { x0: w.x, x1: w.x + w.w, y0: w.y, y1: w.y + w.h }; };

  /** the three collision systems, each independent:
      PUSHBOX  (def.col.push[stand|crouch] = {x,w,h}, from the feet)   - body-vs-body blocking only
      HURTBOX  (def.col.hurt[stand|crouch] = [ {x,y,w,h} ... ])        - where this creature can be damaged (body, head; never tendrils/claws)
      HITBOX   (def.moves[m].box)                                       - exists only during a move's active frames */

  class Fighter {
    constructor(def, side, match) { B.tuneDef(def); this.def = def; this.side = side; this.m = match; this.stats = Object.assign({}, def.stats); if (side === 0) this.stats.jumpV = Math.round((7.4 + this.stats.jumpV * 0.3) * 10) / 10; this.reset(); }      // AGILITY: the player's body can always clear its opponent (apex about 90-100 px, about 45 ticks in the air); opponents keep their own jump

    reset() {
      const S = this.stats, c = (this.m.bounds ? (this.m.bounds.l + this.m.bounds.r) / 2 : 600), sp = this.m.startGap || 120;
      Object.assign(this, { x: this.side === 0 ? c - sp : c + sp, y: K.GROUND, vx: 0, vy: 0, facing: this.side === 0 ? 1 : -1, state: 'intro',
        anim: 'idle', animT: 0, hp: S.hp, st: S.stamina, bio: S.bioStart, moveId: null, seq: 0, tick: 0, moveHit: false, moveNear: false,
        stun: 0, blockLow: false, combo: 0, pressure: 0, calm: 0, winded: false, invuln: 0, flash: 0, buffer: [], lift: 0, airUsed: false, airQ: null, running: false, tapT: 0, tapDir: 0,
        launched: false, launchAt: null, airT: 0, bioCancelUsed: false, guardWindow: 0, guardRearm: 0, guardHeld: false, braceUsed: false, toxin: null, airCancel: false, airChain: false, launching: false, cued: false, sameId: null, sameN: 0, sameT: 0 });
    }
    get crouching() { return !this.def.noCrouch && (this.state === 'crouch' || ((this.state === 'block' || this.state === 'blockstun') && this.blockLow)); }      // noCrouch: a body too big to duck (it can still guard low, standing)
    /** feet off the ground in the jump or in an aerial attack (the pushbox vault and the AI both use this) */
    get airborne() { return this.y < this.ground - 1 && (this.state === 'air' || (this.state === 'move' && !!this.moveDef && !!this.moveDef.air)); }
    /** aerial attacks exist in free-standing fights only (not in the hunt or the training chamber) and only for forms that have one */
    canAerial() { return !!this.def.moves.aerial && !this.m.freeFacing && this.m.cfg.aerial !== false; }
    get pushKey() { return this.crouching || this.state === 'ko' ? 'crouch' : 'stand'; }
    /** pushbox as {x0,x1,y0,y1} in world pixels */
    get pushRect() { const p = this.def.col.push[this.pushKey], y = this.y - this.lift; return { x0: this.x + p.x, x1: this.x + p.x + p.w, y0: y - p.h, y1: y }; }
    /** every hurtbox as {x0,x1,y0,y1} in world pixels (follows facing and jump height) */
    get hurts() { return this.def.col.hurt[this.crouching ? 'crouch' : 'stand'].map(b => rectOf(b, this.x, this.y - this.lift, this.facing)); }
    get hitRect() { const m = this.moveDef; return m ? rectOf(m.box, this.x, this.y - this.lift, this.facing) : null; }
    /** height of the surface under the feet: the arena floor, or - when the match provides floorAt (hunting levels) - the nearest platform top at or below the feet */
    get ground() { return this.m.floorAt ? this.m.floorAt(this) : K.GROUND; }
    get bounds() { return this.m.bounds || { l: K.LEFT, r: K.RIGHT }; }
    /** the one way a fighter changes x: arena walls and the max separation from the opponent are enforced here. Returns the distance actually moved. */
    move(dx) {
      if (!dx) return 0; const b = this.bounds, o = this.m.other ? this.m.other(this) : null; let nx = clamp(this.x + dx, b.l, b.r);
      if (o) { const sep = Math.abs(nx - o.x), cur = Math.abs(this.x - o.x); if (sep > K.MAXSEP && sep > cur) nx = o.x + Math.sign(nx - o.x) * Math.max(K.MAXSEP, cur); }
      if (this.m.solidX) nx = this.m.solidX(this, nx);            // hunting levels with terrain walls (Drainage Works)
      const d = nx - this.x; this.x = nx; return d;
    }
    /** knockback / momentum: if a wall stops the target, part of it is passed on to the attacker so nobody is trapped inside the wall */
    slide(opp) {
      if (!this.vx) return; const want = this.vx, got = this.move(want), rem = want - got;
      if (opp && opp.move && Math.abs(rem) > 0.05 && opp.state !== 'ko') opp.move(-rem * 0.6);
    }
    face(o) { if (o.x !== this.x) this.facing = o.x > this.x ? 1 : -1; }
    setAnim(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
    get moveDef() { return this.moveId ? this.def.moves[this.moveId] : null; }
    get activeNow() { const m = this.moveDef; return !!m && this.state === 'move' && ((this.seq >= m.active[0] && this.seq <= m.active[1]) || (!!m.active2 && this.seq >= m.active2[0] && this.seq <= m.active2[1])); }
    /** which frame of the sheet is on screen */
    frame() {
      const d = this.def.anims[this.anim] || this.def.anims.idle, m = this.moveDef;
      if (this.state === 'move' && m) return m.seq[Math.min(this.seq, m.seq.length - 1)];
      const t = d.ticks || 4, i = Math.floor(this.animT / t);
      return d.loop ? i % d.frames : Math.min(d.frames - 1, i);
    }
    queue(inp) { for (const a of ['atk', 'high', 'low', 'sp1', 'sp2', 'jump']) if (inp.pressed[a]) { if (K.POLISH.enabled) { const old = this.buffer.findIndex(b => b.a === a); if (old >= 0) this.buffer.splice(old, 1); if (this.buffer.length >= 2) this.buffer.shift(); } this.buffer.push({ a, t: this.side === 0 && this.state === 'move' && (a === 'sp1' || a === 'sp2') ? K.BUF * 4 : K.BUF, f: this.m.frame | 0 });      /* a special pressed early in a swing is remembered until it connects */  } }
    /** what an action costs in stamina, and paying it (which pauses the recovery for a moment) */
    cost(v) { return v * this.m.cfg.stMul * K.ST.cost; }
    spend(v) { this.st = Math.max(0, this.st - this.cost(v)); this.stRest = K.ST.rest; }
    startMove(id) {
      const mv = this.def.moves[id], cfg = this.m.cfg; this.recoil = 0; this.overDuck = false;
      const chain = K.POLISH.enabled && this.chained && this.def.combatGenes && this.def.combatGenes.chain; this.chained = false;
      this.spend(chain ? Math.min(mv.stamina, Math.max(chain.min, mv.stamina * (1 - chain.discount))) : mv.stamina); this.bio -= mv.bioCost || 0;
      this.braceOk = false; this.soaked = false; this.pursuing = false; Object.assign(this, { state: 'move', moveId: id, seq: 0, tick: 0, moveHit: false, moveNear: false, vx: 0, braceUsed: false });
      this.setAnim(mv.anim); this.m.tele(this.side, 'moves'); if (mv.bioCost) { this.m.tele(this.side, 'specials'); if (this.m.burst) this.m.burst(this.x + this.facing * 18, this.y - 44, 0, 5, '#f5e07a', 1); }       // a special announces itself
      this.m.sfx(mv.sfx === 'chomp' ? 'windup' : 'swing');
      const lead = mv.active ? mv.ticks.slice(0, mv.active[0]).reduce((a, n) => a + n, 0) : 12; this.m.sfx('v/move/' + this.def.id + '/' + (mv.name || '') + '/' + Math.round(lead * 1000 / 60));      // creature voice (src/voices.js)
    }
    update(inp, opp) {
      const m = this.m, cfg = m.cfg;
      if (this.invuln > 0) this.invuln--; if (this.flash > 0) this.flash--;
      if (this.pressure && this.state !== 'hit' && this.state !== 'guardbreak' && ++this.calm > K.BREAK.calm) this.pressure = 0;
      if (this.guardWindow > 0) this.guardWindow--; if (this.guardRearm > 0) this.guardRearm--;
      if (this.braceT > 0) {      // an opponent's special was just announced: holding back guards. Only the attack already under way can be dropped
        this.braceT--;
        if (inp.block) { this.buffer = this.buffer.filter(b => b.a === 'sp1' || b.a === 'sp2'); if (this.braceOk && this.state === 'move' && this.y >= this.ground - 0.5) { this.state = 'idle'; this.moveId = null; this.vx = 0; this.lift = 0; } }
      }
      if (!inp.block) this.guardHeld = false;
      if (cfg.infiniteSt[this.side]) this.st = this.stats.stamina; if (cfg.infiniteHp[this.side]) this.hp = this.stats.hp;
      this.buffer = this.buffer.filter(b => --b.t > 0);
      // breath comes back whatever the body is doing, except while guarding, reeling or beaten
      if (this.stRest > 0) this.stRest--; else if (!['block', 'blockstun', 'guardbreak', 'ko'].includes(this.state) && !this.sprinting && !this.running && !(inp.block && ['idle', 'walk', 'crouch'].includes(this.state))) this.st = Math.min(this.stats.stamina, this.st + this.stats.staminaRegen * K.ST.regen * (this.state === 'crouch' ? 1.3 : 1));
      if (this.m.floorAt && this.y < this.ground - 0.5 && ['idle', 'walk', 'crouch', 'block'].includes(this.state)) { this.state = 'air'; this.vy = 0; this.setAnim('jump'); this.animT = 12; }   // walked off a ledge
      this.animT += this.running && this.state === 'walk' ? 2 : 1; if (this.state !== 'idle' && this.state !== 'walk') this.runV = 0;
      switch (this.state) {
        case 'intro': this.setAnim('idle'); this.face(opp); break;
        case 'win': {      // the full threat display plays once, then a quiet breathing idle holds while the result screen stays up (forms that have one)
          const va = this.def.anims.victory, vi = this.def.anims.vidle;
          this.setAnim(vi && (this.anim === 'vidle' || (this.anim === 'victory' && this.animT >= va.frames * (va.ticks || 4))) ? 'vidle' : 'victory'); break;
        }
        case 'ko':
          if (this.koFly) {      // the finishing blow throws the body: it flies back in the upright recoil pose, bounces once, then slumps into the knock-out frames where it lands (no flattening in place)
            this.setAnim('hit'); this.animT = 6; this.vx *= 0.985; this.slide(null); this.fall();
            if (this.y >= this.ground && this.vy === 0) {
              if (this.koBounce++ < 1) { this.vy = -2.6; this.vx *= 0.55; this.m.sfx('landheavy'); this.m.shake(2); if (this.m.burst) this.m.burst(this.x, this.ground - 2, 0, 9, '#8a7a6a', 1); }
              else { this.koFly = false; this.setAnim(!this.finalKo && this.def.anims && this.def.anims.down ? 'down' : 'ko'); this.animT = 0; this.m.sfx('land'); if (this.m.burst) this.m.burst(this.x, this.ground - 2, 0, 6, '#8a7a6a', 1); }
            }
          } else { this.vx *= 0.88; this.slide(null); if (this.y < this.ground) this.fall(); }
          break;
        case 'hit': case 'blockstun': case 'guardbreak':
          this.vx *= 0.86; this.slide(opp); if (this.y < this.ground) { if (this.launched) this.vy -= this.stats.gravity * K.LAUNCH.float; this.fall(); if (this.launched && ++this.airT > K.LAUNCH.maxAir) this.vy = Math.max(this.vy, 4); }
          if (--this.stun <= 0 && this.y >= this.ground - 0.01) this.endStun(inp);
          break;
        case 'move': this.runMove(opp); break;
        case 'air': this.runAir(opp, inp); break;
        case 'land': this.vx = 0; this.setAnim(this.def.noCrouch ? 'idle' : 'crouch'); this.animT = 3; if (--this.stun <= 0) { this.state = 'idle'; this.face(opp); } break;
        default: this.runFree(inp, opp);
      }
    }
    fall() { const g = this.ground; this.y += this.vy; this.vy += this.stats.gravity; if (this.vy >= 0 && this.y >= g) { this.y = g; this.vy = 0; } }
    endStun(inp) {
      const was = this.state; this.vx = 0;
      if (was === 'hit' && (this.combo >= K.COMBO_LIMIT || this.launched)) { const rise = K.POLISH.enabled && this.def.combatGenes && this.def.combatGenes.rise; this.invuln = Math.max(this.invuln, this.launched ? K.LAUNCH.getUp : K.LAUNCH.landInvuln) + (rise ? rise.invuln : 0); }      // a combo can never run forever
      if (was === 'guardbreak') this.invuln = 12;
      if (this.winded) { this.winded = false; this.st = Math.max(this.st, this.stats.stamina * K.BREAK.breath); }      // first recovery after a guard break, however it ended
      this.launched = false; this.airT = 0;
      this.combo = 0; this.state = (was === 'blockstun' && inp.block) ? 'block' : 'idle'; this.buffer = [];
      if (was === 'hit' && this.pressure >= (this.m.cfg.breakHits && this.m.cfg.breakHits[this.side] || K.BREAK.hits)) this.breakFree();      // later champions break out sooner (src/ai.js)
    }
    breakFree() {
      const o = this.m.fighters[1 - this.side], dir = o.x >= this.x ? 1 : -1; this.pressure = 0; this.invuln = Math.max(this.invuln, K.BREAK.invuln);
      if (o.state !== 'ko' && o.y >= o.ground - 0.5) Object.assign(o, { state: 'hit', stun: K.BREAK.stagger, combo: 0, moveId: null, lift: 0, airQ: null, vx: dir * K.BREAK.push, buffer: [] }), o.setAnim('hit');
      this.m.callout('BREAK FREE', '#9cd0ff', 3); this.m.sfx('counter'); this.m.shake(2); this.m.burst(this.x + dir * 16, this.y - 40, dir, 12, '#9cd0ff', 1);
    }
    runFree(inp, opp) {
      const S = this.stats; if (this.m.freeFacing) { const d = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); if (d) this.facing = d; } else this.face(opp); this.vx = 0; this.lift = 0;
      // jump + attack pressed together is ONE gesture: take off and queue the aerial attack (the old priority ate the jump and attacked on the floor)
      if (this.canAerial() && !this.buffer.some(b => b.a === 'sp1' || b.a === 'sp2')) {
        const jb = this.buffer.find(b => b.a === 'jump'), ab = jb && this.buffer.find(b => AIRATK.includes(b.a) && Math.abs(b.f - jb.f) <= K.SIMUL);
        if (ab) { this.buffer = this.buffer.filter(b => b !== jb && b !== ab); if (this.st >= this.cost(S.jumpCost)) { this.spend(S.jumpCost); this.jump(inp); this.airQ = { t: K.AIR_PEND }; return; } this.tired(); }
      }
      // buffered actions, most committed first; unaffordable ones are dropped with feedback
      for (const a of ['sp1', 'sp2', 'high', 'low', 'atk', 'jump']) {
        const i = this.buffer.findIndex(b => b.a === a); if (i < 0) continue;
        this.buffer.splice(i, 1);
        if (a === 'jump') { if (this.st >= this.cost(S.jumpCost)) { this.spend(S.jumpCost); this.jump(inp); return; } this.tired(); continue; }
        const mv = this.def.moves[MOVE_OF[a]]; if (!mv) continue;
        const noBio = (mv.bioCost || 0) > this.bio, noSt = this.st < this.cost(mv.stamina);
        if (!noBio && !noSt) { this.startMove(MOVE_OF[a]); return; }
        if (noBio) this.m.pop(this, 'NO BIO', '#4ed08a'); else this.tired();
      }
      if (inp.block) {
        if (this.st <= 0) { this.guardBreak(); return; }
        if (K.POLISH.enabled && inp.pressed.block && !this.guardHeld && !this.guardRearm) { this.guardWindow = K.POLISH.perfectBlockWindow; this.guardRearm = K.POLISH.perfectBlockRearm; }
        this.guardHeld = true;
        this.state = 'block'; this.blockLow = !!inp.crouch; this.setAnim(this.blockLow && !this.def.noCrouch ? 'lowblock' : 'block'); this.st = Math.max(0, this.st - S.blockDrain);
        if (this.st <= 0) this.guardBreak();
        return;
      }
      this.blockLow = false;
      if (inp.crouch && !this.def.noCrouch) { this.state = 'crouch'; this.setAnim('crouch'); return; }
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (this.m.freeFacing) {      // the hunt: the body accelerates and slides to a stop instead of snapping between standing and full speed
        let tv = 0; if (dir) { tv = dir * (dir === this.facing ? S.speed : S.backSpeed); if (inp.sprint && this.st > 4) { tv *= 1.7; this.st = Math.max(0, this.st - 0.34); this.sprinting = true; } else this.sprinting = false; } else this.sprinting = false;
        const r = this.runV || 0, rate = tv === 0 ? 0.16 : (Math.sign(tv) !== Math.sign(r) && r !== 0 ? 0.3 : Math.abs(tv) > Math.abs(r) ? 0.13 : 0.2); this.runV = Math.abs(tv - r) <= rate ? tv : r + Math.sign(tv - r) * rate; this.vx = this.runV;
        if (Math.abs(this.runV) > 0.04) this.move(this.runV); if (dir || Math.abs(this.runV) > 0.25) { this.state = 'walk'; this.setAnim('walk'); } else { this.state = 'idle'; this.setAnim('idle'); }
        return;
      }
      // FIGHT RUN (street-fighter style): double-tap a direction within RUN.tap ticks and keep it held to run; costs stamina every tick, stops when the key is released or stamina runs low
      const RN = K.RUN, edge = (inp.pressed.right ? 1 : 0) - (inp.pressed.left ? 1 : 0); if (this.tapT > 0) this.tapT--;
      if (edge) { if (this.tapT > 0 && !this.noRun && this.tapDir === edge && !this.running && this.st >= RN.minSt) { this.running = true; this.m.tele(this.side, 'runs'); if (this.m.burst) this.m.burst(this.x - edge * 8, this.ground - 3, 0, 4, '#8a7a6a', 1); } this.tapDir = edge; this.tapT = RN.tap; }
      if (!dir || (this.running && Math.sign(dir) !== this.tapDir) || this.st <= RN.stop) this.running = false;
      if (dir) { const run = this.running; this.vx = dir * (dir === this.facing ? S.speed : S.backSpeed) * (run ? RN.mul : 1); if (run) { this.st = Math.max(0, this.st - RN.cost); if (this.m.frame % 6 === 0 && this.m.burst) this.m.burst(this.x - dir * 10, this.ground - 2, 0, 1, '#8a7a6a', 1); } this.move(this.vx); this.state = 'walk'; this.setAnim(dir !== this.facing && this.def.anims.retreat ? 'retreat' : 'walk'); }
      else { this.running = false; this.state = 'idle'; this.setAnim('idle'); }
    }
    jump(inp) {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      Object.assign(this, { state: 'air', vy: -this.stats.jumpV, vx: dir * (this.noRun ? this.stats.speed * 0.95 : Math.max(this.stats.speed * 1.15, 2.1)), airUsed: false, airQ: null }); this.airCancel = false; this.airChain = false; const up = this.m.fighters && this.m.fighters[1 - this.side]; if (up && up.launched) { this.vy = -Math.max(this.stats.jumpV, K.LAUNCH.leap); this.vx = dir * 2.4; } this.setAnim('jump'); this.animT = 0; this.m.sfx('jump'); this.m.tele(this.side, 'jumps');
    }
    runAir(opp, inp) {
      // steer in the air: free-facing modes (the hunt) have full air control; fights keep their committed jump
      if (inp && this.y < this.ground - 0.001 && this.m.freeFacing) { const d = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); if (d) this.vx = d * this.stats.speed * 0.95; }
      if (opp && !this.m.freeFacing && this.y < this.ground - 1 && Math.abs(opp.x - this.x) > 6) this.face(opp);        // crossing over: the body turns to the opponent
      if (this.canAerial() && !this.airUsed) {      // an aerial attack: pending from the jump gesture, or any attack button pressed in the air
        const pend = this.airQ && --this.airQ.t > 0, bi = this.buffer.findIndex(b => AIRATK.includes(b.a));
        if ((pend || bi >= 0) && this.ground - this.y >= K.AIR_MIN) { if (bi >= 0) this.buffer.splice(bi, 1); this.airQ = null; this.startAerial(); }
      }
      this.move(this.vx); this.fall();
      if (this.y >= this.ground - 0.001) { this.state = 'land'; this.stun = this.stats.landLag || K.LAND; this.vx = 0; this.airQ = null; this.landFx(); }
    }
    /** landing feedback: a small dust puff (more for a hard landing out of an aerial attack) and a heavier thud for the big forms */
    landFx(hard) { this.m.sfx((this.stats.landLag || 0) >= 5 ? 'landheavy' : 'land'); if (this.m.burst) this.m.burst(this.x, this.ground - 2, 0, hard ? 7 : 4, '#8a7a6a', 1); }
    tired() { this.m.pop(this, 'TIRED', '#f0c030'); this.m.tele(this.side, 'tired'); }
    /** a move that ended without touching anything (telemetry for the post-fight feedback) */
    whiffed(id) { if (this.m.whiff && !this.moveHit && id) this.m.whiff(this.side, id); }
    /** begin the aerial attack from the current airborne state: momentum (vx, vy) is kept, only the attack is added */
    startAerial() {
      const mv = this.def.moves.aerial; if (!this.airChain) { if (this.st < this.cost(mv.stamina)) { this.tired(); this.airUsed = true; return false; } this.spend(mv.stamina); }
      Object.assign(this, { state: 'move', moveId: 'aerial', seq: 0, tick: 0, moveHit: false, moveNear: false, airUsed: true, lift: 0 });
      this.setAnim(mv.anim); this.m.tele(this.side, 'moves'); this.m.tele(this.side, 'aerials'); this.m.sfx('airswing'); return true;
    }
    /** an aerial attack touched the floor: recovery is long if it missed, short if it connected, and being caught in it is the price of the move */
    landFromMove(mv, opp) {
      if (!this.moveHit && this.moveNear && opp && opp.state !== 'ko') this.m.evaded(opp); this.whiffed('aerial');
      Object.assign(this, { state: 'land', stun: this.moveHit ? mv.landLagHit : mv.landLag, vx: 0, vy: 0, lift: 0, moveId: null, airQ: null }); this.landFx(true);
    }
    runMove(opp) {
      const mv = this.moveDef; if (!mv) { this.state = 'idle'; return; }
      if (this.launching && this.seq > (mv.active2 || mv.active)[1]) { this.launching = false; this.state = 'idle'; this.moveId = null; this.vx = 0; this.lift = 0; this.setAnim('idle'); return; }      // a launcher that connected does not wait out its recovery: the follow-up can start at once
      if (this.recoil && mv.active && this.seq > (mv.active2 || mv.active)[1]) { this.tick -= this.recoil; this.recoil = 0; }
      if (this.moveHit) { const nx = this.cancelInto(mv); if (nx) { this.chained = true; this.startMove(nx); if (mv.name === 'PREDATORY DASH') { this.pursuing = true; const ps = this.m.stats[this.side]; ps.pursuits = (ps.pursuits || 0) + 1; } return; } }
      if (mv.air) {         // airborne move: gravity and the jump's own momentum keep running, the attack only adds its animation and hitbox
        if (this.airCancel && this.seq >= mv.active[0]) { const bi = this.buffer.findIndex(b => AIRATK.includes(b.a)); if (bi >= 0) { this.buffer.splice(bi, 1); this.airCancel = false; this.startAerial(); return; } }
        this.lift = 0; this.move(this.vx); this.fall(); if (this.y >= this.ground - 0.001) { this.landFromMove(mv, opp); return; }
        if (++this.tick >= mv.ticks[this.seq]) { this.tick = 0; this.seq++; if (this.seq >= mv.seq.length) { this.whiffed('aerial'); this.state = 'air'; this.moveId = null; this.setAnim('jump'); this.animT = 14; } }
        return;
      }
      this.vx = (mv.vx ? mv.vx[Math.min(this.seq, mv.vx.length - 1)] : 0) * this.facing; this.lift = mv.lift ? mv.lift[Math.min(this.seq, mv.lift.length - 1)] : 0;
      this.move(this.vx);
      if (mv.active2 && this.tick === 0 && this.seq === mv.active2[0]) this.moveHit = false;      // a second, separate strike window (the double slash) can hit again
      if (mv.spawn && this.tick === 0) mv.spawn.forEach(sp => { if (sp.seq === this.seq) this.m.spawnProj(this, mv, sp); });      // a projectile leaves the mouth on the first tick of its release frame
      if (++this.tick >= mv.ticks[this.seq]) {
        this.tick = 0; this.seq++;
        if (this.seq >= mv.seq.length) {
          if (!this.moveHit && this.moveNear && opp.state !== 'ko') this.m.evaded(opp); this.whiffed(this.moveId);
          this.state = 'idle'; this.moveId = null; this.vx = 0; this.lift = 0; this.setAnim('idle');
        }
      }
    }
    /** a connected regular attack or sweep may cancel into the moves its data lists, if the player already pressed them (buffered) and can pay for them */
    cancelInto(mv) {
      const def = this.m.fighters && this.m.fighters[1 - this.side], extend = !!(K.POLISH.enabled && def && def.combo >= K.COMBO_LIMIT && !this.bioCancelUsed && def.state === 'hit');
      const precision = this.def.combatGenes && this.def.combatGenes.precision, cancelCost = precision ? precision.cancelCost : K.POLISH.bioCancelCost;
      // the player's special is a FINISHER: it may follow a full three-hit string (one extra hit), no bio-cancel needed
      const link = def && def.combo > K.COMBO_LIMIT ? [] : this.specialLinks(mv);
      const can = extend && !!mv.bioCancel && this.seq >= mv.active[1] - (precision ? precision.windowBefore : 0) && this.seq <= mv.active[1] + (precision ? precision.windowAfter : 1) && this.bio >= cancelCost;
      if (extend && !can && !link.length) return null;
      for (const a of ['sp1', 'sp2', 'high', 'low', 'atk']) {
        const id = MOVE_OF[a], i = this.buffer.findIndex(b => b.a === a), linked = link.includes(id); if (i < 0 || (!K.POLISH.enabled && id === 'attack')) continue;
        if (!linked && (extend ? !can || !mv.bioCancel.includes(id) : !(mv.cancel || []).includes(id))) continue;
        const nm = this.def.moves[id]; if ((nm.bioCost || 0) + (extend && !linked ? cancelCost : 0) > this.bio || this.st < this.cost(nm.stamina)) continue;
        // a linked special must land as part of the combo, however long it winds up: the victim stays reeling until it arrives
        if (link.includes(id) && def && def.state === 'hit') { def.stun = Math.max(def.stun, startupOf(nm) + 2); def.vx = 0; if (def.launched) Object.assign(def, { launched: false, y: def.ground, vy: 0 }); }      // a special chosen over the air follow-up brings the victim back down
        this.buffer.splice(i, 1); if (extend && !linked) { this.bio -= cancelCost; this.bioCancelUsed = true; if (precision) this.m.stats[this.side].precisionCancels++; this.m.callout(precision ? 'PRECISION CANCEL' : 'BIO CANCEL', '#8effc2', 3); this.m.burst(this.x + this.facing * 12, this.y - 42, this.facing, precision ? 9 : 6, precision ? '#9bf7dc' : '#5cd8a0', 1); this.m.sfx(precision ? 'precisionCancel' : 'bioCancel'); } return id;
      }
      return null;
    }
    /** the player's specials follow any landed ground attack, and each other: what makes a combination. Opponents keep their own routes */
    specialLinks(mv) {
      const M = this.def.moves; if (this.side !== 0 || ![M.attack, M.high, M.low, M.special1, M.special2].includes(mv)) return [];
      return ['special1', 'special2'].filter(k => M[k] && M[k] !== mv && !M[k].utility && !M[k].air);
    }
    guardBreak() {
      this.winded = true; this.state = 'guardbreak'; this.stun = K.GB_FRAMES; this.setAnim('guardbreak'); this.vx = -this.facing * 1.6; if (this.y >= this.ground - 0.5) this.vy = -3; this.st = 0;
      this.m.tele(1 - this.side, 'guardBreaks'); this.m.pop(this, 'GUARD BREAK', '#ff3a2a'); this.m.callout('GUARD BREAK', '#ff6a50', 3); this.m.sfx('guardbreak'); this.m.shake(3); if (this.m.burst) this.m.burst(this.x, this.y - 40, 0, 14, '#dfe8f2', 2);
    }
  }

  class Match {
    constructor(defA, defB, opts) {
      this.cfg = Object.assign({ timer: 60, dmgMul: 1, sideDmg: [1, 1], stMul: 1, infiniteHp: [false, false], infiniteSt: [false, false] }, opts || {});
      this.bounds = { l: K.LEFT, r: K.RIGHT }; this.order = 1; this.defs = [defA, defB]; this.fighters = [new Fighter(defA, 0, this), new Fighter(defB, 1, this)];
      this.listeners = {}; this.restart();
    }
    other(f) { return this.fighters[1 - f.side]; }
    on(n, f) { (this.listeners[n] = this.listeners[n] || []).push(f); }
    emit(n, ...a) { (this.listeners[n] || []).forEach(f => f(...a)); }
    sfx(n, v) { this.emit('sfx', n, v); }
    restart() {
      this.order = 1; this.fighters.forEach(f => f.reset());
      Object.assign(this, { round: 1, rwin: [0, 0], startHp: null, phase: 'intro', pt: 0, frame: 0, fightFrames: 0, hitstop: 0, shakeT: 0, shakeAmp: 0, particles: [], stains: [], pops: [], projectiles: [], result: null, finisher: null, koT: 0,
        stats: [0, 1].map(() => ({ punishes: 0, moves: 0, specials: 0, aerials: 0, jumps: 0, airHit: 0, tired: 0, exhaustT: 0, whiffs: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 }, hits: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 }, blocks: 0, perfectBlocks: 0, evades: 0, guardBreaks: 0, dealt: 0, taken: 0, healed: 0, counters: 0, combo: 0, comboDmg: 0, comboHits: 0, toxinApplications: 0, toxinDamage: 0, braces: 0, precisionCancels: 0 })), cmb: [0, 1].map(() => ({ n: 0, dmg: 0, hold: 0, bump: 0, hi: 0 })), call: null, ready: [false, false] });
    }
    whiff(side, id) { const w = this.stats[side].whiffs, k = id === 'attack' ? 'atk' : id === 'high' ? 'high' : id === 'low' ? 'low' : id === 'aerial' ? 'aerial' : 'special'; w[k]++; }
    tele(side, key) { const s = this.stats[side]; if (typeof s[key] === 'number') s[key]++; }
    /** FEEDBACK LAYER (visual only, never feeds back into the simulation): floating numbers, one prioritised callout slot, and the true combo tracker */
    num(f, v, col) { if (v < 1) return; const n = Math.round(v); this.pops.push({ x: f.x + ((this.frame * 7) % 17) - 8, y: f.y - 84, text: String(n), col, life: 34, num: true }); }
    callout(text, col, pri) { const c = this.call; if (c && c.life > 14 && c.pri > pri) return; if (text === 'COUNTER HIT') this.sfx('counter'); else if (text === 'SPECIAL READY') this.sfx('ready'); this.call = { text, col, pri, life: 52, max: 52 }; }
    /** a REAL combo: each hit that lands while the defender is still in hit-stun from the previous one (def.combo > 1); the chain is capped by the existing stun-lock protection */
    comboHit(att, def, dmg) {
      const c = this.cmb[att.side], S = this.stats[att.side];
      if (def.combo <= 1) { c.n = 0; c.dmg = 0; }
      c.n++; c.dmg += dmg; c.hold = 0; c.bump = 6; c.hi = Math.max(c.hi, c.n); if (c.n >= 2) this.sfx(c.n >= 4 ? 'combo4' : c.n === 3 ? 'combo3' : 'combo2');
      if (c.n >= 2) { S.comboHits++; if (c.n > S.combo || (c.n === S.combo && c.dmg > S.comboDmg)) { S.combo = c.n; S.comboDmg = c.dmg; } }
    }
    tickFeedback() {
      const F = this.fighters;
      for (let s = 0; s < 2; s++) { const c = this.cmb[s], d = F[1 - s]; if (c.bump > 0) c.bump--;
        if (c.n > 0 && c.hold === 0 && d.state !== 'hit' && d.state !== 'guardbreak') { c.hold = 70; F[s].bioCancelUsed = false; }        // the opponent recovered: the combo is over, its result is held briefly, then fades
        else if (c.hold > 0 && --c.hold === 0) { c.n = 0; c.dmg = 0; } }
      if (this.call && --this.call.life <= 0) this.call = null;
      const f = F[0], sp = ['special1', 'special2'].some(k => { const mv = f.def.moves[k]; return mv && !mv.utility && f.bio >= mv.bioCost && f.st >= mv.stamina; });
      if (sp && !this.ready[0] && this.phase === 'fight' && !this.cfg.noReady) this.callout('SPECIAL READY', '#9cf0c4', 0); this.ready[0] = sp;
    }
    pop(f, text, col) { this.pops.push({ x: f.x, y: f.y - 98 - (this.pops.length % 2) * 9, text, col, life: 48 }); }
    shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); this.shakeT = 8; if (B.Arena && B.Arena.ready) { const f = this.fighters; B.Arena.event('hit', a, f && f.length > 1 ? (f[0].x + f[1].x) / 2 : 600); } }   // arenas react to impacts (visual only)
    evaded(def) { if (def.state === 'ko') return; this.stats[def.side].evades++; this.pop(def, 'EVADED', '#d8d0c0'); }
    get timeLeft() { return Math.max(0, Math.ceil(this.cfg.timer - this.fightFrames / 60)); }
    /** Human fight controls: walk back normally, guard when an attack reaches the exchange. */
    /** the opponent's special was announced to `side`: a short window in which holding back beats your own attack */
    warn(side) { const f = this.fighters[side]; f.braceT = 20; f.braceOk = f.state === 'move'; }
    backGuardInput(inp) {
      if (inp.block || (inp.pressed && inp.pressed.block)) inp = Object.assign({}, inp, { block: false, pressed: Object.assign({}, inp.pressed, { block: false }) });      // fights have no block button any more: the old key, pad button and touch button do nothing here
      const me = this.fighters[0], foe = this.fighters[1], away = foe.x >= me.x ? 'left' : 'right';
      const reach = Math.abs(foe.x - me.x), threat = (foe.state === 'move' && reach < 220) ||
        this.projectiles.some(p => p.side === 1 && Math.abs(p.x - me.x) < 180);
      if (!inp[away] || !threat) return inp;
      return Object.assign({}, inp, { block: true, pressed: Object.assign({}, inp.pressed, { block: !!(inp.pressed.block || inp.pressed[away]) }) });
    }
    step(inA, inB) {
      if (!this.startHp) this.startHp = this.fighters.map(f => f.hp / f.stats.hp);
      this.frame++; this.updateFx(); this.tickFeedback(); this.fighters.forEach(f => { if (f.def.drips) this.bladeFx(f); });
      const F = this.fighters, none = B.emptyInput();
      if (this.phase === 'intro') { if (++this.pt >= 130) { this.phase = 'count'; this.pt = 0; } F.forEach((f, i) => f.update(none, F[1 - i])); return; }
      if (this.phase === 'count') {
        const prev = Math.floor(this.pt / 60); this.pt++; const n = Math.floor(this.pt / 60);
        if (this.pt === 1 || n !== prev) this.sfx(n < 3 ? 'beep' : 'go');
        if (this.pt >= 190) { this.phase = 'fight'; this.pt = 0; F.forEach(f => { f.state = 'idle'; }); }
        F.forEach((f, i) => f.update(none, F[1 - i])); return;
      }
      if (this.phase === 'fight') { F[0].queue(inA); F[1].queue(inB); }
      if (this.hitstop > 0) { this.hitstop--; return; }
      if (this.phase === 'fight') this.fightFrames++;
      if (this.phase === 'fight' && F[1].launched && !F[1].cued && ['idle', 'walk', 'crouch', 'block'].includes(F[0].state) && F[1].y < F[1].ground - 20 && F[0].canAerial()) { F[1].cued = true; this.pop(F[0], 'JUMP + ATK!', '#ffe070'); this.callout('JUMP + ATTACK', '#ffe070', 3); }
      F[0].update(this.phase === 'fight' ? inA : none, F[1]); F[1].update(this.phase === 'fight' ? inB : none, F[0]);
      if (this.phase === 'fight') F.forEach(f => { const poison = f.toxin; if (!poison) return; if (--poison.tick > 0) return; const dmg = Math.min(poison.damage, Math.max(0, f.hp - 1)); f.hp -= dmg; this.stats[poison.side].toxinDamage += dmg; this.stats[poison.side].dealt += dmg; this.stats[f.side].taken += dmg; if (dmg) this.burst(f.x, f.y - 42, 0, 2, '#74c881', 1); if (--poison.hits <= 0) f.toxin = null; else poison.tick = poison.interval; });
      if (this.phase === 'fight') F.forEach(f => { const t = this.stats[f.side]; if (!t.exhaustT && f.st <= 0.5 && !this.cfg.infiniteSt[f.side]) t.exhaustT = Math.max(1, this.fightFrames); });
      this.separate();
      if (this.phase === 'fight') { this.stepProj(); this.resolve(F[0], F[1]); this.resolve(F[1], F[0]); if (this.phase === 'fight' && this.timeLeft <= 0) this.finish(); }
      else if (this.phase === 'ko') this.afterKo();
    }
    /** pushbox resolution. Two grounded bodies never overlap; a jumper only collides while the boxes overlap vertically. `order` (+1: fighter 0 is on the left)
        only flips while the boxes are vertically apart (a jump over), so landing on top of someone pushes you out on the side you came from, never through. */
    separate() {
      const [a, b] = this.fighters, pa = a.pushRect, pb = b.pushRect;
      const vo = pa.y0 < pb.y1 - 1 && pa.y1 > pb.y0 + 1;
      if (!vo) { if (Math.abs(b.x - a.x) > 1) this.order = b.x > a.x ? 1 : -1; return; }
      // vault: an airborne body whose feet are above the middle of the other body slides off it in its direction of travel (so a jump can cross over), at most 8px per tick
      const air = [a, b].find(f => f.airborne), opp = air && (air === a ? b : a);
      if (air && !opp.airborne) {
        const pj = air === a ? pa : pb, po = air === a ? pb : pa;
        if (pj.y1 <= po.y0 + (po.y1 - po.y0) * 0.8 && Math.min(pj.x1, po.x1) > Math.max(pj.x0, po.x0)) {
          const dir = air.vx ? Math.sign(air.vx) : (air.x !== opp.x ? Math.sign(air.x - opp.x) : -this.order * (air === a ? 1 : -1));
          const need = dir > 0 ? po.x1 - pj.x0 : po.x0 - pj.x1, mv = air.move(Math.sign(need) * Math.min(Math.abs(need), 8));
          if (mv) { this.order = (air === a ? 1 : -1) * Math.sign(opp.x - air.x) || this.order; return; }
        }
      }
      const L = this.order > 0 ? a : b, Rr = this.order > 0 ? b : a, pl = this.order > 0 ? pa : pb, pr = this.order > 0 ? pb : pa;
      const ov = pl.x1 - pr.x0; if (ov <= 0) return;
      const m1 = L.move(-ov / 2), m2 = Rr.move(ov / 2), rest = ov - (-m1) - m2;       // whatever a wall refused goes to the other body
      if (rest > 0.001) { const mm1 = L.move(-rest); if (Math.abs(mm1) < rest - 0.001) Rr.move(rest + mm1); }
    }
    /** a mid strike goes over a crouching body (guarding low or not); lows and overheads still land */
    ducked(def, level) { return level === 'mid' && def.crouching && def.y >= def.ground - 0.01; }
    /** an opponent whose attack is blocked recoils long enough to be punished */
    openUp(att, mv) {
      const t = Array.isArray(mv.ticks) ? mv.ticks : null; let left = -att.tick; for (let s = att.seq; s < mv.seq.length; s++) left += t ? t[s] : mv.ticks;
      att.recoil = Math.max(0, mv.blockstun + K.PUNISH_WINDOW - left);
    }
    resolve(att, def) {
      if (!att.activeNow || att.moveHit || (att.moveDef && att.moveDef.proj)) return;       // a projectile move has no body hitbox: its glob is resolved in stepProj
      const mv = att.moveDef, wb = world(mv.box, att.x, att.y - att.lift, att.facing), hbs = def.hurts.map(h => ({ x: h.x0, y: h.y0, w: h.x1 - h.x0, h: h.y1 - h.y0 }));
      if (hbs.some(hb => wb.x < hb.x + hb.w && wb.x + wb.w > hb.x)) att.moveNear = true;
      const hb = hbs.find(h => overlap(wb, h));
      if (def.state === 'ko' || def.invuln > 0 || !hb) return;
      if (this.ducked(def, mv.level)) {      // ducking: a mid strike passes overhead and leaves the attacker open
        if (!att.overDuck) { att.overDuck = true; att.recoil = 8; this.pop(def, 'DUCKED', '#8effc2'); }
        return;
      }
      this.strike(att, def, mv, wb, hb, null);
    }
    /** the shared hit resolution (block, carapace, damage, stun, knockback): a melee hitbox or a projectile (proj = {dir, id}) ends up here */
    strike(att, def, mv, wb, hb, proj) {
      const ph = def.state === 'move' && def.moveDef && def.moveDef.phase;       // PHANTOM STRIKE: out of phase, attacks pass through
      if (ph && def.seq >= ph[0] && def.seq <= ph[1]) return;
      if (!proj) att.moveHit = true;
      const cfg = this.cfg, dir = proj ? proj.dir : att.facing, id = proj ? proj.id : att.moveId;
      const blocking = (def.state === 'block' || def.state === 'blockstun') && def.y >= def.ground - 0.01;
      const lvl = (proj && proj.level) || mv.level; let blocked = blocking && (lvl === 'mid' || (lvl === 'high' && !def.blockLow) || (lvl === 'low' && def.blockLow));
      // READ (cfg.read[side] = n): the n-th identical basic attack in a row is parried and answered. Mixing the attacks up never triggers it.
      let read = false; const need = cfg.read && cfg.read[def.side];
      if (need && !proj && ['attack', 'high', 'low', 'aerial'].includes(id) && !def.launched) {
        def.sameN = def.sameId === id && this.frame - def.sameT < 150 ? def.sameN + 1 : 1; def.sameId = id; def.sameT = this.frame;
        read = def.sameN >= need && def.y >= def.ground - 0.01 && ['idle', 'walk', 'crouch', 'block', 'blockstun', 'hit', 'land'].includes(def.state);
        if (read) { blocked = true; def.blockLow = lvl === 'low'; def.moveId = null; def.guardWindow = 0; }
      }
      const cx = (Math.max(wb.x, hb.x) + Math.min(wb.x + wb.w, hb.x + hb.w)) / 2, cy = (Math.max(wb.y, hb.y) + Math.min(wb.y + wb.h, hb.y + hb.h)) / 2;
      const kind = id === 'attack' ? 'atk' : id === 'high' ? 'high' : id === 'low' ? 'low' : id === 'aerial' ? 'aerial' : 'special';
      // the player's specials are worth a meter: each hits harder than a full three-hit combo (more the more bio it costs), and combo scaling never shrinks it
      const special = att.side === 0 && (id === 'special1' || id === 'special2') && !mv.utility, M = att.def.moves;
      const floor = special && M.attack && M.high && M.low ? Math.round((M.attack.dmg + M.low.dmg + M.high.dmg * 0.85) * (0.75 + (mv.bioCost || 0) / 100)) : 0;
      const dmgBase = Math.max(mv.dmg, floor) * cfg.dmgMul * cfg.sideDmg[att.side] * (1 - (def.stats.armor || 0)), S = this.stats;
      if (blocked) {
        if (K.POLISH.enabled && !proj && ['attack', 'high', 'low'].includes(id) && def.guardWindow > 0 && def.state === 'block') {
          def.guardWindow = 0; def.pressure = 0; def.state = 'blockstun'; def.stun = 4; def.st = Math.min(def.stats.stamina, def.st + K.POLISH.perfectBlockRefund);
          def.setAnim(def.blockLow && !def.def.noCrouch ? 'lowblock' : 'block'); def.vx = dir * mv.kb * 0.2;
          att.state = 'hit'; att.stun = K.POLISH.perfectBlockCounterStun; att.moveId = null; att.lift = 0; att.airQ = null; att.vx = -dir * 1.5; att.setAnim('hit'); att.buffer = [];
          S[def.side].blocks++; S[def.side].perfectBlocks++; this.hitstop = Math.max(2, Math.round(mv.hitstop * 0.5));
          this.pop(def, 'PERFECT BLOCK', '#8effc2'); this.callout('COUNTER WINDOW', '#8effc2', 3); this.sfx('counter'); this.burst(cx, cy, -dir, 8, '#8effc2', 1); this.burst(cx - dir * 8, cy, -dir, 3, '#f2fff4', 1); return;
        }
        const cost = read ? 0 : dmgBase * 1.5 + 4 + (mv.guardDmg || 0);
        def.guardWindow = 0; def.pressure = 0;
        def.state = 'blockstun'; def.stun = mv.blockstun; def.setAnim(def.blockLow && !def.def.noCrouch ? 'lowblock' : 'block'); def.vx = dir * mv.kb * 0.55; if (!proj) att.vx = 0;
        if (!proj && att.side === 1 && !read) this.openUp(att, mv);
        if (!proj && (def.x <= this.bounds.l + 20 || def.x >= this.bounds.r - 20)) att.move(-dir * 6);     // cornered: the attacker is pushed back instead
        def.hp = Math.max(1, def.hp - dmgBase * 0.1); def.st = Math.max(0, def.st - cost); def.bio = Math.min(def.stats.bio, def.bio + 3);
        S[def.side].blocks++; S[att.side].dealt += dmgBase * 0.1; S[def.side].taken += dmgBase * 0.1;
        this.hitstop = Math.round(mv.hitstop * 0.55); this.pop(def, 'BLOCKED', '#8fb4e0'); this.num(def, dmgBase * 0.1 + 0.5, '#9a9a9a'); this.sfx('block'); this.shake(1);
        this.burst(cx, cy, dir, 5, '#8fb4e0', 1);
        if (read) { def.stun = 3; att.state = 'hit'; att.stun = K.READ_STUN; att.moveId = null; att.lift = 0; att.airQ = null; att.vx = -dir * 0.6; att.setAnim('hit'); att.buffer = []; (this.readAt = this.readAt || [-999, -999])[def.side] = this.frame; this.pop(def, 'READ', '#ff9a60'); this.sfx('counter'); return; }
        if (def.st <= 0) def.guardBreak();
        return;
      }
      const cp = def.state === 'move' && def.moveDef && def.moveDef.carapace;       // CARAPACE GUARD: the shell absorbs hits without flinching
      if (cp && def.seq >= cp[0] && def.seq <= cp[1]) {
        const d = Math.min(dmgBase * (def.moveDef.carapaceMul || 0.35), Math.max(0, def.hp - 1)); def.hp -= d; def.soaked = true; S[def.side].soaks = (S[def.side].soaks || 0) + 1; def.flash = 3; if (!proj) { att.vx = 0; att.move(-dir * 3); } S[att.side].dealt += d; S[def.side].taken += d;
        this.hitstop = Math.round(mv.hitstop * 0.6); this.pop(def, 'CARAPACE', '#c9b27a'); this.sfx('block'); this.shake(1); this.burst(cx, cy, dir, 6, '#c9b27a', 1); return;
      }
      if (cfg.armor && cfg.armor[def.side] && !proj && id === 'attack' && def.state === 'move' && ['high', 'special1'].includes(def.moveId) && def.moveDef.active && def.seq <= def.moveDef.active[1]) {      // a champion's heavy swing is not stopped by a jab
        const d = Math.min(dmgBase, Math.max(0, def.hp - 1)); def.hp -= d; def.flash = 2; S[att.side].dealt += d; S[def.side].taken += d;
        this.hitstop = Math.round(mv.hitstop * 0.5); this.pop(def, 'ARMOR', '#c9b27a'); this.sfx('block'); this.burst(cx, cy, dir, 5, '#c9b27a', 1); return;
      }
      const brace = K.POLISH.enabled && def.def.combatGenes && def.def.combatGenes.brace, heavy = def.moveId === 'high' || def.moveId === 'special1', active = def.moveDef && def.moveDef.active;
      if (brace && heavy && def.state === 'move' && active && def.seq >= active[0] && def.seq <= active[1] && !def.braceUsed) {
        const damage = Math.min(def.hp, Math.max(1, dmgBase * (1 - brace.reduction))); def.hp -= damage; def.braceUsed = true; def.flash = 2;
        S[att.side].hits[kind]++; S[att.side].dealt += damage; S[def.side].taken += damage; S[def.side].braces++;
        this.hitstop = Math.max(2, Math.round(mv.hitstop * 0.5)); this.pop(def, 'BRACED', '#d8c090'); this.sfx('brace'); this.burst(cx, cy, dir, 6, '#d8c090', 1);
        if (def.hp <= 0) this.ko(def, att, id, mv); return;
      }
      if (!proj && mv.stamina) att.st = Math.min(att.stats.stamina, att.st + att.cost(mv.stamina) * K.ST.refund);      // a landed blow keeps the pressure going
      const interrupted = def.state === 'move' && def.moveDef && def.moveDef.active && def.seq < def.moveDef.active[0];      // hit during its startup: a counter hit
      if (def.airborne) S[def.side].airHit++;
      const punish = !def.activeNow && (def.state === 'land' || (def.state === 'move' && def.moveDef && def.moveDef.active && def.seq > def.moveDef.active[1])); if (punish) S[att.side].punishes++;      // hit while the opponent was recovering from its own move
      let limit = K.POLISH.enabled && att.bioCancelUsed ? K.POLISH.extendedComboLimit : K.COMBO_LIMIT; if (def.launched) limit = Math.max(limit, K.LAUNCH.maxHits); if (att.side === 0 && (id === 'special1' || id === 'special2')) limit = Math.max(limit, K.COMBO_LIMIT + 1);      // an air combo may run one hit longer
      if (K.POLISH.enabled && def.combo >= limit && (def.state === 'hit' || def.state === 'guardbreak')) return;
      const retaliation = !proj && att.soaked && att.state === 'move' && att.moveDef && att.moveDef.carapace;      // JUGGERNAUT: a shell that soaked a hit strikes back half again as hard
      if (retaliation) att.soaked = false;
      const scale = [1, 1, 0.85, 0.7, 0.55, 0.45, 0.4][Math.min(def.combo, 6)], dmg = Math.min(dmgBase * (special ? 1 : scale) * (retaliation ? 1.5 : 1), def.hp);
      if (retaliation) { const q = S[att.side]; q.retals = (q.retals || 0) + 1; q.retalDmg = (q.retalDmg || 0) + dmg; }      // telemetry for the results screen
      if (att.pursuing && !proj) { att.pursuing = false; const q = S[att.side]; q.pursuitHits = (q.pursuitHits || 0) + 1; }
      def.combo = (def.state === 'hit' || def.state === 'guardbreak') ? def.combo + 1 : 1;
      def.hp = Math.max(cfg.infiniteHp[def.side] ? def.stats.hp : 0, def.hp - dmg);
      def.pressure++; def.calm = 0; att.pressure = 0;
      this.comboHit(att, def, dmg); this.num(def, dmg, dmg >= 10 ? '#f5b53a' : '#f0e8d0');
      if (interrupted) { S[att.side].counters++; this.callout('COUNTER HIT', '#ffb040', 2); } else if (punish) this.callout('PUNISH', '#f5e0a0', 1);
      if (def.airborne && def.combo >= 2) this.callout('AIR COMBO', '#9cd0ff', 2);
      def.state = 'hit'; def.stun = Math.max(10, Math.round(mv.hitstun * Math.pow(0.82, def.combo - 1))); if (cfg.stun && cfg.stun[def.side] < 1) def.stun = Math.max(8, Math.round(def.stun * cfg.stun[def.side])); def.setAnim('hit');
      def.vx = dir * mv.kb * (def.combo >= limit ? 1.8 : 1); def.flash = 3; def.moveId = null; def.lift = 0; def.airQ = null; def.buffer = [];
      const stagger = K.POLISH.enabled && !proj && id === 'high' && def.combo <= 2 && att.def.combatGenes && att.def.combatGenes.stagger; if (stagger) { def.stun += stagger.stun; S[att.side].staggers = (S[att.side].staggers || 0) + 1; }
      if (K.LAUNCH.enabled && !proj && id === K.LAUNCH.move && ((att.def.stage || att.def.stageNo || 0) >= K.LAUNCH.minStage || (cfg.launch && cfg.launch[att.side])) && def.combo === 1 && !def.launched && !def.def.heavy && (def.launchAt == null || this.frame - def.launchAt > K.LAUNCH.again) && def.hp > 0 && def.y >= def.ground - 1) {
        att.launching = true; Object.assign(def, { launched: true, launchAt: this.frame, cued: false, airT: 0, vy: -K.LAUNCH.vy, vx: dir * K.LAUNCH.vx, y: def.ground - 1 }); def.stun = Math.max(def.stun, 20); S[att.side].launches = (S[att.side].launches || 0) + 1; this.callout('LAUNCH', '#9cd0ff', 2);
      }
      else if (def.launched && id === 'aerial' && !proj && def.combo < limit) {      // juggle: the target bounces, the attacker hops and may strike again
        def.vy = -K.LAUNCH.pop; def.vx = dir * 1.1; def.stun = Math.max(def.stun, 24); def.airT = 0; att.airCancel = true; att.airChain = true; att.vy = -K.LAUNCH.hop; att.vx = dir * 1.1; this.pop(att, 'AGAIN!', '#9cd0ff');
      }
      def.bio = Math.min(def.stats.bio, def.bio + dmg * 0.5); if (!att.bioCancelUsed) att.bio = Math.min(att.stats.bio, att.bio + (mv.bio || 0) * (att.stats.bioGain || 1));
      const toxin = K.POLISH.enabled && att.def.combatGenes && att.def.combatGenes.toxin;
      if (toxin && id === 'high' && !proj && !def.toxin && def.hp > 1) { def.toxin = { side: att.side, hits: toxin.hits, interval: toxin.interval, tick: toxin.interval, damage: toxin.damage }; S[att.side].toxinApplications++; this.pop(def, 'TOXIN', '#84d487'); this.burst(cx, cy, dir, 6, '#74c881', 1); }
      if (K.POLISH.enabled && def.combo >= K.POLISH.extendedComboLimit) { def.invuln = 18; this.callout('COMBO FINISH', '#f5b53a', 3); this.burst(cx, cy, dir, 10, '#f5b53a', 1); this.sfx('comboFinish'); }
      const heal = (mv.heal || 0) + (mv.drain || 0);
      if (heal) { const h = Math.min(heal, att.stats.hp - att.hp); att.hp += h; S[att.side].healed += h; if (h > 0.01) S[att.side].feeds = (S[att.side].feeds || 0) + 1; this.pop(att, '+HP', '#4ed08a'); this.num(att, h, '#7fbf8a'); }
      S[att.side].hits[kind]++; S[att.side].dealt += dmg; S[def.side].taken += dmg;
      this.hitstop = mv.hitstop + (def.hp <= 0 ? 8 : 0); this.shake(kind === 'special' || def.hp <= 0 ? 3 : 2);
      this.sfx(kind === 'special' ? 'hitheavy' : kind === 'aerial' ? 'airhit' : K.POLISH.enabled && kind === 'high' ? 'hitheavy' : K.POLISH.enabled && kind === 'low' ? 'hitlow' : 'hit'); this.sfx('v/hit/' + att.def.id + '/' + def.def.id + '/' + (kind === 'special' || kind === 'high' ? 1 : 0)); this.spill(att, def, cx, cy, dir, kind, !!proj); this.burst(cx, cy, dir, K.POLISH.enabled ? (kind === 'special' ? 14 : kind === 'high' ? 11 : 8) : (kind === 'special' ? 16 : 9), K.POLISH.enabled && kind === 'special' ? '#a2cc6e' : '#9c1c1c', 2);
      if (K.POLISH.enabled && kind === 'low') this.burst(cx, def.ground - 3, dir, 5, '#8a7a6a', 1);
      if (def.hp <= 0) this.ko(def, att, id, mv);
    }
    /** PROJECTILES: a separate engine-controlled effect, spawned by a move's `spawn` list on its release frame (never part of the body sprite).
        sp = {seq, x, y (mouth, from the feet, facing right), vx, vy, g, w, h, level?, life?}. It flies on its own, hits once, is blocked by a guard of the right height and splashes on the floor. */
    spawnProj(f, mv, sp) {
      const dir = f.facing, p = { uid: (this.puid = (this.puid || 0) + 1), x: f.x + dir * sp.x, y: f.y - f.lift + sp.y, vx: dir * sp.vx, vy: sp.vy || 0, g: sp.g || 0, w: sp.w || 12, h: sp.h || 10, dir, side: f.side, owner: f, mv, id: f.moveId, level: sp.level || mv.level, age: 0, life: sp.life || 140, kind: mv.projKind || 'acid' };
      p.ox = sp.mouth ? dir * (sp.mouth[0] - sp.x) : 0; p.oy = sp.mouth ? sp.mouth[1] - sp.y : 0;      // drawn from the open mouth, easing onto the real path
      this.projectiles.push(p); this.sfx('spit'); this.burst(p.x + p.ox, p.y + p.oy, dir, 8, '#d8b414', 1); this.burst(p.x + p.ox, p.y + p.oy, dir, 4, '#ffe85a', 1);
    }
    stepProj() {
      if (!this.projectiles.length) return; const keep = [];
      for (const p of this.projectiles) {
        p.age++; p.x += p.vx; p.y += p.vy; p.vy += p.g; let dead = p.age > p.life || p.x < -40 || p.x > K.WW + 40;
        if (p.age % 3 === 0) this.particles.push({ x: p.x - p.dir * 3, y: p.y + 2, vx: -p.dir * 0.2, vy: 0.3, life: 14, col: p.age % 6 ? '#a88a0c' : '#d8b414', s: 1, acid: 1 });
        const def = this.fighters[1 - p.side];
        if (!dead && p.y >= K.GROUND - 1) { dead = true; this.splash(p.x, K.GROUND); }
        if (!dead && this.phase === 'fight' && def && def.state !== 'ko' && !(def.invuln > 0)) {      // once the fight is decided, a glob still in the air hurts nobody
          const wb = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h }, hb = def.hurts.map(h => ({ x: h.x0, y: h.y0, w: h.x1 - h.x0, h: h.y1 - h.y0 })).find(h => overlap(wb, h));
          const ph = def.state === 'move' && def.moveDef && def.moveDef.phase && def.seq >= def.moveDef.phase[0] && def.seq <= def.moveDef.phase[1];
          if (hb && !ph && !this.ducked(def, p.level)) { const was = def.state; this.strike(p.owner, def, p.mv, wb, hb, p); this.splash(p.x, p.y, true); dead = true; }
        }
        if (!dead) keep.push(p);
      }
      this.projectiles = keep;
    }
    splash(x, y, air) { for (let i = 0; i < (air ? 7 : 10); i++) this.particles.push({ x, y: y - 1, vx: (Math.random() - 0.5) * 3, vy: -(Math.random() * 2.2 + 0.4), life: 16 + Math.random() * 14, col: ['#d8b414', '#a88a0c', '#ffe85a', '#7a8a1a'][i & 3], s: Math.random() < 0.3 ? 2 : 1, acid: 1 }); if (!air) { this.stains.push({ x: Math.round(x) - 5, y: K.GROUND - 1, w: 6, life: Infinity, wet: Match.FLUID.spitter }); if (this.stains.length > 60) this.stains.shift(); } }
    /** is the knockout about to happen the one that wins `side` the whole match? */
    winsMatch(side) {
      const N = this.cfg.rounds || 1; if (N <= 1) return true;
      const need = Math.floor(N / 2) + 1, r = this.rwin.slice(); r[side]++;
      return (r[0] >= need || r[1] >= need || this.round >= N) && r[side] > r[1 - side];
    }
    ko(def, att, id, mv) {
      // the player's special or ultimate took the match: the K.O. gives way to a finisher announcement (src/finisher.js)
      if (att.side === 0 && (id === 'special1' || id === 'special2') && this.winsMatch(att.side)) this.finisher = { side: att.side, name: mv.name, t: -1 };
      { const N = this.cfg.rounds || 1, need = Math.floor(N / 2) + 1; def.finalKo = N <= 1 || this.rwin[att.side] + 1 >= need || this.round >= N; }      // a creature with a `down` animation falls into it when only a round is lost; `ko` is the final defeat
      def.state = 'ko'; def.setAnim('hit'); def.animT = 6; def.vx = att.facing * 3.3; def.vy = -4.4; def.koFly = true; def.koBounce = 0; def.lift = 0; def.moveId = null; att.state = 'win'; att.vx = 0; att.lift = 0; att.moveId = null; att.y = Math.min(att.ground, Math.max(att.y, att.ground));      // a winner mid-dive lands: no floating victory pose
      this.phase = 'ko'; this.koT = 0; this.result = { winner: att.side }; this.sfx('ko'); this.sfx('v/death/' + def.def.id); this.sfx('v/win/' + att.def.id + '/-/1200'); this.shake(4); if (K.POLISH.enabled) this.burst(def.x, def.y - 42, att.facing, 10, '#b53029', 2); if (B.Arena && B.Arena.ready) B.Arena.event('ko', 4, def ? def.x : 600);
      if (def.finalKo && att.side === 0) {      // the knockout that wins the match: the music dips for a beat under the crowd, and the blow carries the winner's lineage (no extra slowdown: the K.O. already has one)
        this.sfx('kohold'); this.sfx('roar'); const lin = B.LineageCues && B.LineageCues.lineageOf ? B.LineageCues.lineageOf(att.def) : null;
        if (lin) { this.burst(def.x, def.y - 40, att.facing, lin === 'nightmare' ? 10 : 14, lin === 'juggernaut' ? '#9a8a70' : lin === 'nightmare' ? '#ff4a3a' : '#4ed08a', 1); if (lin === 'juggernaut') this.burst(def.x, def.ground - 3, att.facing, 8, '#8a7a6a', 1); }
      }
    }
    /** extra ticks the final knock-out of a creature with a defeat moment is held (src/specialfx.js plays it) */
    defeatHold() { const r = this.result; if (!r || r.timeout || r.winner == null || r.winner < 0) return 0; const L = this.fighters[1 - r.winner]; return L && L.finalKo && L.def.defeatFX ? L.def.defeatFX.extra : 0; }
    /** best-of-N: after each knockout (or time-out) either the next round starts or the match is decided. cfg.rounds = 1 keeps the old single-round behaviour. */
    afterKo() {
      if (++this.koT <= 150 + this.defeatHold()) return; const N = this.cfg.rounds || 1; if (N <= 1) { this.phase = 'over'; return; }
      const last = this.result || { winner: -1 }, w = last.winner; if (w >= 0) this.rwin[w]++; else { this.rwin[0]++; this.rwin[1]++; }
      const need = Math.floor(N / 2) + 1, done = this.rwin[0] >= need || this.rwin[1] >= need || this.round >= N;
      if (done) { const fw = this.rwin[0] === this.rwin[1] ? -1 : (this.rwin[0] > this.rwin[1] ? 0 : 1); this.result = Object.assign({}, last, { winner: fw, rounds: this.rwin.slice() }); this.phase = 'over'; return; }
      this.round++; this.order = 1; this.fighters.forEach((f, i) => { f.reset(); f.hp = f.stats.hp * this.startHp[i]; });      // order = +1: fighter 0 starts on the left again (a round that ended with the two crossed over left it at -1, and the push-apart then slammed them together in the middle)
      Object.assign(this, { phase: 'count', pt: 100, fightFrames: 0, hitstop: 0, shakeT: 0, shakeAmp: 0, particles: [], stains: [], pops: [], projectiles: [], koT: 0, result: null }); this.sfx('bell');
    }
    finish() {
      const [a, b] = this.fighters, pa = a.hp / a.stats.hp, pb = b.hp / b.stats.hp;
      const w = Math.abs(pa - pb) < 1e-6 ? -1 : (pa > pb ? 0 : 1);
      this.result = { winner: w, timeout: true }; this.phase = 'ko'; this.koT = 60;
      if (w >= 0) { this.fighters[w].state = 'win'; this.fighters[w].vx = 0; this.fighters[w].lift = 0; this.fighters[w].moveId = null; this.sfx('v/win/' + this.fighters[w].def.id + '/-/500'); }
      this.sfx('bell');
    }
    /** blood thrown off the cleavers (creatures with `drips` + `tips` data): a spray along the swing on the listed frames, a splash where a blade lands, a slow drip at rest */
    bladeFx(f) {
      const d = f.def, T = d.tips && d.tips[f.anim], R = Math.random, cols = ['#c42a2a', '#e8342e', '#8a1018'], face = f.facing || 1, m = this;
      const at = (t, i) => [f.x + face * t[i][0], f.y + t[i][1]];
      if (f.state === 'move' && T) {
        const mv = f.moveDef, fr = mv.seq[f.seq], pf = mv.seq[Math.max(0, f.seq - 1)], list = (d.drips[f.moveId] || []), splat = (d.splat && d.splat[f.moveId]) || [];
        const arms = f.moveId === 'special1' ? ['R', 'L'] : ['R'];
        if (list.includes(f.seq)) arms.forEach(a => { const t = T[a]; if (!t[fr]) return; const [x, y] = at(t, fr), vx = (t[fr][0] - t[pf][0]) * 0.16 * face, vy = (t[fr][1] - t[pf][1]) * 0.16;
          for (let i = 0; i < 3; i++) m.particles.push({ x, y, vx: vx + (R() - 0.5) * 1.4, vy: vy - R() * 1.2, life: 20 + R() * 16, col: cols[(R() * 3) | 0], s: R() < 0.4 ? 3 : 2, blood: 1 }); });
        if (splat.includes(f.seq) && f.tick === 0 && T.R[fr]) { const [x, y] = at(T.R, fr); for (let i = 0; i < 9; i++) m.particles.push({ x, y: y - 1, vx: (R() - 0.2) * 2.6 * face, vy: -(R() * 2.8 + 0.6), life: 24 + R() * 18, col: cols[(R() * 3) | 0], s: R() < 0.4 ? 3 : 2, blood: 1 }); }
      } else if (f.state !== 'ko' && d.tips && d.tips.idle && (m.frame + (f.side ? 11 : 0)) % 26 === 0 && R() < 0.8) {
        const side = d.tips.idle[R() < 0.5 ? 'R' : 'L'], t = side[(R() * side.length) | 0]; m.particles.push({ x: f.x + face * t[0], y: f.y + t[1] - 2, vx: 0, vy: 0.3, life: 18 + R() * 8, col: cols[(R() * 3) | 0], s: 2, blood: 1 });
      }
    }
    /** a landed blow spills: a few drops of the struck creature's own fluid, and spit from a mouth that bit. Each drop that reaches the floor leaves one small droplet until the round ends */
    spill(att, def, x, y, dir, kind, shot) {
      const R = Math.random, drop = (n, fluid, sx, sy, spread, d) => { for (let i = 0; i < n; i++) this.particles.push({ x: sx, y: sy, vx: d * (0.2 + R() * spread) + (R() - 0.5) * 1.4, vy: -(R() * 2.4 + 0.2), life: 70 + R() * 30, col: fluid[0], s: R() < 0.3 ? 2 : 1, wet: fluid }); };
      const F = Match.FLUID, id = String(def.def.sheetsFrom || def.def.id), heavy = kind === 'special' || kind === 'high';
      drop(def.hp <= 0 ? 8 : heavy ? 4 : 3, F[id] || F.blood, x, y, 2.4, dir);
      const mv = !shot && att.moveDef; if (mv && (mv.sfx === 'bite' || mv.sfx === 'chomp' || /BITE|LUNGE/.test(mv.name || '') || kind === 'atk')) drop(2, F.spit, x - dir * 6, y - 2, 1.8, dir * 0.7);
    }
    burst(x, y, dir, n, col, size) {
      for (let i = 0; i < n; i++) this.particles.push({ x, y, vx: dir * (0.6 + Math.random() * 2.4) + (Math.random() - 0.5) * 1.2, vy: -(Math.random() * 2.6 + 0.4), life: 22 + Math.random() * 18, col, s: Math.random() < 0.3 ? size + 1 : size });
    }
    stain(p) {      // a drop that reached the floor: one tiny mark. A drop landing on a mark adds nothing, and the oldest go first, so the floor never fills up
      const x = Math.round(p.x), y = p.floor, w = p.s + 1;
      if (this.stains.some(t => Math.abs(t.y - y) < 2 && x + w >= t.x - 1 && x <= t.x + t.w + 1)) return;
      this.stains.push({ x, y, w, life: Infinity, wet: p.wet || Match.FLUID.blood }); if (this.stains.length > 60) this.stains.shift();
    }
    updateFx() {
      this.particles = this.particles.filter(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.97; if ((p.blood || p.wet) && !p.landed) { if (p.floor === undefined) p.floor = K.GROUND - 8 + ((Math.random() * 13) | 0); if (p.vy > 0 && p.y >= p.floor) { p.landed = 1; p.life = 0; this.stain(p); } } if (p.y > K.GROUND + 8) { p.y = K.GROUND + 8; p.vy = 0; p.vx *= 0.5; } return --p.life > 0; });
      this.stains = this.stains.filter(s => --s.life > 0);
      this.pops = this.pops.filter(p => { p.y -= p.num ? 0.45 : 0.25; return --p.life > 0; });
      if (this.shakeT > 0 && --this.shakeT === 0) this.shakeAmp = 0;
    }
  }
  // [bright, dark] for each kind of fluid. Anything not listed bleeds red
  const BLOOD = ['#b01c24', '#4a0a10'], ACID = ['#c8ac14', '#3c3a06'];
  Match.FLUID = { blood: BLOOD, spit: ['#c3d8c4', '#54695c'], leech: ['#7d9a3a', '#2c3a12'], leechFirst: ['#7d9a3a', '#2c3a12'], worm: ['#7d9a3a', '#2c3a12'], spitter: ACID,
    vesper: ['#3fae9a', '#0e3a36'], bastion: ['#c07a1c', '#47270a'], myceliarch: ['#8c9c34', '#33250f'], sovereign: ['#a845d8', '#2c0c46'] };
  B.Fighter = Fighter; B.Match = Match; B.ACTIONS = ACTIONS;
})();
