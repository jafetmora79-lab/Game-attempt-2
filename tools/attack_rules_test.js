// HIGH / MID / LOW rules (deterministic, headless): which defensive posture beats which attack level. The attacker is a Stage IV body whose three
// basic-attack boxes are widened to cover the whole defender (the defender is the Stage II player body, which can crouch; the Leech cannot: noCrouch), so only the rule (not the hitbox art) decides the outcome.
// Rules asserted (src/combat.js ducked() + strike()): MID is blocked by either guard and passes OVER a crouching body;
// HIGH is blocked only by a STANDING guard and lands on crouchers / low guards; LOW is blocked only by a LOW (crouching) guard and lands on standing guards and standing bodies.
global.window = global; let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK, wide = { x: 0, y: -120, w: 120, h: 120 };
function outcome(move, posture) {
  const att = JSON.parse(JSON.stringify(B.creatures.stage4)); ['attack', 'high', 'low'].forEach(k => { att.moves[k].box = Object.assign({}, wide); });
  const m = new B.Match(att, B.creatures.stage2, { timer: 60 }); while (m.phase !== 'fight') m.step(B.emptyInput(), B.emptyInput());
  const a = m.fighters[0], d = m.fighters[1]; d.x = a.x + 30; const hp = d.hp;
  const di = B.emptyInput(); if (posture === 'crouch' || posture === 'lowguard') di.crouch = true; if (posture === 'guard' || posture === 'lowguard') { di.block = true; di.right = true; }
  for (let i = 0; i < 6; i++) m.step(B.emptyInput(), di);       // settle into the posture
  const ai = B.emptyInput(); ai[move] = true; ai.pressed[move] = true; m.step(ai, di);
  const seen = new Set(); for (let i = 0; i < 40; i++) { m.step(B.emptyInput(), di); seen.add(d.state); }
  return { hit: seen.has('hit') || (d.hp < hp && !seen.has('blockstun')), blocked: seen.has('blockstun'), crouching: d.crouching };
}
const MOVE = { MID: 'atk', HIGH: 'high', LOW: 'low' }, want = {
  MID:  { stand: true, crouch: false, guard: false, lowguard: false },
  HIGH: { stand: true, crouch: true, guard: false, lowguard: true },
  LOW:  { stand: true, crouch: true, guard: true, lowguard: false } };
for (const lv of Object.keys(MOVE)) for (const p of Object.keys(want[lv])) { const r = outcome(MOVE[lv], p); ok(r.hit === want[lv][p], lv + ' vs ' + p + ' -> ' + (r.hit ? 'lands' : r.blocked ? 'is blocked' : 'passes over') + (p.includes('crouch') || p === 'lowguard' ? ' (crouching=' + r.crouching + ')' : '')); }
console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exit(fail ? 1 : 0);
