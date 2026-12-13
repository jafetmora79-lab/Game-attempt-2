// Every championship arena draws and steps without throwing, keeps the canvas save/restore balanced, and has complete data: node tools/arena_test.js
// Regression for the Slaughterhouse bug (V261): arenas with `drips` but no `fluid` threw inside Arena.draw mid-fight, left save() unbalanced and blanked the screen.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
global.window = global; global.performance = { now: () => Date.now() };
global.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }), putImageData() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h) * 4).fill(60) }) }) }) };
global.Image = function () { setTimeout(() => this.onload && this.onload(this)); Object.defineProperty(this, 'src', { set() {} }); this.width = 1200; this.height = 270; };
require(path.join(root, 'data/arenas.js')); require(path.join(root, 'src/arena.js'));
const B = window.BTK, A = B.Arena; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const colour = c => Array.isArray(c) && c.length === 3 && c.every(n => n >= 0 && n <= 255);
const counting = () => { const n = { save: 0, restore: 0 }; const mk = () => new Proxy(function () {}, { get: (t, k) => k === 'save' ? () => n.save++ : k === 'restore' ? () => n.restore++ : () => mk(), set: () => true, apply: () => mk() }); return { ctx: mk(), n }; };
(async () => {
  for (const id of Object.keys(B.ARENAS)) {
    const d = B.ARENAS[id];
    ok(d.id === id && fs.existsSync(path.join(root, d.dir, 'world.png')), id + ': id matches and world.png exists');
    ok(['tanks', 'steam', 'drips', 'lights'].every(k => Array.isArray(d[k] || [])) && Array.isArray(d.tanks) && Array.isArray(d.steam) && Array.isArray(d.drips), id + ': tanks, steam and drips are lists');
    ok(!(d.drips.length || d.tanks.length) || colour(d.fluid), id + ': drips/tanks have a fluid colour');
    ok(!d.tanks.length || fs.existsSync(path.join(root, d.dir, 'bodies.png')), id + ': tank bodies image exists');
    await A.use(id); A.errored = false; const { ctx, n } = counting(), thrown = [], err = console.error; console.error = (...a) => thrown.push(a.join(' '));
    for (let f = 0; f < 20000; f++) { if (f % 97 === 0) A.event(['hit', 'slam', 'ko'][(f / 97 | 0) % 3], 1 + (f / 97 | 0) % 4, (f * 13) % 1200); A.draw(ctx, [0, 200, 360, 720][f % 4]); A.stepOnce(); }
    console.error = err;
    ok(!thrown.length, id + ': 20000 frames draw with no error' + (thrown.length ? ' (' + thrown[0].slice(0, 90) + ')' : ''));
    ok(n.save === n.restore, id + ': canvas save/restore balanced (' + n.save + '/' + n.restore + ')');
  }
  // a failing effect is contained: the error is reported once and the canvas is not left unbalanced
  await A.use('slaughter'); A.errored = false; const bad = counting(), seen = []; const err = console.error; console.error = (...a) => seen.push(a); A.def.fluid = null; A.def.drips = [{ x: 150, y: 120, fall: 60 }]; A.s.drips.forEach(r => { r.y = 5; r.p = { x: 150, y: 120, fall: 60 }; });
  const keep = A.s.drips; A.s.drips = [{ get p() { throw new Error('boom'); }, y: 5, splash: 0 }];
  for (let f = 0; f < 50; f++) A.draw(bad.ctx, 0); console.error = err; A.s.drips = keep;
  ok(seen.length === 1 && bad.n.save === bad.n.restore, 'a throwing effect is reported once and leaves the canvas balanced');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
