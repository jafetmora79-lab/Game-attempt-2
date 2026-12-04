// Feeding Grounds hunt acceptance (headless): node tools/hunt_test.js
global.window = global; Math.random = (() => { let s = 12345; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/feeding_atlas.js'); require('../data/feeding_level.js'); require('../data/contracts.js'); require('../src/enemy.js'); require('../src/hunt.js');
const B = window.BTK; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const I = (o) => Object.assign(B.emptyInput(), o || {});
function bot(h, stage) {   // simple but not stupid: go to the next wave trigger / nearest enemy, collect loot, bite when close, jump over nothing
  const f = h.f, live = h.enemies.filter(e => !e.dead), i = I(); let tx = null;
  const loot = h.loot.filter(l => l.rest).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
  const e = live.sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
  if (e) { tx = e.x - Math.sign(e.x - f.x) * 26; if (Math.abs(e.x - f.x) < 46 && Math.abs(e.y - f.y) < 40 && (!e.sealed)) { i.pressed.atk = true; i.atk = true; } }
  else if (loot) tx = loot.x; else { const w = h.lv.waves.find((w, k) => !h.waveState[k].started && (!w.deep || h.gateOpen)); tx = w ? w.x + 30 : f.x; }
  if (tx != null) { if (tx > f.x + 3) i.right = true; else if (tx < f.x - 3) i.left = true; }
  return i;
}
function run(opts, ticks, hook) { const h = new B.Hunt(B.STAGES[1], B.feedingLevel, opts); let n = 0; for (; n < ticks; n++) { h.step(bot(h)); if (hook && hook(h, n)) break; } h.ticks = n; return h; }
// 1 waves 1+2 can be cleared by Stage I with the simple bot; gate opens; materials for the first evolution were dropped
{ const h = run({ stage: 1 }, 60 * 220, h => h.waveState[1].cleared && h.loot.length === 0);
  ok(h.waveState[0].cleared, 'wave 1 cleared'); ok(h.waveState[1].cleared, 'wave 2 cleared (' + (h.ticks / 60).toFixed(0) + ' s, ko ' + h.koCount + ')'); ok(h.gateOpen, 'deep containment unlocked after the main hunt');
  const need = B.EVO_REQ[1]; ok(Object.keys(need).every(k => (h.held[k] || 0) >= need[k]), 'carried materials cover the first evolution: ' + JSON.stringify(h.held));
  ok(h.ticks / 60 > 30 && h.ticks / 60 < 200, 'clearing the first sector takes ' + (h.ticks / 60).toFixed(0) + ' s of bot play'); }
// 2 enemies are different: speeds, attack timing, drops
{ const e = ['crawler', 'shellback', 'skitter'].map(t => B.enemyDefs[t]); ok(e[0].hp < e[1].hp && e[2].speed > e[0].speed * 2, 'crawler is the easy one, skitter is fast, shellback is tanky');
  ok(JSON.stringify(B.DROPS.crawler[0]) === '["biomass",1]' && B.DROPS.shellback[0][0] === 'bone' && B.DROPS.skitter[0][0] === 'neural', 'primary drops: biomass / bone / neural'); }
// 3 shellback seals up: a bite while sealed is a CLANK, a bite while exposed hurts
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); const e = new B.Enemy('shellback', 400, h, {}); e.state = 'defend'; e.setAnim('defend'); h.enemies.push(e); h.f.x = 370; h.f.facing = 1;
  const i = I(); i.pressed.atk = true; i.atk = true; h.step(i); for (let k = 0; k < 25; k++) h.step(I()); const hp1 = e.hp; ok(hp1 === e.max, 'sealed shellback takes no damage');
  e.state = 'attack'; e.t = 5; e.struck = true; e.setAnim('attack'); const j = I(); j.pressed.atk = true; j.atk = true; h.hitSet = new Set(); h.step(j); for (let k = 0; k < 25; k++) { e.state = 'attack'; e.t = 5; e.struck = true; h.step(I()); } ok(e.hp < e.max, 'exposed shellback can be hurt'); }
// 4 crawlers drop biomass physically and loot is collected into the held bag
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); const e = new B.Enemy('crawler', 140, h, {}); e.state = 'idle'; h.enemies.push(e); h.f.x = 120; e.hp = 0.1; e.damage(5, 1); h.killed(e);
  ok(h.loot.length >= 1 && h.loot[0].kind === 'biomass', 'a kill leaves a physical biomass drop'); for (let k = 0; k < 120; k++) h.step(I({ right: k > 20 && k < 40 })); ok((h.held.biomass || 0) >= 1, 'walking over the drop collects it (held ' + h.held.biomass + ')'); }
// 5 knockout: rescued, loses a share of held, never softlocked, can keep playing
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); h.held = { biomass: 10, bone: 4 }; h.f.x = 500; h.f.hp = 0.5; h.knockout(); for (let k = 0; k < 140; k++) h.step(I());
  ok(!h.ko && h.f.state === 'idle' && h.f.hp > 10, 'knocked-out specimen is rescued and standing'); ok(h.held.biomass === 6 && h.held.bone === 2, 'unbanked materials partly lost (' + JSON.stringify(h.held) + ')'); ok(h.f.x < 200, 'woken at the entry chamber'); }
// 6 no stun-lock: only two organisms may attack at once; after a hit the player is invulnerable
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); for (let k = 0; k < 6; k++) { const e = new B.Enemy('crawler', 140 + k * 3, h, {}); e.state = 'idle'; e.cd = 0; e.flee = false; h.enemies.push(e); } h.f.x = 140; let maxAtt = 0, hits = 0, last = -999;
  for (let k = 0; k < 600; k++) { const hp = h.f.hp; h.f.hp = 30; h.step(I()); if (h.f.hp < 30) { hits++; if (k - last < 45) fails++, console.log('FAIL hit again within i-frames', k - last); last = k; } maxAtt = Math.max(maxAtt, h.enemies.filter(e => e.attacking).length); }
  ok(maxAtt <= 2, 'at most two attackers at once (max ' + maxAtt + ')'); ok(hits > 0, 'player is hit by crawlers sometimes (' + hits + ' hits in 10 s)'); }
// 7 extraction: event fires near the extraction point only
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); let ex = 0; h.on('extract', () => ex++); const e = I(); e.pressed.evolve = true; h.step(e); ok(ex === 0, 'no extraction in the entry chamber'); h.f.x = 1800; h.f.y = 236; h.step(e); ok(ex === 1, 'extraction works at the extraction point'); }
// 8 contracts respect the form
{ ok(B.nextContract(1, []).id === 'popctl', 'first contract is Population Control'); ok(!['defense'].includes(B.nextContract(1, ['popctl', 'armor']).id), 'Stage I is never offered a blocking contract'); ok(B.nextContract(2, ['popctl', 'armor']).id === 'defense', 'Stage II is offered the blocking contract'); }
// 9 contract progress counts kills
{ const c = B.nextContract(1, []); const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1, contract: c }); for (let k = 0; k < 8; k++) { const e = new B.Enemy('crawler', 300, h, {}); h.enemies.push(e); e.damage(99, 1); h.killed(e); } ok(h.contractDone, 'killing 8 crawlers completes Population Control'); }
// 10 doors under catwalks spawn on the floor, not on the platform above
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); const e = h.spawn('crawler', 'B1', 2, 1); ok(Math.abs(e.y - 236) < 0.5, 'spawned organisms stand on the floor under catwalks (y ' + e.y + ')'); }
// repeat bites with telemetry attached (the campaign sets h.tl): the same organism can be hit again and again
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); h.on('sfx', () => {}); h.tele = { regular: 0, special: 0, evade: 0, block: 0, taken: 0, moves: 0 }; const f = h.f; for (let n = 0; n < 30; n++) h.step(I());
  const e = new B.Enemy('crawler', f.x + 45, h, { dir: -1, hpMul: 6 }); e.state = 'idle'; h.enemies.push(e); const hps = []; for (let n = 0; n < 320; n++) { const i = I(); if (n % 40 === 0) { i.pressed.atk = true; i.atk = true; } e.x = f.x + 45; h.step(i); if (n % 40 === 39) hps.push(e.hp); }
  ok(hps.length === 8 && hps.every((v, k) => k === 0 || v < hps[k - 1]), 'every bite damages the same organism (hp ' + hps.join(',') + ')'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
