// Architectural attachment check for the Feeding Grounds: node tools/layout_check.js
// Verifies from the data that nothing floats: floor items rest on the floor, deck items rest on a deck, wall items sit inside a wall band,
// ceiling items start at the ceiling, hanging lamps hang from a chain, risers start on a pipe run and end on a surface, doorways cut real wall.
global.window = global; require('../data/feeding_atlas.js'); require('../data/feeding_level.js');
const B = window.BTK, L = B.feedingLevel, P = B.feedingAtlas.rects.props, G = L.ground; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const wallTop = x => { const w = L.walls.find(w => x >= w.x0 && x < w.x1); return w ? G - (w.rows * 47 + 27) : null; };
const room = x => L.rooms.find(r => x >= r.x0 && x < r.x1);
const deck = id => { const p = L.platforms.find(q => q.id === id); return p && Object.assign({ top: G - p.h, w: B.feedingAtlas.rects.terrain[p.sprite][2] }, p); };
const tankTops = L.props.filter(p => (p.s === 0 || p.s === 1) && p.at === 'floor').map(p => ({ x0: p.x, x1: p.x + P[p.s][2], top: G - P[p.s][3] }));
L.props.forEach(p => {
  const r = P[p.s], w = r[2], h = r[3], tag = `prop s${p.s}@${p.x}`;
  if (p.at === 'floor') ok(p.y == null || p.y + h === G, tag + ' rests on the floor');
  else if (p.at && p.at.indexOf('deck:') === 0) { const d = deck(p.at.slice(5)); ok(d && p.y + h === d.top && p.x >= d.x - 2 && p.x + w <= d.x + d.w + 2, tag + ' rests on ' + p.at + (d ? ` (needs y=${d.top - h}, x in ${d.x}-${d.x + d.w})` : '')); }
  else if (p.at === 'wall') { const t0 = wallTop(p.x + 1), t1 = wallTop(p.x + w - 1); ok(t0 != null && t1 != null && p.y >= Math.min(t0, t1) && p.y + h <= G, tag + ` is mounted on a wall (wall top ${t0}/${t1}, y=${p.y})`); if (p.s === 10 || p.s === 9) ok(true, tag + ' fan/vent is in a wall'); }
  else if (p.at === 'ceil') { const rm = room(p.x); ok(rm && p.y === rm.ceil, tag + ` hangs from the ceiling (needs y=${rm && rm.ceil}, y=${p.y})`); }
  else if (p.at === 'chain') { const c = L.props.find(q => q.s === 25 && q.at === 'ceil' && Math.abs(q.x + 3.5 - (p.x + w / 2)) <= 2); ok(c && Math.abs(c.y + P[25][3] - 2 - p.y) <= 2, tag + ' hangs from a chain'); }
  else if (p.at === 'pipe') { const onH = L.pipes.some(q => p.x >= q.x0 && p.x + w <= q.x1 && p.y + h / 2 >= q.y && p.y + h / 2 <= q.y + 23), onV = L.risers.some(q => p.x + w / 2 >= q.x - 2 && p.x + w / 2 <= q.x + 21 && p.y + h / 2 >= q.y0 && p.y + h / 2 <= q.y1); ok(onH || onV, tag + ' is mounted on a pipe'); }
  else ok(false, tag + ' has no attachment (at)');
  if (p.extract || p.sample) { const base = (p.y != null ? p.y : G - h) + h; ok(base === G || L.platforms.some(q => G - q.h === base), tag + ' (extract/sample) has a usable standing surface'); }
});
L.pipes.forEach(q => { ok(L.rooms.some(r => Math.abs(r.x0 - q.x0) <= 1) || L.walls.some(w => Math.abs(w.x0 - q.x0) <= 1), `pipe run ${q.x0}-${q.x1} starts at a wall edge`); ok(L.rooms.some(r => Math.abs(r.x1 - q.x1) <= 1) || L.walls.some(w => Math.abs(w.x1 - q.x1) <= 1), `pipe run ${q.x0}-${q.x1} ends at a wall edge`); });
L.risers.forEach(q => {
  const cx = q.x + 9.5, rm = room(cx), top = L.pipes.some(p => cx >= p.x0 && cx <= p.x1 && q.y0 >= p.y && q.y0 <= p.y + 40 && room(p.x0 + 1) === rm || (cx >= p.x0 && cx <= p.x1 && q.y0 >= p.y && q.y0 <= p.y + 40));
  const bottom = L.platforms.some(d => { const dd = deck(d.id); return cx >= dd.x && cx <= dd.x + dd.w && Math.abs(dd.top - q.y1) <= 2; }) || tankTops.some(t => cx >= t.x0 && cx <= t.x1 && Math.abs(t.top - q.y1) <= 10) || L.pipes.some(p => cx >= p.x0 && cx <= p.x1 && Math.abs(p.y - q.y1) <= 6);
  ok(top, `riser x${q.x} starts on a pipe run`); ok(bottom, `riser x${q.x} ends on a deck, a tank or a pipe run`);
});
L.doorways.forEach(d => { for (const x of [d.x - 40, d.x + 40]) ok(wallTop(x) != null, `doorway ${d.x} is cut into real wall (x${x})`); });
L.railings.forEach(r => { const d = L.platforms.find(p => Math.abs(p.x - r.x) <= 2); ok(d && Math.abs(-d.h - B.feedingAtlas.rects.terrain[r.s][3] - r.y) <= 2, `railing ${r.x} sits on its deck`); });
(L.windows || []).forEach(w => { const t0 = wallTop(w.x0), t1 = wallTop(w.x1 - 1); ok(t0 != null && t1 != null && w.y0 >= Math.max(t0, t1) + 4 && w.y1 < G - 80, `window ${w.x0}-${w.x1} is inside one wall band`); ok(!L.walls.some(q => w.x0 < q.x0 && w.x1 > q.x0), `window ${w.x0} does not straddle a wall seam`);
  L.props.filter(p => p.at === 'wall').forEach(p => { const r = P[p.s]; ok(!(p.x < w.x1 && p.x + r[2] > w.x0 && p.y < w.y1 && p.y + r[3] > w.y0), `wall prop s${p.s}@${p.x} does not sit in window ${w.x0}-${w.x1}`); }); });
ok(L.columns.every(x => room(x) || x === L.width), 'every column stands inside a room');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
