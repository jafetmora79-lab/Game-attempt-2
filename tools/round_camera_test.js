// round camera and start positions through the real Game loop (headless): node tools/round_camera_test.js
global.window = global; Math.random = (() => { let s = 11; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const noop = () => {}; const mkctx = () => new Proxy({}, { get: (t, k) => k === 'drawImage' || typeof k === 'symbol' ? noop : typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop: noop }) : (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
global.document = { createElement: () => ({ width: 0, height: 0, getContext: mkctx }), addEventListener: noop, hidden: false }; global.Image = function () { this.width = 10; this.height = 10; };
const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; }, removeItem: k => delete st[k] }; global.addEventListener = noop;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js', 'data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/camera.js'].forEach(f => require('../' + f));
const B = window.BTK; B.K = B.K || { W: 480, H: 270, WW: 960 }; const sounds = []; B.sound = n => sounds.push(n);
B.Render = { img: {}, panel: noop, text: () => 0, textW: s => String(s).length * 6, tinted: noop, slice: noop }; B.Audio = new Proxy({ v: {} }, { get: (t, k) => k in t ? t[k] : noop }); B.Music = { play: noop, update: noop }; B.Arena = null; B.Tutorial = null;
require('../src/main.js'); require('../data/expedition.js'); require('../src/expedition.js'); require('../src/expedition_decor.js'); require('../src/expedition_robot_fx.js'); require('../src/expedition_intro.js'); require('../src/expedition_ui.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const In = B.Input, X = B.EXPEDITION, E = B.Expedition;
const g = Object.create(B.Game.prototype); Object.assign(g, { state: 'lab', t: 0, hooks: {}, cam: new B.Camera(), fps: { dt: 0, avg: 16, worst: 0 }, opts: {}, muteSfx: false, paused: false, stepOnce: false, menuSel: 0 });
let labCalls = [], ctx = mkctx(); g.toLab = msg => { labCalls.push(msg); g.state = 'lab'; }; B.Save.reset(); g.hits = []; const d = B.Save.data; d.stage = 3; d.money = 100; d.inv = { biomass: 2 };
// the round camera: every round after the first must start with the camera snapped on both fighters (never sliding in from where the last knockout happened)
B.MUSIC = B.MUSIC || {}; g.muteSfx = true; g.audioTick = () => {};
const tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(); };
{ g.state = 'lab'; B.Save.reset(); g.player = B.creatures.stage3; g.enemy = B.creatures.leechFirst || B.creatures.leech; g.mode = 'free'; g.dummy = null; g.newMatch({ rounds: 3 }); const m = g.match;
  let n = 0; while (m.phase !== 'fight' && n++ < 4000) g.tick(); ok(m.phase === 'fight', 'the match reaches the fight');
  const start = m.fighters.map(f => f.x), cam1 = g.cam.x;
  for (let r = 2; r <= 3; r++) {
    // the knockout happens at a wall, with the camera far from the middle
    const lose = r === 2 ? 1 : 0; m.fighters[0].x = 200; m.fighters[1].x = 330; g.cam.x = 0; m.fighters[lose].hp = 0; m.ko(m.fighters[lose], m.fighters[1 - lose]); n = 0; while (m.round < r && n++ < 4000) g.tick();
    ok(m.round === r && m.phase === 'count', 'round ' + r + ' starts after the knockout');
    ok(m.fighters.every((f, i) => f.x === start[i] && f.y === B.K.GROUND && f.state === 'intro'), 'round ' + r + ': both fighters stand at their starting places');
    ok(g.cam.x === cam1, 'round ' + r + ': the camera is already on them (' + g.cam.x + ' vs ' + cam1 + ')');
    n = 0; while (m.phase !== 'fight' && n++ < 4000) g.tick(); ok(m.phase === 'fight' && m.fighters.every((f, i) => Math.abs(f.x - start[i]) < 2) && Math.abs(g.cam.x - cam1) < 2, 'round ' + r + ': nothing slid while the count ran');
  } }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
