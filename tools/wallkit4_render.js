// Renders the six modular-wall test layouts at GAMEPLAY SCALE (32 art px per tile = what the game shows) with the real floor and the real robot (the game's own draw path),
// walls assembled by src/expedition_wallkit4.js from the baked kit. Developer tool; nothing here touches the expedition renderer's wall code.
// usage: node tools/wallkit4_render.js [outDir]
const { g, ctx, B, fs, path, W, H, decodePng } = require('./exp_harness'); const out = process.argv[2] || 'docs/expedition/art/wallkit4'; fs.mkdirSync(out, { recursive: true });
const { encodePng } = require('./png_lib'); require('../data/wallkit4.js'); require('../src/expedition_wallkit4.js');
const LAY = require('./wallkit4_layouts'), E = B.Expedition, TL = E.TILE, D = B.ExpeditionDecor, R = B.EXPEDITION_ART, T = 16, TP = 32;
const atlas = decodePng(fs.readFileSync('assets/expedition/atlas.png')), kit = decodePng(fs.readFileSync('assets/expedition/wallkit4.png'));
const VOID = [9, 8, 11];
function parse(rows) { const w = Math.max(...rows.map(r => r.length)); return { w, h: rows.length, at: (x, y) => (rows[y] && rows[y][x]) || ' ' }; }
function build(name, opts) {
  opts = opts || {}; const m = parse(LAY[name]); g.startExpedition({ seed: 777, noEnemies: true }); const run = g.exp, w = run.world, C = w.cols; w.tile.fill(TL.WALL);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) w.tile[y * C + x] = m.at(x, y) === '.' ? TL.FLOOR : TL.WALL;
  w.rooms = [{ id: 0, gx: 0, gy: 0, ox: 0, oy: 0, type: 'standard', doors: {} }]; w.depth = [1]; w.extractionRoom = 0; w.pad = { x: -9999, y: -9999, r: 22 }; w.spawn = { x: 40, y: 40 }; run.nodes = []; run.enemies = []; w.enemies = []; w.nodes = run.nodes;
  run.visited[0] = 1; g.expHint = 0; g.t = 40; B.Game.prototype.noPadChip = true; run.decor = { decals: [], lights: [], props: [] };
  const LW = C * TP, LH = w.rows * TP, data = new Uint8ClampedArray(LW * LH * 4); for (let i = 0; i < LW * LH; i++) { data[i * 4] = VOID[0]; data[i * 4 + 1] = VOID[1]; data[i * 4 + 2] = VOID[2]; data[i * 4 + 3] = 255; }
  const blit = (n, dx, dy) => { const r = R[n]; for (let v = 0; v < r[3]; v++) for (let u = 0; u < r[2]; u++) { const i = ((r[1] + v) * atlas.width + r[0] + u) * 4; if (atlas.data[i + 3] < 128) continue; const j = ((dy + v) * LW + dx + u) * 4; data[j] = atlas.data[i]; data[j + 1] = atlas.data[i + 1]; data[j + 2] = atlas.data[i + 2]; } };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.at(x, y) === '.') { blit(D.floorKind(x, y, 777, w) === 'floorHazard' ? 'floorM' : D.floorKind(x, y, 777, w), x * TP, y * TP); const ov = D.floorOverlay(x, y, 777, w); if (ov && !opts.plain) blit(ov.k, x * TP + ov.dx, y * TP + ov.dy); }
  const kc = B.WallKit4.compose({ cols: m.w + 1, rows: m.h + 1, seed: 777, atlas: kit, wall: (x, y) => m.at(x, y) === '#', floor: (x, y) => m.at(x, y) === '.' });
  kc.shade(data); // contact shadows only touch the open ground; the walls are composited afterwards
  for (let y = 0; y < kc.H; y++) for (let x = 0; x < kc.W; x++) { const i = (y * kc.W + x) * 4; if (kc.wall[i + 3] > 0) { const j = (y * LW + x) * 4; data[j] = kc.wall[i]; data[j + 1] = kc.wall[i + 1]; data[j + 2] = kc.wall[i + 2]; } }
  run.layer = { w: LW, h: LH, data, img: { data, width: LW, height: LH }, lamps: [], pools: [], poolAt: () => false, reg: new Uint8Array(LW * LH), pipes: [], pipeAt: new Int32Array(C * w.rows).fill(-1) };
  return { m, kc, run, data, LW, LH };
}
function shoot(name, robotTile, dir) {
  const o = build(name), run = o.run, m = o.m, pw = (m.w + 1) * TP, ph = (m.h + 1) * TP, CW = Math.ceil(pw / W), CH = Math.ceil(ph / H), mw = CW * W, mh = CH * H, mos = new Uint8ClampedArray(mw * mh * 4);
  const rx = (robotTile[0] + 0.5) * T, ry = (robotTile[1] + 0.5) * T; run.robot.x = rx; run.robot.y = ry; g.expBot = { dir, dist: 0, idle: 99, lx: rx, ly: ry, hx: 0, hy: 1 };
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { g.expCam.x = i * W / 2; g.expCam.y = j * H / 2; g.drawExpWorld(ctx); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const si = (y * W + x) * 4, d = ((j * H + y) * mw + i * W + x) * 4; mos[d] = ctx.px[si]; mos[d + 1] = ctx.px[si + 1]; mos[d + 2] = ctx.px[si + 2]; mos[d + 3] = 255; } }
  const crop = new Uint8ClampedArray(pw * ph * 4); for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const s = (y * mw + x) * 4, d = (y * pw + x) * 4; crop[d] = mos[s]; crop[d + 1] = mos[s + 1]; crop[d + 2] = mos[s + 2]; crop[d + 3] = 255; }
  // the assembled structure alone must contain no magenta and no hole in the outline
  let mag = 0, gaps = 0; for (let i = 0; i < o.kc.W * o.kc.H; i++) { const a = o.kc.wall[i * 4 + 3]; if (a && o.kc.wall[i * 4] > 200 && o.kc.wall[i * 4 + 1] < 80 && o.kc.wall[i * 4 + 2] > 200) mag++; }
  for (let y = 1; y < o.kc.H - 1; y++) for (let x = 1; x < o.kc.W - 1; x++) { const i = y * o.kc.W + x; if (o.kc.open[i]) continue; if (o.kc.open[i - 1] || o.kc.open[i + 1] || o.kc.open[i - o.kc.W] || o.kc.open[i + o.kc.W]) { const c = i * 4; if (o.kc.wall[c] !== 14 || o.kc.wall[c + 1] !== 11) gaps++; } }
  fs.writeFileSync(path.join(out, 'layout_' + name + '.png'), encodePng(pw, ph, crop, 2)); fs.writeFileSync(path.join(out, 'layout_' + name + '_1x.png'), encodePng(pw, ph, crop, 1));
  console.log(name, pw + 'x' + ph, 'magenta px', mag, 'outline gaps', gaps); return { name, pw, ph, crop, mag, gaps };
}
const spots = { '1_square': [[7, 5], 4], '2_rectangle': [[10, 6], 2], '3_L': [[9, 11], 3], '4_hcorridor': [[14, 6], 2], '5_vcorridor': [[6, 10], 4], '6_multi': [[10, 8], 2] };
const res = {}; Object.keys(LAY).forEach(n => { res[n] = shoot(n, spots[n][0], spots[n][1]); });
module.exports = res;
