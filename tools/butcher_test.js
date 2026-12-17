// Phase 5 (headless): node tools/butcher_test.js  -- The Butcher: sheets match data, move sanity, AI-vs-AI balance against Stage III, no input peeking.
global.window = global; const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/butcher.js', 'data/butcher_fx.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK, D = B.creatures.butcher; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
let bad = []; Object.entries(D.anims).forEach(([a, v]) => { const [w, h] = png(`${D.dir}${a}.png`); if (w !== v.frames * D.cell[0] || h !== D.cell[1]) bad.push(`${a} ${w}x${h}`); });
ok(!bad.length, 'every animation strip is frames x cell wide: ' + (bad.join(', ') || Object.keys(D.anims).length + ' strips'));
const want = { idle: 12, walk: 12, crouch: 4, jump: 6, attack: 12, high: 12, low: 12, special1: 12, block: 4, hit: 4, ko: 10 };
ok(Object.entries(want).every(([a, n]) => D.anims[a] && D.anims[a].frames === n), 'frame counts match the spec (12 for idle, walk and every attack, KO 10, crouch/block/hit 4, jump 6)');
ok(D.nativeFacing === 1, 'canonical facing (right)');
ok(['idle', 'attack', 'high', 'low', 'special1'].every(a => D.tips[a].R.length === D.anims[a].frames && D.tips[a].L.length === D.anims[a].frames), 'a cleaver tip position for every frame of the blade-effect animations');
{ const m = new B.Match(B.creatures.stage3, D, { timer: 60 }), f = m.fighters[1]; m.phase = 'fight'; let err = '';
  try { for (let i = 0; i < 600; i++) { m.frame++; m.bladeFx(f); } Object.keys(D.moves).forEach(id => { f.startMove(id); f.anim = D.moves[id].anim; for (let s = 0; s < D.moves[id].seq.length; s++) { f.seq = s; f.tick = 0; m.bladeFx(f); } }); } catch (e) { err = e.message; }
  ok(!err, 'blade effects run through the idle and every move ' + err); }
ok(Object.values(D.moves).every(m => m.seq.length === m.ticks.length && m.seq.every(i => i < D.anims[m.anim].frames) && m.active.every(i => i < m.seq.length)), 'move sequences, ticks and active frames line up with the sheets');
const tot = m => m.ticks.reduce((a, b) => a + b, 0), startup = m => m.ticks.slice(0, m.active[0]).reduce((a, b) => a + b, 0), rec = m => m.ticks.slice(m.active[1] + 1).reduce((a, b) => a + b, 0);
ok(Object.values(D.moves).filter(m => m.dmg).every(m => startup(m) >= 10), 'every strike is telegraphed (startup >= 10 ticks)');
ok(D.moves.high.level === 'high' && D.moves.low.level === 'low' && D.moves.attack.level === 'mid', 'high is overhead, low is a ground sweep, attack is mid');
ok(Object.values(D.moves).every(m => rec(m) >= 12), 'long recovery after every strike (>= 12 ticks)');
ok(D.moves.high.dmg > D.moves.attack.dmg && D.moves.special1.dmg > D.moves.high.dmg, 'damage ranks attack < high < charge');
const S = B.creatures.stage3; ok(D.stats.hp > S.stats.hp && D.stats.speed < S.stats.speed && Math.max(...Object.values(D.moves).map(m => m.dmg)) <= S.stats.hp * 0.25, 'tougher but slower than the Stage III player, and no hit takes a quarter of its health');
ok(/function|input/.test(String(B.AI.prototype.input)) && !/\.input\b|pressed\b.*op/.test(B.AI.prototype.input.toString().split('hist.push')[0]), 'AI reads the opponent through the delayed snapshot only');
let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// NOTE: lv ("normal"/"hard") is the scripted PLAYER-BOT skill; the opponent is a generic Normal AI without championship config (setChampion/toughen). It is not game difficulty. See tools/champion_compare.js for the championship-config comparison.
function run(lv, n) { let w = 0, t = 0; for (let g = 0; g < n; g++) { const m = new B.Match(S, D, { timer: 60 }); const a = new B.AI(m, 0, lv), b = new B.AI(m, 1, 'normal'); a.rng = b.rng = rnd; while (m.phase !== 'over' && m.frame < 60 * 200) m.step(a.input(), b.input()); if (m.result && m.result.winner === 0) w++; t += m.fightFrames / 60; } return [Math.round(100 * w / n), Math.round(t / n)]; }
const r = { normal: run('normal', 300), hard: run('hard', 300) }; console.log('   Stage III vs Butcher (win%, avg s):', JSON.stringify(r));
ok(r.normal[0] >= 15 && r.normal[0] <= 75 && r.hard[0] >= 35, 'winnable with good play and not a gift (' + r.normal[0] + '% normal / ' + r.hard[0] + '% hard)');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
