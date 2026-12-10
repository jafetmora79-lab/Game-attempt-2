// Level 2: its art set, its materials, the Brood Mother's eggs and what she pays.
global.window = global; ['data/expedition.js', 'data/expedition_art.js', 'data/expedition_art_l2.js', 'src/expedition.js'].forEach(f => require('../' + f));
const B = window.BTK, E = B.Expedition, X = B.EXPEDITION, T = X.tile;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
{ const a = B.EXPEDITION_ART, b = B.EXPEDITION_ART_L2; ok(Object.keys(a).every(k => b[k] && b[k].join() === a[k].join()) && b.nNeural && b.nNeuralDep, 'the level 2 atlas keeps every level 1 rectangle and adds the neural node'); }
{ const kinds = new Set(); let bad = 0; for (let s = 1; s <= 200; s++) { const w = E.generate(s, 2); if (w.level !== 2 || w.rooms[w.bossRoom].type !== 'boss') bad++; w.nodes.forEach(n => kinds.add(n.kind)); }
  ok(!bad, 'level 2 generates a map with a lair (200 seeds)'); ok([...kinds].sort().join() === 'biomass,genetic,scrap', 'level 2 yields biomass, neural tissue and scrap (' + [...kinds] + ')');
  ok(E.generate(5).level === 1 && E.generate(5, 9).level === 1, 'level 1 stays the default'); }
const make = () => { const run = new E({ seed: 5, level: 2 }); run.enemies = []; run.robot.hull = 1e6; run.robot.battery = 1e6; return run; };
const enter = run => { const b = run.boss; run.robot.x = (b.box.x0 + b.box.x1) / 2; run.robot.y = b.box.y1 - 3 * T; };
{ const run = make(), D = run.boss.def.eggs; ok(run.boss.key === 'broodmother', 'the Brood Mother waits in level 2'); enter(run);
  let most = 0; for (let i = 0; i < 60 * 60; i++) { run.step({}); most = Math.max(most, run.eggs.length + run.enemies.filter(e => e.hatched).length); }
  ok(run.enemies.some(e => e.hatched), 'an egg left alone hatches'); ok(most > 0 && most <= D.max, 'eggs and hatchlings never exceed the cap (' + most + ' of ' + D.max + ')'); }
{ const run = make(); run.eggs.push({ x: run.robot.x + 20, y: run.robot.y, t: 0 }, { x: run.robot.x + 300, y: run.robot.y, t: 0 }); run.step({ pulse: true }); ok(run.eggs.length === 1, 'a pulse crushes the eggs in range and no others'); }
{ const run = make(), b = run.boss; run.eggs.push({ x: b.x, y: b.y, t: 0 }); for (let i = 0; i < b.def.plates; i++) { b.state = 'stunned'; run.cutPlate(); } run.finishBoss();
  ok(b.dead && !run.eggs.length, 'killing her ends the eggs'); run.status = 'success'; const d = { money: 0, inv: {}, expedition: { cleared: { 1: 1 } } }, res = E.settle(d, run);
  ok(d.inv.neural === 6 && res.first && d.money === 250 && d.expedition.cleared[2], 'her haul is neural tissue plus the once-only reward'); }
if (fails) { console.log(fails + ' FAILED'); process.exit(1); } console.log('ALL PASSED');
