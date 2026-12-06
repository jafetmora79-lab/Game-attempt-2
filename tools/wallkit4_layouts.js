// The six test layouts for the modular wall kit, described as FLOOR rectangles: walls are derived automatically (every empty tile touching floor, diagonals included, becomes one tile of wall),
// so thickness is always exactly 1 tile and no hand-placed corner can be wrong. Doorways / corridors are 3 tiles wide (the robot is ~2 tiles across).
function make(rects, extra) {
  let w = 0, h = 0; rects.forEach(([x0, y0, x1, y1]) => { w = Math.max(w, x1 + 3); h = Math.max(h, y1 + 3); });
  const g = Array.from({ length: h }, () => Array(w).fill(' '));
  rects.forEach(([x0, y0, x1, y1]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = '.'; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === ' ') { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (g[y + j] && g[y + j][x + i] === '.') g[y][x] = '#'; }
  if (extra) extra(g);
  return g.map(r => r.join(''));
}
module.exports = {
  '1_square': make([[2, 2, 9, 9], [5, 10, 7, 12]]),
  '2_rectangle': make([[3, 3, 21, 9], [6, 1, 8, 2], [1, 5, 2, 7], [22, 5, 24, 7]]),
  '3_L': make([[2, 2, 10, 8], [2, 8, 20, 13], [14, 14, 16, 15]]),
  '4_hcorridor': make([[2, 2, 8, 9], [20, 2, 26, 9], [9, 5, 19, 7]]),
  '5_vcorridor': make([[2, 2, 9, 6], [2, 14, 9, 18], [5, 7, 7, 13]]),
  '6_multi': make([[3, 3, 23, 12], [6, 1, 8, 2], [1, 6, 2, 8], [24, 5, 26, 7], [16, 13, 18, 14]], g => { for (let y = 3; y <= 12; y++) if (!(y >= 7 && y <= 9)) g[y][12] = '#'; })
};
