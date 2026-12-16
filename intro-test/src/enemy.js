/* Hunting enemies: Crawler, Shellback, Skitter. Data-driven (B.enemyDefs); each has its own hurtbox, attack hitbox on specific ticks, telegraph, cooldown and drops.
   Behaviour differs on purpose: Crawler flees or snaps weakly, Shellback seals up and only exposes itself to bite (reward timing), Skitter telegraphs a leap and then retreats. */
(function () {
  const B = window.BTK, K = B.K;
  // box: {x (in front of the feet, mirrored by facing), y (up from feet, negative), w, h}. Tick numbers count from the start of the attack.
  B.enemyDefs = {
    crawler: { name: 'CRAWLER', hp: 6, speed: 0.38, flee: 0.85, hurt: { x: -21, y: -23, w: 42, h: 23 }, push: 14, shadow: 18,
      atk: { tele: 20, active: [20, 28], total: 46, cd: 90, dmg: 3, box: { x: 8, y: -20, w: 26, h: 18 }, range: 30 } },
    shellback: { name: 'SHELLBACK', hp: 12, speed: 0.3, hurt: { x: -26, y: -38, w: 52, h: 38 }, hurtDefend: { x: -26, y: -24, w: 52, h: 24 }, push: 20, shadow: 24,
      atk: { tele: 24, active: [24, 34], total: 60, cd: 90, dmg: 4, box: { x: 14, y: -30, w: 38, h: 28 }, range: 56 }, defendMin: 50 },
    skitter: { name: 'SKITTER', hp: 8, speed: 1.0, retreat: 1.7, hurt: { x: -22, y: -46, w: 46, h: 46 }, push: 14, shadow: 22,
      atk: { tele: 26, leapVx: 2.9, leapVy: -5.4, g: 0.36, dmg: 4, box: { x: -10, y: -42, w: 54, h: 40 }, cd: 120, range: 150, recover: 34 } }
  };
  // what each organism leaves behind: [kind, base chance (1 = guaranteed), extra]; chances of non-guaranteed drops scale with hunt loot multiplier
  B.DROPS = {
    crawler: [['biomass', 1], ['biomass', 0.4], ['muscle', 0.12]],
    shellback: [['bone', 1], ['bone', 0.35], ['biomass', 0.5]],
    skitter: [['neural', 1], ['neural', 0.3], ['rare', 0.1]]
  };
  B.MATERIALS = { biomass: { name: 'COMMON BIOMASS', short: 'BIOMASS', price: 5, col: '#c8553a' }, muscle: { name: 'MUSCLE TISSUE', short: 'MUSCLE', price: 15, col: '#d4607a' },
    bone: { name: 'BONE FRAGMENTS', short: 'BONE', price: 20, col: '#e8d4a0' }, neural: { name: 'NEURAL TISSUE', short: 'NEURAL', price: 30, col: '#b070d0' }, rare: { name: 'RARE ORGANIC SAMPLE', short: 'RARE', price: 60, col: '#ffd040' } };
  B.MAT_ORDER = ['biomass', 'muscle', 'bone', 'neural', 'rare'];
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const boxAt = (b, x, y, f) => ({ x: f > 0 ? x + b.x : x - b.x - b.w, y: y + b.y, w: b.w, h: b.h });

  class Enemy {
    constructor(type, x, h, o) {
      o = o || {}; this.type = type; this.def = B.enemyDefs[type]; this.x = x; this.h = h; this.y = h.floorAt({ x, y: o.y != null ? o.y : h.lv.ground - 1 }); this.vx = 0; this.vy = 0; this.dir = o.dir || -1;
      this.hp = this.def.hp * (o.hpMul || 1); this.max = this.hp; this.state = 'spawn'; this.t = 0; this.anim = 'idle'; this.at = 0; this.cd = 40 + Math.floor(Math.random() * 40); this.flash = 0; this.stun = 0;
      this.turnT = 60 + Math.floor(Math.random() * 80); this.struck = false; this.wave = o.wave || 0; this.bonus = o.bonus || 1; this.id = ++Enemy.n; this.air = false; this.defT = 0; this.away = 0; this.hopCd = 120 + Math.random() * 120;
      this.setAnim('idle');
    }
    setAnim(a) { if (this.anim !== a) { this.anim = a; this.at = 0; } }
    get dead() { return this.state === 'dead'; }
    get attacking() { return this.state === 'tele' || this.state === 'attack'; }
    /** where this organism can be hurt right now, or null (spawning, dead, or sealed in its shell) */
    hurt() {
      if (this.state === 'dead' || this.state === 'spawn') return null; const d = this.def;
      if (this.type === 'shellback' && (this.state === 'defend' || this.state === 'sealing')) return this.state === 'sealing' && this.t < 8 ? boxAt(d.hurt, this.x, this.y, 1) : null;
      return boxAt(d.hurt, this.x, this.y, 1);
    }
    get sealed() { return this.type === 'shellback' && (this.state === 'defend' || (this.state === 'sealing' && this.t >= 8)); }
    shell() { return boxAt(this.def.hurtDefend || this.def.hurt, this.x, this.y, 1); }
    /** the damaging box this tick, or null */
    hit() {
      const a = this.def.atk; if (this.type === 'skitter') return this.state === 'leap' && this.vy < 4 ? boxAt(a.box, this.x, this.y, this.dir) : null;
      if (this.state !== 'attack' || this.t < a.active[0] || this.t > a.active[1]) return null; return boxAt(a.box, this.x, this.y, this.dir);
    }
    damage(d, dir) {
      this.hp -= d; this.flash = 3; this.struck = true; this.vx = dir * (this.type === 'shellback' ? 0.9 : 2.0);
      if (this.hp <= 0) { this.state = 'dead'; this.t = 0; this.setAnim('death'); this.air = false; this.vx = dir * 1.2; return true; }
      if (this.type === 'skitter' && this.state === 'leap') { this.vy = Math.max(this.vy, 1); }
      this.state = 'hit'; this.t = 0; this.stun = this.type === 'shellback' ? 10 : 13; this.cd = Math.max(this.cd, 30); return false;
    }
    step(h, f) {
      const d = this.def, dx = f.x - this.x, ad = Math.abs(dx), lv = h.lv, bl = lv.bounds.l + 6, br = (h.gateOpen ? lv.bounds.deepR : lv.bounds.r) - 6;
      this.t++; this.at++; if (this.flash > 0) this.flash--; if (this.cd > 0) this.cd--;
      const ground = h.floorAt({ x: this.x, y: this.y - 1 });
      this.x = Math.max(bl, Math.min(br, this.x + this.vx)); this.vx *= this.state === 'leap' ? 1 : 0.8; if (Math.abs(this.vx) < 0.04) this.vx = 0;
      if (this.air) { this.y += this.vy; this.vy += (d.atk.g || 0.36); const g = h.floorAt({ x: this.x, y: this.y - 8 }); if (this.vy >= 0 && this.y >= g) { this.y = g; this.vy = 0; this.air = false; if (this.state === 'leap' || this.state === 'hop') { this.state = this.type === 'skitter' && this.state === 'leap' ? 'recover' : 'idle'; this.t = 0; this.vx = 0; h.sfx('land'); } } }
      else if (this.y < ground - 0.5) { this.air = true; this.vy = 0; } else this.y = ground;
      switch (this.state) {
        case 'spawn': this.setAnim('move'); this.x += this.dir * 0.5; if (this.t > 24) { this.state = 'idle'; this.t = 0; } return;
        case 'dead': return;
        case 'hit': if (--this.stun <= 0) { this.state = this.type === 'shellback' ? 'defend' : (this.type === 'skitter' ? 'retreat' : 'idle'); this.t = 0; this.defT = 0; this.away = 50; } return;
      }
      this[this.type](h, f, dx, ad, bl, br);
    }
    patrol(speed, bl, br) {
      if (--this.turnT <= 0) { this.turnT = 70 + Math.random() * 90; this.dir = Math.random() < 0.5 ? -1 : 1; this.pause = Math.random() < 0.3; }
      if (this.x <= bl + 4) this.dir = 1; if (this.x >= br - 4) this.dir = -1;
      if (!this.pause) { this.x += this.dir * speed * (this.speedMul || 1); this.setAnim('move'); } else this.setAnim('idle');
    }
    // ---- Crawler: patrols, runs from a threat, snaps weakly when it cannot get away
    crawler(h, f, dx, ad, bl, br) {
      const a = this.def.atk, cornered = this.x <= bl + 10 || this.x >= br - 10, scared = this.hp < this.max * 0.7 || this.flee;
      switch (this.state) {
        case 'recover': this.setAnim('idle'); if (this.t > 20) { this.state = 'idle'; this.t = 0; } break;
        case 'tele': this.setAnim('attack'); this.dir = dx > 0 ? 1 : -1; if (this.t >= a.tele - 2) { this.state = 'attack'; this.struck = false; } break;
        case 'attack': this.setAnim('attack'); if (this.t > a.total) { this.state = 'recover'; this.t = 0; this.cd = a.cd; } break;
        default:
          if (ad < 80 && scared && !cornered) { this.dir = dx > 0 ? -1 : 1; this.x += this.dir * this.def.flee * (this.speedMul || 1); this.setAnim('move'); }
          else if (ad < a.range && this.cd <= 0 && h.attackSlot(this)) { this.state = 'tele'; this.t = 0; this.dir = dx > 0 ? 1 : -1; h.tele(this); }
          else if (ad < 90 && cornered) { this.dir = dx > 0 ? 1 : -1; this.setAnim('idle'); }
          else if (ad < 220 && Math.abs(f.y - this.y) < 50 && !scared) { this.dir = dx > 0 ? 1 : -1; this.x += this.dir * this.def.speed * 1.7 * (this.speedMul || 1); this.setAnim('move'); }
          else this.patrol(this.def.speed, bl, br);
      }
    }
    // ---- Shellback: seals when threatened, opens only to bite, and is vulnerable while biting and recovering
    shellback(h, f, dx, ad, bl, br) {
      const a = this.def.atk;
      switch (this.state) {
        case 'sealing': this.setAnim('defend'); if (this.t > 22) { this.state = 'defend'; this.t = 0; this.defT = 0; } break;
        case 'defend': this.setAnim('defend'); this.defT++; this.dir = dx > 0 ? 1 : -1;
          if (this.defT > this.def.defendMin && ad < a.range + 14 && this.cd <= 0 && h.attackSlot(this)) { this.state = 'tele'; this.t = 0; h.tele(this); }
          else if (this.defT > 130 && ad > 130) { this.state = 'idle'; this.t = 0; } break;
        case 'tele': this.setAnim('attack'); if (this.t >= a.tele) { this.state = 'attack'; this.struck = false; h.sfx('swing'); } break;
        case 'attack': this.setAnim('attack'); if (this.t > a.total) { this.state = 'sealing'; this.t = 0; this.cd = a.cd; } break;
        default:
          if (ad < 85 && this.cd <= 20) { this.state = 'sealing'; this.t = 0; this.dir = dx > 0 ? 1 : -1; this.setAnim('defend'); }
          else if (ad < 200 && Math.abs(f.y - this.y) < 50) { this.dir = dx > 0 ? 1 : -1; this.x += this.dir * this.def.speed * 1.3; this.setAnim('move'); }
          else this.patrol(this.def.speed, bl, br);
      }
    }
    // ---- Skitter: keeps its distance, hops onto platforms, telegraphs a leap, then backs away
    skitter(h, f, dx, ad, bl, br) {
      const a = this.def.atk;
      switch (this.state) {
        case 'tele': this.setAnim('tele'); this.dir = dx > 0 ? 1 : -1; if (this.t >= a.tele) { this.state = 'leap'; this.t = 0; this.air = true; this.vy = a.leapVy; this.vx = this.dir * a.leapVx; this.struck = false; this.setAnim('leap'); h.sfx('jump'); } break;
        case 'leap': this.setAnim('leap'); this.vx = this.dir * a.leapVx; break;
        case 'recover': this.setAnim('idle'); if (this.t > a.recover) { this.state = 'retreat'; this.t = 0; this.away = 55; this.cd = a.cd; } break;
        case 'retreat': this.setAnim('move'); this.dir = dx > 0 ? -1 : 1; this.x += this.dir * this.def.retreat; if (--this.away <= 0) { this.state = 'idle'; this.t = 0; } break;
        case 'hop': this.setAnim('leap'); break;
        default:
          this.hopCd--;
          if (this.hopCd <= 0 && !this.air) { const p = h.platforms.find(q => Math.abs(q.x0 + (q.x1 - q.x0) / 2 - this.x) < 70 && q.top < this.y - 10 && this.y - q.top <= 40); this.hopCd = 160 + Math.random() * 160; if (p && Math.random() < 0.7) { this.air = true; this.vy = -(Math.sqrt(2 * 0.36 * (this.y - p.top + 6))); this.vx = Math.sign(p.x0 + (p.x1 - p.x0) / 2 - this.x) * 0.9; this.state = 'hop'; this.t = 0; break; } }
          if (ad < a.range && ad > 40 && this.cd <= 0 && Math.abs(f.y - this.y) < 60 && h.attackSlot(this)) { this.state = 'tele'; this.t = 0; this.dir = dx > 0 ? 1 : -1; h.tele(this); }
          else if (ad < 70) { this.dir = dx > 0 ? -1 : 1; this.x += this.dir * this.def.speed; this.setAnim('move'); }
          else if (ad > 120) { this.dir = dx > 0 ? 1 : -1; this.x += this.dir * this.def.speed; this.setAnim('move'); }
          else { this.dir = dx > 0 ? 1 : -1; this.setAnim('idle'); this.x += Math.sin(h.frame * 0.05 + this.id) * 0.5; }
      }
      this.x = Math.max(bl, Math.min(br, this.x));
    }
    /** current art frame */
    frame(n, fps, loop) { const k = Math.floor(this.at * fps / 60); return loop ? k % n : Math.min(n - 1, k); }
  }
  Enemy.n = 0;
  /** a rare variant: tougher, faster, gold-tinted, drops the good materials */
  Enemy.makeRare = e => { e.rare = true; e.hp *= 1.5; e.max = e.hp; e.bonus *= 1.5; e.speedMul = 1.3; };
  B.Enemy = Enemy; B.boxAt = boxAt; B.boxOverlap = overlap;
})();
