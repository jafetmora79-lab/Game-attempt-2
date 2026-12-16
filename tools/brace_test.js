// The guard that answers a special warning (Match.warn), and that attacks otherwise commit: node tools/brace_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.sound = () => {};
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const I = () => B.emptyInput(), press = k => { const i = I(); i[k] = true; i.pressed[k] = true; return i; }, back = k => { const i = k ? press(k) : I(); i.left = true; return i; };
function setup() { const m = new B.Match(B.creatures.stage2, B.creatures.leechFirst, { timer: 60 }); for (let n = 0; m.phase !== 'fight' && n < 900; n++) m.step(I(), I()); const [p, l] = m.fighters; p.x = 200; l.x = 290; l.bio = 100; return { m, p, l, step(a, b) { m.step(m.backGuardInput(a || I()), b || I()); } }; }
let f = setup(); f.step(press('atk')); f.l.startMove('attack'); f.step(back()); ok(f.p.state === 'move', 'no warning: holding back does not drop your attack against a normal swing');
f = setup(); f.step(press('atk')); f.l.startMove('special1'); f.m.warn(0); f.step(back()); ok(f.p.state === 'block', 'warning: the attack under way drops into a guard');
f = setup(); f.l.startMove('special1'); f.m.warn(0); f.step(back('atk')); ok(f.p.state === 'block', 'warning: an attack mashed while the warning froze the screen does not beat a held back');
f = setup(); f.m.warn(0); f.step(press('atk')); f.l.startMove('attack'); f.step(back()); ok(f.p.state === 'move', 'an attack started after the warning stays committed');
f = setup(); f.m.warn(0); for (let t = 0; t < 21; t++) f.step(); ok(f.p.braceT === 0, 'the window closes after a third of a second');
f = setup(); f.step(press('atk')); f.m.warn(0); f.l.startMove('special1'); f.step(); ok(f.p.state === 'move', 'warning without holding back changes nothing');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
