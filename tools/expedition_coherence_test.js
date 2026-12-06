// Coherence audit of generated territories: door integrity, no thin walls / pinch points / dead-end slits, no stranded open tiles. usage: node tools/expedition_coherence_test.js [seeds=300] [-v]
global.window = global; ['data/expedition.js', 'src/expedition.js'].forEach(f => require('../' + f)); const B = window.BTK, E = B.Expedition, X = B.EXPEDITION, TL = E.TILE;
const N = +process.argv[2] || 300, RW = X.room.w, RH = X.room.h, hw = X.doorWidth >> 1, mx = RW >> 1, my = RH >> 1; const tally = {}, ex = {};
const bad = (k, s, x, y) => { tally[k] = (tally[k] || 0) + 1; (ex[k] = ex[k] || []).length < 4 && ex[k].push(s + '@' + x + ',' + y); };
for (let s = 1; s <= N; s++) {
  const w = E.generate(s), cw = new Set(); w.rooms.forEach(a => a.chambers.forEach(c => { for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) cw.add(y * w.cols + x); })); const C = w.cols, R = w.rows, t = (x, y) => x < 0 || y < 0 || x >= C || y >= R ? TL.WALL : w.tile[y * C + x], op = (x, y) => t(x, y) !== TL.WALL, free = (x, y) => op(x, y) && t(x, y) !== TL.BLOCK;
  // door integrity: linked rooms have a floor passage the full width and depth, unlinked border stays solid
  w.rooms.forEach(a => { for (const [d, dx, dy] of [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]]) {
    const horiz = d === 'n' || d === 's'; for (let k = -hw; k <= hw; k++) { const bx = a.ox + (d === 'e' ? RW - 1 : d === 'w' ? 0 : mx + k), by = a.oy + (d === 's' ? RH - 1 : d === 'n' ? 0 : my + k);
      if (a.doors[d]) { for (let i = 0; i <= (horiz ? my : mx); i++) { const x = bx - dx * i, y = by - dy * i; if (!free(x, y)) bad('door lane blocked', s, x, y); } if (!free(bx + dx, by + dy)) bad('door leads into a wall', s, bx + dx, by + dy); const sx = bx + (horiz ? 1 : 0) * 0, ox = horiz ? 1 : 0; }
      else if (op(bx, by)) bad('opening in an unlinked border', s, bx, by); }
    if (a.doors[d]) { const bx = a.ox + (d === 'e' ? RW - 1 : d === 'w' ? 0 : mx), by = a.oy + (d === 's' ? RH - 1 : d === 'n' ? 0 : my), fx = horiz ? 1 : 0, fy = horiz ? 0 : 1;   // jambs: the tiles beside the opening on the border row are wall
      if (op(bx + fx * (hw + 1), by + fy * (hw + 1)) || op(bx - fx * (hw + 1), by - fy * (hw + 1))) bad('doorway wider than its frame', s, bx, by); } } });
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const c = t(x, y);
    if (c === TL.WALL) { if (cw.has(y * C + x)) continue; if ((op(x, y - 1) && op(x, y + 1)) || (op(x - 1, y) && op(x + 1, y))) bad('thin wall between open tiles', s, x, y); continue; }
    const wn = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => !op(x + dx, y + dy)).length;
    if (wn >= 3) bad('dead-end slit', s, x, y);
    if ((!op(x - 1, y) && !op(x + 1, y)) || (!op(x, y - 1) && !op(x, y + 1))) { const inLane = false; bad('1-wide gap', s, x, y); }
    for (const [dx, dy] of [[1, 1], [1, -1]]) if (op(x + dx, y + dy) && !op(x + dx, y) && !op(x, y + dy)) bad('diagonal pinch', s, x, y);
  }
  // stranded open ground: every non-solid tile reachable from the spawn (props blocked, toxic walkable)
  { const seen = new Uint8Array(C * R), st = [(w.spawn.y / 16 | 0) * C + (w.spawn.x / 16 | 0)]; seen[st[0]] = 1; while (st.length) { const p = st.pop(), x = p % C, y = (p / C) | 0; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = x + dx, ny = y + dy; if (free(nx, ny) && !seen[ny * C + nx]) { seen[ny * C + nx] = 1; st.push(ny * C + nx); } } }
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (free(x, y) && !seen[y * C + x]) bad('stranded open tile', s, x, y); }
}
const keys = Object.keys(tally); keys.forEach(k => console.log((tally[k] + '').padStart(6), k, ex[k].join(' '))); console.log(keys.length ? 'ISSUES FOUND over ' + N + ' seeds' : 'ALL CLEAN over ' + N + ' seeds');
