// Adaptive evolution (headless): node tools/adaptive_test.js -- the lineage is resolved from PURCHASED attribute levels only; evolution needs per-stage genetic investment.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.K = B.K || {}; B.sound = () => {};
['data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/ui.js', 'src/lineage.js'].forEach(f => require('../' + f));
const Ln = B.Lineage, L = B.Lab, C = B.LAB; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const RICH = () => ({ biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 });
function stage2() { B.Save.reset(); const d = B.Save.data; d.stage = 2; d.beaten = ['leech']; d.money = 99999; d.inv = RICH(); L.lab().growth = 500; L.lab().level = 1; return d; }
const set = lv => { const a = L.lab().adapt; Object.keys(lv).forEach(k => { a[k] = lv[k]; }); };
const pick = lv => { stage2(); set(lv); return Ln.resolve(); };

ok(pick({ carapace: 3, regen: 3, tendril: 1 }) === 'juggernaut' && pick({ carapace: 3 }) === 'juggernaut' && pick({ regen: 2, carapace: 2, muscle: 1 }) === 'juggernaut', 'armor / vitality focused investments produce the Juggernaut');
ok(pick({ muscle: 3, metab: 3 }) === 'devourer' && pick({ muscle: 2, metab: 1 }) === 'devourer', 'strength / metabolism investments produce the Devourer');
ok(pick({ muscle: 1, metab: 1, carapace: 1, regen: 1, reflex: 1, tendril: 1 }) === 'devourer' && pick({ muscle: 3, metab: 3, carapace: 3, regen: 3, reflex: 3, tendril: 3 }) === 'devourer', 'balanced investments favour the Devourer');
ok(pick({ reflex: 3, tendril: 2 }) === 'nightmare' && pick({ reflex: 2 }) === 'nightmare' && pick({ reflex: 3, muscle: 1 }) === 'nightmare', 'agility focused investments produce the Nightmare');
ok(pick({}) === 'devourer', 'no investment at all resolves to the Devourer (documented default)');
{ const a = []; for (let i = 0; i < 5; i++) a.push(pick({ reflex: 2, carapace: 2 })); ok(new Set(a).size === 1, 'identical investments always give the same result (' + a[0] + ')'); }
{ const sc = Ln.scores; Ln.scores = () => ({ devourer: 0.5, juggernaut: 0.5, nightmare: 0.5 }); const a = Ln.resolve(); Ln.scores = () => ({ devourer: 0.3, juggernaut: 0.5, nightmare: 0.505 }); const b = Ln.resolve(); Ln.scores = () => ({ devourer: 0.3, juggernaut: 0.4, nightmare: 0.5 }); const c = Ln.resolve(); Ln.scores = sc; ok(a === 'devourer' && b === 'juggernaut' && c === 'nightmare', 'documented tie rule: scores within the tolerance go in the order Devourer, Juggernaut, Nightmare'); }
// normalisation: the share of each attribute's own cap decides, not raw values
{ stage2(); set({ reflex: 3 }); const f = Ln.invested(); ok(f.reflex === 1 && f.carapace === 0 && Math.max(...Object.values(f)) <= 1, 'investments are normalised to 0..1 by each attribute\'s level cap'); }
// temporary effects and everything that is not a purchase never matter
{ stage2(); set({ carapace: 3, regen: 3 }); const base = Ln.resolve(); L.lab().growth = 9999; L.lab().prog = { reflex: 999, muscle: 999 }; L.lab().gene = { fights: 50, evade: 99, aerial: 99, punish: 99, feed: 99 }; B.Lineage.record({ evade: 99, aerial: 99 }); L.lab().hp = 0.2; B.Save.data.money = 1; B.Save.data.inv = {}; B.Save.data.wins = 99;
  ok(Ln.resolve() === base && base === 'juggernaut', 'growth, telemetry progress, combat records, health and money do not influence the lineage'); }
// resources: purchases deduct exactly, count as development for the current stage, and are capped
{ const d = stage2(); L.lab().level = 2; const a = C.adapt.find(x => x.id === 'carapace'), m0 = d.money, b0 = d.inv.bone, c = a.cost[0];
  ok(L.buyAdapt('carapace') && d.money === m0 - c.money && d.inv.bone === b0 - c.mats.bone && L.lvl('carapace') === 1 && L.stageInvest(2) === 1 && L.totalInvest() === 1, 'a purchase deducts exactly its price and adds one point of development to this stage');
  ok(L.bred(B.STAGES[2]).stats.armor > (B.STAGES[2].stats.armor || 0), 'and its benefit applies immediately');
  ok(L.buyAdapt('carapace') && L.lvl('carapace') === 2, 'level 2 is available with the upgraded laboratory'); const m1 = d.money; ok(!L.buyAdapt('carapace') && d.money === m1 && L.lvl('carapace') === 2, 'level 3 needs laboratory level 3: refused without charging');
  L.lab().level = 3; ok(L.buyAdapt('carapace') && !L.buyAdapt('carapace') && L.lvl('carapace') === 3, 'three levels maximum');
  d.money = 0; ok(!L.buyAdapt('regen') && L.lvl('regen') === 0 && L.stageInvest(2) === 3, 'an unaffordable purchase changes nothing');
  ok(Math.abs(C.adapt.find(x => x.id === 'carapace').cost[2].money - 270) < 1 && a.cost[1].money > a.cost[0].money && a.cost[2].money > a.cost[1].money, 'costs rise level by level');
  const e = C.adapt.find(x => x.id === 'tendril'); d.stage = 3; d.money = 9999; L.lab().level = 3; const bred = L.bred(B.STAGES[3]); L.buyAdapt('tendril'); const bred2 = L.bred(B.STAGES[3]); ok(bred2.stats.stamina > bred.stats.stamina && e.name === 'ENDURANCE', 'endurance raises the stamina pool immediately'); }
// evolution requirements
{ const d = stage2(); L.lab().invest = {}; ok(d.beaten.includes('leech') && !L.evoStatus().ok && L.evoStatus().items.filter(i => !i.ok).map(i => i.label).join() === 'GENETIC DEVELOPMENT', 'championship victory, growth and materials alone cannot trigger evolution'); 
  L.lab().invest = { 2: 1 }; ok(!L.evoStatus().ok, 'insufficient genetic investment prevents evolution'); L.lab().invest = { 1: 9 }; ok(!L.evoStatus().ok, 'points bought in an earlier stage never satisfy a later stage');
  L.lab().invest = { 2: 2 }; ok(L.evoStatus().ok, 'enough points in the current stage (plus the existing requirements) allow it');
  d.stage = 3; d.beaten = ['leech', 'spitter', 'butcher']; L.lab().invest = { 3: 3 }; L.lab().level = 1; const s = L.evoStatus(); ok(!s.ok && s.items.filter(i => !i.ok).map(i => i.label).join().indexOf('LAB SUPPORTS') === 0, 'insufficient containment capacity prevents evolution even with every upgrade bought');
  L.lab().level = 2; ok(L.evoStatus().ok, 'with the upgraded laboratory it is allowed');
  L.lab().invest = { 3: 3 }; const total0 = L.totalInvest(); const g0 = L.lab().growth, m0 = d.money; L.evolve(); ok(d.money === m0 && L.totalInvest() === total0, 'the genetic points are not charged a second time by the evolution'); }
// the transaction: automatic and permanent
{ const d = stage2(); L.lab().invest = { 2: 2 }; set({ reflex: 3, tendril: 0, muscle: 1 }); const want = Ln.resolve(); ok(Ln.pending() && Ln.readyList().length === 3, 'a Stage II specimen is waiting for its lineage to be determined');
  ok(Ln.confirm(want) && d.lineage === want && d.mutation && d.mutation.first, 'the procedure resolves the lineage with no player choice'); Ln.finish(); ok(d.stage === 3 && d.lineage === 'nightmare' && B.STAGES[3].id === 'nm3', 'Stage III is the resolved lineage');
  set({ carapace: 3, regen: 3 }); ok(!Ln.pending() && !Ln.confirm('juggernaut') && d.lineage === 'nightmare' && Ln.current() === 'nightmare', 'once established the lineage cannot change, however it is invested afterwards');
  d.stage = 4; L.lab().level = 3; B.Save.save(); B.Save.load(); ok(B.Save.data.lineage === 'nightmare' && B.STAGES[4].id === 'nm4', 'save and reload keep the lineage and the later stages follow it');
  const ad = JSON.stringify(L.lab().adapt), iv = JSON.stringify(L.lab().invest); B.Save.save(); B.Save.load(); ok(JSON.stringify(L.lab().adapt) === ad && JSON.stringify(L.lab().invest) === iv, 'save and reload preserve every investment'); }
// migration: old saves keep their levels and lineage
{ localStorage.setItem('btk.save.v1', JSON.stringify({ stage: 2, beaten: ['leech'], lab: { level: 2, adapt: { muscle: 2, reflex: 1 }, prog: {} } })); B.Save.load(); ok(L.lvl('muscle') === 2 && L.lvl('reflex') === 1 && L.stageInvest(2) === 3 && !B.Save.data.lineage, 'an uncommitted old save keeps its upgrades, credited to its current stage once');
  localStorage.setItem('btk.save.v1', JSON.stringify({ stage: 4, lineage: 'juggernaut', beaten: ['leech', 'butcher'], lab: { level: 2, adapt: { muscle: 2 }, prog: {} } })); B.Save.load(); ok(B.Save.data.lineage === 'juggernaut' && Ln.current() === 'juggernaut', 'an established lineage is never recalculated'); }
// nothing about the future is shown
{ const ui = fs.readFileSync('src/labui.js', 'utf8') + fs.readFileSync('src/lineage.js', 'utf8'); ok(!/CHOOSE ITS NATURE|drawCard|manual lineage|divergence screen/i.test(ui), 'no lineage selection or preview screens remain in the code');
  stage2(); set({ carapace: 3, regen: 3, reflex: 1 }); const obs = Ln.observations(); ok(obs.length > 0 && obs.every(t => !/juggernaut|devourer|nightmare|lineage|stage/i.test(t)), 'the laboratory observations never name a lineage or form: ' + obs.join(' | '));
  ok(!/Ln\.form\(\s*[3-6]/.test(fs.readFileSync('src/labui.js', 'utf8')), 'the lab UI never draws a future form'); }
// regression: a trailing // comment once swallowed the Stage I->II branch of beginEvolution, so the EVOLVE button did nothing
{ const src = require('fs').readFileSync(__dirname + '/../src/main.js', 'utf8'), i = src.indexOf('beginEvolution() {'), body = src.slice(i, src.indexOf('finishEvolve()', i)), live = body.split('\n').map(l => l.replace(/\s\/\/.*$/, '')).join('\n');
  ok(/if \(!L\.evolve\(\)\) return;/.test(live) && /this\.state = 'evolve'/.test(live), 'beginEvolution: the plain (non-lineage) evolution path is live code, not inside a comment'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
