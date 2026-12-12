// The order board (exploration tasks for money): node tools/bounty_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
window.BTK = window.BTK || {}; window.BTK.Render = {}; window.BTK.Input = { label: x => x };
['data/contracts.js', 'data/expedition.js', 'src/expedition.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js'].forEach(f => require('../' + f));
const B = window.BTK, L = B.Lab, E = B.Expedition; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const login = () => { B.Save.save(); B.Save.load(); return L.contractList().map(c => c.id); };

B.Save.reset(); let d = B.Save.data; let list = L.contractList();
ok(list.length === 5 && list[0].id === 'protein' && list.every(c => c.minStage === 1 && c.bonus <= 110), 'a new specimen is offered five cheap orders (' + list.map(c => c.id) + ')');
// accept, fill, claim: it stays on the board as done and cannot be taken again
ok(L.accept('protein') && !L.accept('salvage'), 'one order at a time'); d.claim.push('protein'); d.contract = null;
ok(L.contractState(list[0]) === 'ready' && L.claim('protein') === 50 && d.money === 50, 'the filled order pays once');
ok(L.contractList().some(c => c.id === 'protein') && L.contractState(list[0]) === 'done', 'it stays on the board marked done');
ok(!L.accept('protein') && L.claim('protein') === 0, 'a done order cannot be taken or paid again');
// logging back in replaces it
let ids = login(); d = B.Save.data; ok(!ids.includes('protein') && ids.length === 5 && d.money === 50, 'after logging back in it is gone and another took its place (' + ids + ')');
// an active and an unclaimed order survive a login
L.accept(ids[0]); d.claim.push(ids[1]); let ids2 = login(); d = B.Save.data;
ok(ids2.includes(ids[0]) && d.contract === ids[0] && ids2.includes(ids[1]) && L.contractState(L.contractList().find(c => c.id === ids[1])) === 'ready', 'the order in progress and the unclaimed pay survive a login');
// progress changes what is offered at the next login, and pay grows with it
const offer = (stage, o) => { B.Save.reset(); const s = B.Save.data; s.stage = stage; s.drone = Object.assign({ tier: 1, saw: false }, o.drone); s.expedition = { cleared: o.cleared || {} }; return L.contractList(); };
const s3 = offer(3, { drone: { tier: 2, saw: true }, cleared: { 1: 1 } }); ok(s3.length === 5 && s3.every(c => c.minStage === 3 && c.bonus <= 160), 'Stage III orders, none above $160 before the third evolution (' + s3.map(c => c.id) + ')');
const gated = B.CONTRACTS.filter(c => c.level > 1); B.Save.reset(); B.Save.data.stage = 4; ok(gated.every(c => !L.canOffer(c)), 'no order asks for a sector the drone cannot reach');
B.Save.data.drone = { tier: 3, saw: true }; B.Save.data.expedition = { cleared: { 1: 1, 2: 1 } }; ok(gated.every(c => L.canOffer(c)), 'and they open once it can');
ok(B.CONTRACTS.every(c => c.minStage >= 4 || c.bonus <= 160) && Math.max(...B.CONTRACTS.map(c => c.bonus)) <= 260, 'no order pays more than $260');
for (const st of [1, 2, 3, 4, 5, 6]) { const n = offer(st, {}).length; ok(n === 5, 'Stage ' + st + ' with a starting drone still has a full board (' + n + ')'); }
B.Save.reset(); L.contractList(); B.Save.data.stage = 3; const up = login(); ok(up.every(id => B.CONTRACTS.find(c => c.id === id).minStage === 3), 'evolving and logging back in clears the outgrown orders (' + up + ')');
// judging
const run = o => Object.assign({ cargo: {}, trophy: {}, floor: 1, bossDown: false, world: { level: 1 }, chain: null, stat: { hits: 0, frames: 60 * 100, culled: 0, bossFrames: 0 } }, o), J = (id, o) => E.judge(B.CONTRACTS.find(c => c.id === id), run(o));
ok(J('protein', { cargo: { biomass: 2 }, chain: { secured: { biomass: 4 } } }) && !J('protein', { cargo: { biomass: 5 } }), 'cargo counts what the lift sent up too');
ok(J('cull', { stat: { culled: 2 } }) && !J('cull', { cargo: { biomass: 9 }, stat: { culled: 0 } }), 'live samples only count creatures');
ok(J('swift', { cargo: { biomass: 6 }, stat: { frames: 7000 } }) && !J('swift', { cargo: { biomass: 6 }, stat: { frames: 7300 } }), 'the timed haul has a clock');
ok(J('deeper', { floor: 2, cargo: { biomass: 8 } }) && !J('deeper', { floor: 1, cargo: { biomass: 8 } }), 'the deep survey needs the depth');
ok(J('frostclock', { bossDown: true, stat: { bossFrames: 2900 } }) && !J('frostclock', { bossDown: true, stat: { bossFrames: 3100 } }) && !J('frostclock', { bossDown: true, world: { level: 2 }, stat: { bossFrames: 100 } }) && !J('frostclock', { stat: {} }), 'a boss trial needs that boss, dead, in time');
ok(J('quiet', { cargo: { biomass: 4 } }) && !J('quiet', { cargo: { biomass: 4 }, stat: { hits: 1 } }), 'the silent run needs an unhurt drone');
// a real run carries the counters
const g = new E({ seed: 5, level: 1, robot: { hull: 100, battery: 100, cargo: 10 } }); g.step({}); g.step({}); ok(g.stat.frames === 2 && g.stat.culled === 0, 'a run counts its own time');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
