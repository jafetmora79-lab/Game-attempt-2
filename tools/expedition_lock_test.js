// Locked lairs, battery cells, the bone saw and the drone bay (headless): over many seeds the pad and everything that opens a lair can be reached while it is sealed.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js');
require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition, L = B.Lab, T = X.tile; let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const tile = (run, o) => Math.floor(o.x / T) + Math.floor(o.y / T) * run.world.cols;

for (const level of [1, 2, 3]) {
  const need = X.levels[level].lock, bad = []; let locked = 0; const N = 150;
  for (let seed = 1; seed <= N; seed++) {
    const run = new E({ seed, level, locks: true, cells: true }), k = run.lock; if (!k) continue; locked++;
    const r = run.reachable(), at = o => r.seen.has(tile(run, o));
    if (!at(run.world.pad)) bad.push(seed + ' pad'); if (at(run.boss)) bad.push(seed + ' lair open');
    if (run.relays.length !== (need.relays || 0) || !run.relays.every(at)) bad.push(seed + ' relays');
    if (need.elite && !(run.elite && at(run.elite))) bad.push(seed + ' elite');
    if (run.cells.length !== X.cells.count || !run.cells.every(at)) bad.push(seed + ' cells');
    run.relays.forEach(q => run.complete({ type: 'relay', ref: q })); if (need.elite) run.complete({ type: 'code', ref: run.elite });
    if (!k.open || run.sealed.size || !run.reachable().seen.has(tile(run, run.boss))) bad.push(seed + ' did not open');
  }
  ok(!bad.length && locked > N * 0.95, 'level ' + level + ': ' + locked + '/' + N + ' seeds lock the lair, all keys and the pad reachable, and it opens' + (bad.length ? ' | ' + bad.slice(0, 6).join('; ') : ''));
}
{ // the elite has to be stunned before its code can be taken
  const run = new E({ seed: 5, level: 2, locks: true }), el = run.elite; run.robot.x = el.x; run.robot.y = el.y;
  ok(!(run.findTarget() && run.findTarget().type === 'code'), 'an awake hunter does not give up the code'); el.stun = 200; ok(run.findTarget().type === 'code', 'a stunned one does');
}
{ // without a saw nothing is cut
  const cut = saw => { const run = new E({ seed: 3, level: 1, saw }), b = run.boss; b.state = 'stunned'; b.t = 0; run.robot.x = b.x; run.robot.y = b.y; for (let i = 0; i < 400 && b.plates === b.def.plates; i++) { b.state = 'stunned'; b.t = 0; run.robot.hull = 99; run.step({ harvest: true }); } return b.def.plates - b.plates; };
  ok(cut(false) === 0 && cut(true) === 1, 'organs can only be cut with the bone saw');
}
{ // the alarm: only floor 3, when its boss dies
  const kill = level => { const run = new E({ seed: 4, level, locks: true }); while (run.boss.plates) run.cutPlate(); run.finishBoss(); return run.alarm; };
  ok(!kill(1) && !kill(2) && kill(3), 'killing the floor 3 boss sets off the alarm');
}
{ // a battery cell recharges, never over the maximum
  const run = new E({ seed: 6, cells: true }); run.robot.battery = 20; run.complete({ type: 'cell', ref: run.cells[0] }); const a = run.robot.battery; run.robot.battery = run.S.battery - 1; run.complete({ type: 'cell', ref: run.cells[1] });
  ok(a === 20 + X.cells.charge && run.robot.battery === run.S.battery, 'battery cells add charge up to the maximum');
}
{ // the drone bay and the gates
  B.Save.reset(); const d = B.Save.data;
  ok(L.drone().tier === 1 && !L.drone().saw && !L.levelWhy(X.levels[1]) && !!L.levelWhy(X.levels[2]), 'a new game has the Mk I drone, no saw and only level 1');
  ok(!L.buySaw() && !L.buyDrone(), 'nothing can be built without money and scrap'); d.money = 5000; d.scrap = 100;
  ok(L.buySaw() && d.scrap === 100 - X.saw.cost.scrap && d.money === 5000 - X.saw.cost.money, 'the saw costs money and scrap'); ok(!L.buyDrone(), 'Mk II also needs the level 1 keycard');
  d.expedition = { cleared: { 1: true } }; ok(!!L.levelWhy(X.levels[2]), 'the keycard alone does not open level 2'); ok(L.buyDrone() && L.drone().tier === 2 && !L.levelWhy(X.levels[2]), 'keycard and Mk II open level 2');
  const run = new E({ seed: 9, level: 1 }); while (run.boss.plates) run.cutPlate(); run.finishBoss(); run.status = 'success'; d.wins = 1; const m0 = d.money; E.settle(d, run);
  ok(!L.bossHome(1), 'a slain boss is gone'); d.wins = 2; ok(L.bossHome(1) && d.money === m0, 'it returns after another Pit win');
  const again = new E({ seed: 10, level: 1 }); while (again.boss.plates) again.cutPlate(); again.finishBoss(); again.status = 'success'; const first = Object.assign({}, again.trophy), r2 = E.settle(d, again);
  ok(Object.keys(first).every(k => r2.trophy[k] < first[k] || first[k] === 1), 'a repeat kill pays less');
  const old = { expedition: { cleared: { 1: true, 2: true } } }; B.Save.data = old; ok(L.drone().tier === 3 && L.drone().saw, 'an older save keeps the floors it had opened');
}
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
