// Developer tool: how two kinds of human player do against each championship opponent. usage: node tools/style_sim.js [games]
// RUSH walks in, mixes attacks, jumps in and uses specials. KITE backs away and pokes. A good fight rewards RUSH at least as much as KITE.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; if (process.env.ST) Object.assign(B.K.ST, JSON.parse(process.env.ST)); if (process.env.ASSIST) B.ASSIST.normal = JSON.parse(process.env.ASSIST); let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const N = +process.argv[2] || 40;
function bot(m, style) {
  let cd = 0, hold = {}, holdT = 0;
  return () => {
    const i = B.emptyInput(), me = m.fighters[0], op = m.fighters[1], dx = op.x - me.x, d = Math.abs(dx), toward = dx > 0 ? 'right' : 'left', away = dx > 0 ? 'left' : 'right';
    const a = me.def.moves.attack, reach = a.box.x + a.box.w, press = k => { i.pressed[k] = i[k] = true; };
    if (cd > 0) cd--;
    if (holdT > 0) { holdT--; Object.assign(i, hold); return i; }
    const threat = op.state === 'move' && op.moveDef && op.moveDef.active && op.seq <= op.moveDef.active[1] && d < 90;
    if (threat && rnd() < 0.07) { hold = { block: true, crouch: op.moveDef.level === 'low' }; holdT = 18; return i; }
    const ready = cd <= 0 && ['idle', 'walk', 'crouch'].includes(me.state);
    const atk = () => { const r = rnd(); press(r < 0.5 || !me.def.moves.high ? 'atk' : r < 0.75 ? 'high' : 'low'); cd = 14 + Math.floor(rnd() * 14); };
    const sp = me.def.moves.special1 && me.bio >= me.def.moves.special1.bioCost;
    if (style === 'rush') {
      if (me.state === 'air') { if (d < reach + 20 && rnd() < 0.2) press('atk'); return i; }
      if (ready && sp && d < reach + 30) { press('sp1'); cd = 30; return i; }
      if (d > reach * 0.8) { i[toward] = true; if (ready && d < 130 && rnd() < 0.03) { press('jump'); cd = 20; } }
      else if (ready) { if (rnd() < 0.12) { press('jump'); i[toward] = true; cd = 20; } else atk(); }
    } else {
      if (ready && d < reach + 6) atk(); else if (me.state !== 'move' && d < reach + 14) i[away] = true; else if (d > reach + 34) i[toward] = true;
      if (ready && sp && d < reach + 30) press('sp1');
    }
    return i;
  };
}
const run = (pl, op, style) => { let w = 0, empty = 0, ticks = 0; for (let g = 0; g < N; g++) { const m = new B.Match(B.creatures[pl], B.creatures[op], { timer: 60, rounds: 1, sideDmg: (B.ASSIST || {}).normal || [1, 1] }), a = bot(m, style), b = new B.AI(m, 1, 'normal'); b.rng = rnd; let k = 0; while (m.phase !== 'over' && k < 60 * 140) { const f = m.fighters[0]; if (m.phase === 'fight') { ticks++; if (f.st < (f.def.moves.attack.stamina || 8)) empty++; } m.step(a(), b.input()); k++; if (m.phase === 'ko') break; } if ((m.result || {}).winner === 0) w++; } return { win: Math.round(100 * w / N), empty: Math.round(100 * empty / Math.max(1, ticks)) }; };
let sr = 0, sk = 0, se = 0, n = 0;
[['stage2', 'leechFirst'], ['stage3', 'spitter'], ['stage3', 'butcher'], ['stage4', 'vesper'], ['stage5', 'bastion'], ['stage5', 'ravager'], ['specimen007', 'myceliarch'], ['specimen007', 'sovereign']].forEach(([p, o]) => { const r = run(p, o, 'rush'), k = run(p, o, 'kite'); sr += r.win; sk += k.win; se += r.empty; n++; console.log(p.padEnd(12), 'vs', o.padEnd(11), 'rush', String(r.win).padStart(3) + '%  (too tired to attack', r.empty + '% of the time)   kite', k.win + '%'); });
console.log('average: rush', Math.round(sr / n) + '%  kite', Math.round(sk / n) + '%  rush too tired', Math.round(se / n) + '%');
