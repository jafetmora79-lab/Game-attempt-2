// Developer tool: renders expedition frames to PNG WITHOUT a browser (a tiny software canvas: rectangles, strokes, arcs, triangles; text is drawn as grey bars so layout is visible).
// usage: node tools/expedition_shot.js [seed] [outDir]   -> outDir/exp_*.png
global.window = global; const fs = require('fs'), zlib = require('zlib'), path = require('path');
const seed = parseInt(process.argv[2], 10) || 5, out = process.argv[3] || 'docs/expedition'; fs.mkdirSync(out, { recursive: true });
const W = 480, H = 270, SC = 2;
class Ctx {
  constructor() { this.px = new Uint8ClampedArray(W * H * 4); this.fillStyle = '#000'; this.strokeStyle = '#000'; this.globalAlpha = 1; this.lineWidth = 1; this.path = []; }
  col(s) { let m; if ((m = /^#([0-9a-f]{6})$/i.exec(s))) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16), 1]; if ((m = /^#([0-9a-f]{3})$/i.exec(s))) return [...m[1]].map(c => parseInt(c + c, 16)).concat(1); if ((m = /^rgba?\(([^)]+)\)/.exec(s))) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; } return [255, 0, 255, 1]; }
  put(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const a = c[3] * this.globalAlpha, i = (y * W + x) * 4; for (let k = 0; k < 3; k++) this.px[i + k] = this.px[i + k] * (1 - a) + c[k] * a; this.px[i + 3] = 255; }
  fillRect(x, y, w, h) { const c = this.col(this.fillStyle); x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c); }
  strokeRect(x, y, w, h) { const c = this.col(this.strokeStyle); for (let i = 0; i <= w; i++) { this.put(x + i, y, c); this.put(x + i, y + h, c); } for (let j = 0; j <= h; j++) { this.put(x, y + j, c); this.put(x + w, y + j, c); } }
  beginPath() { this.path = []; } moveTo(x, y) { this.path.push([[x, y]]); } lineTo(x, y) { (this.path[this.path.length - 1] || (this.path[0] = [])).push([x, y]); }
  arc(x, y, r, a0, a1) { const pts = []; for (let a = a0; a <= a1; a += 0.05) pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); this.path.push(pts); }
  stroke() { const c = this.col(this.strokeStyle); this.path.forEach(p => { for (let i = 0; i < p.length - 1; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1], n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1; for (let k = 0; k <= n; k++) this.put(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, c); } }); }
  fill() { const c = this.col(this.fillStyle); this.path.forEach(p => { if (p.length < 3) return; const ys = p.map(q => q[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys)); for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]; if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + (y + 0.5 - ay) / (by - ay) * (bx - ax)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < xs[k + 1]; x++) this.put(x, y, c); } }); }
  drawImage() {} save() {} restore() {} clip() {} rect() {} translate() {} scale() {} createLinearGradient() { return { addColorStop() {} }; } createRadialGradient() { return { addColorStop() {} }; }
  png() { const big = Buffer.alloc((W * SC * 4 + 1) * H * SC); for (let y = 0; y < H * SC; y++) { big[y * (W * SC * 4 + 1)] = 0; for (let x = 0; x < W * SC; x++) { const s = (((y / SC) | 0) * W + ((x / SC) | 0)) * 4, d = y * (W * SC * 4 + 1) + 1 + x * 4; big[d] = this.px[s]; big[d + 1] = this.px[s + 1]; big[d + 2] = this.px[s + 2]; big[d + 3] = 255; } }
    const crc = (b) => { let c, t = crc.t || (crc.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); c = 0xFFFFFFFF; for (const v of b) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cr]); }; const ih = Buffer.alloc(13); ih.writeUInt32BE(W * SC, 0); ih.writeUInt32BE(H * SC, 4); ih[8] = 8; ih[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(big)), chunk('IEND', Buffer.alloc(0))]); }
}
const ctx = new Ctx(); global.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Ctx() }), addEventListener() {}, hidden: false }; global.Image = function () {}; global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; global.addEventListener = () => {};
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'src/input.js', 'src/save.js', 'data/lab.js', 'data/contracts.js', 'src/enemy.js', 'src/lab.js', 'src/camera.js'].forEach(f => require('../' + f));
const B = window.BTK; B.K = B.K || { W, H, WW: 960 }; B.sound = () => {}; B.Audio = new Proxy({ v: {} }, { get: (t, k) => k in t ? t[k] : () => {} }); B.Music = { play() {}, update() {} }; B.Arena = null;
B.Render = { img: {}, panel(c, x, y, w, h) { c.fillStyle = '#1c1612'; c.fillRect(x, y, w, h); c.fillStyle = '#5a4630'; c.strokeStyle = '#5a4630'; c.strokeRect(x, y, w - 1, h - 1); }, textW: s => String(s).length * 5, tinted() {}, slice() {},
  text(c, s, x, y, col, o) { o = o || {}; const w = String(s).length * 5; x = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; c.fillStyle = col; const g = c.globalAlpha; c.globalAlpha = g * 0.8; [...String(s)].forEach((ch, i) => { if (ch !== ' ') c.fillRect(Math.round(x + i * 5), Math.round(y + 1), 4, 5); }); c.globalAlpha = g; return w; } };
require('../src/main.js'); require('../data/expedition.js'); require('../src/expedition.js'); require('../src/expedition_ui.js');
const g = Object.create(B.Game.prototype); Object.assign(g, { state: 'lab', t: 0, hooks: {}, cam: new B.Camera(), opts: {}, menuSel: 0, ctx }); g.toLab = () => {}; B.Save.reset();
const shot = name => fs.writeFileSync(path.join(out, name), ctx.png()), tick = n => { for (let i = 0; i < n; i++) g.tick(); };
g.startExpedition({ seed }); g.drawExpedition(ctx); shot('exp_start.png');
const E = B.Expedition, w = g.exp.world, run = g.exp, T = 16;
// teleport the robot to interesting places for the other shots
const room = t => w.rooms.find(r => r.type === t); const at = (r, dx, dy) => { run.robot.x = (r.ox + 10) * T + dx; run.robot.y = (r.oy + 6) * T + dy; g.followExpCam(true); };
['resource', 'hazard', 'hostile', 'extraction'].forEach(t => { const r = room(t); if (!r) return; at(r, 0, 0); run.visited[r.id] = 1; if (t === 'hostile') { const p = run.enemies.find(e => e.kind === 'predator' && e.room === r.id); if (p) { run.robot.x = p.x + 52; run.robot.y = p.y; g.followExpCam(true); tick(1); for (let i = 0; i < 14; i++) run.step({}); } } g.t += 20; g.drawExpedition(ctx); shot('exp_' + t + '.png'); });
const n = run.nodes.find(n => !n.depleted); run.robot.x = n.x; run.robot.y = n.y; g.followExpCam(true); for (let i = 0; i < 30; i++) run.step({ harvest: true }); g.drawExpedition(ctx); shot('exp_harvest.png');
run.step({ pulse: true }); for (let i = 0; i < 6; i++) run.step({}); g.drawExpedition(ctx); shot('exp_pulse.png');
run.robot.x = w.pad.x; run.robot.y = w.pad.y; g.followExpCam(true); for (let i = 0; i < 40; i++) run.step({ extract: true }); g.drawExpedition(ctx); shot('exp_pad.png');
run.cargo = { biomass: 6, genetic: 2, scrap: 3 }; run.robot.x = w.pad.x; run.robot.y = w.pad.y; for (let i = 0; i < 80; i++) run.step({ extract: true }); g.state = 'exped'; g.finishExpedition(); g.sum.t = 200; g.drawExpSum(ctx); shot('exp_result_ok.png');
g.startExpedition({ seed }); g.exp.cargo.biomass = 4; g.exp.robot.hull = 0.5; g.exp.hurt(5, { x: 0, y: 0 }); g.exp.step({}); g.finishExpedition(); g.sum.t = 200; g.drawExpSum(ctx); shot('exp_result_fail.png');
console.log('wrote', out);
