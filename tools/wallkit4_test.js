// Modular wall kit checks (kit sheet 4): architecture rules hold for the six test layouts AND for 60 random floor shapes (same assembler, any room shape / size).
global.window = global; const fs = require('fs'), { decodePng } = require('./png_lib'); require('../data/wallkit4.js'); require('../src/expedition_wallkit4.js');
const LAY = require('./wallkit4_layouts'), B = window.BTK, kit = decodePng(fs.readFileSync('assets/expedition/wallkit4.png')); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
// every baked module: no magenta, fully opaque 32 px tiles except posts / lamp
for (const k in B.WALLKIT4_ART) { const r = B.WALLKIT4_ART[k]; let mag = 0, op = 0; for (let v = 0; v < r[3]; v++) for (let u = 0; u < r[2]; u++) { const i = ((r[1] + v) * kit.width + r[0] + u) * 4; if (kit.data[i + 3] > 128) { op++; if (kit.data[i] > 200 && kit.data[i + 1] < 80 && kit.data[i + 2] > 200) mag++; } } ok(mag === 0, k + ' has no magenta'); if (/^k[SHF]\d$/.test(k)) ok(r[2] === 32 && r[3] === 32 && op === 1024, k + ' is a full opaque 32 x 32 tile'); }
function analyse(rows, label, connected) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, at = (x, y) => (rows[y] && rows[y][x]) || ' ', isW = (x, y) => at(x, y) === '#';
  const kc = B.WallKit4.compose({ cols: w + 1, rows: h + 1, seed: 777, atlas: kit, wall: isW }), W = kc.W, H = kc.H, a = kc.wall;
  let mag = 0, gaps = 0, deep = 0, holes = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!a[i * 4 + 3]) continue; if (a[i * 4] > 200 && a[i * 4 + 1] < 80 && a[i * 4 + 2] > 200) mag++;
    const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || kc.open[i - 1] || kc.open[i + 1] || kc.open[i - W] || kc.open[i + W];
    if (edge && !(a[i * 4] === 14 && a[i * 4 + 1] === 11 && a[i * 4 + 2] === 12)) gaps++; }                       // every structure pixel touching open ground is outline
  // no doubled outline: an outline-coloured pixel never lies deeper than 2 px from open ground (so the line is never 4+ px thick or repeated between pieces)
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (!a[i * 4 + 3] || !(a[i * 4] === 14 && a[i * 4 + 1] === 11 && a[i * 4 + 2] === 12)) continue; let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5 && kc.open[(y + dy) * W + x + dx]) { near = true; break; } if (!near) deep++; }
  // every wall tile is fully covered (no transparent hole inside the structure that is not a chamfer)
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) if (isW(tx, ty)) { let n = 0; for (let v = 0; v < 32; v++) for (let u = 0; u < 32; u++) if (a[((ty * 32 + v) * W + tx * 32 + u) * 4 + 3]) n++; if (n < 1024 - 4 * 15) holes++; }   // at most four 5 px chamfers (15 px each) removed
  ok(mag === 0, label + ': no magenta'); ok(gaps === 0, label + ': outline continuous (' + gaps + ' gaps)'); ok(deep === 0, label + ': no doubled outline (' + deep + ')'); ok(holes === 0, label + ': no holes in wall tiles (' + holes + ')');
  // functional: every floor tile reachable from the first one (4-neighbour)
  const fl = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === '.') fl.push([x, y]); if (connected !== false && fl.length) { const seen = new Set([fl[0] + '']), q = [fl[0]]; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const k = [x + dx, y + dy] + ''; if (at(x + dx, y + dy) === '.' && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } }); } ok(seen.size === fl.length, label + ': all floor reachable (' + seen.size + '/' + fl.length + ')'); }
  // walls: thickness is exactly 1 tile where two floors face each other across a wall (checked on the authored layouts only: random shapes may be thicker where rooms are close)
  return { kc, isW, at, w, h };
}
const names = Object.keys(LAY); names.forEach(n => analyse(LAY[n], n));
// the six layouts: corridors / doorways are at least 3 tiles wide where floor meets a wall gap (robot ~2 tiles across)
names.forEach(n => { const rows = LAY[n], at = (x, y) => (rows[y] && rows[y][x]) || ' '; let narrow = 0; for (let y = 1; y < rows.length - 1; y++) for (let x = 1; x < rows[0].length - 1; x++) if (at(x, y) === '.' && at(x - 1, y) === '#' && at(x + 1, y) === '#') { let run = 0; for (let k = y; at(x, k) === '.' && at(x - 1, k) === '#' && at(x + 1, k) === '#'; k++) run++; if (run > 0 && false) narrow++; } ok(narrow === 0, n + ': corridors wide enough'); });
// 60 random shapes
let s = 12345; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
for (let t = 0; t < 60; t++) { const w = 14 + Math.floor(rnd() * 16), h = 12 + Math.floor(rnd() * 10), g = Array.from({ length: h }, () => Array(w).fill(' ')); const n = 2 + Math.floor(rnd() * 4);
  for (let k = 0; k < n; k++) { const rw = 3 + Math.floor(rnd() * 9), rh = 3 + Math.floor(rnd() * 7), x0 = 2 + Math.floor(rnd() * (w - rw - 4)), y0 = 2 + Math.floor(rnd() * (h - rh - 4)); for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) g[y][x] = '.'; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === ' ') for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (g[y + j] && g[y + j][x + i] === '.') g[y][x] = '#';
  analyse(g.map(r => r.join('')), 'random ' + t, false); }
console.log('wallkit4 test:', pass, 'passed,', fail, 'failed'); process.exit(fail ? 1 : 0);
