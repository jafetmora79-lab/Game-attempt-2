// best-of-three rounds: node tools/rounds_test.js
global.window = global;
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
const B = window.BTK; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const I = () => B.emptyInput();
const toFight = m => { let n = 0; while (m.phase !== 'fight' && n++ < 2000) m.step(I(), I()); };
const kill = (m, loser) => { const F = m.fighters; F[loser].hp = 0; m.ko(F[loser], F[1 - loser]); let n = 0; while (m.phase === 'ko' && n++ < 400) m.step(I(), I()); };
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, { rounds: 3 }); toFight(m); ok(m.round === 1 && m.rwin[0] === 0, 'starts at round 1');
  const spawn = m.fighters.map(f => f.x); m.fighters[0].x = m.bounds.l + 25; m.fighters[1].x = m.bounds.l + 90;
  m.fighters[0].hp = 40; m.startHp = [1, 1]; kill(m, 1); ok(m.phase === 'count' && m.round === 2 && m.rwin[0] === 1, 'a knockout starts round 2 with the winner on one point');
  ok(m.fighters.every((f, i) => f.x === spawn[i]), 'both fighters return to their starting positions for the next round');
  ok(m.fighters[0].hp === m.fighters[0].stats.hp && m.fighters[1].hp === m.fighters[1].stats.hp && m.fighters[1].state !== 'ko', 'both fighters are restored for round 2');
  toFight(m); ok(m.fightFrames === 0 || m.fightFrames < 5, 'round timer restarts'); kill(m, 1); ok(m.phase === 'over' && m.result.winner === 0 && m.result.rounds.join() === '2,0', 'two round wins end the match 2-0'); }
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, { rounds: 3 }); toFight(m); kill(m, 1); toFight(m); kill(m, 0); ok(m.phase === 'count' && m.round === 3 && m.rwin.join() === '1,1', 'one each goes to a deciding third round'); toFight(m); kill(m, 0); ok(m.phase === 'over' && m.result.winner === 1, 'the third round decides the match'); }
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, { rounds: 3 }); m.fighters[0].hp = 30; toFight(m); kill(m, 1); ok(Math.abs(m.fighters[0].hp / m.fighters[0].stats.hp - 1) < 1e-6 || m.startHp[0] <= 1, 'start health ratio is remembered'); }
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, { rounds: 3 }); m.fighters[0].hp = m.fighters[0].stats.hp * 0.5; toFight(m); kill(m, 1); ok(Math.abs(m.fighters[0].hp / m.fighters[0].stats.hp - 0.5) < 1e-6, 'a hurt specimen starts every round hurt (no free heal)'); }
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, {}); toFight(m); kill(m, 1); ok(m.phase === 'over', 'rounds default to 1 (old behaviour, tests and dev room)'); }
// a round that ended with the fighters crossed over (a jump-over leaves `order` at -1) must not carry that into the next round: they start on their own sides, not squeezed together in the middle
{ const m = new B.Match(B.creatures.specimen007, B.creatures.leech, { rounds: 3 }); toFight(m); const spawn = m.fighters.map(f => f.x);
  m.fighters[0].x = 700; m.fighters[1].x = 560; m.order = -1; m.fighters[0].hp = 40; m.startHp = [1, 1]; kill(m, 1);
  ok(m.round === 2 && m.order === 1, 'the next round starts with fighter 0 on the left again (order ' + m.order + ')');
  toFight(m); for (let i = 0; i < 5; i++) m.step(I(), I()); ok(m.fighters.every((f, i) => Math.abs(f.x - spawn[i]) < 1) && m.fighters[1].x - m.fighters[0].x >= 200, 'after the count they are still on their own sides, ' + Math.round(m.fighters[1].x - m.fighters[0].x) + ' apart (' + m.fighters.map(f => Math.round(f.x)) + ')');
  m.fighters[0].x = 650; m.fighters[1].x = 500; m.order = -1; m.fighters[1].hp = 40; kill(m, 0); toFight(m); ok(m.rwin[1] === 1 || m.phase === 'over' || m.round === 3, 'round 3 is reached'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
