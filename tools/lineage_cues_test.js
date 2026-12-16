// The lineage cues (src/lineagecues.js) and Nightmare's dash follow-up: node tools/lineage_cues_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {};
require('../src/lineagecues.js');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const I = () => B.emptyInput(), press = k => { const i = I(); i[k] = true; i.pressed[k] = true; return i; };
const forms = { juggernaut: B.lineageForms.jug3, nightmare: B.lineageForms.nm3, devourer: B.creatures.stage3 };
function fight(lin, gap, cues = true) {
  const m = new B.Match(forms[lin], B.creatures.leech, { timer: 60 }); for (let n = 0; m.phase !== 'fight' && n < 900; n++) m.step(I(), I());
  const [p, l] = m.fighters; p.x = 200; l.x = 200 + gap; p.bio = 100; const g = { mode: 'story', match: m }, said = [], call = m.callout.bind(m); m.callout = (t, c, pri) => { said.push(t); call(t, c, pri); };
  return { m, p, l, g, said, run(a, b) { m.step(a || I(), b || I()); if (cues) B.LineageCues.step(g); } };
}
for (const [lin, def] of Object.entries(forms)) ok(B.LineageCues.lineageOf(def) === lin, def.id + ' is read as ' + lin);
ok(B.LineageCues.lineageOf(B.creatures.stage2) === null, 'Stage II has no lineage line');
// the opening line goes away
let f = fight('nightmare', 90); ok(B.LineageCues.line(f.g) === null, 'no line once the fight is on'); f.m.phase = 'count'; ok(/FRAGILE/.test(B.LineageCues.line(f.g).text), 'the line is up during the count');
// Juggernaut: the guard soaks a jab and strikes back
f = fight('juggernaut', 60); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(I(), t === 7 ? press('atk') : I());
ok(f.said.includes('SOAKED IT! HITTING BACK') && f.said.includes('RETALIATION!'), 'soak then retaliation are announced');
f = fight('juggernaut', 60); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(!f.said.includes('RETALIATION!'), 'no retaliation call without a soaked hit');
// the shell is up from the press: a jab already on its way is soaked
f = fight('juggernaut', 60); f.run(null, press('atk')); for (let t = 1; t < 60; t++) f.run(t === 4 ? press('sp1') : I()); ok(f.said.includes('SOAKED IT! HITTING BACK'), 'a guard pressed just after the enemy swings still soaks it');
// Nightmare: dash, then the next button links
f = fight('nightmare', 90); f.run(press('sp1')); for (let t = 1; t < 90; t++) f.run(t % 4 === 0 ? press('atk') : I());
ok(f.said.includes('KEEP ATTACKING!') && f.said.includes('FOLLOW-UP!'), 'dash then follow-up: ' + f.said.join(' | '));
// Devourer: the bite feeds
f = fight('devourer', 70); f.p.hp = 40; f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(f.said.includes('FED  +5 HP') && f.p.hp === 45, 'the bite announces what it healed');
f = fight('devourer', 70); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(!f.said.some(s => /FED/.test(s)), 'no FED call at full health');
for (const lin of Object.keys(forms)) { const play = on => { const x = fight(lin, 70, on); for (let t = 0; t < 200; t++) x.run(t % 40 === 0 ? press('sp1') : t % 7 === 0 ? press('atk') : I(), t % 23 === 0 ? press('atk') : I()); return JSON.stringify(x.m.fighters.map(q => [q.hp, q.st, q.bio, q.x, q.state])); }; ok(play(true) === play(false), lin + ': the cues do not change the fight'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
