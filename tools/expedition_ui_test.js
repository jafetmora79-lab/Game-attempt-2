// Expedition glue (headless, real src/main.js state machine + real input bindings + the real expedition screens drawn onto a recording context):
// start, move with the player's own keys, harvest, pause / abandon, the result screens, banking into the lab save, and that no frame throws.
global.window = global; Math.random = (() => { let s = 11; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const noop = () => {}; const mkctx = () => new Proxy({}, { get: (t, k) => k === 'drawImage' || typeof k === 'symbol' ? noop : typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop: noop }) : (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
global.document = { createElement: () => ({ width: 0, height: 0, getContext: mkctx }), addEventListener: noop, hidden: false }; global.Image = function () { this.width = 10; this.height = 10; this.decode = () => Promise.resolve(); };      // art counts as loaded: the arrival intro is gated on it (v240)
const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; }, removeItem: k => delete st[k] }; global.addEventListener = noop;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js', 'data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/camera.js'].forEach(f => require('../' + f));
const B = window.BTK; B.K = B.K || { W: 480, H: 270, WW: 960 }; const sounds = []; B.sound = n => sounds.push(n);
B.Render = { img: {}, panel: noop, text: () => 0, textW: s => String(s).length * 6, tinted: noop, slice: noop }; B.Audio = new Proxy({ v: {} }, { get: (t, k) => k in t ? t[k] : noop }); B.Music = { play: noop, update: noop }; B.Arena = null; B.Tutorial = null;
require('../src/main.js'); require('../data/expedition.js'); ['data/expedition_art.js', 'data/expedition_art_l2.js', 'data/expedition_art_l3.js', 'data/expedition_robot.js', 'data/expedition_monsters.js', 'data/wallkit4.js'].forEach(f => { try { require('../' + f); } catch (e) { console.log('(mock art data:', f, e.message + ')'); } }); require('../src/expedition.js'); require('../src/expedition_decor.js'); require('../src/expedition_robot_fx.js'); require('../src/expedition_intro.js'); require('../src/expedition_ui.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const In = B.Input, X = B.EXPEDITION, E = B.Expedition;
const g = Object.create(B.Game.prototype); Object.assign(g, { state: 'lab', t: 0, hooks: {}, cam: new B.Camera(), fps: { dt: 0, avg: 16, worst: 0 }, opts: {}, muteSfx: false, paused: false, stepOnce: false, menuSel: 0 });
let labCalls = [], ctx = mkctx(); g.toLab = msg => { labCalls.push(msg); g.state = 'lab'; }; B.Save.reset(); g.hits = []; const d = B.Save.data; d.stage = 3; d.money = 100; d.inv = { biomass: 2 };
const tick = (n = 1) => { for (let i = 0; i < n; i++) if (g.state !== 'lab') g.tick(); };
const drawAll = () => { g.hits = []; if (g.state === 'exped') g.drawExpedition(ctx); else if (g.state === 'pause') g.drawExpPause(ctx); else if (g.state === 'expsum') g.drawExpSum(ctx); };
const press = code => { In.down.add(code); In.edge.add(code); In.menuQ.push(code); }, release = code => In.down.delete(code);

g.startExpedition({ seed: 5, noEnemies: true, single: true }); ok(g.state === 'exped' && g.exp && g.exp.seed === 5, 'startExpedition enters the expedition state with the given seed');
let err = null; try { for (let i = 0; i < 30; i++) { tick(); drawAll(); } } catch (e) { err = e; } ok(!err, 'the world and HUD draw every frame without errors' + (err ? err.stack : ''));
const x0 = g.exp.robot.x; press('KeyD'); In.menuQ.length = 0; tick(30); release('KeyD'); ok(g.exp.robot.x > x0 + 10, 'the player\'s own bound keys (right = D) move the robot');
press('ArrowUp'); In.menuQ.length = 0; const y0 = g.exp.robot.y; tick(20); release('ArrowUp'); ok(g.exp.robot.y < y0 || g.exp.robot.vy < 0, 'arrow keys also steer the robot');
// harvest with the INTERACT key (E) next to a node
const n = g.exp.nodes[0]; g.exp.robot.x = n.x; g.exp.robot.y = n.y; press('KeyE'); In.menuQ.length = 0; tick(80); release('KeyE'); ok(n.depleted && g.exp.cargoUsed() > 0, 'holding the harvest key collects the node'); drawAll();
// pulse on the BLOCK key (edge) costs battery
const b0 = g.exp.robot.battery; press('Space'); In.menuQ.length = 0; tick(2); release('Space'); ok(g.exp.robot.pulseCd > 0 && g.exp.robot.battery < b0 - 3, 'the pulse fires from the block key');
// pause -> menu -> resume, nothing runs while paused
press('Escape'); tick(); ok(g.state === 'pause' && g.back === 'exped', 'escape pauses the expedition'); In.menuQ.length = 0; drawAll(); ok(g.items().join() === 'RESUME,CONTROLS,ABANDON EXPEDITION', 'pause menu offers resume, controls and abandon'); const fr = g.exp.frame; tick(30); ok(g.exp.frame === fr, 'the simulation is frozen while paused');
g.menuSel = 0; g.menuKey('ok'); ok(g.state === 'exped', 'RESUME returns to the expedition');
// extract: drive to the pad with the real keys (no enemies) and hold the extract key
g.exp.robot.x = g.exp.world.pad.x; g.exp.robot.y = g.exp.world.pad.y; const cargo = JSON.stringify(g.exp.cargo); press('KeyE'); In.menuQ.length = 0; tick(100); ok(g.expOut && g.state === 'exped', 'holding the extract key on the pad starts the lift-off'); drawAll(); tick(60); release('KeyE'); ok(g.state === 'lab' && labCalls.length === 1, 'and goes straight to the laboratory, with no result screen');
const dd = B.Save.data; const c = JSON.parse(cargo); ok(dd.inv.biomass === 2 + (c.biomass || 0) && (dd.inv.neural || 0) === (c.genetic || 0) && dd.money === 100 && (dd.scrap || 0) === (c.scrap || 0) && dd.expedition && dd.expedition.ok === 1, 'success banked exactly the cargo into the lab inventory and scrap (' + cargo + ' -> ' + JSON.stringify(dd.inv) + ', $' + dd.money + ')'); ok(sounds.includes('extract'), 'success plays the extraction sound');
// a failed run: abandon from the pause menu changes nothing in the lab
const inv0 = JSON.stringify(B.Save.data.inv), money0 = B.Save.data.money; g.startExpedition({ seed: 8 }); tick(2); g.exp.cargo.biomass = 5; press('Escape'); tick(); In.menuQ.length = 0; g.menuSel = 2; g.menuKey('ok');
ok(g.state === 'expsum' && !g.sum.res.ok && g.sum.reason === 'abandoned', 'abandon ends in the failure screen ' + g.state + ' ' + (g.sum && g.sum.reason) + ' ' + g.items().join()); ok(JSON.stringify(B.Save.data.inv) === inv0 && B.Save.data.money === money0, 'a failed expedition leaves inventory and money untouched'); err = null; try { for (let i = 0; i < 40; i++) { g.sum.t++; drawAll(); } } catch (e) { err = e; } ok(!err, 'the failure screen draws' + (err ? err.stack : ''));
g.menuSel = 0; g.menuKey('ok'); ok(g.state === 'exped' && g.exp, 'ANOTHER EXPEDITION starts a fresh run'); ok(!!g.expIn, 'with its arrival intro'); g.expIn = null;
// run out of battery on the real loop
g.exp.robot.battery = 0.01; tick(30); ok(g.state === 'expsum' && g.sum.reason === 'battery', 'battery failure ends the expedition through the real loop');
// losing focus pauses the expedition like every other mode: the shared pause() accepts the state
g.startExpedition({ seed: 9, noEnemies: true }); g.pause(); ok(g.state === 'pause' && g.back === 'exped', 'pause() accepts the expedition state (focus loss pauses it)');
// controls screen from the pause menu draws the expedition behind it
g.menuSel = 1; g.menuKey('ok'); ok(g.state === 'controls' && g.from === 'pause', 'controls open from the expedition pause menu'); err = null; try { g.draw = B.Game.prototype.draw; g.ctx = ctx; g.draw(); } catch (e) { err = e; } ok(!err, 'and draw over the frozen expedition' + (err ? err.stack : ''));
// tutorial / other saves are untouched by a whole cycle
ok(B.Save.data.stage === 3 && (B.Save.data.beaten || []).length === 0, 'stage and championship record are untouched');
// the audio / music maps know the state (no silent or crashing screen)
g.state = 'exped'; ok(g.musicFor('exped') === 'hunt' && g.musicFor('expsum') === 'lab', 'music: expedition uses the hunt track, results use the lab track');

// ---- laboratory entry: the launch button sits inside the terminal's Feeding Grounds tab without overlapping anything, and starts the expedition
{
  ['src/ui.js', 'src/labui.js', 'data/messages.js', 'src/msgs.js', 'src/mailui.js', 'src/tutorial.js'].forEach(f => require('../' + f)); B.STAGES.forEach(dd2 => { if (dd2) { dd2.sheets = dd2.sheets || {}; dd2.sheets.idle = dd2.sheets.idle || {}; } });
  const gc = mkctx;
  const L = B.Lab, ui = L.ui, c2 = gc(); let started = 0, fake = { t: 0, state: 'lab', startHunt() {}, startFight() {}, startExpedition() { started++; }, toTitle() {} };
  B.Save.reset(); [0.2, 1].forEach(hp => { L.lab().hp = hp; ui.open = 'terminal'; ui.tab.terminal = 'hunt'; let e = null; try { for (let i = 0; i < 12; i++) { fake.t++; L.draw(c2, fake); } } catch (x) { e = x; } ok(!e, 'the terminal Feeding Grounds tab draws (hp ' + hp + ')' + (e ? e.stack : ''));
    const b = ui.btns.filter(r => r.w > 0); let bad = 0; b.forEach(r => { if (r.x < 0 || r.y < 0 || r.x + r.w > 480 || r.y + r.h > 270) bad++; }); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j]; if (p.x < q.x + q.w && p.x + p.w > q.x && p.y < q.y + q.h && p.y + p.h > q.y) { bad++; console.log('  overlap', JSON.stringify([p.x, p.y, p.w, p.h]), JSON.stringify([q.x, q.y, q.w, q.h])); } }
    ok(bad === 0, 'no button is off-screen or overlapping on that tab (hp ' + hp + ')'); const btn = b.find(r => r.h === 20 && r.w === 128); ok(!!btn && btn.y + btn.h <= 240, 'the SEND THE DRONE button is inside the panel'); if (btn) { btn.fn(); } });
  ok(started === 2, 'clicking the button calls startExpedition');
}
(async () => {
// ---- the arrival intro: gated on art / world-layer readiness (mocked as ready above), then the timed intro, the drive-in (expEnter) and control. The world holds still until control.
const settle = async () => { for (let i = 0; i < 100 && g.expIn && g.expIn.waiting; i++) { tick(); await new Promise(r => setTimeout(r, 5)); } };
g.startExpedition({ level: 2, seed: 7, intro: true }); const at = { x: g.exp.robot.x, y: g.exp.robot.y, bat: g.exp.robot.battery };
ok(g.expIn && g.expIn.waiting, 'the intro first waits for its art and world layer'); await settle(); ok(g.expIn && !g.expIn.waiting, 'once the art is ready the intro starts (mocked readiness)');
const t0 = g.expIn.t; let n = 0; for (; g.expIn && n < B.ExpIntro.LEN + 20; n++) { tick(); if (n % 6 === 0) drawAll(); }
ok(!g.expIn && n >= B.ExpIntro.LEN - t0 - 2 && n <= B.ExpIntro.LEN - t0 + 3, 'the timed intro ends by itself after ExpIntro.LEN ticks (' + n + ')');
ok(g.exp.robot.battery === at.bat && g.exp.robot.x === at.x, 'the world held still for the whole intro');
ok(!!g.expEnter, 'the drone then drives in through the entrance door'); let m = 0; for (; g.expEnter && m < 200; m++) { tick(); if (m % 10 === 0) drawAll(); }
ok(!g.expEnter && m >= 60 && m <= 80, 'the drive-in ends by itself (' + m + ' ticks)'); ok(g.exp.robot.battery === at.bat, 'and the run has still not started');
tick(3); ok(g.exp.robot.battery < at.bat && g.state === 'exped', 'then control passes to the player and the run begins');
g.startExpedition({ level: 1, seed: 7, intro: true }); await settle(); tick(30); In.edge.add('KeyF'); tick(); ok(g.expIn && g.expIn.t >= B.ExpIntro.SHUT - 14, 'the harvest key skips to the doors');
g.startExpedition({ level: 1, seed: 7 }); ok(!g.expIn, 'tools and tests start without an intro');
// ---- the lift between floors (multi-floor expeditions)
{ const dd = B.Save.data; dd.inv = { bone: 1 }; dd.tut = { on: false }; g.startExpedition({ seed: 31, noEnemies: true }); const ch = g.exp.chain; ok(!!ch && ch.floors === 3 && g.exp.floor === 1, 'an ordinary expedition starts a three-floor chain');
  g.exp.cargo.bone = 2; g.exp.cargo.biomass = 3; g.exp.robot.x = g.exp.world.pad.x; g.exp.robot.y = g.exp.world.pad.y; press('KeyE'); In.menuQ.length = 0; tick(100); release('KeyE'); ok(!!g.expLift && !g.expOut, 'holding extract on the pad of floor 1 opens the lift, not the exit');
  err = null; try { for (let i = 0; i < 4; i++) { tick(); drawAll(); } } catch (e) { err = e; } ok(!err, 'the lift screen draws' + (err ? err.stack : ''));
  tick(20); g.liftAct('auto'); ok(g.liftUsed() <= 6 && g.liftUsed() > 0, 'AUTO fills the Mk I package without exceeding 6 space (' + g.liftUsed() + ')');
  const hull = g.exp.robot.hull; g.liftAct('descend'); g.liftAct('descend'); ok(g.exp.floor === 2 && !g.expLift && g.exp.robot.hull === hull, 'descending starts floor 2 with the same hull (a double press changes nothing)');
  ok(dd.inv.bone >= 2 && ch.xfer[1] === 1, 'the package reached the lab inventory at once'); const invAfter = JSON.stringify(dd.inv); ok(g.expIn && g.expIn.short, 'the transition between floors is the short lift'); g.expIn = null;      // headless: the art never loads, so the real wait cannot finish here
  g.exp.cargo.bone = 1; g.exp.end('failed', 'hull'); tick(2); ok(g.state === 'expsum' && g.sum.res.floors === 2 && g.sum.res.secured.length > 0 && JSON.stringify(dd.inv) === invAfter, 'destroyed on floor 2: the sent materials stay, the bay is lost, nothing is duplicated');
  err = null; try { for (let i = 0; i < 20; i++) { g.sum.t++; drawAll(); } } catch (e) { err = e; } ok(!err, 'the multi-floor failure screen draws' + (err ? err.stack : '')); }
// the cargo bay with a controller: the d-pad (jump / crouch / left / right actions) must reach the DROP buttons, and pause must not leave the bay open under the menu
{ const dd = B.Save.data; dd.tut = { on: false }; g.startExpedition({ seed: 31, noEnemies: true, single: true }); g.expIn = null; g.exp.cargo = { biomass: 4, muscle: 2, bone: 1, genetic: 0, sample: 0, scrap: 1 }; g.openBag(null); drawAll();
  const pad = a => { In.touchEdge.add(a); tick(); In.touchEdge.delete(a); };
  ok(g.expBag.focus === 'slot' && g.expBag.sel === 'biomass', 'the bay opens on the first square');
  pad('crouch'); ok(g.expBag.focus === 'btn' && g.expBag.act === 'one', 'down on the d-pad moves to the buttons (DROP ONE first)'); drawAll();
  pad('right'); ok(g.expBag.act === 'all', 'right chooses DROP ALL'); pad('right'); ok(g.expBag.act === 'close', 'and then CLOSE'); pad('left'); pad('left'); ok(g.expBag.act === 'one', 'left goes back along the buttons');
  pad('evolve'); ok(g.exp.cargo.biomass === 3 && g.expBag, 'the confirm key presses DROP ONE'); pad('right'); pad('evolve'); ok(g.exp.cargo.biomass === 0, 'and DROP ALL empties the square');
  ok(g.expBag.sel !== 'biomass' && g.bagButtons().indexOf(g.expBag.act) >= 0, 'the focus stays on a real button afterwards'); drawAll();
  pad('jump'); ok(g.expBag.focus === 'slot', 'up goes back to the squares'); pad('crouch'); pad('block'); ok(!g.expBag, 'the pulse button closes the bay from anywhere');
  g.openBag(null); g.pause(); ok(!g.expBag && g.state === 'pause', 'pausing closes the bay instead of drawing the menu over it'); g.menuSel = 0; g.menuKey('ok'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
