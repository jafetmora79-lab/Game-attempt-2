// The opponent's finishing instinct (headless): node tools/ai_instinct_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/spitter.js', 'data/butcher.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK, K = B.K;
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
function mk() {
  const m = new B.Match(B.creatures.specimen007, B.creatures.butcher, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; });
  const ai = new B.AI(m, 1, 'hard'); const [p, me] = m.fighters; p.x = 500; me.x = 570; me.bio = me.stats.bio; me.st = me.stats.stamina; return { m, ai, p, me };
}
const view = (g, o) => Object.assign({ me: g.me, op: g.p, o: Object.assign({ x: g.p.x, y: g.p.y, state: 'idle', hp: 1, blockLow: false, air: false }, o), dx: 70, r: () => 0, D: B.DIFFICULTY.hard, P: g.ai.profile(g.me.def), opRec: 0 }, o && o.F);
const moves = () => ['atk:attack', 'atk:low', 'atk:special1', 'retreat', 'approach'].map(id => ({ id, mv: id.startsWith('atk:') ? id.slice(4) : undefined, s: 1 }));
const score = (list, id) => list.find(x => x.id === id).s, pay = () => true, near = () => true;
const weigh = (g, F) => { const l = moves(); g.ai.finishing(F, l, pay, near); return l; };

{ const g = mk(), sp = g.ai.info(g.me.def, 'special1'), jab = g.ai.info(g.me.def, 'attack'); const full = g.p.stats.hp;
  ok(sp.dmg > jab.dmg && sp.bc > 0, 'the champion has a special that is stronger than its jab and costs BIO');
  const at = dmg => ({ hp: dmg / full });
  let l = weigh(g, view(g, at(full))); ok(l.every(x => x.s === 1), 'a healthy opponent changes nothing');
  l = weigh(g, view(g, at(sp.dmg + 2))); ok(l.every(x => x.s === 1), 'low health that nothing can finish does not raise the special');
  l = weigh(g, view(g, at(sp.dmg - 1))); ok(score(l, 'atk:special1') > 1 && score(l, 'atk:attack') === 1, 'a special that would end the round is preferred');
  const neutral = score(l, 'atk:special1'); l = weigh(g, view(g, Object.assign(at(sp.dmg - 1), { F: { opStun: true } }))); ok(score(l, 'atk:special1') > neutral, 'and more so in a punish window');
  l = weigh(g, view(g, at(jab.dmg - 1))); ok(score(l, 'atk:attack') > 1 && score(l, 'atk:special1') === 1, 'when a free hit finishes, the BIO is kept');
  l = weigh(g, view(g, Object.assign(at(sp.dmg - 1), { state: 'block', F: { opBlock: true } }))); ok(score(l, 'atk:special1') === 1 || sp.level !== 'mid', 'a guard that stops it is not a kill');
  l = moves(); g.ai.finishing(view(g, at(sp.dmg - 1)), l, () => false, near); ok(l.every(x => x.s === 1), 'without the BIO or stamina nothing changes');
  l = moves().filter(x => x.id !== 'atk:special1'); g.ai.finishing(view(g, at(sp.dmg - 1)), l, pay, () => false); ok(score(l, 'approach') === 1, 'out of reach it does not invent an attack');
  const F = view(g, at(sp.dmg - 1)); F.r = () => 0.999; l = weigh(g, F); ok(l.every(x => x.s === 1), 'it can fail to see the kill'); }

console.log(fails ? fails + ' FAILED' : 'all instinct checks passed'); process.exit(fails ? 1 : 0);
