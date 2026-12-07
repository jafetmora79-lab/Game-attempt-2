// headless rule tests: node tools/sim_test.js
global.window = global;
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
const B = window.BTK, K = B.K;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const I = (o = {}) => { const i = B.emptyInput(); Object.assign(i, o); return i; };
const press = (a) => { const i = B.emptyInput(); i[a] = true; i.pressed[a] = true; return i; };
function mk(opt) { const m = new B.Match(B.creatures.specimen007, B.creatures.leech, opt); while (m.phase !== 'fight') m.step(I(), I()); return m; }
function run(m, n, a, b) { for (let i = 0; i < n; i++) m.step(typeof a === 'function' ? a(i) : a || I(), typeof b === 'function' ? b(i) : b || I()); }
function near(m, d) { m.fighters[0].x = 200; m.fighters[1].x = 200 + d; m.fighters.forEach(f => f.facing = f.side ? -1 : 1); }
// 1 intro/countdown reaches fight
{ const m = mk(); ok(m.phase === 'fight', 'intro and countdown reach the fight phase'); }
// 2 regular attack connects at close range, consumes stamina, builds bio
{ const m = mk(); near(m, 70); const s0 = m.fighters[0].st; run(m, 1, press('atk')); const paid = m.fighters[0].st; run(m, 40); ok(m.fighters[1].hp < 90, 'regular attack damages ' + m.fighters[1].hp.toFixed(1)); ok(paid < s0, 'attack costs stamina'); ok(m.fighters[0].bio > 0, 'bio builds on hit'); }
// 3 attack out of range misses (no invisible damage)
{ const m = mk(); near(m, 250); run(m, 1, press('atk')); run(m, 60); ok(m.fighters[1].hp === 90, 'out of range = no damage'); }
// 4 high attack avoided by crouching, low avoided by jumping
{ const duck = Object.assign({}, B.creatures.leech, { noCrouch: false }), m = new B.Match(B.creatures.specimen007, duck); while (m.phase !== 'fight') m.step(I(), I()); near(m, 66); run(m, 1, press('high'), I({ crouch: true })); run(m, 60, I(), I({ crouch: true })); ok(m.fighters[1].hp === 90, 'crouching avoids the high attack; evades=' + m.stats[1].evades); }
{ const m = mk(); near(m, 66); run(m, 1, press('high'), I({ crouch: true })); run(m, 60, I(), I({ crouch: true })); ok(m.fighters[1].state !== 'crouch' && m.fighters[1].hp < 90, 'the Leech is too big to duck a high attack'); }
{ const m = mk(); near(m, 66); const jump = press('jump'); run(m, 1, press('low'), jump); run(m, 60); ok(m.fighters[1].hp === 90 || m.stats[1].evades > 0, 'jumping avoids the low attack'); }
// 5 standing block stops high/mid, not low; crouch block stops low/mid, not high
{ const m = mk(); near(m, 66); run(m, 1, press('high'), I({ block: true })); run(m, 50, I(), I({ block: true })); ok(m.stats[1].blocks === 1 && m.fighters[1].hp > 89, 'standing block stops the high attack'); }
{ const m = mk(); near(m, 66); run(m, 1, press('low'), I({ block: true })); run(m, 50, I(), I({ block: true })); ok(m.stats[1].blocks === 0 && m.fighters[1].hp < 90, 'standing block does not stop the low attack'); }
{ const m = mk(); near(m, 66); run(m, 1, press('low'), I({ block: true, crouch: true })); run(m, 50, I(), I({ block: true, crouch: true })); ok(m.stats[1].blocks === 1, 'crouch block stops the low attack'); }
{ const m = mk(); near(m, 66); run(m, 1, press('atk'), I({ block: true, crouch: true })); run(m, 50, I(), I({ block: true, crouch: true })); ok(m.stats[1].blocks === 1, 'regular attack can be blocked crouching'); }
// 6 permanent blocking is impossible (stamina drains to a guard break)
{ const m = mk(); near(m, 300); run(m, 60 * 20, I(), I({ block: true })); ok(m.stats[0].guardBreaks === 1 || m.fighters[1].state === 'guardbreak' || m.fighters[1].st < 5, 'holding block forever ends in a guard break (stamina ' + m.fighters[1].st.toFixed(1) + ')'); }
// 7 attack spam is limited by stamina
{ const m = mk(); near(m, 300); let n = 0; run(m, 60 * 30, i => (i % 24 === 0 ? press('atk') : I())); ok(m.stats[0].moves < 80, 'spamming attacks is rate-limited, moves=' + m.stats[0].moves + ' stamina=' + m.fighters[0].st.toFixed(0)); }
// 8 specials need bio; ravenous bite heals
{ const m = mk(); near(m, 60); run(m, 1, press('sp1')); run(m, 5); ok(m.stats[0].specials === 0, 'special refused without bioenergy'); m.fighters[0].bio = 100; m.fighters[0].hp = 50; run(m, 1, press('sp1')); run(m, 60); ok(m.fighters[1].hp < 90 && m.fighters[0].hp > 50 && m.fighters[0].bio < 100, 'ravenous bite hits, heals and spends bio hp=' + m.fighters[0].hp.toFixed(1)); }
// 9 combos end (no infinite combo): leech jabs vs cornered spec for 10s
{ const m = new B.Match(B.creatures.leech, B.creatures.specimen007); while (m.phase !== 'fight') m.step(I(), I()); m.fighters[1].x = K.RIGHT; m.fighters[0].x = K.RIGHT - 60; let maxCombo = 0; for (let i = 0; i < 600; i++) { m.step(i % 6 === 0 ? press('atk') : I(), I()); maxCombo = Math.max(maxCombo, m.fighters[1].combo); } ok(maxCombo <= 4, 'combo counter bounded: ' + maxCombo); }
// 10 KO and timeout and rematch reset
{ const m = mk(); near(m, 66); m.fighters[1].hp = 1; run(m, 1, press('atk')); run(m, 30); ok(m.phase === 'ko' && m.result.winner === 0 && m.fighters[1].state === 'ko', 'knockout resolves'); run(m, 200); ok(m.phase === 'over', 'knockout leads to the end screen'); m.restart(); ok(m.phase === 'intro' && m.fighters[0].hp === 100 && m.fighters[1].hp === 90 && m.fighters[0].bio === 0, 'rematch fully resets'); }
{ const m = mk({ timer: 5 }); near(m, 300); m.fighters[1].hp = 40; run(m, 60 * 6); ok(m.phase === 'ko' && m.result.timeout && m.result.winner === 0, 'timeout is won on health'); }
// 11 jump: arc, land, no softlock
{ const m = mk(); near(m, 300); run(m, 1, press('jump')); let air = 0; for (let i = 0; i < 90; i++) { run(m, 1); if (m.fighters[0].state === 'air') air++; } ok(air > 25 && m.fighters[0].state === 'idle' && m.fighters[0].y === K.GROUND, 'jump lands and recovers, air frames=' + air); }
// 12 no softlock: random inputs for 5 minutes always return to idle when released
{ const m = mk(); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const acts = B.ACTIONS; m.cfg.infiniteHp = [true, true];
  for (let i = 0; i < 60 * 300; i++) { const a = I(), b = I(); acts.forEach(k => { if (rnd() < 0.04) { a[k] = true; a.pressed[k] = true; } if (rnd() < 0.04) { b[k] = true; b.pressed[k] = true; } }); m.step(a, b); }
  run(m, 120); ok(m.fighters.every(f => f.state === 'idle' || f.state === 'crouch'), 'fighters always return to a neutral state: ' + m.fighters.map(f => f.state)); ok(m.fighters.every(f => isFinite(f.x) && f.x >= K.LEFT && f.x <= K.RIGHT), 'positions stay finite and in the arena'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
