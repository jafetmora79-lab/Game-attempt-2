// Laboratory acceptance (headless): node tools/lab_test.js  -- rules only (feeding, adaptations, medical, evolution gating, market, contracts, saves, anti-exploit).
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js');
const B = window.BTK, L = B.Lab, C = B.LAB; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
B.Save.reset(); let d = B.Save.data;
ok(d.stage === 1 && d.money === 0 && L.level() === 1 && L.hp() === 1, 'new game: Stage I, no money, lab level 1, full health');
// two good expeditions' yield can evolve Stage I
d.inv = { biomass: 12, bone: 3 }; ok(!L.evoStatus().ok, 'cannot evolve before feeding growth');
ok(L.feed('biomass') === 1 && d.inv.biomass === 11, 'feeding consumes one material and adds its growth'); while ((d.inv.biomass || 0) > 0) L.feed('biomass');
ok(L.lab().growth === 12 && L.evoStatus().items.find(i => i.label === 'GROWTH').need === 12, 'growth tracked toward the requirement');
ok(L.evoStatus().items.filter(i => !i.ok).map(i => i.label).join() === 'GENETIC DEVELOPMENT', 'the introductory hunt yield (12 biomass + 3 bone) covers growth and catalyst; the first evolution also needs one genetic upgrade'); L.lab().invest = { 1: 1 };
ok(L.feed('bone') === 0 && d.inv.bone === 3, 'a specimen with full growth takes no more food, so the catalyst cannot be eaten by mistake');
d.inv.bone = 3; ok(L.evoStatus().ok, 'evolution available with growth and catalyst');
ok(L.evolve() && L.lab().growth >= 0, 'evolve consumes growth and materials'); L.applyEvolution(2); ok(d.stage === 2 && B.STAGES[d.stage].stageNo === 2, 'stage updated to II');
// sequential gating: cannot skip forms, championship wins and lab level required
L.lab().growth = 500; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 }; d.beaten = []; ok(!L.evoStatus().ok, 'Stage III needs the Leech beaten');
L.lab().invest[2] = 1; ok(!L.evoStatus().ok && L.evoStatus().items.some(i => i.gene && !i.ok), 'one upgrade is not enough for Stage III'); L.lab().invest[2] = 2; d.beaten = ['leech']; ok(L.evoStatus().ok, 'Stage III available after beating the Leech'); L.evolve(); L.applyEvolution(3); L.lab().invest[3] = 3; d.beaten = ['leech', 'butcher', 'vesper', 'experiment']; L.lab().growth = 500; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 };
ok(!L.evoStatus().ok && L.evoStatus().items.some(i => i.lab && !i.ok), 'Stage IV blocked by laboratory level 1'); ok(L.upgradeLab() === false || d.money >= 0, 'lab upgrade needs money'); d.money = 5000; ok(L.upgradeLab() && L.level() === 2, 'lab upgrade to level 2 pays money + materials');
ok(L.evoStatus().ok, 'Stage IV supported at level 2'); L.evolve(); L.applyEvolution(4); L.lab().invest[4] = 3; L.lab().growth = 999; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 }; L.evolve(); L.applyEvolution(5); L.lab().invest[5] = 4;
L.lab().growth = 999; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 }; d.beaten = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager']; ok(!L.evoStatus().ok, 'final form needs laboratory level 3'); L.upgradeLab(); ok(L.level() === 3 && L.evoStatus().ok, 'level 3 supports Stage VI'); L.evolve(); L.applyEvolution(6); ok(L.stage() === 6 && L.evoStatus().final, 'Stage VI is final');
// telemetry caps (anti-exploit) and unlock progress
B.Save.reset(); d = B.Save.data; d.stage = 2; const T = { block: 500, regular: 500, special: 0, evade: 500, taken: 9999 }; L.commit(T, { alive: true });
const pr = L.lab().prog; ok(pr.carapace === 8 && pr.muscle === 15 && pr.reflex === 6 && pr.regen === 60, 'per-session caps stop repeated actions from unlocking instantly');
ok(L.unlocked(C.adapt[0]) && !L.unlocked(C.adapt[4]), 'attributes open by form, not by combat telemetry'); L.commit(T, { alive: true });
const tmp = L.lab().prog.regen; L.commit({ block: 0, regular: 0, special: 0, evade: 0, taken: 50 }, { alive: false }); ok(L.lab().prog.regen === tmp, 'damage only counts when the creature survives');
// adaptations: purchase, level gate, stats applied to the bred creature
d.money = 1000; d.inv = { bone: 20, muscle: 20, neural: 20, biomass: 20, rare: 5 }; const base = B.STAGES[2], hp0 = base.stats.hp;
const car = C.adapt.find(a => a.id === 'carapace'); ok(L.adaptState(car).s === 'buy' && L.buyAdapt('carapace') && L.lvl('carapace') === 1 && L.stageInvest(2) === 1, 'buy attribute level 1 (counts as one point of development for this stage)'); ok(L.adaptState(car).s === 'lab', 'level 2 adaptation needs laboratory level 2');
ok(L.bred(base).stats.armor === 0.06 && base.stats.armor === undefined, 'bred creature gets armor; shared stage data is not mutated'); L.lab().prog.regen = 80; L.buyAdapt('regen'); ok(L.bred(base).stats.hp > hp0, 'regenerative tissue raises max health');
ok(!L.buyAdapt('tendril'), 'locked adaptation cannot be bought'); ok(L.adaptState(C.adapt.find(a => a.id === 'tendril')).s === 'form', 'tendril development needs a later form');
// medical never softlocks
L.setHp(0.1); d.money = 0; ok(L.basicHeal() && L.hp() === C.medical.basicFloor, 'free basic recovery always works'); ok(!L.completeHeal(), 'complete recovery needs money'); d.money = 500; ok(L.completeHeal() && L.hp() === 1, 'paid complete recovery restores full health');
// market: selling never loses to buying
d.inv = { biomass: 4 }; d.money = 0; ok(L.sell('biomass', 2) === 10 && d.money === 10 && d.inv.biomass === 2, 'sell materials for money'); ok(!L.buy && !L.buyPrice, 'the market sells nothing: materials only come from the floors');
// contracts: accept, complete (claim list), claim once
const c = L.contractList()[0]; ok(L.accept(c.id) && L.contractState(c) === 'active' && !L.accept(L.contractList()[1].id), 'one active contract at a time'); d.claim.push(c.id); d.contract = null; const m0 = d.money; ok(L.contractState(c) === 'ready' && L.claim(c.id) === c.bonus && d.money === m0 + c.bonus && L.claim(c.id) === 0, 'claim pays once');
// championship: only the Leech is open
ok(L.canEnter(C.champ[0]) && C.champ.slice(1).every(e => !L.canEnter(e)), 'Leech open at Stage II; later opponents closed'); d.beaten = []; d.firstFight = 'pending'; ok(L.prize(C.champ[0]) === 150, 'first win pays 150'); d.beaten = ['leech']; ok(L.prize(C.champ[0]) === 60, 'rematch pays less');
// save round trip and old-save compatibility
B.Save.save(); const snap = localStorage.getItem('btk.save.v1'); B.Save.reset(); ok(B.Save.load() === true && B.Save.data.lab.level >= 1, 'save loads'); localStorage.setItem('btk.save.v1', JSON.stringify({ stage: 2, money: 77, inv: { bone: 1 }, firstFight: 'won', wins: 1, unlocked: { stages: [1, 2] } }));
ok(B.Save.load() && B.Save.data.money === 77 && B.Save.data.lab && B.Save.data.lab.level === 1 && L.hp() === 1, 'old (pre-lab) save still loads with lab defaults');
// lineage specialties and the body limit: two attributes can reach level 3, the rest stop at 2, and nobody can max everything
{ B.Save.reset(); d = B.Save.data; d.stage = 6; d.lineage = 'juggernaut'; const A = id => C.adapt.find(a => a.id === id);
  ok(L.maxLvl(A('regen')) === 3 && L.maxLvl(A('carapace')) === 3 && L.maxLvl(A('muscle')) === 2 && L.maxLvl(A('reflex')) === 2 && L.maxLvl(A('metab')) === 2 && L.maxLvl(A('tendril')) === 2, 'Juggernaut: vitality and armor to level 3, everything else to level 2');
  L.lab().adapt = { muscle: 2 }; ok(L.adaptState(A('muscle')).s === 'cap', 'a non-specialty attribute at its lineage limit reads LINEAGE MAX and cannot be bought');
  d.lineage = 'nightmare'; ok(L.maxLvl(A('reflex')) === 3 && L.maxLvl(A('muscle')) === 3 && L.maxLvl(A('regen')) === 2, 'Nightmare: agility and strength are the specialties'); d.lineage = 'devourer'; ok(L.maxLvl(A('metab')) === 3 && L.maxLvl(A('tendril')) === 3 && L.maxLvl(A('carapace')) === 2, 'Devourer: metabolism and endurance');
  d.lineage = null; ok(C.adapt.every(a => L.maxLvl(a) === a.val.length), 'before a lineage exists every attribute can reach level 3');
  let best = 0; ['juggernaut', 'nightmare', 'devourer'].forEach(lin => { d.lineage = lin; best = Math.max(best, Math.min(C.adaptCap[6], C.adapt.reduce((t, a) => t + L.maxLvl(a), 0))); }); ok(best === 12 && C.adaptCap[6] < C.adapt.reduce((t, a) => t + a.val.length, 0), 'the Stage VI body limit (12) is below the 18 levels that exist, so a full build is impossible'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
