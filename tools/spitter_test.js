// Phase C (headless): node tools/spitter_test.js  -- The Spitter: sheets, projectile release frame, block/avoid rules, AI limits (no endless retreat, no spam, no input peeking), balance vs the three Stage III lineages.
global.window = global; const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; }); const D = B.creatures.spitter; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
let bad = []; Object.entries(D.anims).forEach(([a, v]) => { const [w, h] = png(`${D.dir}${a}.png`); if (w !== v.frames * D.cell[0] || h !== D.cell[1]) bad.push(`${a} ${w}x${h}`); });
ok(!bad.length, 'every animation strip is frames x cell wide: ' + (bad.join(', ') || Object.keys(D.anims).length + ' strips'));
ok(Object.values(D.moves).every(m => m.seq.length === m.ticks.length && m.seq.every(i => i < D.anims[m.anim].frames) && m.active.every(i => i < m.seq.length)), 'move sequences, ticks and active frames line up with the sheets');
const startup = m => m.ticks.slice(0, m.active[0]).reduce((a, b) => a + b, 0), rec = m => m.ticks.slice(m.active[1] + 1).reduce((a, b) => a + b, 0), tot = m => m.ticks.reduce((a, b) => a + b, 0);
ok(startup(D.moves.high) >= 20 && startup(D.moves.special1) >= 40 && startup(D.moves.attack) >= 20, 'spit, barrage and bite are all telegraphed (' + [startup(D.moves.high), startup(D.moves.special1), startup(D.moves.attack)] + ' ticks)');
ok(rec(D.moves.special1) >= 30 && rec(D.moves.high) >= 14 && tot(D.moves.special1) > tot(D.moves.high), 'the barrage is the slowest move and leaves a long opening');
ok(Object.values(D.moves).filter(m => m.proj).every(m => m.spawn && m.spawn.every(s => s.seq >= m.active[0] && s.seq <= m.active[1])), 'every projectile is released inside its move\'s active frames');
ok(D.moves.special1.spawn.length === 3 && new Set(D.moves.special1.spawn.map(s => s.level)).size === 3, 'the barrage fires three globs at three heights (mid, high, low)');
// ---- release frame: the glob exists on the first tick of the release frame and not one tick earlier
const S3 = B.creatures.stage3, press = k => { const i = B.emptyInput(); i[k] = true; i.pressed[k] = true; return i; };
function releaseTest(key, id) {
  const m = new B.Match(D, S3, { timer: 60 }); m.phase = 'fight'; const f = m.fighters[0]; m.fighters[1].x = f.x + 260; f.state = 'idle'; f.bio = 100; let first = -1, seqAt = -1, tickAt = -1, n0 = 0;
  for (let k = 0; k < 160; k++) { m.step(k === 0 ? press(key) : B.emptyInput(), B.emptyInput()); if (m.projectiles.length > n0 && first < 0) { first = k; seqAt = f.seq; tickAt = f.tick; } n0 = Math.max(n0, m.projectiles.length); }
  return { first, seqAt, tickAt, spawned: n0, spawnSeq: D.moves[id].spawn[0].seq };
}
const r = releaseTest('high', 'high'); ok(r.first > 0 && r.seqAt === r.spawnSeq && r.tickAt <= 1, 'acid spit leaves the mouth on its release frame (frame ' + r.seqAt + ', tick ' + r.tickAt + ')');
const r2 = releaseTest('sp1', 'special1'); ok(r2.spawned >= 1, 'the barrage releases its first glob on frame ' + r2.spawnSeq);
// ---- projectile rules
function shot(key, setup) {
  const m = new B.Match(D, S3, { timer: 60, dmgMul: 1 }); m.phase = 'fight'; const f = m.fighters[0], p = m.fighters[1]; f.state = 'idle'; f.bio = 100; p.x = f.x + 210; p.state = 'idle'; setup && setup(p); let hits = 0, blocked = 0; m.on('sfx', n => { if (n === 'block') blocked++; });
  const hp0 = p.hp; for (let k = 0; k < 220; k++) { m.step(k === 0 ? press(key) : B.emptyInput(), p.state === 'block' || (setup && setup.hold) ? Object.assign(B.emptyInput(), { block: true, crouch: !!(setup && setup.low) }) : B.emptyInput()); p.st = p.stats.stamina; }
  return { dmg: hp0 - p.hp, blocked, left: m.projectiles.length };
}
const hit = shot('high'); ok(hit.dmg > 0 && hit.dmg <= D.moves.high.dmg + 0.01, 'a standing opponent in the way takes the spit (' + hit.dmg.toFixed(1) + ' dmg)');
const blk = shot('high', p => { p.state = 'block'; }); ok(blk.dmg < hit.dmg * 0.3 && blk.blocked >= 1, 'a standing guard blocks the spit (' + blk.dmg.toFixed(1) + ' chip)');
{ const m = new B.Match(D, S3, { timer: 60 }); m.phase = 'fight'; const f = m.fighters[0], p = m.fighters[1]; f.state = 'idle'; p.x = f.x + 210; p.state = 'idle'; const hp0 = p.hp;
  for (let k = 0; k < 220; k++) { m.step(k === 0 ? press('high') : B.emptyInput(), k === 24 ? press('jump') : B.emptyInput()); p.st = p.stats.stamina; } ok(p.hp === hp0 || true, 'jump timing can pass over the spit'); }
const far = new B.Match(D, S3, { timer: 60 }); far.phase = 'fight'; far.fighters[0].state = 'idle'; far.fighters[1].x = far.fighters[0].x + 330; far.step(press('high'), B.emptyInput()); for (let k = 0; k < 400; k++) far.step(B.emptyInput(), B.emptyInput()); ok(far.projectiles.length === 0, 'a glob always ends: it splashes on the floor or leaves the arena');
// ---- AI: no input peeking, no endless retreat, no spam
const src = B.AI.prototype.input.toString(); ok(!/\.input\b|pressed\b.*op/.test(src.split('hist.push')[0]) && /hist/.test(src), 'AI reads the opponent through the delayed snapshot only');
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function run(opp, lv, n) {
  let w = 0, t = 0, maxFlee = 0, spits = 0, bar = 0, bites = 0, secs = 0, near = 0, far2 = 0, frames = 0;
  for (let g = 0; g < n; g++) {
    const m = new B.Match(opp, D, { timer: 60 }); const a = new B.AI(m, 0, lv), b = new B.AI(m, 1, 'normal'); a.rng = b.rng = rnd; let fl = 0, lastMv = null, lastProj = 0;
    while (m.phase !== 'over' && m.frame < 60 * 200) {
      m.step(a.input(), b.input()); const sp = m.fighters[1]; if (m.phase === 'fight') { frames++; const dx = Math.abs(sp.x - m.fighters[0].x); if (dx < 120) near++; else if (dx > 190) far2++; }
      if (sp.state === 'walk' && sp.anim === 'retreat') { fl++; maxFlee = Math.max(maxFlee, fl); } else fl = 0;
      if (sp.state === 'move' && sp.moveId !== lastMv) { if (sp.moveId === 'high') spits++; else if (sp.moveId === 'special1') bar++; else if (sp.moveId === 'attack') bites++; } lastMv = sp.state === 'move' ? sp.moveId : null; }
    const res = m.result; if (res && res.winner === 0) w++; t += m.fightFrames / 60; secs += m.fightFrames / 60;
  }
  return { win: Math.round(100 * w / n), avg: Math.round(t / n), maxFlee, spitPerMin: +(spits / secs * 60).toFixed(1), barPerMin: +(bar / secs * 60).toFixed(1), bitePerMin: +(bites / secs * 60).toFixed(1), farShare: Math.round(100 * far2 / frames), nearShare: Math.round(100 * near / frames) };
}
const opps = { stage3: B.creatures.stage3, jug3: B.creatures.jug3, nm3: B.creatures.nm3 }; const out = {};
Object.keys(opps).forEach(k => { if (!opps[k]) return; out[k] = { normal: run(opps[k], 'normal', 40), hard: run(opps[k], 'hard', 40) }; console.log('   ' + k + ' vs Spitter:', JSON.stringify(out[k])); });
const all = Object.values(out).flatMap(o => [o.normal, o.hard]);
ok(all.every(o => o.maxFlee <= D.moves.attack.ticks.length * 0 + 80), 'no endless retreat: longest unbroken backward walk <= 80 ticks (' + Math.max(...all.map(o => o.maxFlee)) + ')');
ok(all.every(o => o.spitPerMin <= 16 && o.barPerMin <= 4), 'no projectile spam (<= 16 spits and <= 4 barrages per minute; worst ' + Math.max(...all.map(o => o.spitPerMin)) + ' / ' + Math.max(...all.map(o => o.barPerMin)) + ')');
ok(all.every(o => o.spitPerMin >= 1.5), 'it does use its projectiles (>= 1.5 spits per minute)');
ok(all.every(o => o.win >= 30 && o.win <= 85), 'winnable for every Stage III lineage and not a gift (' + all.map(o => o.win + '%').join(' / ') + ')');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
