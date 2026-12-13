/* Storage limits and feeding: nothing can be hoarded, and every purchase still fits. node tools/economy_test.js */
global.window = global; global.localStorage = { s: {}, getItem() { return null; }, setItem() {} };
window.BTK = { FORM_ABILITIES: {}, STAGES: [null, {}, {}, {}, {}, {}, {}], save: 1 };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lab.js', 'src/enemy.js', 'src/lab.js'].forEach(f => require('../' + f));
const B = window.BTK, C = B.LAB, L = B.Lab; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
const fits = (mats, level, what) => Object.keys(mats).forEach(m => ok(mats[m] <= C.storage[level][m], what + ' needs ' + mats[m] + ' ' + m + ' but lab ' + level + ' stores ' + C.storage[level][m]));
const labFor = st => C.levels.findIndex(l => l && l.maxStage >= st);
for (let l = 1; l < 3; l++) fits(C.levels[l + 1].cost.mats, l, 'laboratory ' + (l + 1));
[null, 'juggernaut', 'devourer', 'nightmare'].forEach(lin => { for (let st = 1; st <= 5; st++) { const req = Object.assign({}, C.evolve[st], lin && C.evolveBy[lin] && C.evolveBy[lin][st]); fits(req.mats, labFor(st + 1), 'evolution ' + st + ' ' + lin); } });
C.adapt.forEach(a => a.cost.forEach((c, i) => fits(c.mats, C.levels.findIndex(l => l && l.adaptMax >= i + 1), a.name + ' level ' + (i + 1))));
const d = { stage: 1, money: 0, inv: { biomass: 100, muscle: 100, bone: 100 }, lab: { level: 1, growth: 0, adapt: {} } }; B.Save = { data: d, save() {} };
const sold = L.stash(); ok(sold.units > 0 && d.money === sold.money && d.inv.bone === C.storage[1].bone, 'the excess is sold');
let n = 0; while (L.feed('muscle') > 0 && n++ < 200); ok(d.lab.growth >= C.evolve[1].growth && d.lab.growth < C.evolve[1].growth + 4, 'feeding stops at what the next evolution asks (' + d.lab.growth + ')');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
