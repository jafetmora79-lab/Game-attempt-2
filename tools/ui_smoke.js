// Smoke test for the laboratory interface: draws every panel/tab/state with a recording stub context and fails on any exception or off-screen / overlapping hit rectangle.
global.window = global; Math.random = (() => { let s = 7; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const noop = () => {}; const mkctx = () => new Proxy({}, { get: (t, k) => k === 'drawImage' || typeof k === 'symbol' ? noop : (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
global.document = { createElement: () => ({ width: 0, height: 0, getContext: mkctx }) }; global.Image = function () { this.width = 10; this.height = 10; };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js'); require('../data/lab.js'); require('../data/contracts.js'); require('../src/enemy.js');
const B = window.BTK; B.K = B.K || { W: 480, H: 270 }; B.sound = noop;
B.Render = { img: {}, panel: noop, text: (c, s) => String(s).length * 6, textW: s => String(s).length * 6, tinted: noop, slice: noop, portrait: noop };
const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; }, removeItem: k => delete st[k] };
require('../src/save.js'); require('../src/lab.js'); require('../src/ui.js'); require('../src/labui.js'); require('../data/messages.js'); require('../src/msgs.js'); require('../src/mailui.js'); require('../src/tutorial.js');
B.STAGES.forEach(d => { if (d) { d.sheets = d.sheets || {}; d.sheets.idle = d.sheets.idle || {}; } });
const L = B.Lab, ui = L.ui, ctx = mkctx(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
B.Save.reset && B.Save.reset(); const g = { t: 0, state: 'lab', startHunt() {}, startFight() {}, beginEvolution() {}, toTitle() {} };
function frame() { g.t += 1; L.draw(ctx, g); }
function overlaps() { const b = ui.btns.filter(x => x.w > 0); let bad = 0; b.forEach(r => { if (r.x < 0 || r.y < 0 || r.x + r.w > 480 || r.y + r.h > 270) { bad++; console.log('  offscreen', JSON.stringify(r)); } }); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j]; if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h && !(p.w * p.h > 2000 || q.w * q.h > 2000)) { bad++; console.log('  overlap', JSON.stringify(p), JSON.stringify(q)); } } return bad; }
const combos = [['chamber', 'status'], ['chamber', 'feed'], ['chamber', 'evolve'], ['analyzer'], ['medical'], ['lab'], ['terminal', 'market', 'sell'], ['terminal', 'market', 'buy'], ['terminal', 'contracts'], ['terminal', 'msgs'], ['terminal', 'hunt'], ['terminal', 'champ'], ['menu']];
const states = [{ name: 'fresh', f: () => {} }, { name: 'rich', f: () => { const d = L.d(); d.money = 5000; d.hunts = 3; B.MAT_ORDER.forEach(m => { L.inv()[m] = 9; }); L.lab().growth = 30; (d.claim = d.claim || []); } }, { name: 'hurt', f: () => { L.lab().hp = 0.2; } }];
states.forEach(s => { s.f(); combos.forEach(c => { ui.open = c[0]; if (c[0] === 'chamber') ui.tab.chamber = c[1]; if (c[0] === 'terminal') { ui.tab.terminal = c[1]; if (c[2]) ui.tab.mkt = c[2]; } let err = null; try { for (let i = 0; i < 12; i++) frame(); } catch (e) { err = e; } ok(!err, s.name + ' ' + c.join('/') + (err ? ' ' + err.stack.split('\n').slice(0, 3).join(' | ') : '')); const bad = overlaps(); ok(bad === 0, '  hit rectangles inside screen and not overlapping (' + bad + ')'); }); });
ui.open = null; let err = null; try { frame(); ui.confirm = { text: 'Sure?', fn() {} }; frame(); } catch (e) { err = e; } ok(!err, 'confirm dialog draws' + (err ? err.stack : ''));
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
