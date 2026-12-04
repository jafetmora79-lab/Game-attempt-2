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
{ const h = run({ stage: 1 }, 60 * 220, h => h.waveState[2].cleared && h.loot.length === 0);
  ok(h.waveState[0].cleared, 'wave 1 cleared'); ok(h.waveState[1].cleared && h.waveState[2].cleared, 'waves 2 and 3 cleared (' + (h.ticks / 60).toFixed(0) + ' s, ko ' + h.koCount + ')'); ok(h.gateOpen, 'deep containment unlocked after the main hunt');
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
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); h.on('sfx', () => {}); h.spawn('crawler', 'B1', 2, 1); for (let k = 0; k < 120 && !h.enemies.length; k++) h.step(I()); const e = h.enemies[0]; ok(e && Math.abs(e.y - 236) < 0.5, 'spawned organisms stand on the floor under catwalks (y ' + e.y + ')'); }
// repeat bites with telemetry attached (the campaign sets h.tl): the same organism can be hit again and again
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); h.on('sfx', () => {}); h.tele = { regular: 0, special: 0, evade: 0, block: 0, taken: 0, moves: 0 }; const f = h.f; for (let n = 0; n < 30; n++) h.step(I());
  const e = new B.Enemy('crawler', f.x + 45, h, { dir: -1, hpMul: 6 }); e.state = 'idle'; h.enemies.push(e); const hps = []; for (let n = 0; n < 320; n++) { const i = I(); if (n % 40 === 0) { i.pressed.atk = true; i.atk = true; } e.x = f.x + 45; h.step(i); if (n % 40 === 39) hps.push(e.hp); }
  ok(hps.length === 8 && hps.every((v, k) => k === 0 || v < hps[k - 1]), 'every bite damages the same organism (hp ' + hps.join(',') + ')'); }
// Phase 3.5: ladders, entrances, breakables, rare variants, camera/accel
{ const mk = () => { const h = new B.Hunt(B.STAGES[1], B.feedingLevel, { stage: 1 }); h.on('sfx', () => {}); return h; };
  { const h = mk(), L = h.ladders.find(l => l.id === 'L2'); h.f.x = L.x; h.f.y = 236; h.step(I()); const j = I({ jump: true }); j.pressed.jump = true; h.step(j); ok(!!h.climb, 'standing at a ladder, the jump key grabs it');
    for (let k = 0; k < 120; k++) h.step(I({ jump: true })); ok(Math.abs(h.f.y - L.top) < 2 && !h.climb && h.f.state === 'idle', 'ladder: climbs from the floor onto the deck (y ' + h.f.y.toFixed(0) + ')');
    h.step(I({ crouch: true })); ok(!!h.climb, 'crouch at the top starts the climb down'); for (let k = 0; k < 120; k++) h.step(I({ crouch: true })); ok(h.f.y === 236 && !h.climb, 'ladder: climbs back down to the floor'); }
  { const h = mk(); h.spawn('crawler', 'A1', 1, 1); let early = null, t = 0; while (!h.enemies.length && t < 200) { h.step(I()); t++; if (t === 15) early = h.ent.A1.state; }
    ok(early === 'warn' && t >= 36, 'a door opens (warning ' + t + ' ticks) before the organism walks out'); ok(h.enemies.length === 1 && Math.abs(h.enemies[0].x - 545.5) < 30, 'it emerges at the door'); }
  { const h = mk(); h.spawn('skitter', 'V1', 1, 1); let t = 0; while (!h.enemies.length && t < 200) { h.step(I()); t++; } const e = h.enemies[0], y0 = e.y; let ly = null; for (let k = 0; k < 90 && ly === null; k++) { h.step(I()); if (!e.air) ly = e.y; } if (ly !== null) e.y = ly;
    ok(y0 < 200 && Math.abs(e.y - 208) < 2, 'vent drop: starts at the vent (y ' + y0.toFixed(0) + ') and lands on the catwalk (y ' + e.y.toFixed(0) + ')'); }
  { const h = mk(); h.spawn('shellback', 'T1', 3, 1); for (let k = 0; k < 60; k++) h.step(I()); ok(h.enemies.length === 1 && h.ent.T1.state === 'spent', 'a tank shatters and releases its organism'); }
  { const h = mk(), b = h.brk.find(q => q.id === 'b2'); h.f.x = b.x + 26 + 30; h.f.y = 236; h.f.facing = -1; let n = 0; for (let k = 0; k < 400 && !b.dead; k++) { const i = I(); if (k % 30 === 0) { i.pressed.atk = true; i.atk = true; } h.step(i); n = k; }
    ok(b.dead && h.loot.length >= 1 && h.stat.smashed === 1, 'a crate can be smashed for material (' + n + ' ticks)'); }
  { const h = mk(); h.spawn('crawler', 'A1', 1, 1, 'rare'); for (let k = 0; k < 60; k++) h.step(I()); const e = h.enemies[0]; ok(e && e.rare && e.max > B.enemyDefs.crawler.hp, 'rare variants are tougher'); h.killed(Object.assign(e, { hp: 0 })); ok(h.stat.rare === 1, 'rare kills are counted'); }
  { const h = mk(); const i = I({ right: true }); h.step(i); const v1 = h.f.x; for (let k = 0; k < 4; k++) h.step(i); const sp = h.f.runV; ok(sp > 0 && sp < h.f.stats.speed, 'movement accelerates (' + sp.toFixed(2) + ' of ' + h.f.stats.speed + ' after 5 ticks)'); for (let k = 0; k < 40; k++) h.step(I()); ok(h.f.runV === 0, 'and slides to a stop'); }
}
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
