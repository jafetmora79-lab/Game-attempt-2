// Developer-only TILESET QA SCENE for Remote Expedition (never reachable from normal gameplay). Builds a hand-made map that contains every wall / floor / pool / prop / infestation case,
// renders it with the REAL game draw path (pre-rendered world layer + dynamic layer, gameplay scale) and writes review images.
// usage: node tools/expedition_qa.js [outDir]  -> qa_walls_rooms.png (rect room, L room, T corridor, doorways), qa_floor_pools_props.png, qa_pad_robot.png, qa_robot_8dir.png, qa_scene_full.png
const { g, ctx, B, fs, path, W, H, decodePng } = require('./exp_harness'); const out = process.argv[2] || 'docs/expedition/art'; fs.mkdirSync(out, { recursive: true });
const { encodePng } = require('./png_lib'); const E = B.Expedition, TL = E.TILE, X = B.EXPEDITION, T = 16, RW = X.room.w, RH = X.room.h;
if (process.env.KIT) B.EXPEDITION_KITCELLS = 1;
g.startExpedition({ seed: 777, noEnemies: true }); const run = g.exp, w = run.world, C = w.cols;
w.tile.fill(TL.WALL);
const set = (x, y, c) => { w.tile[y * C + x] = c; }, rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c === undefined ? TL.FLOOR : c); };
const room = (gx, gy) => ({ ox: gx * RW, oy: gy * RH });
const rooms = [[0, 0, 'entrance', 0], [1, 0, 'standard', 1], [2, 0, 'hazard', 2], [0, 1, 'hazard', 2], [1, 1, 'hostile', 4], [2, 1, 'extraction', 3]];
w.rooms = rooms.map(([gx, gy, type, d], id) => { const o = room(gx, gy); return { id, gx, gy, ox: o.ox, oy: o.oy, type, doors: {} }; }); w.depth = [0, 1, 2, 2, 4, 3]; w.extractionRoom = 5;
// A (0,0): plain rectangular room, doors east and south.   B (1,0): L-shaped room.   C (2,0): T corridor.
{ const a = room(0, 0); rect(a.ox + 1, a.oy + 1, a.ox + 18, a.oy + 11); rect(a.ox + 19, a.oy + 5, a.ox + 19, a.oy + 7); rect(a.ox + 9, a.oy + 12, a.ox + 11, a.oy + 12); }
{ const b = room(1, 0); rect(b.ox + 1, b.oy + 1, b.ox + 18, b.oy + 11); rect(b.ox + 10, b.oy + 1, b.ox + 18, b.oy + 5, TL.WALL); rect(b.ox + 0, b.oy + 5, b.ox + 0, b.oy + 7); rect(b.ox + 19, b.oy + 8, b.ox + 19, b.oy + 10); }
{ const c = room(2, 0); rect(c.ox + 0, c.oy + 5, c.ox + 19, c.oy + 7); rect(c.ox + 9, c.oy + 8, c.ox + 11, c.oy + 12); rect(c.ox + 8, c.oy + 4, c.ox + 12, c.oy + 4); rect(c.ox + 8, c.oy + 8, c.ox + 8, c.oy + 8); }
// D (0,1): mixed floors, hazard stripes, small / large / L-shaped / adjacent / narrow-connected pools.
{ const d = room(0, 1); rect(d.ox + 1, d.oy + 1, d.ox + 18, d.oy + 11); rect(d.ox + 9, d.oy, d.ox + 11, d.oy); rect(d.ox + 19, d.oy + 5, d.ox + 19, d.oy + 7);
  set(d.ox + 3, d.oy + 3, TL.TOXIC);                                                                                       // small
  rect(d.ox + 7, d.oy + 3, d.ox + 11, d.oy + 5, TL.TOXIC);                                                                 // large
  rect(d.ox + 3, d.oy + 8, d.ox + 6, d.oy + 8, TL.TOXIC); rect(d.ox + 3, d.oy + 9, d.ox + 3, d.oy + 10, TL.TOXIC);        // L: concave + convex corners
  rect(d.ox + 9, d.oy + 8, d.ox + 10, d.oy + 9, TL.TOXIC); rect(d.ox + 11, d.oy + 9, d.ox + 12, d.oy + 10, TL.TOXIC);      // two blocks meeting diagonally / adjacent
  set(d.ox + 14, d.oy + 3, TL.TOXIC); set(d.ox + 15, d.oy + 3, TL.TOXIC); set(d.ox + 16, d.oy + 3, TL.TOXIC); set(d.ox + 16, d.oy + 4, TL.TOXIC); rect(d.ox + 15, d.oy + 5, d.ox + 16, d.oy + 6, TL.TOXIC); }   // narrow connection
// E (1,1): wall props, crates, drums, tanks along walls; deep infestation (depth 4).
{ const e = room(1, 1); rect(e.ox + 1, e.oy + 1, e.ox + 18, e.oy + 11); rect(e.ox + 0, e.oy + 5, e.ox + 0, e.oy + 7); rect(e.ox + 19, e.oy + 5, e.ox + 19, e.oy + 7); for (let x = 2; x <= 16; x += 2) { set(e.ox + x, e.oy + 1, TL.BLOCK); } set(e.ox + 2, e.oy + 2, TL.BLOCK); set(e.ox + 16, e.oy + 10, TL.BLOCK); set(e.ox + 17, e.oy + 10, TL.BLOCK); set(e.ox + 17, e.oy + 9, TL.BLOCK); for (let y = 3; y <= 9; y += 2) set(e.ox + 1, e.oy + y, TL.BLOCK); rect(e.ox + 5, e.oy + 5, e.ox + 6, e.oy + 6, TL.BLOCK); rect(e.ox + 9, e.oy + 8, e.ox + 10, e.oy + 8, TL.BLOCK); rect(e.ox + 12, e.oy + 4, e.ox + 14, e.oy + 4, TL.BLOCK); rect(e.ox + 12, e.oy + 8, e.ox + 12, e.oy + 8, TL.BLOCK); }
// F (2,1): the extraction pad, deployment pad, resource nodes.
{ const f = room(2, 1); rect(f.ox + 1, f.oy + 1, f.ox + 18, f.oy + 11); rect(f.ox + 9, f.oy + 0, f.ox + 11, f.oy + 0); rect(f.ox + 0, f.oy + 5, f.ox + 0, f.oy + 7); w.pad = { x: (f.ox + 13) * T, y: (f.oy + 6) * T, r: 22 }; w.spawn = { x: (f.ox + 5) * T, y: (f.oy + 8) * T };
  run.nodes = [['biomass', 3, 0], ['genetic', 2, 0], ['scrap', 3, 0], ['biomass', 0, 1], ['genetic', 0, 1], ['scrap', 0, 1]].map(([kind, amount, depleted], i) => ({ id: i, room: 5, kind, amount, progress: 0, depleted: !!depleted, x: (f.ox + 3 + i * 2) * T + 8, y: (f.oy + 3) * T + 8 })); }
run.enemies = []; run.world.nodes = run.nodes; w.enemies = []; run.layer = null; run.decor = null; w.rooms.forEach(a => { run.visited[a.id] = 1; }); g.expHint = 0; g.t = 40; B.Game.prototype.noPadChip = true;
const park = (x, y) => { run.robot.x = x; run.robot.y = y; };
// ---------------------------------------------------------------- full-scene mosaic at gameplay scale (each tile of the mosaic = one 480 x 270 screen, no HUD)
const CW = 4, CH = 4, mw = CW * W, mh = CH * H, mos = new Uint8ClampedArray(mw * mh * 4);
function grab(cx, cy, ox, oy, cw, ch) { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const si = ((cy + y) * W + cx + x) * 4, d = ((oy + y) * mw + ox + x) * 4; mos[d] = ctx.px[si]; mos[d + 1] = ctx.px[si + 1]; mos[d + 2] = ctx.px[si + 2]; mos[d + 3] = 255; } }
park(-999, -999);
for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { g.expCam.x = i * W / 2; g.expCam.y = j * H / 2; g.drawExpWorld(ctx); grab(0, 0, i * W, j * H, W, H); }
const crop = (name, x, y, cw, ch, sc) => { const px = new Uint8ClampedArray(cw * ch * 4); for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) { const s = ((y + yy) * mw + x + xx) * 4, d = (yy * cw + xx) * 4; px[d] = mos[s]; px[d + 1] = mos[s + 1]; px[d + 2] = mos[s + 2]; px[d + 3] = 255; } fs.writeFileSync(path.join(out, name), encodePng(cw, ch, px, sc || 1)); };
// one room = 20 x 13 tiles = 640 x 416 screen px at gameplay scale
const RWp = RW * 32, RHp = RH * 32;
crop('qa_row0_rect_L_T.png', 0, 0, 3 * RWp, RHp, 1); crop('qa_row1_pools_props_pad.png', 0, RHp, 3 * RWp, RHp, 1);
crop('qa_roomA_rect.png', 0, 0, RWp, RHp, 2); crop('qa_roomB_L.png', RWp, 0, RWp, RHp, 2); crop('qa_roomC_T.png', 2 * RWp, 0, RWp, RHp, 2); crop('qa_roomD_pools.png', 0, RHp, RWp, RHp, 2); crop('qa_roomE_props_infested.png', RWp, RHp, RWp, RHp, 2); crop('qa_roomF_pad_nodes.png', 2 * RWp, RHp, RWp, RHp, 2);
// ---------------------------------------------------------------- robot: 8 directions standing in room F next to the pad (full draw path, shadow, anchor)
{ const f = room(2, 1), cw = 96, ch = 96, rm = new Uint8ClampedArray(8 * cw * ch * 4); for (let d = 0; d < 8; d++) { park((f.ox + 9) * T, (f.oy + 8) * T); g.expBot = { dir: d, dist: 0, idle: 99, lx: run.robot.x, ly: run.robot.y, hx: 0, hy: 1 }; g.expCam.x = (f.ox + 9) * T - 120; g.expCam.y = (f.oy + 8) * T - 67; g.drawExpWorld(ctx);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const sx = 240 - cw / 2 + x, sy = 134 - ch / 2 - 6 + y, di = (y * 8 * cw + d * cw + x) * 4, si = (sy * W + sx) * 4; rm[di] = ctx.px[si]; rm[di + 1] = ctx.px[si + 1]; rm[di + 2] = ctx.px[si + 2]; rm[di + 3] = 255; } }
  fs.writeFileSync(path.join(out, 'qa_robot_8dir.png'), encodePng(8 * cw, ch, rm, 2)); }
fs.writeFileSync(path.join(out, 'qa_scene_full.png'), encodePng(3 * RWp, 2 * RHp, (() => { const px = new Uint8ClampedArray(3 * RWp * 2 * RHp * 4); for (let y = 0; y < 2 * RHp; y++) for (let x = 0; x < 3 * RWp; x++) { const s = (y * mw + x) * 4, d = (y * 3 * RWp + x) * 4; px[d] = mos[s]; px[d + 1] = mos[s + 1]; px[d + 2] = mos[s + 2]; px[d + 3] = 255; } return px; })(), 1));
console.log('wrote QA images to', out);
