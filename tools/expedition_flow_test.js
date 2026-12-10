// The whole expedition progression: unlock order, where each lab material comes from, and level 3's rules.
global.window = global; ['data/expedition.js', 'data/lab.js', 'data/expedition_art.js', 'data/expedition_art_l3.js', 'src/expedition.js'].forEach(f => require('../' + f));
const B = window.BTK, E = B.Expedition, X = B.EXPEDITION, T = X.tile;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const levels = X.levels.slice(1);
ok(levels.length === 3 && levels.every((l, i) => (l.needs || 0) === i), 'three levels, each opened by the one before it');
const from = {}; levels.forEach(l => { const w = []; for (let s = 1; s <= 60; s++) E.generate(s, l.id).nodes.forEach(n => w.push(X.resources[n.kind].lab)); new Set(w).forEach(m => { (from[m] = from[m] || []).push(l.id); }); });
ok(from.muscle.join() === '1' && from.bone.join() === '1' && from.neural.join() === '2' && from.rare.join() === '3', 'muscle and bone only in level 1, neural only in 2, rare only in 3');
{ const need = new Set(); const take = c => c && Object.keys(c.mats || {}).forEach(m => need.add(m)); Object.values(B.LAB.evolve).forEach(take); B.LAB.adapt.forEach(a => a.cost.forEach(take)); (B.LAB.levels || []).forEach(l => take(l && l.cost));
  ok([...need].every(m => from[m]), 'every material the laboratory asks for can be collected by the drone (' + [...need] + ')'); }
const d = { money: 0, inv: {} }; const clear = level => { const run = new E({ seed: 3, level }); for (let i = 0; i < run.boss.def.plates; i++) { run.boss.state = 'stunned'; run.cutPlate(); } run.finishBoss(); run.status = 'success'; return E.settle(d, run); };
levels.forEach(l => { ok(!l.needs || (d.expedition.cleared || {})[l.needs], 'level ' + l.id + ' is open when the drone reaches it'); ok(!!clear(l.id).first, 'level ' + l.id + ' pays its first-kill reward'); });
ok(!clear(3).first, 'the vault reward is paid once');
{ const a = new E({ seed: 4, level: 1 }), c = new E({ seed: 4, level: 3 }); [a, c].forEach(r => { r.enemies = []; for (let i = 0; i < 600; i++) r.step({}); });
  ok(Math.abs((100 - c.robot.battery) / (100 - a.robot.battery) - 1.5) < 0.01, 'the vault drains the battery 1.5 times as fast'); ok(c.P.chaseSpeed > a.P.chaseSpeed && c.P.detect > a.P.detect && c.P.chaseSpeed < X.robot.speed, 'vault hunters are sharper but still slower than the drone'); }
{ const a = B.EXPEDITION_ART, c = B.EXPEDITION_ART_L3; ok(Object.keys(a).every(k => c[k] && c[k].join() === a[k].join()) && c.nRare && c.nRareDep, 'the vault atlas keeps every level 1 rectangle and adds the rare sample'); }
if (fails) { console.log(fails + ' FAILED'); process.exit(1); } console.log('ALL PASSED');
