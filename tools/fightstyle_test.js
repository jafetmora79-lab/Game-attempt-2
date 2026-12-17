// Fight style and lineage metrics (src/fightstyle.js) and the champion-specific defeat coaching (src/coach.js): node tools/fightstyle_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {};
require('../src/lineagecues.js'); require('../src/fightstyle.js'); require('../src/coach.js');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const stat = o => Object.assign({ punishes: 0, specials: 0, jumps: 0, airHit: 0, tired: 0, exhaustT: 0, whiffs: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 }, hits: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 }, blocks: 0, perfectBlocks: 0, evades: 0, guardBreaks: 0, dealt: 10, taken: 0, healed: 0, counters: 0, combo: 0, comboHits: 0 }, o);
const mk = (def, enemy, mine, theirs, hp, winner = 0) => ({ result: { winner }, fightFrames: 1800, fighters: [{ def, hp, stats: { hp: 100 } }, { def: enemy, hp: 100, stats: { hp: 100 } }], stats: [stat(mine), stat(theirs)] });
const jug = B.lineageForms.jug3, nm = B.lineageForms.nm3, dv = B.creatures.stage3, F = B.FightStyle, leech = B.creatures.leechFirst;
ok(F.style(mk(jug, leech, { retals: 2, soaks: 3, retalDmg: 40, taken: 20 }, {}, 80), 0).name === 'THE IMMOVABLE', 'two retaliations: THE IMMOVABLE');
ok(F.style(mk(nm, leech, { combo: 6, pursuitHits: 2, pursuits: 2 }, {}, 80), 0).name === 'RELENTLESS PREDATOR', 'a 6-hit combo: RELENTLESS PREDATOR');
ok(F.style(mk(dv, leech, { healed: 15, feeds: 3, taken: 70 }, {}, 40), 0).name === 'THE SURVIVOR', 'recovery under heavy damage: THE SURVIVOR');
ok(F.style(mk(dv, leech, { healed: 15, feeds: 3, taken: 25 }, {}, 75), 0) === null, 'no survival style when little damage was taken');
ok(F.style(mk(dv, leech, { counters: 4, punishes: 3, taken: 40 }, {}, 60), 0).name === 'COUNTER HUNTER', 'counters and punishes: COUNTER HUNTER');
ok(F.style(mk(dv, leech, { taken: 5 }, {}, 95), 0).name === 'UNTOUCHABLE', 'almost no damage taken: UNTOUCHABLE');
ok(F.style(mk(dv, leech, { taken: 50, hits: { atk: 8, high: 3, low: 0, special: 0, aerial: 0 }, whiffs: { atk: 1, high: 0, low: 0, special: 0, aerial: 0 } }, {}, 50), 0).name === 'CLINICAL EXECUTION', 'accurate attacks: CLINICAL EXECUTION');
ok(F.style(mk(dv, leech, { taken: 90 }, {}, 6), 0).name === 'LAST BREATH', 'won with 6 HP: LAST BREATH');
ok(F.style(mk(dv, leech, { taken: 50 }, {}, 50), 0) === null, 'nothing earned: no distinction');
ok(F.style(mk(dv, leech, { taken: 5 }, {}, 95, 1), 0) === null, 'no style for a defeat');
ok(F.metrics(mk(jug, leech, { soaks: 3, retals: 2, retalDmg: 40.4 }, {}, 80), 0).join('|') === 'HITS ABSORBED 3   RETALIATIONS 2|RETALIATION DAMAGE 40', 'Juggernaut metrics');
ok(F.metrics(mk(nm, leech, { pursuits: 3, pursuitHits: 2, combo: 5 }, {}, 80), 0).join('|') === 'DASH FOLLOW-UPS 2/3   LONGEST COMBO 5', 'Nightmare metrics');
ok(F.metrics(mk(dv, leech, { feeds: 2, healed: 10 }, {}, 80), 0).join('|') === 'HEALTH RECOVERED 10   FEEDING BITES 2', 'Devourer metrics');
ok(F.metrics(mk(jug, leech, {}, {}, 80), 0).length === 0 && F.metrics(mk(B.creatures.stage2, leech, {}, {}, 80), 0).length === 0, 'no metrics when the ability was not used, none for Stage II');
// defeat coaching quotes recorded counters only
const coach = (def, enemy, mine, theirs) => B.Coach.analyze(mk(def, enemy, mine, theirs, 0, 1), 0, {}).map(c => c.text);
ok(coach(jug, leech, { soakMiss: 3, taken: 40 }, { hits: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 } }).some(t => /enough bio for Carapace Guard during 3/.test(t)), 'Juggernaut: names the hits taken with the bio to guard');
ok(coach(nm, leech, { hits: { atk: 0, high: 0, low: 0, special: 3, aerial: 0 }, pursuits: 0 }, {}).some(t => /dash connected 3 times/.test(t)), 'Nightmare: dash without follow-up');
ok(!coach(nm, leech, { hits: { atk: 0, high: 0, low: 0, special: 3, aerial: 0 }, pursuits: 2 }, {}).some(t => /dash connected/.test(t)), 'Nightmare: no claim when it did follow up');
const bt = B.creatures.butcher || { id: 'butcher' };
ok(coach(dv, { id: 'butcher' }, { airHit: 4, jumps: 5 }, {}).some(t => /Butcher caught you during 4 of your jumps/.test(t)), 'Butcher: jumping attacks counted from airHit');
ok(coach(dv, { id: 'butcher' }, {}, {}).every(t => !/Butcher/.test(t)), 'no champion line without evidence');
// Mara's four contextual letters fire only from their own recorded event, once each (the mail system files each id once)
require('../data/messages.js');
for (const [id, flag] of [['maraNarrow', 'narrow'], ['maraSoak', 'retalFirst'], ['maraCombo', 'nmCombo'], ['maraFeed', 'dvFeed']]) { const m = B.MESSAGES.find(x => x.id === id); ok(m && m.from === 'mara' && !m.when({}) && m.when({ [flag]: 1 }) && B.MESSAGES.filter(x => x.id === id).length === 1, id + ' needs ' + flag); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
