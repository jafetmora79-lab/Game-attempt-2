// Phase 4 campaign foundation (headless): node tools/campaign_test.js  -- unique-opponent progression, migration, deadlock guards, chamber and sector frameworks.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js'); require('../data/feeding_atlas.js'); require('../data/feeding_level.js'); require('../data/sectors.js');
const B = window.BTK, L = B.Lab, C = B.LAB; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const rich = () => { const d = B.Save.data; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 }; L.lab().growth = 999; d.money = 99999; return d; };
// ---- 1 unique opponents
B.Save.reset(); let d = rich(); L.applyEvolution(2);
ok(C.champ.map(e => e.id).join() === 'leech,spitter,butcher,vesper,bastion,ravager,myceliarch,sovereign', 'ladder order: the eight fights');
ok(C.champ.every(e => e.available && e.creature) && B.LAB.future.length === 0, 'all eight fights are built');
ok(C.champ.slice(1).every(e => !L.canEnter(e)), 'later opponents cannot be skipped to');
ok(!L.evoStatus().ok && L.evoStatus().items.some(i => i.beat === 'leech' && !i.ok), 'Stage II -> III needs the Leech beaten');
let r = L.recordWin(C.champ[0]); ok(r.first && r.prize === 150 && d.beaten.join() === 'leech' && d.firstFight === 'won', 'first Leech win: milestone and full prize');
const m = d.money; r = L.recordWin(C.champ[0]); ok(!r.first && r.prize === 60 && d.money === m + 60 && d.beaten.length === 1 && d.wins === 2, 'rematch pays less, counts as a win record only');
for (let i = 0; i < 20; i++) L.recordWin(C.champ[0]); ok(d.beaten.length === 1, 'twenty more Leech rematches add no milestones');
L.lab().invest = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9 }; ok(L.evoStatus().ok, 'Stage III available after the Leech'); L.evolve(); L.applyEvolution(3); rich(); d.lab.level = 3;
const BU = C.champ.find(e => e.id === 'butcher'), SP = C.champ.find(e => e.id === 'spitter'), VE = C.champ.find(e => e.id === 'vesper');
const ev = L.evoStatus(); const bt = ev.items.find(i => i.beat === 'butcher');
ok(!ev.ok && bt && !bt.unavailable && !bt.ok, 'Stage III -> IV needs the Butcher (built, not yet beaten) even with every resource');
ok(L.canEnter(SP) && !L.canEnter(BU) && /Defeat/.test(L.why(BU)), 'the Spitter (fight 02) opens at Stage III; the Butcher (fight 03) waits for it');
L.recordWin(SP); ok(L.canEnter(BU) && !L.evoStatus().ok, 'beating the Spitter opens the Butcher but does not evolve you');
L.recordWin(BU); ok(d.beaten.join() === 'leech,spitter,butcher' && L.evoStatus().ok, 'beating the Butcher unlocks Stage IV (lab level 3, all materials)');
L.recordWin(BU); ok(d.beaten.length === 3, 'Butcher rematch adds no milestone');
{ const m2 = d.money; L.recordWin(BU); ok(d.money === m2 + 90, 'Butcher rematch pays 90'); }
ok(/Needs Stage|Defeat/.test(L.why(VE)) && !L.canEnter(VE), 'Vesper stays closed below Stage IV');
// ---- 2 ladder cannot be skipped (simulated future content)
const fut = C.champ.map(e => e.available); C.champ.forEach(e => { e.available = true; });
d.stage = 4; d.beaten = ['leech', 'spitter']; ok(!L.canEnter(VE) && /Defeat/.test(L.why(VE)), 'Vesper stays closed until the Butcher is beaten');
d.stage = 3; d.beaten = ['leech', 'spitter']; ok(L.canEnter(BU), 'Butcher opens at Stage III after the Spitter'); d.beaten = ['leech', 'butcher']; ok(L.canEnter(BU) && L.canEnter(SP), 'a save that already beat the Butcher keeps its access');
d.beaten = ['leech', 'spitter', 'butcher']; L.lab().invest = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9 }; L.applyEvolution(3); ok(L.evoStatus().ok, 'with the Butcher built and beaten, Stage IV is available at lab level 3');
C.champ.forEach((e, i) => { e.available = fut[i]; });
// ---- 3 migration
const old = o => { localStorage.setItem('btk.save.v1', JSON.stringify(o)); B.Save.load(); return B.Save.data; };
ok(old({ stage: 1, firstFight: 'pending', unlocked: { stages: [1] } }).beaten.length === 0, 'migration: fresh Stage I save has no opponents beaten');
ok(old({ stage: 2, firstFight: 'won', wins: 5 }).beaten.join() === 'leech', 'migration: Leech beaten stays beaten; five old wins do not unlock more');
ok(old({ stage: 2, firstFight: 'pending', wins: 0 }).beaten.length === 0, 'migration: Stage II without a win must still face the Leech');
ok(old({ stage: 4, firstFight: 'won', wins: 9 }).beaten.join() === 'leech,spitter,butcher', 'migration: a save already at Stage IV is credited the opponents below it only');
ok(old({ stage: 3, beaten: ['leech'], wins: 1 }).beaten.join() === 'leech', 'new-format saves are left alone');
// ---- 4 no deadlock inside built content
B.Save.reset(); d = B.Save.data; const items = []; let stage = 1;
while (C.evolve[stage]) { const q = C.evolve[stage]; if (q.beat && !C.champ.find(e => e.id === q.beat).available) break; stage++; }
ok(stage === 6, 'every requirement up to the final form is reachable (stops at ' + stage + ')');
Object.keys(C.evolveBy).forEach(lin => { [3, 4, 5].forEach(st => { const q = B.Lab.evoReq(st, lin); ok(!!C.evolveBy[lin][st] && q.beat === C.evolve[st].beat && q.invest === C.evolve[st].invest && Object.keys(q.mats).every(x => B.MATERIALS[x] && B.SECTORS.find(z => z.open).resources.includes(x)), lin + ' Stage ' + (st + 1) + ': own growth and materials, same opponent and purchases, every material drops in an open sector'); }); });
ok(B.Lab.evoReq(3, 'juggernaut').mats.bone > B.Lab.evoReq(3, 'devourer').mats.bone && B.Lab.evoReq(3, 'nightmare').mats.neural > B.Lab.evoReq(3, 'devourer').mats.neural, 'the lineages really ask for different things');

Object.keys(C.evolve).forEach(k => { const q = C.evolve[k]; ok(Object.keys(q.mats || {}).every(x => B.MATERIALS[x] && B.SECTORS.find(s => s.open).resources.includes(x)), 'Stage ' + (+k + 1) + ' materials all drop in an open sector'); });
ok(C.levels.every((l, i) => !i || !l.cost || Object.keys(l.cost.mats).every(x => B.SECTORS[0].resources.includes(x))), 'lab upgrade materials all drop in an open sector');
require('../data/expedition.js'); ok(B.CONTRACTS.every(c => c.kind !== 'cargo' || (B.EXPEDITION.levels[c.level || 1].yields || ['biomass', 'muscle', 'bone', 'scrap'].concat((c.level || 1) > 1 ? ['genetic'] : [], (c.level || 1) > 2 ? ['sample'] : [])).includes(c.type)), 'every drone order asks for something its sector yields');
ok(L.contractList().length > 0 && B.Save.data.contract === null, 'a Stage I player always has a contract available');
// ---- 5 chambers
ok([1, 2, 3].every(l => C.chambers[C.levels[l].chamber]), 'each lab level names a chamber module');
const cover = []; [1, 2, 3].forEach(l => { const c = C.chambers[C.levels[l].chamber]; for (let s = c.stages[0]; s <= c.stages[1]; s++) cover.push(s); });
ok(cover.join() === '1,2,3,4,5,6', 'chambers cover stages I-VI exactly once');
ok([1, 2, 3].every(l => C.chambers[C.levels[l].chamber].stages[1] === C.levels[l].maxStage), 'chamber stage range matches what the lab level supports (3 / 5 / 6)');
let fit = true; [1, 2, 3].forEach(l => { const c = C.chambers[C.levels[l].chamber]; for (let s = c.stages[0]; s <= c.stages[1]; s++) { const k = C.stageInk[s]; if (!k) continue; if (k[0] + C.clearance > c.interior.w || k[1] + C.clearance > c.interior.h) { fit = false; console.log('     stage', s, k, 'in', c.name, c.interior); } } });
ok(fit, 'every measured form fits its chamber with clearance, unscaled');
ok(L.chamber(1).id === 'tank1' && L.chamber(3).id === 'tank3', 'L.chamber(level) resolves the module');
// ---- 6 sectors
ok(B.SECTORS.length === 4 && B.SECTORS.map(s => s.name).join() === 'FEEDING GROUNDS,DRAINAGE WORKS,COLD STORAGE,INFESTATION', 'four sectors registered in order');
ok(B.validateSector(B.feedingLevel).length === 0, 'Feeding Grounds passes the sector schema: ' + B.validateSector(B.feedingLevel).join(';'));
ok(B.sectorLevel('S02') === null && B.SECTORS.slice(1).every(s => !s.open && s.status === 'planned' && s.needs.length), 'planned sectors are closed and list what they still need');
ok(B.validateSector({ id: 'X' }).length > 5, 'schema rejects an incomplete sector module');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
