/* The exhibition fight that opens the intro: THE LEECH against THE SPITTER in The Pit, run by the real combat engine (src/combat.js) with
   scripted inputs and a fixed random seed, so it plays out the same way every time. It is its own Match object: no save, no money, no
   progression, no listeners outside the cinematic. Ticks are counted from the start of the scene; BELL is when the fighters are released. */
(function () {
  const B = window.BTK, C = B.Cine;
  const BELL = 60, SPITTER_HP = 14, LEECH_HP = 24, MID = 600;      // the broadcast joins late: both are worn down, so the lunge finishes it
  // [from, to, side, button] after the bell: spit -> blocked, close in, bite, high bite, her bite -> blocked, PARASITIC LUNGE
  const SCRIPT = [[2, 20, 0, 'right'], [6, 7, 1, 'high'], [20, 48, 0, 'block'], [50, 82, 0, 'right'], [86, 87, 0, 'atk'], [104, 105, 0, 'high'], [136, 137, 1, 'atk'], [140, 184, 0, 'block'], [196, 197, 0, 'sp1']];
  const seeded = (f, fn) => { const real = Math.random; Math.random = () => (f.seed = (f.seed * 1664525 + 1013904223) % 4294967296) / 4294967296; try { return fn(); } finally { Math.random = real; } };
  function create(onSound) {
    const m = new B.Match(B.creatures.leechFirst, B.creatures.spitter, { noReady: true });
    const [a, b] = m.fighters; a.x = MID - 105; b.x = MID + 105; b.hp = SPITTER_HP; a.hp = LEECH_HP; a.bio = 100;
    const f = { m, seed: 5, n: 0, cam: MID - 240, sound: onSound || (() => {}), koAt: -1 };
    m.on('sfx', n => f.sound(n));
    return f;
  }
  /** play the fight forward to scene tick `to` (never backwards: ask for a new one) */
  function advance(f, to) {
    while (f.n < to) {
      const t = f.n++, m = f.m, F = m.fighters, k = t - BELL;
      if (k === 0) { m.phase = 'fight'; F.forEach(x => { x.state = 'idle'; }); }
      if (k < 0) { m.frame++; seeded(f, () => F.forEach((x, i) => x.update(B.emptyInput(), F[1 - i]))); }
      else {
        const inp = [B.emptyInput(), B.emptyInput()];
        SCRIPT.forEach(([t0, t1, side, key]) => { if (k >= t0 && k < t1) { inp[side][key] = true; if (k === t0) inp[side].pressed[key] = true; } });
        seeded(f, () => m.step(inp[0], inp[1]));
      }
      m.pops = []; m.call = null; F.forEach(x => { x.flash = 0; });      // no damage numbers, coaching call-outs or white hit flashes on a broadcast
      if (f.koAt < 0 && m.phase !== 'fight' && k > 0) f.koAt = t;
      const want = Math.max(0, Math.min(1200 - 480, (F[0].x + F[1].x) / 2 - 240)); f.cam += (want - f.cam) * 0.08;
    }
    return f;
  }
  C.introFight = { create, advance, BELL };
})();
