// Gene splice rules (headless): perfect refunds, miss leaves the gene unstable until fixed, unstable blocks the next purchase.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js');
const B = window.BTK, L = B.Lab; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
B.Save.reset(); const d = B.Save.data; d.stage = 2; L.lab().level = 2; d.money = 1000; d.inv = { biomass: 40, muscle: 10, bone: 10, neural: 6, rare: 2 };
const m0 = d.money, c0 = B.LAB.adapt.find(a => a.id === 'muscle').cost[0], r = L.spliceCommit('muscle', 'perfect');
ok(r && L.lvl('muscle') === 1 && r.back === Math.floor(c0.money * B.LAB.splice.refund) && d.money === m0 - c0.money + r.back, 'perfect installs and refunds part of the money');
const f1 = L.fx('muscle'); const r2 = L.spliceCommit('muscle', 'miss');
ok(r2 && L.lvl('muscle') === 2 && L.unstable('muscle'), 'a miss installs the level but leaves it unstable');
ok(Math.abs(L.fx('muscle') - B.LAB.adapt.find(a => a.id === 'muscle').val[1] * B.LAB.splice.unstableMul) < 1e-9, 'unstable cuts the effect');
ok(!L.buyAdapt('muscle') && L.spliceCommit('muscle', 'good') === null, 'an unstable gene cannot be upgraded further until fixed');
const mm = d.money, fc = L.stabilizeCost('muscle').money; ok(L.stabilize('muscle') && !L.unstable('muscle') && d.money === mm - fc, 'fixing costs money and restores the effect');
d.money = 0; L.lab().unstable = { muscle: 1 }; ok(!L.stabilize('muscle'), 'cannot fix without money');
B.Save.reset(); ok(!L.unstable('muscle'), 'fresh saves have no unstable genes');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
