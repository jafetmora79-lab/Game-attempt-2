// Phase D (headless): node tools/vesper_test.js  -- Sister Vesper: sheets, strike windows, double slash gap, dive/glide rules, AI limits (no endless flight, never hiding), balance vs the three Stage IV lineages.
global.window = global; const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; }); const D = B.creatures.vesper; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
let bad = []; Object.entries(D.anims).forEach(([a, v]) => { const [w, h] = png(`${D.dir}${a}.png`); if (w !== v.frames * D.cell[0] || h !== D.cell[1]) bad.push(`${a} ${w}x${h}`); });
ok(!bad.length, 'every animation strip is frames x cell wide: ' + (bad.join(', ') || Object.keys(D.anims).length + ' strips'));
ok(Object.values(D.moves).every(m => m.seq.length === m.ticks.length && m.seq.every(i => i < D.anims[m.anim].frames) && m.active.every(i => i < m.seq.length) && (!m.lift || m.lift.length === m.seq.length) && (!m.vx || m.vx.length === m.seq.length)), 'move sequences, ticks, lift and vx line up with the sheets');
const sum = (a, i, j) => a.slice(i, j).reduce((x, y) => x + y, 0), startup = m => sum(m.ticks, 0, m.active[0]), tot = m => sum(m.ticks, 0, m.ticks.length);
ok(startup(D.moves.attack) >= 12 && startup(D.moves.high) >= 12 && startup(D.moves.special1) >= 40, 'every strike is telegraphed (slash ' + startup(D.moves.attack) + ', double ' + startup(D.moves.high) + ', dive ' + startup(D.moves.special1) + ' ticks)');
ok(sum(D.moves.high.ticks, D.moves.high.active[1] + 1, D.moves.high.active2[0]) >= 15, 'the second slash is never instant: ' + sum(D.moves.high.ticks, D.moves.high.active[1] + 1, D.moves.high.active2[0]) + ' ticks after the first');
ok(sum(D.moves.special1.ticks, D.moves.special1.active[1] + 1, 99) >= 25, 'the dive leaves a long landing recovery (' + sum(D.moves.special1.ticks, D.moves.special1.active[1] + 1, 99) + ' ticks)');
ok(D.moves.special1.lift[D.moves.special1.active[0]] === 0 && D.moves.special1.lift.some(l => l >= 50), 'the dive strikes on the ground after climbing above 50 px');
ok(D.moves.special2.utility && D.moves.special2.dmg === 0, 'the glide is a repositioning move with no hit');
// ---- double slash: two separate hits, 2nd window re-arms the hit
const press = k => { const i = B.emptyInput(); i[k] = true; i.pressed[k] = true; return i; }, hold = () => Object.assign(B.emptyInput(), { block: false });
{ const m = new B.Match(D, B.creatures.stage3, { timer: 60 }); m.phase = 'fight'; const f = m.fighters[0], p = m.fighters[1]; f.state = 'idle'; p.x = f.x + 74; p.state = 'idle'; p.hp = 999; p.stats.hp = 999; const hits = []; let prev = p.hp;
  for (let k = 0; k < 120; k++) { m.step(k === 0 ? press('high') : B.emptyInput(), B.emptyInput()); p.st = p.stats.stamina; if (p.hp < prev) hits.push(k); prev = p.hp; p.state === 'hit' && (p.stun = 0, p.state = 'idle'); p.x = f.x + 74; }
  ok(hits.length === 2 && hits[1] - hits[0] >= 15, 'double slash lands two distinct hits ' + (hits[1] - hits[0]) + ' ticks apart (' + hits.join(', ') + ')'); }
// ---- dive: rises, her hurtbox rises with her, lands on the ground, punishable landing
{ const m = new B.Match(D, B.creatures.stage3, { timer: 60 }); m.phase = 'fight'; const f = m.fighters[0]; f.state = 'idle'; f.bio = 100; m.fighters[1].x = f.x + 170; m.fighters[1].invuln = 999; let maxLift = 0, hurtTopAtMax = 0, landedAt = -1;
  for (let k = 0; k < 160; k++) { m.step(k === 0 ? press('sp1') : B.emptyInput(), B.emptyInput()); if (f.lift > maxLift) { maxLift = f.lift; hurtTopAtMax = Math.min(...f.hurts.map(h => h.y0)); } if (landedAt < 0 && maxLift > 0 && f.lift === 0) landedAt = k; }
  ok(maxLift >= 55 && hurtTopAtMax < 236 - 98 - 50, 'she climbs to ' + maxLift + ' px and her hurtboxes climb with her'); ok(f.bio <= 100 - 35 + 6, 'the dive costs 35 bio'); }
// ---- a ground attacker can hit her while she hovers low; the glide crosses over
{ const m = new B.Match(D, B.creatures.stage3, { timer: 60 }); m.phase = 'fight'; const f = m.fighters[0], p = m.fighters[1]; f.state = 'idle'; f.st = 100; p.x = f.x + 60; p.invuln = 999; const side0 = Math.sign(p.x - f.x), x0 = f.x;
  for (let k = 0; k < 160; k++) m.step(k === 0 ? press('sp2') : B.emptyInput(), B.emptyInput()); const crossed = Math.sign(p.x - f.x) !== side0;
  ok(crossed && f.state === 'idle' && f.facing === -1, 'the glide carries her over the opponent and she lands facing them (' + Math.round(f.x - x0) + ' px, state ' + f.state + ')'); }
// ---- AI
const src = B.AI.prototype.input.toString(); ok(!/\.input\b|pressed\b.*op/.test(src.split('hist.push')[0]) && /hist/.test(src), 'AI reads the opponent through the delayed snapshot only');
let seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function run(opp, lv, n) {
  let w = 0, t = 0, dives = 0, glides = 0, secs = 0, airF = 0, frames = 0, maxAir = 0, far = 0, maxFar = 0, chain = 0;
  for (let g = 0; g < n; g++) {
    const m = new B.Match(opp, D, { timer: 60 }); const a = new B.AI(m, 0, lv), b = new B.AI(m, 1, 'normal'); a.rng = b.rng = rnd; let lastMv = null, air = 0, fr = 0, lastAerial = -999;
    while (m.phase !== 'over' && m.frame < 60 * 200) {
      m.step(a.input(), b.input()); const v = m.fighters[1]; if (m.phase === 'fight') { frames++; if (v.lift > 4) { airF++; air++; maxAir = Math.max(maxAir, air); } else air = 0; const dx = Math.abs(v.x - m.fighters[0].x); if (dx > 190) { far++; maxFar = Math.max(maxFar, far); } else far = 0; }
      if (v.state === 'move' && v.moveId !== lastMv && (v.moveId === 'special1' || v.moveId === 'special2')) { if (v.moveId === 'special1') dives++; else glides++; if (m.frame - lastAerial < 60) chain++; lastAerial = m.frame; } lastMv = v.state === 'move' ? v.moveId : null; }
    const res = m.result; if (res && res.winner === 0) w++; t += m.fightFrames / 60; secs += m.fightFrames / 60;
  }
  return { win: Math.round(100 * w / n), avg: Math.round(t / n), divePerMin: +(dives / secs * 60).toFixed(1), glidePerMin: +(glides / secs * 60).toFixed(1), airShare: Math.round(100 * airF / frames), maxAirTicks: maxAir, maxFarTicks: maxFar, chains: chain };
}
const opps = { stage4: B.creatures.stage4, jug4: B.creatures.jug4, nm4: B.creatures.nm4 }, out = {};
Object.keys(opps).forEach(k => { out[k] = { normal: run(opps[k], 'normal', 40), hard: run(opps[k], 'hard', 40) }; console.log('   ' + k + ' vs Vesper:', JSON.stringify(out[k])); });
const all = Object.values(out).flatMap(o => [o.normal, o.hard]);
ok(all.every(o => o.maxAirTicks <= 110), 'no unlimited flight: longest single stay off the ground <= 110 ticks (' + Math.max(...all.map(o => o.maxAirTicks)) + ')');
ok(all.every(o => o.airShare <= 22), 'she is airborne for a minority of the fight (<= 22%; worst ' + Math.max(...all.map(o => o.airShare)) + '%)');
ok(all.every(o => o.maxFarTicks <= 420), 'she never stays out of the player\'s range for long (longest ' + Math.max(...all.map(o => o.maxFarTicks)) + ' ticks beyond 190 px)');
ok(all.every(o => o.chains === 0), 'no aerial attack chains (two aerial moves within 60 ticks: ' + all.reduce((a, o) => a + o.chains, 0) + ')');
ok(all.every(o => o.divePerMin >= 0.8 && o.divePerMin <= 7), 'she does dive, but not constantly (' + all.map(o => o.divePerMin).join(' / ') + ' per minute)');
ok(all.every(o => o.win >= 25 && o.win <= 85), 'winnable for every Stage IV lineage and not a gift (' + all.map(o => o.win + '%').join(' / ') + ')');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
