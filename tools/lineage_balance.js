// node tools/lineage_balance.js [games] [level] - AI-vs-AI round robin of the three lineages per stage, and Stage III forms against the Butcher
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/butcher.js', 'data/lineage_forms.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => { try { require('../' + f); } catch (e) { if (!/butcher/.test(f)) throw e; } });
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; });
const N = +process.argv[2] || 40, LV = process.argv[3] || 'normal'; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const form = { juggernaut: s => 'jug' + s, nightmare: s => 'nm' + s, devourer: s => s === 6 ? 'specimen007' : 'stage' + s };
function duel(a, b) { let w = 0, t = 0; for (let g = 0; g < N; g++) { const sw = g % 2; const m = new B.Match(B.creatures[sw ? b : a], B.creatures[sw ? a : b], { timer: 60 }); const x = new B.AI(m, 0, LV), y = new B.AI(m, 1, LV); x.rng = y.rng = rnd;
  while (m.phase !== 'over' && m.frame < 60 * 200) m.step(x.input(), y.input()); const win = m.result ? m.result.winner : -1; if (win === (sw ? 1 : 0)) w++; t += m.fightFrames / 60; } return [Math.round(w / N * 100), Math.round(t / N)]; }
const out = []; for (const s of (process.env.STAGES || '3456').split('').map(Number)) { const L = ['juggernaut', 'devourer', 'nightmare']; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const r = duel(form[L[i]](s), form[L[j]](s)); out.push({ s, a: L[i], b: L[j], aw: r[0], t: r[1] }); console.log(`stage ${s}: ${L[i]} wins ${r[0]}% vs ${L[j]} (avg ${r[1]}s)`); } }
if (!process.env.STAGES && B.creatures.butcher) for (const id of ['stage3', 'jug3', 'nm3']) { const r = duel(id, 'butcher'); console.log(`${id} vs butcher: ${r[0]}% (avg ${r[1]}s)`); }
if (!process.env.STAGES) for (const id of ['stage2', 'stage3', 'jug3', 'nm3']) { const r = duel(id, 'leechFirst'); console.log(`${id} vs leechFirst: ${r[0]}% (avg ${r[1]}s)`); }
