// Stage III HIGH attack must connect with standing Leech/Spitter/Butcher (deterministic, no AI). Overheads still land on crouchers by engine rule (Fighter.ducked is mid-only); a MID attack must still pass over a crouching Spitter.
global.window = global; let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/spitter.js', 'data/butcher.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK, bx = B.creatures.stage3.moves.high.box;
ok(bx.y >= -80 && bx.y + bx.h <= -30, 'box sits on the striking tentacle band (y ' + bx.y + '..' + (bx.y + bx.h) + '), not above the body');
function hits(foe, crouch, dist) {
  const m = new B.Match(B.creatures.stage3, B.creatures[foe], { timer: 60 }); while (m.phase !== 'fight') m.step(B.emptyInput(), B.emptyInput());
  const a = m.fighters[0], d = m.fighters[1]; d.x = a.x + dist * (d.x > a.x ? 1 : -1); const hp = d.hp, inp = B.emptyInput(); inp.pressed.high = true; inp.high = true;
  const idle = B.emptyInput(), dIn = B.emptyInput(); if (crouch) dIn.crouch = true;
  m.step(inp, dIn); for (let i = 0; i < 40; i++) m.step(idle, dIn); return d.hp < hp;
}
for (const foe of ['leech', 'spitter', 'butcher']) ok([30, 40, 50].some(dist => hits(foe, false, dist)), 'standing ' + foe + ' is hit by HIGH');
console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exit(fail ? 1 : 0);
