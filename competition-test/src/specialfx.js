/* THE SPECIAL MOMENT. A special that has an entry in DEFS gets: a short freeze with the camera pushing in on the attacker, its own wind-up frames, the move's name,
   then (when it lands) its own impact and a moment of slow motion. Presentation only: the match is simply not stepped during the freeze and stepped less often during the
   slow motion, so damage, frames, costs and the dice are exactly what they were. src/main.js calls holds() before stepping, after() after it, and the draw hooks.
   Kinds: 'bite' (giant jaws), 'lash' (whip cracks), 'storm' (a volley of giant tendrils, one real hit), 'guard' (a wall of bone that rams), 'slam' (the floor
   breaks open out to the move's reach, hit or miss), 'breaker' (a bone vice snaps shut), 'dash' (afterimages and crossing blades;
   down = the slash falls from above; 'rend' is its leaping cousin), 'phantom' (it dissolves into smoke and strikes from nowhere). The final form's moves are ULTIMATES: blackout, burning eyes,
   a face cut-in, then the wind-up. The art comes from tools/anim/special_import.py. */
(function () {
  const B = window.BTK = window.BTK || {};
  const R = { fighter: (ctx, f) => B.Render.fighter(ctx, f) };
  const FX = B.SpecialFX = {};
  const W = 480, H = 270;
  const SEVEN = 'assets/sprites/specimen007/';
  // dur = frozen wind-up ticks, from = where the arena part of it begins, hold = frozen ticks after the hit, len = impact ticks, slow = slow-motion ticks
  const base = o => Object.assign({ dur: 48, from: 0, hold: 0, len: 34, slow: 30, size: 1 }, o);
  const bite = o => base(Object.assign({ kind: 'bite', cast: 'special1_cast', fx: 'assets/sprites/stage3/fx_bite' }, o));
  // eyes: [x from the anchor on the left-facing sheet, y from the anchor, radius]
  const ultimate = { ult: true, dur: 104, from: 54, zoom: 0.55, up: 20, aura: SEVEN + 'fx_storm', cut: SEVEN + 'cutin', eyes: [[1, -70, 4], [-12, -64, 3]] };
  // the Juggernaut line: bone and rubble, no tendrils. motes = what is drawn into the attacker
  const DUST = ['#c9a276', '#f0d8a8'];
  const guard = o => base(Object.assign({ kind: 'guard', cast: 'special1_cast', fx: 'assets/sprites/jug3/fx_guard', motes: DUST, len: 36, slow: 28 }, o));
  const slam = o => base(Object.assign({ kind: 'slam', cast: 'special1_cast', fx: 'assets/sprites/jug4/fx_slam', motes: DUST, len: 36, slow: 28 }, o));
  const breaker = o => base(Object.assign({ kind: 'breaker', cast: 'special2_cast', fx: 'assets/sprites/jug5/fx_breaker', motes: DUST, len: 38, slow: 30 }, o));
  const SIX = 'assets/sprites/jug6/';
  // the final Juggernaut's ULTIMATES. tall = the cell of its rearing strips; ground = the eruption grows out of the floor; slab = where the point of the falling slab is
  const fortress = { ult: true, dur: 104, from: 54, zoom: 0.25, up: 44, aura: SIX + 'fx_storm', cut: SIX + 'cutin', eyes: [[-27, -49, 4]], motes: DUST, tall: { cell: [211, 147], anchor: [105, 137] } };
  // the Nightmare line: speed, blades and smoke
  const dash = o => base(Object.assign({ kind: 'dash', cast: 'special1_cast', fx: 'assets/sprites/nm3/fx_dash', dur: 40, len: 30, slow: 26 }, o));
  const phantom = o => base(Object.assign({ kind: 'phantom', cast: 'special2_cast', fx: 'assets/sprites/nm5/fx_phantom', motes: ['#7a0e2c', '#c8162c'], len: 34, slow: 30 }, o));
  const rend = o => base(Object.assign({ kind: 'rend', cast: 'special1_cast', fx: 'assets/sprites/nm4/fx_rend', trail: 'assets/sprites/nm3/fx_dash', dur: 42, len: 32, slow: 28 }, o));
  const NINE = 'assets/sprites/nm6/';
  // the final Nightmare's ULTIMATES
  const apex = { ult: true, dur: 104, from: 54, zoom: 0.35, up: 24, aura: NINE + 'fx_storm', cut: NINE + 'cutin', eyes: [[-35, -50, 3]], motes: ['#7a0e2c', '#f0d8a8'] };
  // the champions: 'lunge' (teeth and drawn blood), 'barrage' (painted acid), 'charge' (dust, then a butcher's cross cut)
  const champ = (kind, form, fx, o) => base(Object.assign({ kind, cast: 'special1_cast', fx: 'assets/sprites/' + form + '/' + fx }, o));
  const RUSHERS = ['dash', 'rend', 'phantom', 'lunge', 'charge', 'dive', 'glide'];
  const DEFS = FX.DEFS = {
    'leech|PARASITIC LUNGE': champ('lunge', 'leech', 'fx_lunge', { motes: ['#8a1018', '#e8342e'], len: 40, slow: 30 }),
    'spitter|CHEMICAL BARRAGE': champ('barrage', 'spitter', 'fx_barrage', { motes: ['#d8b414', '#ffe85a'], len: 30, slow: 18 }),
    'vesper|DIVING STRIKE': champ('dive', 'vesper', 'fx_dive', { motes: ['#7a0e2c', '#e0b89a'], len: 38, slow: 28, size: 1.2 }),
    'vesper|WING GLIDE': champ('glide', 'vesper', 'fx_glide', { cast: 'special2_cast', silent: true, size: 1.1 }),      // a dodge: no freeze, no cut-in
    'bastion|SEISMIC CRUSH': champ('crush', 'bastion', 'fx_crush', { motes: ['#c9a276', '#f08a1a'], len: 40, slow: 30, size: 1.25 }),
    'bastion|FORTRESS CHARGE': champ('charge', 'bastion', 'fx_ram', { cast: 'special2_cast', cells: [2, 0, 3, 1], motes: ['#c9a276', '#f08a1a'], len: 38, slow: 30, size: 1.3 }),
    'ravager|FRENZIED PURSUIT': champ('charge', 'ravager', 'fx_pursuit', { cells: [0, 1, 3, 2], air: true, motes: ['#7a0e2c', '#e8c8b0'], len: 36, slow: 28, size: 1.25 }),
    'ravager|HUNTING POUNCE': champ('charge', 'ravager', 'fx_pounce', { cast: 'special2_cast', cells: [1, 0, 2, 3], motes: ['#7a0e2c', '#e8c8b0'], len: 36, slow: 28, size: 1.25 }),
    'myceliarch|SPORE OVERLOAD': champ('spore', 'myceliarch', 'fx_overload', { ult: true, dur: 104, from: 54, zoom: 0.3, up: 10, cut: 'assets/sprites/myceliarch/cutin', eyes: [[-45, -50, 3]], motes: ['#9aa828', '#f0b030'], len: 36, slow: 26, size: 1.2 }),
    'myceliarch|TOXIC DISCHARGE': champ('barrage', 'myceliarch', 'fx_discharge', { cast: 'special2_cast', ult: true, dur: 104, from: 54, zoom: 0.3, up: 10, cut: 'assets/sprites/myceliarch/cutin', eyes: [[-45, -50, 3]], mouth: [92, 48], glob: 0.5, motes: ['#9aa828', '#f0b030'], len: 30, slow: 18, size: 1 }),
    'sovereign|EXTINCTION PROTOCOL': champ('tentacle', 'sovereign', 'fx_extinct', { ult: true, dur: 104, from: 54, zoom: 0.3, up: 10, cut: 'assets/sprites/sovereign/cutin', eyes: [[0, -108, 3]], motes: ['#c8162c', '#f0d8a8'], len: 40, slow: 30, size: 1.3 }),
    'sovereign|CORE DISCHARGE': champ('barrage', 'sovereign', 'fx_core', { cast: 'special2_cast', beam: true, thick: 1.7, head: 'assets/sprites/sovereign/fx_beamhead', ult: true, dur: 104, from: 54, zoom: 0.3, up: 10, cut: 'assets/sprites/sovereign/cutin', eyes: [[0, -108, 3]], mouth: [110, 74], cells: [2, -1, 3], castCell: -1, motes: ['#c8162c', '#f0d8a8'], len: 30, slow: 18, size: 1 }),
    'butcher|CRUSHING CHARGE': champ('charge', 'butcher', 'fx_charge', { motes: ['#c42a2a', '#e8c8b0'], len: 38, slow: 30, size: 1.3 }),
    'nm3|PREDATORY DASH': dash({ size: 1 }), 'nm4|PREDATORY DASH': dash({ size: 1.1 }),
    'nm4|AERIAL REND': rend({ size: 1.05, cast: 'special2_cast', tall: { cell: [136, 95], anchor: [68, 91] } }), 'nm5|AERIAL REND': rend({ size: 1.2, tall: { cell: [143, 92], anchor: [71, 88] } }),
    'nm5|PHANTOM STRIKE': phantom({ size: 1.1 }),
    'nm6|PHANTOM STRIKE': phantom(Object.assign({ size: 1.6, len: 46, slow: 42 }, apex, { cast: 'special1_cast' })),
    'nm6|APEX PREDATOR': base(Object.assign({ kind: 'storm', cast: 'special2_cast', fx: NINE + 'fx_storm', hold: 46, len: 92, slow: 36, ground: true }, apex)),
    'jug3|CARAPACE GUARD': guard({ size: 1 }), 'jug4|CARAPACE GUARD': guard({ size: 1.1 }),
    'jug4|SEISMIC SLAM': slam({ cast: 'special2_cast', size: 1 }), 'jug5|SEISMIC SLAM': slam({ size: 1.15 }), 'jug5|BONE BREAKER': breaker({ size: 1.1 }),
    'jug6|BONE BREAKER': breaker(Object.assign({ size: 1.6, len: 46, slow: 42 }, fortress, { cast: 'special1_cast' })),
    'jug6|LIVING FORTRESS': base(Object.assign({ kind: 'storm', cast: 'special2_cast', fx: SIX + 'fx_storm', hold: 46, len: 92, slow: 36, beat: 'ramhit', ground: true, slab: [42, 46] }, fortress)),
    'stage3|RAVENOUS BITE': bite({ size: 1 }), 'stage4|RAVENOUS BITE': bite({ size: 1.08 }), 'stage5|RAVENOUS BITE': bite({ size: 1.18 }),
    'specimen007|RAVENOUS BITE': bite(Object.assign({ size: 1.6, len: 44, slow: 42 }, ultimate)),
    'stage5|TENDRIL LASH': base({ kind: 'lash', cast: 'special2_cast', fx: 'assets/sprites/stage5/fx_lash', size: 1.1 }),
    'specimen007|TENDRIL LASH': base(Object.assign({ kind: 'storm', title: 'TENDRIL STORM', cast: 'special2_cast', fx: SEVEN + 'fx_storm', hold: 46, len: 92, slow: 36 }, ultimate))
  };
  // the storm's volley: [0 = straight stab, 1 = hooked tendril from above, height, size]
  const VOLLEY = [[0, 0, 1], [1, -14, 1], [0, 20, 0.85], [1, 6, 0.9], [0, -24, 0.9], [1, -22, 1.1], [0, 8, 1.15], [1, 0, 1.2]];
  const BEAT = 5;

  const folder = def => String(def.dir || '').split('/').filter(Boolean).pop();
  const defOf = (def, name) => DEFS[folder(def) + '|' + name];
  const art = {};
  const img = k => {
    if (!art[k] && typeof Image !== 'undefined') { const i = art[k] = new Image(); i.src = k + '.png?v=' + (B.VERSION || 1); }
    return art[k] && art[k].complete && art[k].naturalWidth ? art[k] : null;
  };

  let st = null;      // everything that belongs to the running match
  function track(m) {
    if (st && st.m === m && st.round === m.round) return st;
    st = { m, round: m.round, cast: null, impact: null, slow: 0, camX: 0, was: [null, null], hits: [0, 0], armed: [null, null], pend: [null, null], quake: [null, null], beams: {}, bm: [null, null], dg: null, due: null, hp: m.fighters.map(f => f.hp) };
    m.fighters.forEach((f, i) => {
      st.hits[i] = m.stats[i].hits.special; f.fxHeld = 0;
      ['special1', 'special2'].forEach(k => {
        const mv = f.def.moves[k], d = mv && defOf(f.def, mv.name); if (!d) return;
        [f.def.dir + d.cast, d.fx, d.aura, d.cut, d.trail, d.head].forEach(p => { if (p) img(p); });
      });
    });
    return st;
  }
  FX.state = () => st;
  FX.isUltimate = (def, name) => !!(defOf(def, name) || {}).ult;
  /** a volley ultimate whose hits are still arriving */
  FX.volleying = m => !!(st && st.m === m && st.impact && st.impact.d.kind === 'storm' && st.impact.t < st.impact.d.hold);
  FX.reset = () => { st = null; };

  /** the delay the freeze adds before a move's blow, so its recording still lands on the strike (src/voices.js) */
  FX.holdSec = (id, name) => {
    const f = st && st.m.fighters.find(x => x.def.id === id && defOf(x.def, name));
    return f ? defOf(f.def, name).dur / 60 : 0;
  };

  const roar = f => { if (B.Voices && B.Voices.roar) B.Voices.roar(f.def.id); };
  /* HIT BY HIT. The match still takes a special's damage in one blow (balance, KO and the AI are untouched); what the player SEES is that same total dealt
     over the hits of the impact animation: the bar drains and a number appears on each one. BEATS = the impact ticks at which each kind visibly connects. */
  const BEATS = { bite: [2, 6, 12], lash: [2, 6, 11], lunge: [5, 12, 19, 26], charge: [1, 5, 11], dive: [1, 4, 9], crush: [1, 6, 12], spore: [1, 7, 13], tentacle: [1, 6, 12], dash: [1, 6], rend: [4, 8, 12], phantom: [1, 5, 10], breaker: [2, 5, 10], guard: [1, 8], slam: [1, 6, 12], barrage: [0] };
  const BEAM = [0, 5, 10];      // a ray keeps burning; a thrown glob is one splash
  /** [tick, weight] of each hit. A volley ends on its finisher, which is the biggest; everything else opens hardest and tails off */
  const beatsOf = d => {
    if (d.kind === 'storm') return [0, 2, 4, 6].map(k => [k * BEAT + 2, 1]).concat([[d.hold, 3.5]]);      // every other tendril counts, so no hit reads as a scratch
    const at = d.beam ? BEAM : BEATS[d.kind] || [0];
    return at.map((t, k) => [t, at.length - k * 0.5]);
  };
  /** whole numbers that add up to the total, never a zero hit */
  const split = (total, beats) => {
    const n = Math.max(1, Math.min(beats.length, total)), use = beats.slice(beats.length - n), sum = use.reduce((a, b) => a + b[1], 0);
    let left = total;
    return use.map((b, k) => { const v = k === n - 1 ? left : Math.max(1, Math.min(left - (n - 1 - k), Math.round(total * b[1] / sum))); left -= v; return { t: b[0], v }; });
  };
  const owed = (m, i) => { const f = m.fighters[i]; if (f) f.fxHeld = 0; return f; };
  /** one hit of the split: give the health bar its share and float its number */
  const land = (s, i, q) => {
    const f = s.m.fighters[i]; f.fxHeld = Math.max(0, f.fxHeld - q.v); f.flash = 3;
    const k = q.k; s.m.pops.push({ x: f.x + [-22, 14, -4, 28, -34, 8, -14, 34, -28][k % 9], y: f.y - 70 - (k % 3) * 11, text: String(q.v), col: q.v >= 5 ? '#f5b53a' : '#f0e8d0', life: 34, num: true });
  };
  const runBeats = (s, p) => {
    const d = s.due; if (!d) return;
    while (d.list.length && (!p || p.t >= d.list[0].t)) land(s, d.i, d.list.shift());
    if (!d.list.length) { owed(s.m, d.i); s.due = null; }
  };
  /** a special connected: take back the single number the match floated and owe it in pieces */
  const oweHits = (s, m, i, d, total) => {
    runBeats(s, null);
    const f = m.fighters[i], n = String(Math.round(total));
    for (let k = m.pops.length - 1; k >= 0; k--) if (m.pops[k].num && m.pops[k].text === n) { m.pops.splice(k, 1); break; }
    const list = split(Math.max(1, Math.round(total)), beatsOf(d)); list.forEach((q, k) => { q.k = k; });
    f.fxHeld = total; s.due = { i, list };
    const rest = list.reduce((a, q) => a + q.v, 0); s.due.list[list.length - 1].v += Math.max(0, Math.round(total) - rest);
  };

  /** true = leave the match where it is this tick */
  FX.holds = function (game) {
    if (!game.match) return false;
    const s = track(game.match), p = s.impact;
    s.quake.forEach((q, i) => { if (q && ++q.t > 34) s.quake[i] = null; });
    if (p) {
      p.t++; runBeats(s, p);
      if (p.d.kind === 'storm') { if (p.t % BEAT === 2 && p.t < p.d.hold - 3) B.sound(p.d.beat || 'lashcrack'); if (p.t === p.d.hold) B.sound('ultboom'); }
      if (p.t >= p.d.len) s.impact = null;
    }
    if (!s.impact) runBeats(s, null);
    const c = s.cast;
    if (c) {
      c.t++;
      if (c.d.kind === 'guard' && (c.t === 8 || c.t === 18 || c.t === 28)) B.sound('shellclack');      // the plates close
      if (c.d.ult) { if (c.t === 20) B.sound('cutin'); if (c.t === c.d.from) { B.sound('cast'); roar(s.m.fighters[c.side]); } }
      if (c.t < c.d.dur) return true;
      s.cast = null;
    }
    if (s.impact && s.impact.t < s.impact.d.hold) return true;
    if (s.slow > 0) { s.slow--; return s.slow % 3 !== 0; }
    return false;
  };

  /** after a step: did a special start, did it land? */
  const DG = 100;      // length of the final-defeat moment
  function defeatMoment(m, s) {
    const r = m.result, L = m.phase === 'ko' && r && !r.timeout && r.winner >= 0 ? m.fighters[1 - r.winner] : null, fxd = L && L.finalKo && L.def.defeatFX;
    if (!fxd) { if (m.phase !== 'ko') s.dg = null; return; }
    let g = s.dg;
    if (!g) g = s.dg = { t: -1, parts: [], shards: [], gone: false };
    if (g.t < 0) {
      if ((L.state === 'ko' && !L.koFly && L.anim === 'ko' && L.animT >= 88) || m.koT >= 140) { g.t = 0; g.x = L.x + L.facing * (64 - 85); g.floor = L.ground; g.y = g.floor - 30; g.dir = L.facing; }
      return;
    }
    g.t++;
    if (g.t < 40 && g.t % 2 === 0) g.parts.push({ x: g.x + (Math.random() - 0.5) * 50, y: g.floor - 4 - Math.random() * 18, vx: (Math.random() - 0.5) * 0.3, vy: -0.25 - Math.random() * 0.35, life: 40 + Math.random() * 30, c: Math.random() < 0.5 ? '#ff6a55' : '#ffd7a8' });
    if (g.t === 40 && !g.gone) {      // the gem bursts (frame 5 of the painted `gem` strip)
      g.gone = true; B.sound('bladex'); m.shake && m.shake(3);
      for (let i = 0; i < 16; i++) g.parts.push({ x: g.x + 6, y: g.floor - 60, vx: (Math.random() - 0.5) * 3.4, vy: -Math.random() * 2.6, life: 30 + Math.random() * 20, c: i % 2 ? '#ffe0a0' : '#ff6a55', grav: 0.06 });
    }
    g.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += p.grav || 0; p.life--; });
    g.parts = g.parts.filter(p => p.life > 0);
  }
  FX.after = function (game) {
    if (!game.match) return;
    const s = track(game.match), m = s.m;
    defeatMoment(m, s);
    m.fighters.forEach((f, i) => {
      const mv = f.state === 'move' ? f.moveDef : null, id = mv ? f.moveId : null;
      if (id && id !== s.was[i]) {
        const d = defOf(f.def, mv.name);
        if (d) {
          s.quake[i] = null; s.armed[i] = d; s.pend[i] = d.silent ? null : { d, name: d.title || mv.name };
        }
      }
      const pd = s.pend[i];
      if (pd && mv) {      // the freeze comes when the real wind-up is DONE, just before the strike frame: the body is never played twice
        const a0 = mv.active ? mv.active[0] : 0;
        if (a0 <= 0 || (f.seq === a0 - 1 && f.tick >= mv.ticks[f.seq] - 1)) {
          s.pend[i] = null; s.cast = { side: i, t: 0, d: pd.d, name: pd.name }; s.slow = 0; s.impact = null;
          if (pd.d.ult) B.sound('ultcast'); else { B.sound('cast'); roar(f); }
        }
      }
      if (!id) s.pend[i] = null;
      const a = s.armed[i];
      if (id && a && (a.kind === 'slam' || a.kind === 'crush') && f.activeNow && !s.quake[i]) {      // the floor breaks whether or not it catches anyone
        const r = f.hitRect;
        s.quake[i] = { t: 0, d: a, x: f.x, floor: f.ground, face: f.facing, reach: Math.abs((f.facing > 0 ? r.x1 : r.x0) - f.x) };
        B.sound('quake');
      }
      if (id && a && !s.cast && f.moveDef.vx && f.moveDef.vx[f.seq] > 0 && RUSHERS.includes(a.kind)) { s.rush = s.rush || [0, 0]; if (!s.rush[i]) { s.rush[i] = 1; B.sound(a.kind === 'phantom' ? 'vanish' : 'rush'); } }
      if (!id && s.rush) s.rush[i] = 0;
      s.was[i] = id;
      const n = m.stats[i].hits.special;
      if (n > s.hits[i] && s.armed[i]) {
        const o = m.fighters[1 - i], d = s.armed[i];
        s.impact = { side: i, t: 0, d, x: o.x, y: o.y - o.lift - 44, floor: o.ground, face: f.facing }; const lost = (s.hp[1 - i] || 0) - o.hp; if (lost > 0) { oweHits(s, m, 1 - i, d, lost); runBeats(s, s.impact); } s.slow = d.slow; if (d.kind !== 'barrage') s.armed[i] = null; else s.armed[i] = Object.assign({}, d, { slow: 0 });      // every glob splashes, only the first slows time
        if (d.kind === 'lash') B.sound('lashcrack'); else if (d.kind === 'lunge') B.sound('crunch'); else if (d.kind === 'barrage') B.sound('spit'); else if (d.kind === 'charge' || d.kind === 'crush') B.sound('bonecrash'); else if (d.kind === 'dive') B.sound('bladex'); else if (d.kind === 'spore') B.sound('spit'); else if (d.kind === 'tentacle') B.sound('bonecrash'); else if (d.kind === 'guard') B.sound('bonecrash'); else if (d.kind === 'dash' || d.kind === 'rend' || d.kind === 'phantom') { B.sound('bladex'); if (d.ult) B.sound('ultboom'); } else if (d.kind === 'bite' || d.kind === 'breaker') { B.sound(d.kind === 'bite' ? 'crunch' : 'bonecrash'); if (d.ult) B.sound('ultboom'); }
      }
      s.hits[i] = n;
      s.hp[1 - i] = m.fighters[1 - i].hp;
      if (!id && !(m.projectiles || []).some(q => q.side === i)) s.armed[i] = null;      // after the hit check: the last glob can land on the tick it disappears
    });
    m.fighters.forEach((f, i) => {      // a beam is born on the release frame, even when the target is so close that the glob hits on the same tick
      const mv = f.state === 'move' ? f.moveDef : null, d = mv && defOf(f.def, mv.name);
      if (!d || !d.beam || !mv.spawn || !mv.spawn.length) { if (!mv) s.bm[i] = null; return; }
      if (f.seq < mv.spawn[0].seq || (f.seq === mv.spawn[0].seq && f.tick < 1) || s.bm[i]) return;      // the glob leaves on the tick after the release frame begins
      s.bm[i] = 1;
      const foe = m.fighters[1 - i], dir = f.facing, edge = foe.hurts && foe.hurts.length ? (dir > 0 ? Math.min.apply(null, foe.hurts.map(h => h.x0)) : Math.max.apply(null, foe.hurts.map(h => h.x1))) : f.x + dir * 200;
      s.n = (s.n || 0) + 1; s.beams['b' + s.n] = { d, own: f, name: mv.name, dir, age: 0, over: 0, end: null, hx: f.x + dir * 110, hy: f.y, edge, mv, hid: f.moveId, side: i, t: 0, tail: 0, anim: mv.anim, fr: mv.seq[mv.spawn[0].seq] };
    });
    Object.keys(s.beams).forEach(k => {
      const b = s.beams[k], o = b.own, q = (m.projectiles || []).find(p => p.owner === o && p.mv === b.mv); b.t++;
      if (q) { b.hx = q.x + q.dir * 11; b.had = true; b.age++; }
      else if (!b.end) {
        b.age = Math.min(b.age, 4);      // landing (or leaving the room) gives the ray a fresh short surge before it drains
        if (b.had && (b.hx < -20 || b.hx > 500)) b.end = 'out';      // flew out of the room
        else { b.end = 'hit'; if (!b.had) b.hx = b.edge; }      // landed: on the target's near edge when it struck the same tick
      } else { b.age++; if (b.end === 'out') b.hx += b.dir * 3.6; }      // a miss keeps flying on its own
      if (b.age > 10) {      // the tail lets go of the chest: it runs into the target when it hit, and drifts away slowly when it missed
        b.tail += b.end === 'hit' ? 9 : q || b.end === 'out' ? 2.6 : 9;
        const cx = o.x + b.dir * b.tail;
        if (b.end && (Math.abs(b.hx - o.x) <= b.tail || cx < -80 || cx > 560)) delete s.beams[k];
      }
    });
  };

  /** painted projectiles replace the engine's own little orb */
  FX.hides = p => { const d = p.owner && p.mv && defOf(p.owner.def, p.mv.name); return !!(d && d.kind === 'barrage'); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => k * k * (3 - 2 * k);
  const live = m => (st && st.m === m ? st : null);
  /** camera push-in on the caster: call inside a save(), before the world is drawn. camX = the match camera */
  FX.zoom = function (ctx, m, camX) {
    const s = live(m); if (!s) return;
    s.camX = camX;
    const g = s.dg;
    if (g && g.t >= 0) {      // the final defeat: in on the fallen body while its gem goes
      const k = ease(clamp(Math.min(g.t / 16, (DG - g.t) / 14), 0, 1)), z = 1 + k * 0.9, x = g.x - camX, y = g.floor - 38;
      const vx = clamp(x - W / z / 2, 0, W - W / z), vy = clamp(y - H / z / 2, 0, H - H / z);
      ctx.scale(z, z); ctx.translate(-vx, -vy); return;
    }
    const c = s.cast; if (!c || c.t < c.d.from) return;
    const u = c.t - c.d.from, f = m.fighters[c.side], k = ease(clamp(Math.min(u / 12, (c.d.dur - c.t) / 8), 0, 1)), z = 1 + k * (c.d.zoom || 1);
    const x = f.x - camX + f.facing * 20, y = f.y - f.lift - 38 - (c.d.up || 0);
    const vx = clamp(x - W / z / 2, 0, W - W / z), vy = clamp(y - H / z / 2, 0, H - H / z);
    ctx.scale(z, z); ctx.translate(-vx, -vy);
  };
  /** darken everything behind the fighters */
  FX.dim = function (ctx, m) {
    const s = live(m); if (!s) return;
    const p = s.impact;
    const a = s.cast ? Math.min(0.72, s.cast.t / 10) : p ? (p.d.kind === 'storm' ? 0.7 * clamp((p.d.len - p.t) / 30, 0, 1) : 0.5 * (1 - p.t / p.d.len)) : 0;
    if (a > 0) { ctx.fillStyle = 'rgba(14,0,6,' + a.toFixed(2) + ')'; ctx.fillRect(-8, -8, W + 16, H + 16); }
  };

  /** the wind-up strip, brightened like every other sheet of the form (render.js R.lift) */
  const strips = {};
  const strip = (def, name) => {
    const k = def.dir + name; if (strips[k]) return strips[k];
    const im = img(k); if (!im) return null;
    if (!def.bright) return (strips[k] = im);
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.filter = 'brightness(' + def.bright + ') saturate(1.12)'; g.drawImage(im, 0, 0);
    return (strips[k] = c);
  };
  /** how a fighter should be drawn right now (never changes the fighter itself) */
  FX.pose = function (f, m) {
    const s = live(m); if (!s) return f;
    const i = m.fighters.indexOf(f), p = s.impact;
    if (s.dg && s.dg.t >= 0 && f.finalKo && f.def.anims.gem) { const k = Math.min(7, s.dg.t / 11 | 0); return Object.create(f, { anim: { value: 'gem' }, frame: { value: () => k } }); }      // the gem is torn out of the heap and bursts
    if (p && p.side !== i) {
      if (p.d.kind === 'storm' && p.t < p.d.hold) {      // every tendril of the volley rocks the target
        const on = p.t % BEAT === 2 || p.t % BEAT === 3;
        return Object.create(f, { flash: { value: on ? 3 : 0 }, x: { value: f.x + (on ? p.face * 3 : 0) } });
      }
      if (p.t > 5 && f.flash > 0) return Object.create(f, { flash: { value: 0 } });      // the white hit flash must not be stretched by the slow motion
    }
    const mv = f.state === 'move' ? f.moveDef : null;
    const bare = mv && mv.trail && defOf(f.def, mv.name) ? { moveDef: { value: Object.assign({}, mv, { trail: false }) } } : null;      // the painted tendril replaces the old drawn streak
    const bm = Object.keys(s.beams).map(k => s.beams[k]).find(b => b.own === f);
    if (bm && !s.cast && (f.state === 'move' || (f.state === 'idle' && Math.abs(f.vx || 0) < 0.01)))      // he stays in the firing pose for as long as the ray lives, with a small kick back
      return Object.create(f, { anim: { value: bm.anim }, frame: { value: () => bm.fr }, moveDef: { value: null }, x: { value: f.x - f.facing * recoil(bm) } });
    const c = s.cast;
    if (!c || c.side !== i) return bare ? Object.create(f, bare) : f;
    const u = Math.max(0, c.t - c.d.from), shake = u > 6 ? (c.t % 4 < 2 ? 1 : -1) : 0;
    if (!c.d.ult) return Object.create(f, Object.assign({ x: { value: f.x + shake } }, bare || {}));      // the real, frozen last wind-up frame
    const sheet = strip(f.def, c.d.cast); if (!sheet) return f;
    f.def.sheets[c.d.cast] = sheet;
    const n = Math.round(sheet.width / f.def.cell[0]), k = n - 1;      // an ultimate holds the apex pose of its cast strip
    const tall = c.d.tall, def = tall ? Object.create(f.def, { anims: { value: Object.assign({}, f.def.anims, { [c.d.cast]: tall }) } }) : f.def;
    return Object.create(f, { def: { value: def }, anim: { value: c.d.cast }, frame: { value: () => k }, x: { value: f.x + shake }, moveDef: { value: null } });
  };

  /** one cell of an effects strip (cw x ch), centred on x, y */
  const stamp = (ctx, im, cw, ch, i, x, y, scale, alpha, flip, turn) => {
    if (!im || alpha <= 0 || scale <= 0) return;
    const w = Math.round(cw * scale), h = Math.round(ch * scale);
    ctx.save(); ctx.globalAlpha = Math.min(1, alpha); ctx.translate(Math.round(x), Math.round(y)); if (turn) ctx.rotate(turn); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, i * cw, 0, cw, ch, -(w >> 1), -(h >> 1), w, h); ctx.restore();
  };
  const cell = (ctx, im, i, x, y, scale, alpha, flip) => stamp(ctx, im, 112, 112, i, x, y, scale, alpha, flip);
  const KEY = d => d.cells || [0, 1, 2, 3];      // charge cells: cross cut, chop arc, chips, dust
  /** a cell that rests on the ground (guard 0 bone wall, 1 burst, slam all four) */
  const planted = (ctx, im, i, x, floor, scale, alpha, flip) => cell(ctx, im, i, x, floor - 52 * scale, scale, alpha, flip);
  const dust = (ctx, d, i, x, floor, yAir, scale, alpha, flip) => d.air ? cell(ctx, img(d.fx), i, x, yAir, scale, alpha, flip) : planted(ctx, img(d.fx), i, x, floor, scale, alpha, flip);
  /** storm cells: 0 straight tendril (points left), 1 hooked tendril from above, 2 fan of tendrils, 3 cross slash, 4 blood and bone, 5 shockwave */
  const big = (ctx, im, i, x, y, scale, alpha, flip, turn) => stamp(ctx, im, 192, 128, i, x, y, scale, alpha, flip, turn);

  /** behind the fighters, world coordinates: what erupts from the final form */
  FX.behind = function (ctx, m) {
    const s = live(m); if (!s) return;
    const c = s.cast, p = s.impact;
    m.fighters.forEach((f, i) => {      // afterimages trail the rush; where it vanished, smoke is left behind
      const d = s.armed[i] || (s.impact && s.impact.side === i && s.impact.d); if (!d || s.cast || f.state !== 'move' || !RUSHERS.includes(d.kind)) return;
      const vx = f.moveDef.vx || [], rushing = (vx[f.seq] || 0) > 0.6; if (!rushing) return;
      const ghost = d.kind === 'phantom';
      for (let k = 3; k >= 1; k--) {
        ctx.save(); ctx.globalAlpha = (ghost ? 0.5 : 0.42) - k * 0.1;
        R.fighter(ctx, Object.create(f, Object.assign({ x: { value: f.x - f.facing * k * (ghost ? 30 : 20) * (d.size || 1) }, flash: { value: 0 } }, ghost ? { anim: { value: 'idle' }, frame: { value: () => 0 } } : null)));
        ctx.restore();
      }
      if (ghost) cell(ctx, img(d.fx), 0, f.x - f.facing * 40, f.ground - 30, d.size, 0.8, f.facing > 0);
      else if (d.kind === 'charge') dust(ctx, d, KEY(d)[3], f.x - f.facing * 66, f.ground + 4, f.y - f.lift - 40, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'dive') cell(ctx, img(d.fx), 3, f.x - f.facing * 40, f.y - f.lift - 36, d.size * 0.9, 0.85, f.facing > 0);
      else if (d.kind === 'glide') cell(ctx, img(d.fx), 0, f.x - f.facing * 60, f.y - f.lift - 34, d.size, 0.8, f.facing > 0);
      else if (d.kind === 'lunge') cell(ctx, img(d.fx), 1, f.x - f.facing * 52, f.y - f.lift - 28, d.size, 0.85, f.facing > 0);
      else cell(ctx, img(d.trail || d.fx), 0, f.x - f.facing * 46, f.y - f.lift - 32, d.size, 0.85, f.facing > 0);
    });
    if (c && c.d.kind === 'slam' && c.t - c.d.from >= 16) {      // the ground already groans under it
      const u = c.t - c.d.from, f = m.fighters[c.side];
      planted(ctx, img(c.d.fx), 1, f.x + f.facing * 20, f.ground + 22, c.d.size * (0.7 + (u - 16) / 50), clamp((u - 16) / 10, 0, 1), f.facing > 0);
    }
    if (c && c.d.kind === 'barrage' && c.t - c.d.from >= 12) {      // acid drips and pools under it
      const u = c.t - c.d.from, f = m.fighters[c.side];
      if (c.d.castCell == null) planted(ctx, img(c.d.fx), 2, f.x + f.facing * 8, f.ground + 10, c.d.size * (0.6 + (u - 12) / 28), clamp((u - 12) / 12, 0, 0.95), f.facing > 0);
    }
    if (c && c.d.ult && c.d.aura && c.t >= c.d.from) {
      const u = c.t - c.d.from, f = m.fighters[c.side], im = img(c.d.aura), k = ease(clamp((u - 8) / 18, 0, 1));
      big(ctx, im, 5, f.x, f.y - 6, 0.5 + u / 36, 1 - Math.max(0, u - 30) / 20, false);
      if (c.d.kind === 'storm' && u >= 8) { const z = 0.5 + 0.9 * k; big(ctx, im, 2, f.x - f.facing * 22, c.d.ground ? f.ground + 4 - 56 * z * k : f.y - 76 * k, z, 1, f.facing > 0); }
    }
    if (!c && p && p.d.kind === 'storm') {
      const f = m.fighters[p.side];
      big(ctx, img(p.d.aura), 2, f.x - f.facing * 22, p.d.ground ? f.ground - 74 : f.y - 76, 1.4, clamp((p.d.hold + 8 - p.t) / 10, 0, 1), f.facing > 0);
    }
  };

  /** over the fighters, world coordinates.
      Bite cells: 0 jaws (open to the left), 1 bite marks, 2 blood, 3 ring. Lash cells: 0 whip-crack streak, 1 barbed tip (points left), 2 slash burst */
  /* ---- the Core Discharge ray: three parts (origin flare, body, endpoint) that share one axis ---- */
  const CORES = [[12, -86], [20, -73], [18, -62], [5, -63], [7, -52], [20, -74]];      // the chest core in each frame of special2, in sprite pixels from the feet anchor (facing right): the light follows it
  const recoil = b => Math.max(0, 8 - b.t) / 8 * 2;
  /** a small pixel-art energy ball: white-hot heart, yellow, orange, crimson skin, a few short rays (no gradients) */
  function ball(ctx, x, y, r, face, ph) {
    const disc = (rr, col) => { ctx.fillStyle = col; for (let dy = -rr; dy <= rr; dy++) { const w = Math.floor(Math.sqrt(rr * rr - dy * dy + 0.5)); ctx.fillRect(x - w, y + dy, 2 * w + 1, 1); } };
    disc(r + 2, '#8a0f2e'); disc(r, '#e8363a'); disc(Math.max(1, r - 2), '#ff9a4a'); disc(Math.max(1, r - 3), '#ffe0a0'); if (r > 4) disc(r - 4, '#ffffff');
    ctx.fillStyle = '#ffd7a8'; const L = r + 5 + (ph % 2) * 2;
    ctx.fillRect(x - L, y, L * 2 + 1, 1); ctx.fillRect(x, y - L, 1, L * 2 + 1); ctx.fillStyle = '#ff6a55';
    for (let k = 1; k < 4; k++) { ctx.fillRect(x + k + r, y - k - r, 1, 1); ctx.fillRect(x - k - r, y - k - r, 1, 1); ctx.fillRect(x + k + r, y + k + r, 1, 1); ctx.fillRect(x - k - r, y + k + r, 1, 1); }
    ctx.fillRect(x - face * (L + 3), y - 1, 4, 3);
  }
  function chest(f, fr, rec) { const k = CORES[clamp(fr | 0, 0, CORES.length - 1)], r = rec || 0; return { x: Math.round(f.x + f.facing * (k[0] - r)), y: Math.round(f.y - (f.lift || 0) + k[1]) }; }
  FX.testBeam = (ctx, m, b) => drawBeam(ctx, m, b);
  function drawBeam(ctx, m, b) {
    const hd = img(b.d.head), im = img(b.d.fx), o = b.own; if (!hd || !im) return;
    const c = chest(o, b.fr, recoil(b)), dir = b.dir, W = 480;
    const hx = Math.round(clamp(b.hx, -40, W + 40)), tail = Math.round(b.tail), len = Math.max(0, Math.abs(hx - c.x) - tail);
    const busy = o.state === 'move' && o.moveDef && o.moveDef.name === b.name;
    const tf = b.age <= 10 ? 1 : b.end === 'hit' ? clamp(1 - (b.age - 10) / 12, 0.4, 1) : 0.55;      // full through the release; a drifting ray stays slim
    const pulse = 1 + (m.frame % 6 < 3 ? 0 : -0.08), th = Math.max(2, Math.round(24 * tf * (b.age < 3 ? 0.6 + 0.2 * b.age : pulse)));
    const fr = m.frame;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.beginPath(); ctx.rect(0, -400, W, 800); ctx.clip();      // the arena wall cuts it naturally
    ctx.translate(c.x, c.y); if (dir > 0) ctx.scale(-1, 1);      // beam space: the ray runs toward -x
    ctx.translate(-tail, 0);      // once the tail lets go, the whole ray rides off along its own axis
    const sy = th / 26, headW = Math.round(104 * sy), bodyLen = Math.max(0, len - headW + 2);
    if (bodyLen > 0) {      // it grows from a thin throat at the chest to its full width, in pixel-stepped slices
      const STEP = 4;
      for (let px = 0; px < bodyLen; px += STEP) {
        const w = Math.min(STEP, bodyLen - px), grow = 0.12 + 0.88 * Math.min(1, (px + 4) / Math.max(40, Math.min(150, bodyLen))), h = Math.max(2, Math.round(th * grow));
        ctx.globalAlpha = tail ? [0.25, 0.5, 0.75, 1][Math.min(3, Math.floor(px / 14))] : 1;      // the trailing end thins out in steps
        ctx.drawImage(hd, 100, 29, 1, 26, -len + headW - 2 + (bodyLen - px - w), -Math.round(h * 13.5 / 26), w, h);
      }
      for (let n = 0; n < 9; n++) {      // bright crimson-white streaks flowing out to the tip
        const px = -Math.round(((fr * 7 + n * 53) % Math.max(40, bodyLen))), pw = 10 + (n % 3) * 7, py = ((n * 5) % 7) - 3;
        if (px - pw < -bodyLen) continue; ctx.globalAlpha = 0.85; ctx.fillStyle = n % 2 ? '#ffe9dc' : '#ff7a6a'; ctx.fillRect(px - pw, Math.round((py - 1) * tf), pw, 1 + (n % 2));
      }
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(hd, -len, -Math.round(42.5 * sy), headW, Math.round(79 * sy));      // the flaming tip rides the end, on the target too: no flare, no flat cut
    for (let n = 0; n < 5; n++) { const t = (fr * 3 + n * 5) % 14; ctx.fillStyle = n % 2 ? '#fff1d6' : '#ff7a55'; ctx.globalAlpha = tf; ctx.fillRect(Math.round(-len - 4 - t * 1.4), Math.round(-14 + n * 7 + (t % 3) * 2), 2, 2); }
    ctx.restore();
    ctx.save(); ctx.imageSmoothingEnabled = false;      // the chest core: a bright flare that pulses with the beam
    const br = Math.round(6 * (b.age <= 10 ? 1 : clamp(1 - (b.age - 10) / 10, 0, 1)));
    if (br >= 1) ball(ctx, c.x, c.y, br + (fr % 4 < 2 ? 1 : 0), dir, fr);      // the chest flare dies out as the tail lets go
    if (b.age < 4) { ctx.globalAlpha = 0.34 - b.age * 0.08; ctx.fillStyle = '#ffe9c8'; ctx.fillRect(0, 0, W, 270); }      // the brief white-orange flash
    ctx.restore();
  }
  function drawGem(ctx, x, y, r, a) {      // a pixel-art gem: dark rim, red body, orange facet, white glint
    ctx.globalAlpha = a; const X = Math.round(x), Y = Math.round(y);
    ctx.fillStyle = '#5a0a1e'; ctx.fillRect(X - 1, Y - r - 1, 3, 1); ctx.fillRect(X - 3, Y - r + 1, 7, 1); ctx.fillRect(X - 4, Y - 2, 9, 5); ctx.fillRect(X - 3, Y + r - 3, 7, 1); ctx.fillRect(X - 1, Y + r - 2, 3, 1);
    ctx.fillStyle = '#e8363a'; ctx.fillRect(X, Y - r, 1, 1); ctx.fillRect(X - 2, Y - r + 2, 5, 2); ctx.fillRect(X - 3, Y - 2, 7, 4); ctx.fillRect(X - 2, Y + 2, 5, 2); ctx.fillRect(X, Y + r - 2, 1, 1);
    ctx.fillStyle = '#ff9a4a'; ctx.fillRect(X - 1, Y - 2, 3, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 2, Y - r + 3, 1, 2); ctx.fillRect(X, Y - 1, 1, 1); ctx.globalAlpha = 1;
  }
  FX.world = function (ctx, m) {
    const s = live(m); if (!s) return;
    const g = s.dg;
    if (g && g.t >= 0) {      // embers rise from the heap, the gem lifts and cracks, the shards fall and bounce
      g.parts.forEach(p => { ctx.globalAlpha = clamp(p.life / 20, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); });
      ctx.globalAlpha = 1;
    }
    const c = s.cast;
    if (c && c.t >= c.d.from) {
      const u = c.t - c.d.from, f = m.fighters[c.side], x = f.x + f.facing * 14, y = f.y - f.lift - 40 - (c.d.up || 0);
      for (let i = 0; i < (c.d.ult ? 46 : 26); i++) {      // blood and grit drawn into the attacker
        const a = i * 2.399, r = 8 + 74 * (1 - ((c.t * 2.4 + i * 9) % 60) / 60), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.7;
        ctx.fillStyle = c.d.motes ? c.d.motes[i % 4 ? 0 : 1] : i % 4 ? '#c8162c' : '#f0d8a8';
        ctx.fillRect(Math.round(px), Math.round(py), 2, 2); ctx.fillRect(Math.round(px + Math.cos(a) * 3), Math.round(py + Math.sin(a) * 2), 1, 1);
      }
      if (c.d.kind === 'guard') { if (u >= 14) { const k = ease(clamp((u - 14) / 14, 0, 1)); planted(ctx, img(c.d.fx), 0, f.x + f.facing * (30 + 8 * k), f.ground, c.d.size * 0.75 * k, 0.85, f.facing > 0); } }
      else if (c.d.kind === 'breaker') {      // the vice gapes open in front of it, the star flares as it launches
        if (u >= 12) cell(ctx, img(c.d.fx), 0, x + f.facing * 36, y + (c.d.ult ? 20 : 4), c.d.size * 0.7 * ease(clamp((u - 12) / 12, 0, 1)), 0.7, f.facing > 0);
        if (u >= 28) cell(ctx, img(c.d.fx), 3, x, y, c.d.size * (0.2 + (u - 28) / 14), 1 - (u - 28) / 18, false);
      }
      else if (c.d.kind === 'dash') {      // glints cross in front of the coiled hunter
        for (let i = 0; i < 2; i++) { const t = u - 12 - i * 10; if (t >= 0 && t < 10) cell(ctx, img(c.d.fx), 2, x + f.facing * (8 - i * 20), y + i * 8, c.d.size * (0.4 + t / 40), 1 - t / 10, (i % 2 ? -f.facing : f.facing) > 0); }
        if (u >= 24) cell(ctx, img(c.d.fx), 0, x - f.facing * 40, y + 8, c.d.size * (0.5 + (u - 24) / 30), 1 - (u - 24) / 18, f.facing > 0);
      }
      else if (c.d.kind === 'rend') {      // crescents flash over the raised blades
        for (let i = 0; i < 3; i++) { const t = u - 12 - i * 8; if (t >= 0 && t < 10) stamp(ctx, img(c.d.fx), 112, 112, 0, x + f.facing * (i * 10 - 6), y - 22 + i * 6, c.d.size * (0.35 + t / 40), 1 - t / 10, f.facing > 0, f.facing * (i - 1) * 0.6); }
      }
      else if (c.d.kind === 'phantom') {      // smoke swallows it, the shards draw tight
        if (u >= 14) cell(ctx, img(c.d.fx), 0, f.x, f.ground - 28, c.d.size * (0.5 + (u - 14) / 30), clamp((u - 14) / 14, 0, 0.8), u % 8 < 4);
        if (u >= 8) cell(ctx, img(c.d.fx), 3, f.x, f.ground - 32, c.d.size * Math.max(0.3, 1.8 - (u - 8) / 20), 0.9, false);
      }
      else if (c.d.kind === 'charge') { if (u >= 12) for (let i = 0; i < 2; i++) { const t = (u - 12 + i * 9) % 18; dust(ctx, c.d, KEY(c.d)[3], f.x - f.facing * (44 + t * 2), f.ground + 4, f.y - f.lift - 40, c.d.size * (0.45 + t / 40), 1 - t / 18, f.facing > 0); } }      // pawing the floor
      else if (c.d.kind === 'barrage') { if (c.d.castCell >= 0 && u >= 6) cell(ctx, img(c.d.fx), c.d.castCell, f.x + f.facing * 12, f.y - f.lift - 70, c.d.size * (0.4 + Math.min(u - 6, 24) / 30), clamp((u - 6) / 8, 0, 0.9), u % 6 < 3); }
      else if (c.d.kind === 'spore') {      // the cap glows, specks and mist gather round it
        if (u >= 6) cell(ctx, img(c.d.fx), 1, f.x, f.y - f.lift - 72, c.d.size * 1.2, clamp((u - 6) / 10, 0, 0.85), u % 8 < 4);
        if (u >= 12) cell(ctx, img(c.d.fx), 2, f.x, f.y - f.lift - 50, c.d.size * (0.8 + (u - 12) / 40), clamp((u - 12) / 14, 0, 0.45), u % 10 < 5);
      }
      else if (c.d.kind === 'tentacle') {      // the core flares, a ring spreads under it
        if (u >= 6) cell(ctx, img(c.d.fx), 0, f.x, f.y - f.lift - 70, c.d.size * (0.3 + Math.min(u - 6, 26) / 30), clamp((u - 6) / 8, 0, 0.9), u % 6 < 3);
        if (u >= 14) planted(ctx, img(c.d.fx), 2, f.x, f.ground + 6, c.d.size * (0.5 + (u - 14) / 20), clamp(1.2 - (u - 14) / 24, 0, 0.8), false);
      }
      else if (c.d.kind === 'dive') { if (u >= 10) cell(ctx, img(c.d.fx), 1, f.x, f.y - f.lift - 40, c.d.size * (0.5 + (u - 10) / 60), clamp((u - 10) / 12, 0, 0.45), u % 6 < 3); }      // the wings wind a gale around it
      else if (c.d.kind === 'crush') { if (u >= 12) for (let i = 0; i < 2; i++) { const t = (u - 12 + i * 10) % 20; planted(ctx, img(c.d.fx), 2, f.x + f.facing * (i ? 30 : -30), f.ground + 4, c.d.size * (0.5 + t / 40), 1 - t / 20, f.facing > 0); } }
      else if (c.d.kind === 'bite') { if (u >= 26) cell(ctx, img(c.d.fx), 3, x, y, c.d.size * (0.2 + (u - 26) / 14), 1 - (u - 26) / 18, false); }
      else if (c.d.kind === 'lash') for (let i = 0; i < 3; i++) {      // the air cracks around the coiling tendrils
        const t = u - 14 - i * 9; if (t >= 0 && t < 12) cell(ctx, img(c.d.fx), 0, x - f.facing * (6 + i * 12), y - 24 + i * 16, c.d.size * (0.6 + t / 30), 1 - t / 12, (i % 2 ? -f.facing : f.facing) > 0);
      }
    }
    Object.keys(s.beams).forEach(k => drawBeam(ctx, m, s.beams[k]));
    m.fighters.forEach((f, i) => {      // the core charges: sparks stream inward to the chest
      const mv = f.state === 'move' ? f.moveDef : null, d = mv && defOf(f.def, mv.name); if (!d || !d.beam || !mv.active) return;
      let t = 0, tot = 0; for (let q = 0; q < mv.active[0]; q++) { tot += mv.ticks[q]; if (q < f.seq) t += mv.ticks[q]; else if (q === f.seq) t += f.tick; }
      if (f.seq >= mv.active[0] || tot < 1) return;
      const u = t / tot, c = chest(f, mv.seq[f.seq]), im = img(d.fx);
      for (let n = 0; n < 10; n++) {
        const a = n * 0.628 + 0.3, r = Math.max(2, (1 - ((u * 2.2 + n * 0.13) % 1)) * 46), px = Math.round(c.x + Math.cos(a) * r), py = Math.round(c.y + Math.sin(a) * r * 0.8);
        ctx.fillStyle = n % 3 ? '#ffd7a8' : '#ff6a55'; ctx.fillRect(px, py, 2, 2);
      }
      ball(ctx, c.x, c.y, Math.round(2 + u * 6), f.facing, u);
    });
    (m.projectiles || []).forEach(q => {      // the painted glob rides on the real one, nose first, tipped along its arc
      const d = q.owner && q.mv && defOf(q.owner.def, q.mv.name); if (!d || d.kind !== 'barrage' || d.beam) return;
      const k = Math.max(0, 1 - q.age / 14), x = q.x + (q.ox || 0) * k, y = q.y + (q.oy || 0) * k;
      stamp(ctx, img(d.fx), 112, 112, 0, x - q.dir * (d.back == null ? 12 : d.back), y, d.glob || 0.46, 1, q.dir > 0, q.dir * Math.atan2(q.vy, Math.abs(q.vx)));
    });
    m.fighters.forEach((f, i) => {      // while it is dangerous: the effect is shown at the move's real reach
      const d = s.armed[i]; if (!d || s.cast || f.state !== 'move' || !f.activeNow) return;
      const r = f.hitRect, y = (r.y0 + r.y1) / 2, tip = f.facing > 0 ? r.x1 : r.x0;
      if (d.kind === 'bite' || d.kind === 'breaker') cell(ctx, img(d.fx), 0, (r.x0 + r.x1) / 2, y, d.size * 0.95, 0.6, f.facing > 0);
      else if (d.kind === 'lash') cell(ctx, img(d.fx), 0, tip - f.facing * 34, y, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'guard') planted(ctx, img(d.fx), 0, tip - f.facing * 26, f.ground, d.size * 0.8, 0.9, f.facing > 0);
      else if (d.kind === 'dash') cell(ctx, img(d.fx), 2, tip - f.facing * 24, y, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'rend') stamp(ctx, img(d.fx), 112, 112, 0, tip - f.facing * 28, y, d.size, 0.95, f.facing > 0, -f.facing * 0.5);
      else if (d.kind === 'phantom') cell(ctx, img(d.fx), 2, tip - f.facing * 50, y, d.size, 0.95, f.facing > 0);
      else if (d.kind === 'barrage') { if (f.moveDef.proj) { const mo = d.mouth || [78, 38]; cell(ctx, img(d.fx), (d.cells || [1, 2, 3])[2], f.x + f.facing * mo[0], f.y - f.lift - mo[1], 0.55, 0.9, f.facing > 0); } }
      else if (d.kind === 'spore') { const w = Math.abs(r.x1 - r.x0); cell(ctx, img(d.fx), 0, (r.x0 + r.x1) / 2, y, Math.max(0.8, w / 100), 0.7, f.facing > 0); }
      else if (d.kind === 'tentacle') planted(ctx, img(d.fx), 1, tip - f.facing * 40, f.ground, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'charge') cell(ctx, img(d.fx), KEY(d)[1], tip - f.facing * 34, y, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'dive') cell(ctx, img(d.fx), 0, tip - f.facing * 30, y, d.size, 0.9, f.facing > 0);
      else if (d.kind === 'storm') big(ctx, img(d.fx), 0, tip - f.facing * 91, y, 1, 1, f.facing > 0);
    });
    s.quake.forEach(q => {      // spikes burst up one after another, out to where the slam really reaches
      if (!q) return;
      const im = img(q.d.fx), z = q.d.size, flip = q.face > 0, t = q.t;
      if (q.d.kind === 'crush') {      // the floor splits out along the whole reach, dust rolls ahead of it
        const run = Math.min(1, t / 8);
        for (let k = 0; k < 3; k++) if (t >= k * 2) planted(ctx, im, 3, q.x + q.face * (46 + (q.reach - 90) * k / 2) * (0.4 + 0.6 * run), q.floor + 6, z * 0.95, 1.6 - t / 20, k % 2 ? !flip : flip);
        planted(ctx, im, 0, q.x + q.face * q.reach * 0.5, q.floor + 8, z * (1 + t / 80), 1.5 - t / 22, flip);
        planted(ctx, im, 2, q.x + q.face * (30 + q.reach * 0.6 * run), q.floor + 4, z * (0.6 + t / 30), 1.4 - t / 20, flip);
        return;
      }
      planted(ctx, im, 1, q.x + q.face * q.reach * 0.55, q.floor + 14, z * (0.8 + Math.min(1, t / 8) * 0.4), 1.6 - t / 22, flip);
      planted(ctx, im, 3, q.x + q.face * 30, q.floor + 6, z * (0.4 + t / 12), 1 - t / 16, flip);
      for (let k = 0; k < 4; k++) {
        const u = t - k * 3; if (u < 0 || u > 22) continue;
        const x = q.x + q.face * (34 + (q.reach - 52) * k / 3), rise = ease(Math.min(1, u / 3));
        planted(ctx, im, 0, x, q.floor + 4, z * (0.45 + k * 0.1) * (0.4 + 0.6 * rise), 1 - Math.max(0, u - 14) / 8, k % 2 ? !flip : flip);
      }
      planted(ctx, im, 2, q.x + q.face * 26, q.floor + 4, z * (0.5 + t / 40), 1.2 - t / 24, flip);
    });
    const p = s.impact; if (!p) return;
    const d = p.d, im = img(d.fx), t = p.t, z = d.size, flip = p.face > 0;
    if (d.kind === 'bite') {
      const shut = Math.min(1, t / 6);
      cell(ctx, im, 3, p.x, p.y, z * (0.4 + t / 12), 1 - t / 20, false);
      cell(ctx, im, 0, p.x - p.face * 10 * (1 - shut), p.y, z * (2.2 - 0.95 * ease(shut)), t < 14 ? 1 : 1 - (t - 14) / 8, flip);
      if (t >= 6) {
        if (d.ult) { const a = img(d.aura); big(ctx, a, 3, p.x, p.y, 1 + (t - 6) / 16, 1.3 - (t - 6) / 20, false); big(ctx, a, 4, p.x, p.y, 1 + (t - 6) / 24, 1.4 - (t - 6) / 28, flip); big(ctx, a, 5, p.x, p.floor - 8, 0.6 + (t - 6) / 18, 1.2 - (t - 6) / 30, false); }
        cell(ctx, im, 1, p.x, p.y, z * 1.25, 1.4 - (t - 6) / 20, p.face < 0);
        cell(ctx, im, 2, p.x + p.face * (t - 6) * 2, p.y + (t - 6) * (t - 6) / 14, z * (0.8 + (t - 6) / 30), 1.3 - (t - 6) / 24, p.face < 0);
      }
    } else if (d.kind === 'lash') {
      const hit = Math.min(1, t / 5);      // the barbed tip drives in, then two slashes cross
      if (t < 12) cell(ctx, im, 1, p.x - p.face * 70 * (1 - ease(hit)), p.y, z * 1.3, 1 - Math.max(0, t - 6) / 6, flip);
      if (t >= 4) cell(ctx, im, 2, p.x, p.y, z * (1.1 + (t - 4) / 40), 1.5 - (t - 4) / 18, flip);
      if (t >= 9) cell(ctx, im, 2, p.x, p.y - 8, z * (1 + (t - 9) / 40), 1.4 - (t - 9) / 18, p.face < 0);
      if (t >= 4 && t < 22) cell(ctx, im, 0, p.x, p.y, z * (0.8 + (t - 4) / 9), 1 - (t - 4) / 18, p.face < 0);
    } else if (d.kind === 'lunge') {      // the teeth clamp, blood bursts, then it is drunk back into the leech
      const shut = ease(Math.min(1, t / 6)), f = m.fighters[p.side];
      if (t >= 5) planted(ctx, im, 3, p.x, p.floor + 6, z * (0.8 + (t - 5) / 40), 1.4 - (t - 5) / 18, flip);
      for (let k = 0; k < 3; k++) {
        const u = t - 8 - k * 7; if (u < 0 || u > 18) continue;
        const g = ease(u / 18); cell(ctx, im, 2, p.x + (f.x + f.facing * 36 - p.x) * g, p.y + (f.y - 30 - p.y) * g + (k - 1) * 8 * (1 - g), z * (0.95 - u / 60), 1 - Math.max(0, u - 13) / 5, flip);
      }
    } else if (d.kind === 'barrage') {      // the glob bursts and leaves a bubbling pool
      const K = d.cells || [1, 2, 3];
      if (d.beam) {      // the ray stays pinned on the victim: a small blazing core, rings, sparks thrown back along the shaft, a flare off the floor
        planted(ctx, im, 2, p.x, p.floor + 6, 0.9 + t / 60, 1.3 - t / 20, false);
        for (let k = 0; k < 3; k++) cell(ctx, im, 3, p.x - p.face * (6 + t * 2.4 + k * 14), p.y + (k - 1) * 12 - t * 0.3, 0.7 + t / 40, 1.5 - t / 14 - k * 0.1, !flip);
        for (let k = 0; k < 2; k++) { const u = t - k * 5; if (u < 0 || u > 14) continue; ctx.save(); ctx.globalAlpha = 1 - u / 14; ctx.strokeStyle = k ? '#ff8a7a' : '#ffe9dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y, 6 + u * 3, 10 + u * 4, 0, 0, 6.283); ctx.stroke(); ctx.restore(); }
      } else cell(ctx, im, K[0], p.x, p.y + 4, 0.6 + t / 28, 1.3 - t / 22, flip);
      if (d.beam) { /* done */ } else if (K[1] >= 0) planted(ctx, im, K[1], p.x, p.floor + 8, 0.8 + t / 60, 1.8 - t / 18, flip);
      else if (t >= 2) cell(ctx, im, K[2], p.x + p.face * (t - 2) * 2, p.y, 0.7 + t / 30, 1.4 - (t - 2) / 16, flip);
    } else if (d.kind === 'charge') {      // run down, then both cleavers cross
      const K = KEY(d);
      dust(ctx, d, K[3], p.x, p.floor + 8, p.y, z * (0.8 + t / 40), 1.4 - t / 20, !flip);
      if (t < 10) cell(ctx, im, K[1], p.x - p.face * 12, p.y + t * 2, z * 1.2, 1 - Math.max(0, t - 5) / 5, flip);
      if (t >= 5) {
        cell(ctx, im, K[0], p.x, p.y, z * (t < 9 ? 1.8 - (t - 5) * 0.15 : 1.2 + t / 90), 1.5 - (t - 5) / 20, flip);
        cell(ctx, im, K[2], p.x + p.face * (t - 5) * 2.4, p.y + (t - 13) * (t - 13) / 16, z * (0.8 + t / 50), 1.4 - (t - 5) / 22, !flip);
      }
    } else if (d.kind === 'dive') {      // claws rake down, the floor bursts, feathers and a gale blow out
      cell(ctx, im, 0, p.x, p.y, z * (t < 4 ? 1.8 - t * 0.2 : 1.1 + t / 60), 1.6 - t / 16, flip);
      planted(ctx, im, 2, p.x, p.floor + 8, z * (0.7 + t / 30), 1.5 - t / 18, flip);
      if (t >= 3) cell(ctx, im, 3, p.x + p.face * (t - 3) * 2, p.y + (t - 3) * (t - 3) / 14 - 10, z * (0.8 + t / 50), 1.4 - (t - 3) / 22, !flip);
      if (t >= 4) cell(ctx, im, 1, p.x, p.y + 8, z * (0.5 + (t - 4) / 14), 1.2 - (t - 4) / 18, false);
    } else if (d.kind === 'crush') {      // the victim is thrown up in rock, dust and a glowing crack
      planted(ctx, im, 3, p.x, p.floor + 6, z * (0.8 + t / 40), 1.5 - t / 22, flip);
      planted(ctx, im, 0, p.x, p.floor + 8, z * 0.9, 1.4 - t / 24, !flip);
      cell(ctx, im, 1, p.x + p.face * t, p.y - t * 1.4, z * (0.8 + t / 40), 1.5 - t / 24, flip);
      planted(ctx, im, 2, p.x, p.floor + 4, z * (0.6 + t / 14), 1.3 - t / 20, false);
    } else if (d.kind === 'spore') {      // a ring bursts off the floor, the cloud billows over the victim
      planted(ctx, im, 3, p.x, p.floor + 8, z * (0.7 + t / 24), 1.5 - t / 22, false);
      cell(ctx, im, 0, p.x, p.y, z * (1 + t / 40), 1.5 - t / 24, flip);
      cell(ctx, im, 2, p.x, p.y + 6, z * (0.9 + t / 36), 1.3 - t / 24, !flip);
      cell(ctx, im, 1, p.x, p.y - 8, z * 1.3, 1.4 - t / 20, false);
    } else if (d.kind === 'tentacle') {      // tentacles slam up through the floor, a ring and a crimson blast
      planted(ctx, im, 1, p.x, p.floor + 8, z * (0.9 + t / 60), 1.6 - t / 20, flip);
      planted(ctx, im, 2, p.x, p.floor + 6, z * (0.6 + t / 14), 1.4 - t / 20, false);
      cell(ctx, im, 3, p.x - p.face * 20, p.y, z * (0.9 + t / 50), 1.5 - t / 20, flip);
      cell(ctx, im, 0, p.x, p.y, z * (t < 4 ? 1.8 - t * 0.2 : 1 + t / 60), 1.6 - t / 14, false);
    } else if (d.kind === 'dash') {      // two blades cross, then a second cut, blood thrown past the target
      cell(ctx, im, 1, p.x, p.y, z * (t < 4 ? 1.9 - t * 0.2 : 1.1 + t / 60), 1.6 - t / 18, flip);
      if (t >= 6) stamp(ctx, im, 112, 112, 2, p.x, p.y - 4, z * (1 + (t - 6) / 40), 1.4 - (t - 6) / 16, flip, d.down ? -p.face * 1.4 : p.face * 0.5);
      if (t >= 4) cell(ctx, im, 3, p.x + p.face * (t - 4) * 2.6, p.y + (d.down ? (t - 4) * 1.4 : (t - 12) * (t - 12) / 20), z * (0.8 + t / 40), 1.4 - (t - 4) / 20, !flip);
    } else if (d.kind === 'rend') {      // the blades rake down: a falling crescent, three rips, flesh torn loose and a flash off the floor
      if (t < 10) stamp(ctx, im, 112, 112, 0, p.x - p.face * 8, p.y - 30 + t * 5, z * 1.2, 1 - Math.max(0, t - 5) / 5, flip, -p.face * (1 - t / 8));
      if (t >= 4) cell(ctx, im, 1, p.x, p.y, z * (t < 8 ? 1.6 - (t - 4) * 0.12 : 1.15 + t / 80), 1.5 - (t - 4) / 18, p.face < 0);
      if (t >= 6) { planted(ctx, im, 3, p.x, p.floor + 6, z * (0.7 + t / 40), 1.4 - (t - 6) / 16, flip); cell(ctx, im, 2, p.x + p.face * (t - 6) * 2, p.y + (t - 6) * 1.6, z * (0.8 + t / 50), 1.4 - (t - 6) / 22, !flip); }
    } else if (d.kind === 'phantom') {      // the strike arrives from nothing: one long pierce, then smoke and shards burst outward
      if (t < 14) cell(ctx, im, 2, p.x + p.face * t * 3, p.y, z * 1.4, 1 - Math.max(0, t - 8) / 6, flip);
      if (t >= 5) {
        cell(ctx, im, 0, p.x, p.y + 4, z * (0.7 + (t - 5) / 30), 1.1 - (t - 5) / 28, flip);
        cell(ctx, im, 3, p.x, p.y, z * (0.5 + (t - 5) / 12), 1.4 - (t - 5) / 20, false);
        cell(ctx, im, 2, p.x, p.y - 6, z * 1.1, 1.2 - (t - 5) / 14, !flip);
        if (d.ult) { const a = img(d.aura); big(ctx, a, 3, p.x, p.y, 1 + (t - 5) / 16, 1.3 - (t - 5) / 20, false); big(ctx, a, 4, p.x, p.y, 1 + (t - 5) / 24, 1.4 - (t - 5) / 28, flip); big(ctx, a, 5, p.x, p.floor - 8, 0.6 + (t - 5) / 18, 1.2 - (t - 5) / 30, false); }
      }
    } else if (d.kind === 'breaker') {      // the bone vice snaps shut on the victim, the floor splits, splinters fly
      const shut = Math.min(1, t / 5);
      planted(ctx, im, 1, p.x, p.floor + 14, z * (0.7 + t / 40), 1.6 - t / 28, flip);
      cell(ctx, im, 0, p.x - p.face * 14 * (1 - shut), p.y, z * (2 - 0.85 * ease(shut)), t < 14 ? 1 : 1 - (t - 14) / 8, flip);
      if (t >= 5) {
        cell(ctx, im, 3, p.x, p.y, z * (0.5 + (t - 5) / 10), 1.3 - (t - 5) / 16, false);
        cell(ctx, im, 2, p.x + p.face * (t - 5) * 2.2, p.y + (t - 12) * (t - 12) / 16, z * (0.8 + t / 50), 1.4 - (t - 5) / 24, !flip);
        if (d.ult) { const a = img(d.aura); big(ctx, a, 3, p.x, p.y, 1 + (t - 5) / 16, 1.3 - (t - 5) / 20, false); big(ctx, a, 2, p.x, p.floor - 40, 0.9 + (t - 5) / 60, 1.5 - (t - 5) / 24, flip); big(ctx, a, 4, p.x, p.y, 1 + (t - 5) / 24, 1.4 - (t - 5) / 28, flip); big(ctx, a, 5, p.x, p.floor - 8, 0.6 + (t - 5) / 18, 1.2 - (t - 5) / 30, false); }
      }
    } else if (d.kind === 'guard') {      // the shell hits like a battering ram: a burst off the floor, a ring, plates flying
      planted(ctx, im, 1, p.x, p.floor + 4, z * (0.8 + t / 30), 1.5 - t / 18, flip);
      cell(ctx, im, 3, p.x, p.y + 6, z * (0.4 + t / 10), 1.2 - t / 18, false);
      cell(ctx, im, 2, p.x + p.face * t * 2.4, p.y - 6 + (t - 8) * (t - 8) / 14, z * (0.7 + t / 40), 1.5 - t / 24, !flip);
    } else if (d.kind === 'slam') {      // the victim is thrown up in rock and dust
      planted(ctx, im, 2, p.x, p.floor + 6 - t * 0.8, z * (0.8 + t / 40), 1.5 - t / 24, flip);
      planted(ctx, im, 0, p.x, p.floor + 4, z * 0.65 * ease(Math.min(1, t / 4)), 1.4 - t / 22, flip);
      planted(ctx, im, 3, p.x, p.floor + 8, z * (0.6 + t / 12), 1.2 - t / 20, false);
    } else {
      if (d.ground && t < d.hold + 14) big(ctx, im, 2, p.x, p.floor + 4 - 56 * (0.4 + Math.min(t, d.hold) / 60), 0.4 + Math.min(t, d.hold) / 60, 1 - Math.max(0, t - d.hold) / 14, flip);      // spikes grow up under the victim
      VOLLEY.forEach(([type, dy, size], k) => {      // tendril after tendril drives into the target
        const u = t - k * BEAT; if (u < 0 || u > 11 || t >= d.hold) return;
        const tipX = p.x - p.face * 110 * (1 - ease(Math.min(1, u / 2))) + p.face * 10, tipY = p.y + dy + 6, a = 1 - Math.max(0, u - 6) / 5;
        if (type === 0) big(ctx, im, 0, tipX - p.face * 91 * size, tipY, size, a, flip);
        else { const [sx, sy] = d.slab || [66, 46]; big(ctx, im, 1, tipX - p.face * sx * size, tipY - sy * size, size, a, flip); }
        if (u >= 2) big(ctx, im, 4, tipX, tipY, 0.35 + u / 30, a, k % 2 === 0);
      });
      const u = t - d.hold;
      if (u >= 0) {      // the finisher
        big(ctx, im, 5, p.x, p.floor - 10, 0.7 + u / 12, 1.3 - u / 30, false);
        big(ctx, im, 4, p.x, p.y, 1.1 + u / 22, 1.5 - u / 30, flip);
        big(ctx, im, 3, p.x, p.y, u < 4 ? 2.6 - u * 0.25 : 1.6 + (u - 4) / 40, 1.6 - u / 26, false);
      }
    }
  };

  /** the burning eyes in the dark */
  const eyes = (ctx, s, m, c) => {
    const f = m.fighters[c.side], k = clamp((c.t - 7) / 6, 0, 1); if (k <= 0) return;
    const side = f.facing === f.def.nativeFacing ? 1 : -1;
    c.d.eyes.forEach(([ex, ey, r]) => {
      const G = f.def.grow || 1, x = Math.round(f.x - s.camX + ex * G * side), y = Math.round(f.y - f.lift + ey * G), g = Math.max(1, Math.round(r * G * k));
      ctx.fillStyle = 'rgba(230,40,20,0.35)'; ctx.fillRect(x - g - 3, y - 1, (g + 3) * 2, 2); ctx.fillRect(x - g - 1, y - g - 1, g * 2 + 2, g * 2 + 2);
      ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x - g, y - g + 1, g * 2, g * 2 - 2); ctx.fillRect(x - g + 1, y - g, g * 2 - 2, g * 2);
      ctx.fillStyle = '#fff0b0'; ctx.fillRect(x - (g >> 1), y - (g >> 1), g, g);
    });
  };
  /** the face tearing across the screen */
  const cutIn = (ctx, c, flip) => {
    const im = img(c.d.cut), u = c.t - 20, len = c.d.from - 20;
    for (let i = 0; i < 40; i++) {      // speed lines
      const y = (i * 53) % H, x = ((i * 131 + u * (22 + (i % 5) * 7)) % (W + 160)) - 80;
      ctx.fillStyle = i % 3 ? '#5a0a14' : '#c8162c'; ctx.fillRect(Math.round(flip ? x : W - x - 60), y, 30 + (i % 4) * 16, 1);
    }
    if (!im) return;
    const s = 1.4, w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s), enter = ease(clamp(u / 5, 0, 1)), y = Math.round((H - h) / 2);
    const x = Math.round((W - w) / 2 + (flip ? -1 : 1) * ((1 - enter) * W - u * 1.4));
    ctx.fillStyle = '#c8162c'; ctx.fillRect(0, y - 4, W, h + 8);
    ctx.fillStyle = '#1a0206'; ctx.fillRect(0, y - 1, W, h + 2);
    ctx.save(); if (flip) { ctx.translate(x * 2 + w, 0); ctx.scale(-1, 1); } ctx.drawImage(im, x, y, w, h); ctx.restore();
    if (u >= len - 4) { ctx.fillStyle = 'rgba(255,225,215,' + (0.3 * (u - len + 5)).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
  };
  /** screen space: blackout, cut-in, letterbox, the move's name, the flashes */
  FX.overlay = function (ctx, m) {
    const s = live(m); if (!s) return;
    const c = s.cast;
    if (c) {
      const left = m.fighters[c.side].facing > 0;
      if (c.d.ult && c.t < c.d.from) {
        ctx.fillStyle = 'rgba(3,0,2,' + Math.min(1, c.t / 7).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H);
        if (c.t < 20) eyes(ctx, s, m, c); else cutIn(ctx, c, left);
        return;
      }
      const u = c.t - c.d.from, k = clamp(Math.min(c.d.ult ? 1 : u / 8, (c.d.dur - c.t) / 8), 0, 1), bar = Math.round(30 * k);
      if (bar) {
        ctx.fillStyle = '#050002'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
        ctx.fillStyle = '#c8162c'; ctx.fillRect(0, bar, W, 1); ctx.fillRect(0, H - bar - 1, W, 1);
      }
      if (u >= 8) {
        const slide = ease(Math.min(1, (u - 8) / 8)), x = left ? -140 + 270 * slide : W + 140 - 270 * slide;
        ctx.save(); ctx.globalAlpha = k; B.TitleArt.word(ctx, c.name, Math.round(x), H - 74, 2, true); ctx.restore();
      }
      if (c.d.ult && u < 4) { ctx.fillStyle = 'rgba(255,225,215,' + (0.8 - u * 0.2).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
      if (c.t >= c.d.dur - 3) { ctx.fillStyle = 'rgba(255,225,215,0.45)'; ctx.fillRect(0, 0, W, H); }
    }
    const p = s.impact; if (!p) return;
    const flash = u => { if (u >= 0 && u < 6) { ctx.fillStyle = u < 3 ? 'rgba(255,240,235,' + (p.d.ult && p.d.aura ? 0.85 : p.d.ult ? 0.3 : 0.55) + ')' : 'rgba(200,20,40,0.35)'; ctx.fillRect(0, 0, W, H); } };
    if (m.finisher) return;      // a match finisher brings its own single flash (src/finisher.js)
    if (p.d.kind === 'storm') flash(p.t - p.d.hold); else if (p.t < 4) flash(p.t * 1.5);
  };
  /** extra screen shake */
  FX.shake = function (m) {
    const s = live(m); if (!s) return [0, 0];
    let a = 0, t = 0;
    const c = s.cast, p = s.impact;
    if (c) { t = c.t; if (c.d.ult && c.t - c.d.from >= 26) a = 2; }
    else if (p) {
      t = p.t;
      if (p.d.kind === 'storm') a = t < p.d.hold ? (t % BEAT === 2 ? 2 : 0) : Math.max(0, Math.ceil((p.d.hold + 20 - t) / 4));
      else if (p.d.kind === 'dash' || p.d.kind === 'rend' || p.d.kind === 'phantom') a = Math.max(0, Math.ceil(((p.d.ult ? 26 : 14) - t) / 4));
      else if (p.d.kind === 'barrage') a = Math.max(0, Math.ceil((10 - t) / 4));
      else if (p.d.kind === 'guard' || p.d.kind === 'slam' || p.d.kind === 'charge' || p.d.kind === 'crush' || p.d.kind === 'tentacle') a = Math.max(0, Math.ceil((22 - t) / 4));
      else if (t >= 6) a = Math.max(0, Math.ceil(((p.d.ult ? 26 : 18) - t) / (p.d.ult ? 4 : 3)));
    }
    for (const k in s.beams) { const b = s.beams[k]; if (!s.cast && b.t < 6) return [b.dir * (6 - b.t > 3 ? 3 : 2), 0]; }      // a restrained shove along the beam on discharge
    s.quake.forEach(q => { if (q && q.t < 16) { const b = Math.ceil((16 - q.t) / 4); if (b > a) { a = b; t = q.t; } } });
    return a ? [t % 2 ? a : -a, t % 4 < 2 ? 1 : -1] : [0, 0];
  };
})();
