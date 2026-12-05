// Phase 1B acceptance tests (headless): node tools/accept_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/camera.js', 'src/input.js', 'src/training.js'].forEach(f => require('../' + f));
const B = window.BTK, K = B.K; B.Input.label = a => a;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const I = (o = {}) => { const i = B.emptyInput(); Object.assign(i, o); return i; };
const press = a => { const i = B.emptyInput(); i[a] = true; i.pressed[a] = true; return i; };
const names = B.FORM_ORDER.concat(['leech', 'leechFirst']);
function mk(a, b, opt) { const m = new B.Match(B.creatures[a], B.creatures[b], opt); while (m.phase !== 'fight') m.step(I(), I()); return m; }
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const randIn = () => { const a = I(); B.ACTIONS.forEach(k => { if (rnd() < 0.05) { a[k] = true; a.pressed[k] = true; } }); return a; };

// 1. pushboxes: random inputs, every pair of forms - grounded bodies never overlap, never swap sides on the ground
{ let worst = 0, swaps = 0, n = 0;
  for (const a of names) for (const b of names) {
    const m = mk(a, b); m.cfg.infiniteHp = [true, true]; let side = Math.sign(m.fighters[1].x - m.fighters[0].x);
    for (let i = 0; i < 60 * 25; i++) { m.step(randIn(), randIn()); const [f, g] = m.fighters, pa = f.pushRect, pb = g.pushRect; n++;
      const vo = pa.y0 < pb.y1 - 1 && pa.y1 > pb.y0 + 1; const ov = Math.min(pa.x1, pb.x1) - Math.max(pa.x0, pb.x0);
      if (vo && ov > 0.5 && f.y >= f.ground - 1 && g.y >= g.ground - 1) worst = Math.max(worst, ov);
      const grounded = f.y >= K.GROUND - 0.01 && g.y >= K.GROUND - 0.01; const s = Math.sign(g.x - f.x);
      if (grounded && s && s !== side && vo) swaps++; if (s && (!vo || f.airborne || g.airborne)) side = s; else if (s && grounded) side = s; } }      // crossing over while one body is airborne (jump or aerial attack) is legal
  ok(worst < 1, `no body pass-through across ${names.length ** 2} pairings, ${n} ticks (worst residual overlap ${worst.toFixed(2)}px)`); ok(swaps === 0, 'no grounded side swaps (' + swaps + ')'); }
// 2. jump over a standing opponent: side switch, land, no overlap, correct facing afterwards
for (const [a, b] of [['stage2', 'leechFirst'], ['specimen007', 'leech'], ['stage3', 'stage3'], ['stage5', 'stage4']]) {
  const m = mk(a, b); m.fighters[0].x = 570; m.fighters[1].x = 630; m.fighters.forEach(f => f.facing = f.side ? -1 : 1);
  m.step(I({ right: true, jump: true, pressed: Object.assign(B.emptyInput().pressed, { jump: true }) }), I()); for (let i = 0; i < 40; i++) m.step(I({ right: true }), I());
  for (let i = 0; i < 120; i++) m.step(I(), I()); const [f, g] = m.fighters; const pa = f.pushRect, pb = g.pushRect;
  const clear = Math.min(pa.x1, pb.x1) - Math.max(pa.x0, pb.x0) <= 0.5; const crossed = f.x > g.x;
  ok(clear && (crossed || f.stats.jumpV * f.stats.jumpV / (2 * f.stats.gravity) < g.def.col.push.stand.h), `${a} jumping toward ${b}: ${crossed ? 'crossed over' : 'blocked (jump too low to clear)'}, no overlap on landing, facing ${f.facing}`);
}
// 3. landing exactly on top of the opponent resolves sideways, not through
{ const m = mk('stage3', 'stage3'); const [f, g] = m.fighters; g.x = 600; f.x = 600; f.y = K.GROUND - 70; f.state = 'air'; f.vy = 0; f.vx = 0; for (let i = 0; i < 30; i++) m.step(I(), I());
  const pa = f.pushRect, pb = g.pushRect; ok(Math.min(pa.x1, pb.x1) - Math.max(pa.x0, pb.x0) <= 0.5 && f.y === K.GROUND, 'landing on top of the opponent is pushed clear'); }
// 4. corner: attacker cornered by a long fight never ends up inside the wall or the opponent
{ const m = mk('stage5', 'leech'); m.cfg.infiniteHp = [true, true]; m.fighters[1].x = K.LEFT + 5; m.fighters[0].x = K.LEFT + 80; let bad = 0;
  for (let i = 0; i < 60 * 30; i++) { m.step(i % 20 === 0 ? press('atk') : I({ left: true }), I({ left: true })); m.fighters.forEach(f => { if (f.x < K.LEFT - 0.01 || f.x > K.RIGHT + 0.01) bad++; }); const pa = m.fighters[0].pushRect, pb = m.fighters[1].pushRect; if (Math.min(pa.x1, pb.x1) - Math.max(pa.x0, pb.x0) > 1 && pa.y0 < pb.y1 && pa.y1 > pb.y0) bad++; }
  ok(bad === 0, 'corner pressure keeps both bodies inside the arena and apart (violations ' + bad + ')'); }
// 5. max separation: one fighter runs away for 30s; separation never exceeds MAXSEP, camera keeps both in view
{ const m = mk('stage2', 'leechFirst'); const cam = new B.Camera(); cam.snap(m.fighters); let maxSep = 0, off = 0, maxStep = 0, last = cam.x;
  for (let i = 0; i < 60 * 40; i++) { m.step(I({ left: true }), I({ right: true })); cam.update(m.fighters); maxSep = Math.max(maxSep, Math.abs(m.fighters[0].x - m.fighters[1].x)); maxStep = Math.max(maxStep, Math.abs(cam.x - last)); last = cam.x;
    m.fighters.forEach(f => { if (f.x < cam.ix || f.x > cam.ix + K.W) off++; }); }
  ok(maxSep <= K.MAXSEP + 0.5, `separation capped (max ${maxSep.toFixed(0)} <= ${K.MAXSEP})`); ok(off === 0, 'both fighters always inside the camera view'); ok(maxStep <= cam.max + 0.01, `camera never jumps (max step ${maxStep.toFixed(1)}px/tick)`);
  ok(K.WW / K.W > 2.4, `arena is ${(K.WW / K.W).toFixed(2)} screen widths wide`); }
// 6. each form: collision sanity (small creatures do not inherit oversized collision)
{ let bad = [];
  for (const k of B.FORM_ORDER) { const d = B.creatures[k], c = d.col, body = d.body; const pw = c.push.stand.w, hw = Math.max(...c.hurt.stand.map(h => h.x + h.w)) - Math.min(...c.hurt.stand.map(h => h.x));
    const hMax = Math.max(...c.hurt.stand.map(h => -h.y)); if (pw > d.cell[0] * 0.7 || hMax > d.cell[1]) bad.push(k + ' too big'); if (c.push.stand.h < c.push.crouch.h) bad.push(k + ' crouch push taller');
    console.log(`     ${k.padEnd(12)} cell ${d.cell}  push ${pw}x${c.push.stand.h}  hurt span ${hw}  tallest ${hMax}  hp ${d.stats.hp} spd ${d.stats.speed}`); }
  ok(bad.length === 0, 'collision profiles are sized to each form ' + bad.join(',')); const s = B.creatures; ok(s.stage1.col.push.stand.w < s.stage3.col.push.stand.w && s.stage3.col.push.stand.w < s.specimen007.col.push.stand.w * 1.01, 'push width grows with the evolutionary stage'); }
// 7. Training: a simple hunter bot reaches the goal; time taken
{ const tr = new B.Training(B.STAGES[1], {}); tr.on('sfx', () => {}); let t = 0; const o = tr.org;
  while (!tr.ready && t < 60 * 600) { t++; const f = tr.f, i = I(); const dx = o.x - f.x;
    if (o.state === 'dead' && o.carcass > 0) { if (Math.abs(dx) > 14) { if (dx > 0) i.right = true; else i.left = true; } else i.feed = true; }
    else if (o.state !== 'gone') { if (Math.abs(dx) > 34) { if (dx > 0) i.right = true; else i.left = true; } else if (f.state === 'idle' || f.state === 'walk') { i.atk = true; i.pressed.atk = t % 18 === 0; } if (i.pressed.atk) i.atk = true; }
    tr.step(i); }
  ok(tr.ready, `Stage I hunts, feeds and fills the biomass bar (${tr.kills} kills, ${(t / 60).toFixed(0)}s with a simple bot, hp ${tr.f.hp.toFixed(0)}/${tr.f.stats.hp})`); ok(t / 60 > 45 && t / 60 < 200, 'training length is in the intended range'); }
// 8. First fight: Stage II vs the rebalanced Leech: AI-vs-AI win rate at several skill levels (the human sits between "normal" and "hard")
function fightAI(pl, op, lp, lo, n) { let w = 0, t = 0; for (let g = 0; g < n; g++) { const m = new B.Match(B.creatures[pl], B.creatures[op], { timer: 60 }); const a = new B.AI(m, 0, lp), b = new B.AI(m, 1, lo); a.rng = b.rng = rnd;
  while (m.phase !== 'over' && m.frame < 60 * 200) m.step(a.input(), b.input()); if (m.result && m.result.winner === 0) w++; t += m.fightFrames / 60; } return [w / n, t / n]; }
for (const lv of ['easy', 'normal', 'hard']) { const [w, t] = fightAI('stage2', 'leechFirst', lv, 'normal', 60); console.log(`     stage II (${lv} play) vs leechFirst (normal): win ${(w * 100).toFixed(0)}%  avg fight ${t.toFixed(0)}s`); global['w_' + lv] = w; }
ok(global.w_hard > 0.45 && global.w_easy < 0.5, 'first fight is winnable with good play and not a gift (' + (global.w_easy * 100).toFixed(0) + '% / ' + (global.w_normal * 100).toFixed(0) + '% / ' + (global.w_hard * 100).toFixed(0) + '%)');
{ const [w] = fightAI('stage2', 'leech', 'hard', 'normal', 40); console.log(`     (reference) stage II hard vs original Leech: ${(w * 100).toFixed(0)}%`); }
// 9. victory/defeat resolve; no softlock in a full random fight per pairing
{ let stuck = 0; for (const a of names) { const m = mk(a, 'leechFirst'); for (let i = 0; i < 60 * 70 && m.phase !== 'over'; i++) m.step(randIn(), randIn()); if (m.phase !== 'over') stuck++; } ok(stuck === 0, 'every form can finish a fight (victory or defeat resolves), stuck=' + stuck); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
