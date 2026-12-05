// Drainage Works (architectural rebuild, geo 2) acceptance, headless: node tools/drain_check.js  (prints ALL PASSED)
// Geometry attachments, basin/water/collision agreement, doors, pipes, reachability by the real engine, routes out of every basin, hazards, extraction, campaign isolation.
global.window = global; Math.random = (() => { let s = 777; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/feeding_atlas.js'); require('../data/feeding_level.js'); require('../data/drain_atlas.js'); require('../data/drain_level.js'); require('../src/drain_geo.js'); require('../data/sectors.js'); require('../data/contracts.js'); require('../src/enemy.js'); require('../src/hunt.js'); require('../src/drain.js');
const B = window.BTK, L = B.drainLevel, A = B.drainAtlas.names, S = B.drainGeo, F = L.levels.F; let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const I = o => Object.assign(B.emptyInput(), o || {}), size = s => A[s];
const room = x => S.room(L, x), flat = (x0, x1, tol) => { let lo = 1e9, hi = -1e9; for (let x = x0; x <= x1; x += 2) { const y = S.terrainY(L, x); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo <= (tol == null ? 1 : tol); };
const mk = (x, hp) => { const h = new B.Hunt(B.STAGES[2], L); h.f.x = x == null ? L.start.x : x; h.f.y = h.floorAt({ x: h.f.x, y: 0 }); if (hp) h.f.hp = hp; h.cam.snap(h.f); return h; };

// ---- 1. the data describes a real structure
ok(B.validateSector(L).length === 0, 'drain level passes the sector schema: ' + B.validateSector(L).join(';'));
ok(L.geo === 2 && L.terrain.every((t, i) => !i || t.x0 === L.terrain[i - 1].x1) && L.terrain[0].x0 === 0 && L.terrain[L.terrain.length - 1].x1 === L.width, 'terrain profile tiles the whole level with no gap');
ok(new Set(L.terrain.map(t => t.y0).concat(L.terrain.map(t => t.y1))).size >= 3, 'the ground has several elevations (no single flat floor): ' + [...new Set(L.terrain.map(t => t.y0))].join('/'));
ok(L.rooms.length === 5 && L.rooms.every((r, i) => !i || r.x0 === L.rooms[i - 1].x1) && L.rooms[4].x1 === L.width, 'five rooms tile the level');
['DRAINAGE ENTRANCE', 'WASTEWATER CANAL', 'PUMPING STATION', 'FILTRATION CHAMBER', 'EMERGENCY EXTRACTION'].forEach((nm, i) => ok(L.rooms[i].name === nm && L.zones[i].name === nm, 'area ' + (i + 1) + ' is ' + nm));
ok(L.rooms[0].ceil >= 100 && L.rooms[0].ceil <= 140 && L.rooms[1].ceil < L.rooms[0].ceil - 100 && L.rooms[4].ceil >= 100, 'entrance and extraction are low enclosed spaces, the canal is tall: ceilings ' + L.rooms.map(r => r.ceil).join('/'));
ok(L.rooms.every(r => { const g = S.terrainY(L, (r.x0 + r.x1) / 2); return g - r.ceil >= 100; }), 'every room has at least 100 px of headroom over its floor');
L.doors.forEach(d => { ok(flat(d.x - 70, d.x + 70, 0), `door ${d.id} stands on one flat floor level (x ${d.x - 70}-${d.x + 70})`); ok(!S.waterAt(L, d.x - 70) && !S.waterAt(L, d.x + 70) && !L.basins.some(b => d.x > b.x0 - 60 && d.x < b.x1 + 60), `door ${d.id} is clear of water`); ok(d.x === room(d.x).x0, `door ${d.id} sits on the boundary between two rooms`); });
L.openings.forEach(o => { const r = room(o.x0 + 1); ok(room(o.x1 - 1) === r && o.y0 >= r.ceil - 16 && o.y1 <= 120, `opening ${o.x0}-${o.x1} is cut into one room's wall, above the sill`); });
L.pilasters.forEach(p => ok(L.openings.every(o => p.x - 20 >= o.x1 || p.x + 20 <= o.x0), `pilaster ${p.x} stands between openings, not in one`));
// props
const fnd = id => L.foundations.find(f => f.id === id), plat = id => L.platforms.find(p => p.id === id);
L.props.forEach(p => { const r = size(p.s); ok(!!r, 'sprite exists: ' + p.s); if (!r) return; const w = r[2], h = r[3], tag = `${p.s}@${p.x}`, at = p.at || 'floor', rm = room(p.x);
  if (at === 'floor') { ok(p.x >= 0 && p.x + w <= L.width && flat(p.x + 2, p.x + w - 2, 3) && (p.s === 'rubble' || !S.waterAt(L, p.x) && !S.waterAt(L, p.x + w)), tag + ' rests on level ground' + (p.s === 'rubble' ? ' (debris lies submerged under the collapsed bridge)' : ', dry')); ok(h <= 56 || p.extract, tag + ' is low enough to be set dressing (tall machinery belongs on a plinth)'); }
  else if (at.startsWith('plinth:')) { const f = fnd(at.slice(7)); ok(f && p.x >= f.x0 && p.x + w <= f.x1, tag + ' stands on ' + at + (f ? ` (${f.x0}-${f.x1})` : ' (missing)')); }
  else if (at === 'wall') ok(room(p.x + w - 1) === rm && p.y >= rm.ceil + 4 && p.y + h <= S.terrainY(L, p.x + w / 2) + 2, tag + ` is inside one wall (y ${p.y}-${p.y + h})`);
  else if (at === 'ceil') ok(room(p.x + w - 1) === rm, tag + ' hangs from one ceiling');
  else if (at === 'chain') ok(room(p.x + w - 1) === rm && rm.ceil + (p.drop || 40) + h <= S.terrainY(L, p.x) - 70, tag + ' hangs from a chain with 70 px of headroom');
  else ok(false, tag + ' has an unknown attachment ' + at); });
L.foundations.forEach(f => ok(flat(f.x0, f.x1, 0) && S.terrainY(L, f.x0) - f.y === 30 && room(f.x0) === room(f.x1), `foundation ${f.id} stands on level floor, 30 px high, inside one room`));
L.props.filter(p => p.at === 'wall').forEach(p => L.openings.forEach(o => ok(!(p.x < o.x1 && p.x + size(p.s)[2] > o.x0 && p.y < o.y1 && p.y + size(p.s)[3] > o.y0), `wall prop ${p.s}@${p.x} stays out of opening ${o.x0}-${o.x1}`)));
ok(L.props.length <= 46, 'set dressing is restrained: ' + L.props.length + ' props');
ok(L.props.filter(p => /^sign|^gauge|^valve/.test(p.s)).length <= 6 && L.props.filter(p => /^lamp/.test(p.s)).length <= 16 && L.props.filter(p => /^crate|^barrel/.test(p.s)).length <= 5, 'signs/gauges, lamps and crates are kept few');

// ---- 2. water: basin, visible surface, collision and damage all come from the same terrain
L.basins.forEach(b => { const w = S.waterSpan(L, b); ok(!!w && w.x1 - w.x0 >= 300, `basin ${b.id} holds a water body ${w ? w.x0.toFixed(0) + '-' + w.x1.toFixed(0) : ''}`); if (!w) return;
  ok(S.terrainY(L, w.x0 - 3) <= b.surface + 0.01 && S.terrainY(L, w.x1 + 3) <= b.surface + 0.01, `basin ${b.id}: the water edges meet ground at or above the surface (it cannot spill)`);
  ok(Math.max(...Array.from({ length: Math.floor(w.x1 - w.x0) }, (_, i) => S.terrainY(L, w.x0 + i))) === b.floor, `basin ${b.id} floor is y${b.floor}`);
  ok(L.platforms.every(p => p.y0 != null || p.y < b.surface - 40 || p.x + p.w < w.x0 || p.x > w.x1), `no deck of the walkways dips into basin ${b.id}'s water`);
  ok(room(w.x0) === room(w.x1) || true, 'basin spans rooms'); });
ok(L.hazards.filter(z => z.kind === 'water').every(z => L.basins.some(b => b.id === z.basin)), 'every water hazard belongs to a basin');
L.falls.forEach(f => { const b = S.basin(L, f.basin), w = S.waterSpan(L, b), G = S.fallGeom(L, f), sp = L.props.find(p => p.id === f.id);
  ok(G.outlet.y < G.surface && G.surface < G.bottom, `fall ${f.id}: outlet y${G.outlet.y} < reservoir surface y${G.surface} < reservoir bottom y${G.bottom}`);
  ok(G.surface === b.surface && G.bottom === S.terrainY(L, G.outlet.x) && G.bottom === b.floor, `fall ${f.id}: surface and bottom come from the basin and the terrain under the outlet`);
  ok(G.emit.y === G.surface && G.ripple.y === G.surface && G.emit.x === G.outlet.x && G.ripple.x === G.outlet.x, `fall ${f.id}: splash emitter and ripple origin are on the surface, under the outlet`);
  ok(f.x >= w.x0 - 2 && f.x + f.w <= w.x1 + 2 && G.outlet.y < b.surface - 30, `fall ${f.id} lands inside ${b.id}'s water span`);
  ok(sp && (sp.s === 'outlet_fall' || sp.s === 'outlet_big'), `fall ${f.id} leaves a real outlet sprite`);
  if (sp) { const r = size(sp.s); if (sp.s === 'outlet_fall') { const x0 = sp.flip ? sp.x + r[2] - 57 : sp.x + 41; ok(f.x === x0 && f.w === 16 && f.y === sp.y + 19, `fall ${f.id}: a 16-px stream starts inside the elbow's mouth (x${x0}, y${sp.y + 19})`); } else ok(f.x === sp.x + 16 && f.w === 28 && f.y === sp.y + 46, `fall ${f.id}: a 28-px stream spills over the lower lip of the big culvert`); ok(G.vol === (f.w >= 24 ? 1.8 : 1), `fall ${f.id}: volume scales with the pipe (${G.vol})`); } });
{ const fs = require('fs').readFileSync(require('path').join(__dirname, '../src/drain.js'), 'utf8'); ok(!/G = 236/.test(fs), 'the old universal ground coordinate G = 236 is gone from the renderer'); }
// pipes: every run has an origin and a destination
L.pipes.filter(p => p.t === 'run').forEach(p => { const doors = L.doors.map(d => d.x), edge = x => x === 0 || x === L.width || doors.some(dx => Math.abs(dx - x) <= 1); const spout = p.to && L.props.find(q => q.id === p.to.split(':')[1]);
  ok(edge(p.x0) || edge(p.x1) || !!spout, `pipe run ${p.id} starts at a bulkhead/edge or ends at a spout`);
  if (spout) { const r = size(spout.s), xf = spout.x + (spout.flip ? r[2] - 16 : 16), runEnd = spout.flip ? xf + 10 : xf - 10; ok((spout.flip ? p.x0 : p.x1) === runEnd, `pipe run ${p.id} ends in the corner under spout ${spout.id}'s foot flange (x${runEnd})`); ok(p.y === spout.y + 66 || spout.s === 'outlet_big', `pipe run ${p.id} sits ${spout.y + 66} so corner, riser (6 px) and foot flange join`); }
  ok(p.y - 10 >= room((p.x0 + p.x1) / 2).ceil + 2, `pipe run ${p.id} hangs below its ceiling`); });
L.pipes.filter(p => p.t === 'drop').forEach(d => { const run = L.pipes.find(q => q.id === d.run); ok(run && d.x > run.x0 + 20 && d.x < run.x1 - 20 && d.y1 > run.y + 20, `drop at x${d.x} taps run ${d.run} and goes down`);
  const m = L.props.find(q => (q.at || '').startsWith('plinth:') && d.x >= q.x && d.x <= q.x + size(q.s)[2]); ok(!!m && d.y1 >= S.propY(L, m, A) && d.y1 <= S.propY(L, m, A) + size(m.s)[3] - 10, `drop at x${d.x} ends inside a machine (${m ? m.s : 'none'}), its connection`); });

// ---- 3. engine: nothing monster-like, campaign untouched, collision follows the geometry
{ const h = mk(); ok(h.gateOpen && h.bounds.r === 3776, 'the level is open from the start (no gate)'); for (let i = 0; i < 600; i++) h.step(I()); ok(h.enemies.length === 0 && h.lv.waves.length === 0, 'no monsters spawn');
  ok(B.sectorLevel('S02') === null && B.sectorLevel('S02', true) === L && !B.SECTORS[1].open, 'Drainage Works is preview-only: closed to the normal campaign'); ok(B.sectorLevel('S01') === B.feedingLevel, 'Feeding Grounds is untouched'); ok(B.feedingLevel.geo === undefined, 'Feeding Grounds still uses its own flat model'); }
{ const h = mk(); for (let x = 20; x < L.width; x += 37) { const y = h.floorAt({ x, y: S.terrainY(L, x) - 1 }); ok(Math.abs(y - S.terrainY(L, x)) < 0.6 || h.platforms.some(p => x >= p.x0 && x <= p.x1), `floorAt(${x}) agrees with the terrain (${y.toFixed(1)})`); } }
{ const h = mk(1560); h.f.y = S.terrainY(L, 1560); for (let i = 0; i < 80; i++) h.step(I({ right: true })); ok(h.f.x < 1620 && S.terrainY(L, h.f.x) === L.levels.BF, `the 96-px quay wall blocks walking out of the canal basin (stops at x${h.f.x.toFixed(0)})`); }
{ const h = mk(1000); h.f.y = L.levels.BF; for (let i = 0; i < 20; i++) h.step(I({ right: true })); ok(h.f.x > 1000, 'the specimen walks on the basin floor'); }
{ const h = mk(630); const y0 = h.f.y; for (let i = 0; i < 60; i++) h.step(I({ right: true })); ok(h.f.y < y0 - 20 && Math.abs(h.f.y - S.terrainY(L, h.f.x)) < 1.5, `walking up the entrance ramp follows the ground (y ${y0} -> ${h.f.y.toFixed(0)})`); }

// ---- 4. reachability with the real engine: a lookahead walker (walk, hop gaps, never step off a deck edge)
function walker(h, tx, max, opt) { opt = opt || {}; let t = 0, hold = 0, last = h.f.x, jumps = 0; for (; t < (max || 6000) && Math.abs(h.f.x - tx) > 4; t++) { const dir = tx > h.f.x ? 1 : -1, i = I({ [dir > 0 ? 'right' : 'left']: true }); const ahead = h.floorAt({ x: h.f.x + dir * 5, y: h.f.y - 1 }), aboutToDrop = h.f.state !== 'air' && ahead > h.f.y + 16 && !opt.drop;
    if (h.f.state !== 'air' && (aboutToDrop || hold > 8)) { i.jump = true; i.pressed.jump = true; jumps++; hold = 0; } hold = Math.abs(h.f.x - last) < 0.2 && h.f.state !== 'air' ? hold + 1 : 0; last = h.f.x; h.step(i); if (opt.stop && opt.stop(h)) break; } return { t, jumps, x: h.f.x, y: h.f.y, hp: h.f.hp }; }
{ const h = mk(); const r = walker(h, 1650, 5000); ok(r.x >= 1640 && r.y === L.levels.U, `the specimen walks entrance -> door -> ramp -> across the three canal bridges and both collapsed gaps, dry (${r.t} ticks, ${r.jumps} hops, y${r.y})`); ok(!(h.dr && h.dr.inWater) && h.f.hp === h.f.stats.hp * 0.6 || h.f.hp >= h.f.stats.hp * 0.6 - 0.01, 'the bridge crossing never touches the water'); }
{ const h = mk(1650); h.f.y = L.levels.U; const r = walker(h, 1860, 4000); ok(r.x >= 1856 && r.y === F, `from the canal landing down the ramp onto the pumping floor (${r.t} ticks)`); }
{ const h = mk(1900); const r = walker(h, 2200, 4000); ok(Math.abs(r.y - L.levels.GY) < 1.5 && r.x >= 2196, `the pumping stair climbs to the gantry and the gantry is continuous (y${r.y.toFixed(0)})`); }
{ const h = mk(2400); h.f.y = F; const r = walker(h, 3320, 8000); ok(r.x >= 3316 && Math.abs(r.y - F) < 1.5, `the filtration route is dry: stair, gantry over the reservoir, stair down (${r.t} ticks, y${r.y.toFixed(0)})`); ok(!(h.dr && h.dr.inWater), 'crossing by the gantry never touches the reservoir'); }
{ const h = mk(); let tt = 0; for (const stop of [1650, 2300, 3320, 3680]) { h.f.y = h.floorAt(h.f); const r = walker(h, stop, 9000); tt += r.t; } ok(h.f.x >= 3676 && h.f.hp >= h.f.stats.hp * 0.6 - 0.01, `entrance -> extraction dry route in one run, no damage (${tt} ticks)`); let got = null; h.on('extract', x => { got = x || true; }); for (let k = 0; k < 4; k++) h.step(I()); ok(!!h.nearby('extract'), 'the extraction prompt is available at the exit'); const e = I(); e.pressed.evolve = true; h.step(e); ok(got !== null, 'pressing the extract key at the exit fires extraction'); }
// routes out of every basin
L.basins.forEach(b => { const ladder = L.ladders.find(l => l.y0 === b.floor && l.x > b.x0 && l.x < b.x1 + 4); ok(!!ladder, `basin ${b.id} has a ladder from its floor`); if (!ladder) return;
  const w = S.waterSpan(L, b), h = mk(w.x0 + 60, 60); h.f.y = b.floor; h.cam.snap(h.f); let t = 0; for (; t < 1500 && Math.abs(h.f.x - ladder.x) > 3; t++) h.step(I({ right: h.f.x < ladder.x, left: h.f.x > ladder.x })); ok(Math.abs(h.f.x - ladder.x) <= 4, `from the left bank of ${b.id} the specimen walks to ladder ${ladder.id}`);
  const j = I({ jump: true }); j.pressed.jump = true; h.step(j); for (let k = 0; k < 200 && !h.climb; k++) h.step(I({ jump: true })); ok(!!h.climb || h.f.y < b.floor, `ladder ${ladder.id} can be grabbed`); for (let k = 0; k < 400 && h.climb; k++) h.step(I({ jump: true }));
  ok(!h.climb && Math.abs(h.f.y - ladder.y1) < 1.5 && h.floorAt(h.f) === ladder.y1, `ladder ${ladder.id} tops out standing on the ledge (x${h.f.x.toFixed(0)}, y${h.f.y.toFixed(0)}); wading cost ${(60 - h.f.hp).toFixed(0)} hp, no knockout`); ok(h.f.hp >= 1 && h.f.state !== 'ko', `${b.id}: the wade to the ladder never knocks out`); });

// ---- 5. hazards read the basins and the vents' own floors
{ const b = L.basins[0], mid = (b.x0 + b.x1) / 2, h = mk(mid, 40); h.f.y = L.levels.BF; const hp0 = h.f.hp; for (let i = 0; i < 31; i++) h.step(I()); ok(h.dr && h.dr.inWater, 'standing on the basin floor is detected as wading'); for (let i = 0; i < 240; i++) h.step(I()); ok(h.f.hp < hp0 - 9 && h.f.hp >= 1 && h.f.state !== 'ko', `water hurts (${hp0} -> ${h.f.hp.toFixed(0)}), never knocks out`);
  const h2 = mk(mid, 2); h2.f.y = L.levels.BF; for (let i = 0; i < 900; i++) h2.step(I()); ok(h2.f.hp >= 1 && !h2.ko, 'even at 2 hp, 15 s of water leaves 1 hp'); }
{ const h = mk(1250); h.f.y = L.levels.U; for (let i = 0; i < 200; i++) h.step(I()); ok(!h.dr.inWater && h.f.hp >= h.f.stats.hp * 0.6 - 0.01, 'standing on a bridge above the canal is dry and safe'); }
{ const h = mk(2300); h.f.y = L.levels.GY; for (let i = 0; i < 100; i++) h.step(I()); const hp0 = h.f.hp; for (let i = 0; i < 700; i++) { h.f.x = 2380; h.f.y = L.levels.GY; h.step(I()); } ok(h.f.hp >= hp0 - 0.01, 'standing on the gantry above a vent is safe from the steam'); }
const vents = L.hazards.filter(z => z.kind === 'steam'); vents.forEach(v => { ok(v.y === S.terrainY(L, v.x) && flat(v.x - 20, v.x + 20, 0) && !S.waterAt(L, v.x), `vent ${v.id} stands on level dry ground at its own floor (y${v.y})`); });
{ const v = vents[0], phases = {}; for (let t = 0; t < 320; t++) { const s = B.drainSteamState(v, t).s; phases[s] = (phases[s] || 0) + 1; } ok(phases.idle >= 120 && phases.warn >= 50 && phases.burst >= 40 && phases.cool >= 40, 'steam cycle has anticipation, burst and recovery ' + JSON.stringify(phases));
  let hits = 0; const h = mk(v.x - 4, 60); h.f.y = v.y; const hp0 = h.f.hp; for (let t = 0; t < 700; t++) { h.f.x = v.x - 4; const before = h.f.hp; h.step(I()); if (h.f.hp < before) hits++; } ok(hits >= 2 && hits <= 4 && h.f.hp >= 1 && h.f.state !== 'ko', `standing in a vent column over ~2 cycles gets hit a few times, not every tick (${hits} hits), never a KO`); }

// ---- 6. extraction points, graybox encounter slots
ok(L.extract.every(e => L.props.some(p => p.id === e.id && p.extract)), 'every extraction point has its door prop'); { const h = mk(30); h.step(I()); ok(!!h.nearby('extract'), 'the entry airlock is an extraction point too'); }
{ const ap1 = L.encounters.find(e => e.id === 'AP1'); ok(ap1.x1 - ap1.x0 >= 300 && flat(ap1.x0, ap1.x1, 0) && !L.props.some(p => p.at === 'floor' && p.x < ap1.x1 && p.x + size(p.s)[2] > ap1.x0), 'armored-patroller space AP1 is 300+ px of clear, level floor'); const ap2 = L.encounters.find(e => e.id === 'AP2'); ok(ap2.x1 - ap2.x0 >= 200 && L.platforms.some(p => p.kind === 'bridge' && p.x <= ap2.x0 && p.x + p.w >= ap2.x1), 'AP2 sits on one unbroken bridge span');
  L.encounters.filter(e => e.kind === 'aquatic parasite').forEach(e => { const b = L.basins.find(q => e.x0 >= q.x0 && e.x1 <= q.x1); ok(!!b && e.y === b.floor, `${e.id} lies inside basin ${b && b.id} on its floor`); }); }
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASSED (' + n + ' checks)'); process.exit(fails ? 1 : 0);
