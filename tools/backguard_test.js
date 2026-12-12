// Is holding BACK enough to block, so the fight needs no block button? A bot that only holds back (standing, or crouching under lows) is compared with one that holds
// the old block button the whole time for the first 18 s, against every championship opponent. Back-guard must not take clearly more damage than the button did.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const N = +process.argv[2] || 12;
const run = (pl, op, mode) => {
  let hp = 0, unblocked = 0, blocks = 0;
  for (let g = 0; g < N; g++) {
    const m = new B.Match(B.creatures[pl], B.creatures[op], { timer: 60, rounds: 1, sideDmg: [1, 1] }), ai = new B.AI(m, 1, 'normal'); ai.rng = rnd; let k = 0;
    while (m.phase !== 'over' && k < 60 * 18) {
      const me = m.fighters[0], foe = m.fighters[1], away = foe.x >= me.x ? 'left' : 'right', i = B.emptyInput(), low = foe.state === 'move' && foe.moveDef && foe.moveDef.level === 'low';
      i[away] = true; i.crouch = low;
      if (mode === 'button') { i.block = true; i.pressed.block = true; }
      m.step(mode === 'back' ? m.backGuardInput(i) : i, ai.input()); k++; if (m.phase === 'ko') break;
    }
    const s = m.stats[0]; hp += 1 - m.fighters[0].hp / m.fighters[0].stats.hp; blocks += s.blocks || 0;
  }
  return { loss: hp / N, blocks: blocks / N };
};
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
[['stage2', 'leechFirst'], ['stage3', 'spitter'], ['stage3', 'butcher'], ['stage4', 'vesper'], ['stage5', 'bastion'], ['stage5', 'ravager'], ['specimen007', 'myceliarch'], ['specimen007', 'sovereign']].forEach(([p, o]) => {
  if (!B.creatures[p] || !B.creatures[o]) return;
  const a = run(p, o, 'back'), b = run(p, o, 'button'), none = run(p, o, 'none');
  console.log(o.padEnd(12), 'hp lost: back ' + a.loss.toFixed(2), ' button ' + b.loss.toFixed(2), ' nothing ' + none.loss.toFixed(2), ' | blocks per match: back ' + a.blocks.toFixed(1), ' button ' + b.blocks.toFixed(1));
  ok(a.loss <= b.loss + 0.12, o + ': holding back is not clearly worse than the block button');
  ok(a.loss < none.loss - 0.05, o + ': holding back really does protect (first 18 s)');
});
{ const m = new B.Match(B.creatures.stage3, B.creatures.butcher, { timer: 60, rounds: 1 }), i = B.emptyInput(); i.block = true; i.pressed.block = true;
  const o = m.backGuardInput(i); ok(!o.block && !o.pressed.block, 'the old block button does nothing in a fight');
  const me = m.fighters[0], foe = m.fighters[1], away = foe.x >= me.x ? 'left' : 'right', h = B.emptyInput(); h[away] = true; foe.state = 'move'; foe.x = me.x + (foe.x >= me.x ? 60 : -60);
  const g = m.backGuardInput(h); ok(g.block, 'holding back while the enemy attacks guards'); foe.state = 'idle'; ok(!m.backGuardInput(h).block, 'holding back with no attack coming just walks away'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
