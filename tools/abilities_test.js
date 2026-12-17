// The once-only lineage lessons (src/abilities.js): node tools/abilities_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {}; B.Save = { save() {} };
require('../src/lineagecues.js'); require('../src/abilities.js');
const A = B.Abilities;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const I = () => B.emptyInput(), press = k => { const i = I(); i[k] = true; i.pressed[k] = true; return i; };
const forms = { juggernaut: B.lineageForms.jug3, nightmare: B.lineageForms.nm3, devourer: B.creatures.stage3 };
function fight(lin, gap, d = {}, mode = 'story') {
  const m = new B.Match(forms[lin], B.creatures.leech, { timer: 60 }); for (let n = 0; m.phase !== 'fight' && n < 900; n++) m.step(I(), I());
  const [p, l] = m.fighters; p.x = 200; l.x = 200 + gap; p.bio = 100; const g = { mode, match: m, S: () => d, t: 0 };
  A.st = null; const x = { m, p, l, g, d, seen: [], run(a, b) { m.step(a || I(), b || I()); A.step(g); g.t++; const s = A.st && A.st.phase; if (s && x.seen[x.seen.length - 1] !== s) x.seen.push(s); } };
  return x;
}
// ---- what each lineage has
ok(A.list(forms.juggernaut).map(i => i.name + ' ' + i.cost).join() === 'CARAPACE GUARD 35', 'Juggernaut III: Carapace Guard, 35 bio');
ok(A.list(forms.nightmare).map(i => i.name + ' ' + i.cost).join() === 'PREDATORY DASH 30', 'Nightmare III: Predatory Dash, 30 bio');
ok(A.list(forms.devourer).map(i => i.name + ' ' + i.cost).join() === 'RAVENOUS BITE 40', 'Devourer III: Ravenous Bite, 40 bio');
ok(A.list(B.STAGES[1]).length === 0 && A.list(B.STAGES[2]).length === 0, 'Stages I-II have nothing to list');
// ---- the lab card, including an old save with no flags at all
{ const d = {}; const c = A.card(d, forms.juggernaut); ok(c && c.item.name === 'CARAPACE GUARD', 'first Juggernaut card'); c.fn(); ok(d.abil.jugCard === 1 && !d.abil.jugDone && A.card(d, forms.juggernaut) === null, 'GOT IT: shown once, the guided moment still to come'); }
{ const d = {}; A.card(d, forms.nightmare).skip(); ok(d.abil.nmDone === 1 && A.card(d, forms.nightmare) === null, 'SKIP on the card skips the lesson too'); }
ok(A.card({}, forms.devourer) && A.card({}, forms.devourer).item.name === 'RAVENOUS BITE' && A.card({}, B.STAGES[2]) === null, 'Devourer has a card, Stage II none');
// ---- Juggernaut: success
const jab = x => { x.run(null, press('atk')); };
{ const d = { beaten: ['leech'] }, x = fight('juggernaut', 60, d); jab(x); let pressed = false; for (let t = 0; t < 90; t++) { const now = A.st.phase === 'prompt' && !pressed; if (now) pressed = true; x.run(now ? press('sp1') : I()); }
  ok(x.seen.join() === 'prompt,soaked,done' && d.abil.jugDone === 1 && A.st.paid === true, 'guided soak: ' + x.seen.join(' > ') + ', counter landed, saved');
  const y = fight('juggernaut', 60, d); jab(y); for (let t = 0; t < 40; t++) y.run(); ok(y.seen.length === 0, 'a later fight never shows it again'); }
// ---- missed timing
{ const d = {}; let shown = 0; for (let f = 0; f < 5; f++) { const x = fight('juggernaut', 60, d); jab(x); for (let t = 0; t < 40; t++) x.run(); if (x.seen.includes('prompt')) { shown++; if (f === 0) ok(x.seen.join() === 'prompt,miss' && !d.abil.jugDone, 'no press: missed, not saved as done'); jab(x); for (let t = 0; t < 40; t++) x.run(); ok(x.seen.filter(s => s === 'prompt').length === 1, 'one guided moment per fight'); } }
  ok(shown === 3 && d.abil.jugDone === 1, 'offered in 3 fights, then left to the Skills sheet (' + shown + ')'); }
// ---- a swing that falls short is not a miss
{ const d = {}, x = fight('juggernaut', 60, d); jab(x); x.run(); ok(A.st.phase === 'prompt', 'prompt up'); x.l.state = 'idle'; x.l.moveId = null; x.run(); ok(!A.st.phase && !A.st.offered && !(d.abil && d.abil.jugTries), 'the threat vanishing unpressed costs nothing and re-arms'); }
// ---- skip
{ const d = {}, x = fight('juggernaut', 60, d); jab(x); x.run(); A.skip(x.g); ok(d.abil.jugDone === 1 && !A.active(), 'ESC during the moment skips it for good'); }
// ---- not in practice, not without bio
{ const x = fight('juggernaut', 60, {}, 'practice'); jab(x); for (let t = 0; t < 30; t++) x.run(); ok(x.seen.length === 0, 'practice fights are left alone'); }
{ const x = fight('juggernaut', 60); x.p.bio = 10; jab(x); for (let t = 0; t < 30; t++) x.run(); ok(x.seen.length === 0, 'no prompt without the 35 bio'); }
// ---- Nightmare
{ const d = {}, x = fight('nightmare', 90, d); let used = false; for (let t = 0; t < 140; t++) { let inp = I(); if (A.st && A.st.phase === 'prompt' && !used) { used = true; inp = press('sp1'); } else if (A.st && A.st.phase === 'follow' && t % 3 === 0) inp = press('atk'); x.run(inp); }
  ok(x.seen.join() === 'prompt,rush,follow,done' && d.abil.nmDone === 1, 'guided dash and follow-up: ' + x.seen.join(' > '));
  const y = fight('nightmare', 90, d); for (let t = 0; t < 40; t++) y.run(); ok(y.seen.length === 0, 'the dash lesson never repeats'); }
{ const d = {}, x = fight('nightmare', 90, d); let used = false; for (let t = 0; t < 140; t++) { let inp = I(); if (A.st && A.st.phase === 'prompt' && !used) { used = true; inp = press('sp1'); } x.run(inp); }
  ok(x.seen.join() === 'prompt,rush,follow,miss' && !d.abil.nmDone && d.abil.nmTries === 1, 'no follow-up press: missed (' + x.seen.join(' > ') + ')'); }
{ const d = {}, x = fight('nightmare', 90, d); for (let t = 0; t < 90; t++) x.run(); ok(x.seen.join() === 'prompt,miss', 'no dash press: the prompt times out'); }
// ---- Devourer: bite while hurt, with the bio to pay, then see the health come back
{ const d = {}, x = fight('devourer', 40, d); x.p.hp = x.p.stats.hp * 0.5; let used = false; for (let t = 0; t < 140; t++) { let inp = I(); if (A.st && A.st.phase === 'prompt' && !used) { used = true; inp = press('sp1'); } x.run(inp); }
  ok(x.seen.slice(0, 3).join() === 'prompt,bite,fed' && d.abil.dvDone === 1 && A.st.gain > 0, 'guided bite: ' + x.seen.join(' > ') + ', recovered ' + Math.round(A.st.gain || 0)); }
{ const x = fight('devourer', 40); for (let t = 0; t < 60; t++) x.run(); ok(x.seen.length === 0, 'Devourer at full health: no bite lesson'); }
{ const x = fight('devourer', 40); x.p.hp = x.p.stats.hp * 0.5; x.p.bio = 10; for (let t = 0; t < 60; t++) x.run(); ok(x.seen.length === 0, 'Devourer without the 40 bio: no bite lesson'); }
// ---- slow motion keeps presses and changes nothing but which ticks are stepped
{ const x = fight('juggernaut', 60); jab(x); x.run(); const g = x.g; g.t = 1; const inp = press('sp1'); ok(A.gate(g, inp) === true, 'a tick is held back in slow motion'); g.t = A.st.slow; const next = I(); ok(A.gate(g, next) === false && next.pressed.sp1 === true, 'the press made on it arrives on the next stepped tick');
  A.st.phase = null; g.t = 1; ok(A.gate(g, I()) === false, 'full speed outside the moment'); }
{ const run = teach => { const x = fight('juggernaut', 60, teach ? {} : { abil: { jugDone: 1 } }); for (let t = 0; t < 150; t++) x.run(t === 20 ? press('sp1') : I(), t % 30 === 5 ? press('atk') : I()); return JSON.stringify(x.m.fighters.map(q => [q.hp, q.st, q.bio, q.x, q.state])); }; ok(run(true) === run(false), 'the lesson does not change the fight'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
