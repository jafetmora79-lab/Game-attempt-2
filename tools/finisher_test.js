// Match finishers (headless): node tools/finisher_test.js
// Covers which blow earns DOMINANCE / NATURAL SELECTION, rounds, multi-hit and projectile moves, one trigger per match, no damage after the decision, and reset.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/spitter.js', 'data/butcher.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = {}; const sounds = []; B.sound = n => sounds.push(n);
require('../src/specialfx.js'); require('../src/finisher.js');
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const idle = () => B.emptyInput();

function mk(player, rounds, wins) {
  const m = new B.Match(B.creatures[player], B.creatures.butcher, { timer: 999, rounds: rounds || 1 });
  m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); if (wins) m.rwin = wins.slice();
  const [a, b] = m.fighters; a.x = 500; b.x = 550; a.bio = a.stats.bio; a.st = a.stats.stamina; return m;
}
/** one game tick the way src/main.js runs it */
function tick(game) {
  const frozen = B.Finisher.tick(game); if (B.SpecialFX.holds(game) || frozen) return;
  game.match.step(idle(), idle()); B.SpecialFX.after(game);
}
/** the player's `move` lands on a defender with `hp` left; runs until the knockout */
function finish(player, move, o) {
  o = o || {}; let m, game;
  for (const dist of [50, 90, 130, 170]) {
    B.SpecialFX.reset(); m = mk(player, o.rounds, o.wins); game = { match: m }; const [a, b] = m.fighters; b.x = a.x + dist; b.hp = o.hp || 1;
    a.startMove(move); for (let i = 0; i < 400 && m.phase === 'fight'; i++) { b.moveId = null; if (b.state === 'move') b.state = 'idle'; tick(game); }
    if (m.phase !== 'fight') break;
  }
  return { m, game };
}
const run = (game, n) => { for (let i = 0; i < n; i++) tick(game); };
const kind = r => { run(r.game, 80); return B.Finisher.kind(r.m); };

// ---------------------------------------------------------------- the six cases of the table (rounds: best of 3)
ok(kind(finish('stage3', 'attack')) === null, 'a normal attack that wins the match keeps the K.O.');
ok(kind(finish('stage3', 'special1')) === 'dominance', 'a special that wins the match gives DOMINANCE');
ok(kind(finish('sovereign', 'special1')) === 'selection', 'an ultimate that wins the match gives NATURAL SELECTION');
for (const [who, mv, label] of [['stage3', 'attack', 'a normal attack'], ['stage3', 'special1', 'a special'], ['sovereign', 'special1', 'an ultimate']]) ok(finish(who, mv, { rounds: 3 }).m.finisher === null && finish(who, mv, { rounds: 3 }).m.phase === 'ko', label + ' that only wins a round keeps the K.O.');
ok(kind(finish('stage3', 'special1', { rounds: 3, wins: [1, 1] })) === 'dominance', 'the deciding round of a best of three counts as the match');

// ---------------------------------------------------------------- multi-hit, projectile
for (const [who, mv, hp, label] of [['ravager', 'special1', 6, 'a two-strike special'], ['spitter', 'special1', 8, 'a three-glob projectile special']]) {
  const r = finish(who, mv, { hp }); ok(r.m.phase !== 'fight' && kind(r) === 'dominance', label + ' that lands the last blow gives DOMINANCE');
}
ok(kind(finish('sovereign', 'special2')) === 'selection', 'a projectile ultimate gives NATURAL SELECTION');

// ---------------------------------------------------------------- the player only, once, then nothing more happens
{ const m = mk('stage3'), [a, b] = m.fighters; a.hp = 1; b.bio = b.stats.bio; b.st = b.stats.stamina; b.x = 560; b.facing = -1; const game = { match: m }; B.SpecialFX.reset();
  b.startMove('special1'); for (let i = 0; i < 300 && m.phase === 'fight'; i++) tick(game); ok(m.phase !== 'fight' && !m.finisher, 'being finished by the opponent\'s special keeps the K.O.'); }
{ const r = finish('stage3', 'special1'); sounds.length = 0; let started = 0, held = 0, last = -1;
  for (let i = 0; i < 400; i++) { const t = r.m.finisher.t; tick(r.game); if (t < 0 && r.m.finisher.t === 0) started++; if (r.m.finisher.t >= 0 && r.m.finisher.t < B.Finisher.KIND.dominance.freeze) held++; last = r.m.finisher.t; }
  ok(started <= 1 && sounds.filter(s => s === 'ramhit').length === 1, 'the announcement starts exactly once');
  ok(last === B.Finisher.KIND.dominance.len, 'it ends after its duration and does not restart');
  ok(r.m.phase === 'over', 'the match still reaches its end screen'); }
{ const r = finish('stage3', 'special1'); const [a, b] = r.m.fighters, hp = [a.hp, b.hp];
  r.m.projectiles.push({ x: a.x, y: a.y - 40, vx: 0, vy: 0, g: 0, w: 60, h: 80, dir: -1, side: 1, owner: b, mv: b.def.moves.attack, id: 'special1', level: 'mid', age: 0, life: 100 });
  run(r.game, 60); ok(a.hp === hp[0] && b.hp === hp[1], 'nothing left in the air damages anyone after the match is decided'); }
{ const r = finish('stage3', 'special1'); ok(mk('stage3').finisher === null && r.m.finisher !== null, 'a new match starts with no finisher'); }

console.log(fails ? fails + ' FAILED' : 'all finisher checks passed'); process.exit(fails ? 1 : 0);
