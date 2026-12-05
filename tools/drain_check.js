// Drainage Works (Phase 6A) acceptance, headless: node tools/drain_check.js  (prints ALL PASSED)
// Architecture attachments, collisions/reachability by simulated jumps, dry traversal over the water, hazards (water, steam, never a KO), fall recovery, extraction, campaign isolation.
global.window = global; Math.random = (() => { let s = 777; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/feeding_atlas.js'); require('../data/feeding_level.js'); require('../data/drain_atlas.js'); require('../data/drain_level.js'); require('../data/sectors.js'); require('../data/contracts.js'); require('../src/enemy.js'); require('../src/hunt.js'); require('../src/drain.js');
const B = window.BTK, L = B.drainLevel, A = B.drainAtlas.names, G = L.ground; let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const I = o => Object.assign(B.emptyInput(), o || {}), size = s => A[s];
const room = x => L.rooms.find(r => x >= r.x0 && x < r.x1), wall = x => L.walls.find(w => x >= w.x0 && x < w.x1), deck = id => { const p = L.platforms.find(q => q.id === id); return p && Object.assign({ top: G - p.h }, p); };

// ---- 1. architecture: nothing floats, everything sits on something
ok(B.validateSector(L).length === 0, 'drain level passes the sector schema: ' + B.validateSector(L).join(';'));
L.props.forEach(p => { const r = size(p.s); ok(!!r, 'sprite exists: ' + p.s); if (!r) return; const w = r[2], h = r[3], tag = `${p.s}@${p.x}`, at = p.at || 'floor';
  if (at === 'floor') ok(p.x >= 0 && p.x + w <= L.width, tag + ' on the floor, inside the level');
  else if (at.startsWith('deck:')) { const d = deck(at.slice(5)); ok(d && p.x >= d.x + 3 && p.x + w <= d.x + d.w - 3, tag + ' stands on ' + at + (d ? ` (deck ${d.x}-${d.x + d.w})` : ' (no such deck)')); }
  else if (at === 'wall') { const a = wall(p.x + 1), b = wall(p.x + w - 1); ok(a && b && a === b && p.y >= a.top && p.y + h <= G, tag + ` is inside one wall band (y ${p.y}-${p.y + h})`); }
  else if (at === 'ceil') { const rm = room(p.x); ok(rm && p.x >= rm.x0 && p.x + w <= rm.x1, tag + ' hangs from a ceiling inside its room'); }
  else if (at === 'chain') { const rm = room(p.x); ok(rm && rm.ceil + 32 + h <= G - 60, tag + ' hangs from a chain with headroom'); }
  else ok(false, tag + ' has an unknown attachment ' + at); });
L.openings.forEach(o => { const a = wall(o.x0 + 1), b = wall(o.x1 - 1); ok(a && a === b && o.y0 >= a.top + 8 && o.y1 <= G, `opening ${o.x0}-${o.x1} is inside one wall band`);
  L.props.filter(p => p.at === 'wall').forEach(p => { const r = size(p.s); ok(!(p.x < o.x1 && p.x + r[2] > o.x0 && p.y < o.y1 && p.y + r[3] > o.y0), `wall prop ${p.s}@${p.x} stays out of opening ${o.x0}-${o.x1}`); }); });
L.pipes.forEach(q => ok(L.walls.some(w => Math.abs(w.x0 - q.x0) <= 1) && L.walls.some(w => Math.abs(w.x1 - q.x1) <= 1), `pipe run ${q.x0}-${q.x1} starts and ends at a wall edge`));
L.risers.forEach(q => { const cx = q.x + 13, top = L.pipes.some(p => cx >= p.x0 && cx <= p.x1 && q.y0 >= p.y && q.y0 <= p.y + 24), floorProps = L.props.filter(p => p.at === 'floor' && cx >= p.x && cx <= p.x + size(p.s)[2]).map(p => G - size(p.s)[3]), decks = L.platforms.filter(p => cx >= p.x && cx <= p.x + p.w).map(p => G - p.h);
  ok(top, `riser x${q.x} starts on a pipe run`); ok(floorProps.concat(decks).some(y => Math.abs(y - q.y1) <= 3), `riser x${q.x} ends on a machine or deck (y ${q.y1})`); });
L.doorways.forEach(d => { ok(wall(d.x - 40) && wall(d.x + 40), `doorway ${d.x} is cut into real wall`); ok(!L.hazards.some(z => z.kind === 'water' && d.x > z.x0 - 30 && d.x < z.x1 + 30), `doorway ${d.x} is clear of water`); });
ok(L.columns.every(x => room(x) || x === L.width), 'every column stands inside a room');
L.fans.forEach(f => { const w = wall(f.x + 25); ok(w && f.y >= w.top && f.y + 49 <= G - 60, `fan ${f.x} sits in a wall`); });
L.falls.forEach(f => ok(f.to > f.y && f.to <= G, `fall ${f.x} lands on the floor or water`));
// five areas in order, each with a ceiling and a wall
['DRAINAGE ENTRANCE', 'WASTEWATER CANAL', 'PUMPING STATION', 'FILTRATION CHAMBER', 'EMERGENCY EXTRACTION'].forEach((nm, i) => { const z = L.zones[i]; ok(z && z.name === nm && room(z.x0 + 1) && wall(z.x0 + 1), 'area ' + (i + 1) + ' ' + nm + ' has zone, ceiling and wall'); });
ok(L.zones.every((z, i) => !i || z.x0 === L.zones[i - 1].x1) && L.zones[4].x1 === L.width, 'zones tile the level with no gap');
const SP = L.parallax; ok(SP.far === 0.15 && SP.mid === 0.40 && SP.world === 1 && SP.fg === 1.15, 'parallax 0.15 / 0.40 / 1.00 / 1.15');
L.platforms.forEach(p => ok(p.x >= 0 && p.x + p.w <= L.width && p.h >= 28 && p.h <= 150, `deck ${p.id} is inside the level at a sane height`));

// ---- 2. engine facts: no monsters, not in the campaign, camera and gate
const mk = (x, hp) => { const h = new B.Hunt(B.STAGES[2], L); h.f.x = x == null ? L.start.x : x; if (hp) h.f.hp = hp; h.cam.snap(h.f); return h; };
{ const h = mk(); ok(h.gateOpen && h.bounds.r === 3776, 'the level is open from the start (no gate)'); for (let i = 0; i < 600; i++) h.step(I()); ok(h.enemies.length === 0 && h.lv.waves.length === 0 && Object.keys(L.entrances).length === 0, 'no monsters, waves or entrances in Phase 6A');
  ok(B.sectorLevel('S02') === null && B.sectorLevel('S02', true) === L && !B.SECTORS[1].open, 'Drainage Works is preview-only: closed to the normal campaign'); ok(B.sectorLevel('S01') === B.feedingLevel, 'Feeding Grounds still loads for the campaign');
  ok(h.cam.maxX === 3800, 'camera clamps at the right edge of the level'); }

// ---- 3. collisions and reachability by simulated jumps (same engine physics as the player)
const jumpIn = dir => { const i = I({ [dir > 0 ? 'right' : 'left']: true, jump: true }); i.pressed.jump = true; return i; };
function jumpLand(fx, fy, dir, t) { const g = mk(fx); g.f.y = fy; g.step(jumpIn(dir)); for (let i = 0; i < 90; i++) g.step(I({ [dir > 0 ? 'right' : 'left']: i < t })); return [g.f.x, g.f.y]; }
const plats = mk().platforms, byId = Object.fromEntries(plats.map(p => [p.id, p])); const edges = [];      // edges: [from, to] where from is a deck id or 'floor'
for (const p of plats) { const srcs = [{ id: 'floor', y: G, a: p.x0 - 95, b: p.x1 + 95 }].concat(plats.filter(q => q !== p && ((q.top >= p.top && q.top - p.top <= 40) || (q.top < p.top && p.top - q.top <= 130)) && q.x1 > p.x0 - 120 && q.x0 < p.x1 + 120).map(q => ({ id: q.id, y: q.top, a: q.x0, b: q.x1 })));
  for (const s of srcs) { let hit = false; for (let fx = Math.max(30, s.a); fx <= Math.min(L.width - 30, s.b) && !hit; fx += 4) for (const dir of [1, -1]) { for (let t = 0; t <= 40 && !hit; t += 5) { const [x, y] = jumpLand(fx, s.y, dir, t); if (Math.abs(y - p.top) < 1.5 && x >= p.x0 && x <= p.x1) { hit = true; edges.push([s.id, p.id, fx]); break; } } if (hit) break; } } }
L.ladders.forEach(l => edges.push([l.from, l.to, l.x]));
const reach = { floor: true }; let grew = true; while (grew) { grew = false; edges.forEach(([a, b]) => { if (reach[a] && !reach[b]) { reach[b] = true; grew = true; } }); }
plats.forEach(p => ok(reach[p.id], `Stage II reaches deck ${p.id} (${edges.filter(e => e[1] === p.id).map(e => e[0]).join('/')})`));
{ const h = mk(); h.f.x = 2850; h.f.y = byId.f3.top; const i = I({ crouch: true }); i.pressed.jump = true; h.step(i); for (let k = 0; k < 40; k++) h.step(I({ crouch: true })); ok(h.f.y > G - 6, 'crouch+jump drops through a one-way deck to the floor'); }
L.ladders.forEach(l => { const h = mk(l.x); const lad = h.ladders.find(q => q.id === l.id); ok(lad && lad.top < lad.bottom && lad.bottom - lad.top <= 130, `ladder ${l.id} has a sane rise (${lad && lad.bottom - lad.top})`); });

// ---- 4. dry traversal: each water span can be crossed without touching the water (decks + dry floor), so water is a choice and a risk, never a wall
const water = L.hazards.filter(z => z.kind === 'water'), dry = []; { let x = 0; water.slice().sort((a, b) => a.x0 - b.x0).forEach(z => { dry.push({ id: 'D@' + x, x0: x, x1: z.x0 }); x = z.x1; }); dry.push({ id: 'D@' + x, x0: x, x1: L.width }); }
const dryAt = x => dry.find(d => x >= d.x0 + 6 && x <= d.x1 - 6);
const dEdges = []; edges.forEach(([a, b, fx]) => { if (a === 'floor') { const d = dryAt(fx); if (d) dEdges.push([d.id, b]); } else dEdges.push([a, b]); });
plats.forEach(p => { [p.x0 + 4, p.x1 - 4].forEach(x => { const d = dryAt(x + (x < (p.x0 + p.x1) / 2 ? -14 : 14)); if (d) dEdges.push([p.id, d.id]); }); });       // walking off either end lands on dry floor if there is any there
L.ladders.forEach(l => { const d = l.from === 'floor' ? dryAt(l.x) : null; if (d) dEdges.push([d.id, l.to]); });
water.forEach(z => { const a = dry.find(d => d.x1 === z.x0), b = dry.find(d => d.x0 === z.x1), seen = { [a.id]: 1 }, q = [a.id]; while (q.length) { const c = q.shift(); dEdges.forEach(([u, v]) => { if (u === c && !seen[v]) { seen[v] = 1; q.push(v); } }); }
  ok(seen[b.id], `water ${z.id} (${z.x0}-${z.x1}) can be crossed dry: ${a.id} -> ${b.id}`); });

// ---- 5. hazards: contaminated water, steam, no knockout, recovery after a fall
ok(water.length === 4 && water.every(z => z.x0 > 100 && z.x1 < 3300 && z.x1 - z.x0 >= 100), 'four water spans, away from the start and the exit');
water.forEach((z, i) => ok(water.every((o, j) => j <= i || o.x0 >= z.x1), `water ${z.id} does not overlap the next span`));
{ const z = water[0], h = mk((z.x0 + z.x1) / 2, 40); const hp0 = h.f.hp; for (let i = 0; i < 31; i++) h.step(I()); ok(h.dr && h.dr.inWater, 'standing in water on the floor is detected'); for (let i = 0; i < 240; i++) h.step(I()); ok(h.f.hp < hp0 - 9 && h.f.hp >= 1, `water hurts (${hp0} -> ${h.f.hp.toFixed(0)})`); ok(h.f.state !== 'ko', 'water never knocks the specimen out');
  const h2 = mk((z.x0 + z.x1) / 2, 2); for (let i = 0; i < 900; i++) h2.step(I()); ok(h2.f.hp >= 1 && !h2.ko, 'even at 2 hp, 15 s of water leaves 1 hp and no knockout'); }
{ const z = water[0], h = mk(); h.f.x = 800; h.f.y = byId.k2.top; for (let i = 0; i < 200; i++) h.step(I()); ok(!h.dr.inWater && h.f.hp === h.f.stats.hp * 1 || h.f.hp >= h.f.stats.hp - 0.01, 'standing on a bridge deck above the water is safe'); }
{ const h = mk(); h.f.x = 900; h.f.y = byId.k2.top; for (let i = 0; i < 4; i++) h.step(I()); /* walk off the deck into the water, then walk out */ const hp0 = h.f.hp; let steps = 0; h.f.x = 940; for (let i = 0; i < 25; i++) h.step(I({ right: true })); for (; steps < 600 && !(h.f.x >= 995); steps++) h.step(I({ right: true })); ok(h.f.x >= 995 && h.f.y >= G - 1, `falling into W1 and walking east leaves the water (${steps} ticks, ${(hp0 - h.f.hp).toFixed(0)} damage)`); }
water.forEach(z => { const worst = Math.max(z.x1 - z.x0) / 2, h = mk((z.x0 + z.x1) / 2, 60), hp0 = h.f.hp; let t = 0; for (; t < 900 && h.f.x < z.x1 + 4; t++) h.step(I({ right: true })); ok(h.f.x >= z.x1 + 4, `from the middle of ${z.id} the specimen walks out (${t} ticks, ${(hp0 - h.f.hp).toFixed(0)} damage)`); ok(hp0 - h.f.hp <= 0.45 * hp0, `${z.id} exit costs at most 45% hp`); });
const vents = L.hazards.filter(z => z.kind === 'steam');
vents.forEach(v => { ok(!water.some(z => v.x > z.x0 - 20 && v.x < z.x1 + 20) && v.x > 400 && v.x < 3300, `vent ${v.id} is on dry floor away from the start and exit`); const seq = []; for (let t = 0; t < 320; t++) seq.push(B.drainSteamState(v, t - v.phase + 0).s); });
{ const v = vents[0], phases = {}; for (let t = 0; t < 320; t++) { const s = B.drainSteamState(v, t).s; phases[s] = (phases[s] || 0) + 1; } ok(phases.idle >= 120 && phases.warn >= 50 && phases.burst >= 40 && phases.cool >= 40, `steam cycle has anticipation, burst and recovery (${JSON.stringify(phases)})`);
  const warn0 = (() => { for (let t = 0; t < 320; t++) if (B.drainSteamState(v, t).s === 'warn' && B.drainSteamState(v, t - 1).s === 'idle') return t; })(), burst0 = (() => { for (let t = 0; t < 320; t++) if (B.drainSteamState(v, t).s === 'burst' && B.drainSteamState(v, t - 1).s === 'warn') return t; })(); ok(burst0 - warn0 >= 50, `the warning lasts ${burst0 - warn0} ticks before the burst`);
  let hits = 0, hp0; const h = mk(v.x - 4, 60); h.f.y = G; hp0 = h.f.hp; for (let t = 0; t < 700; t++) { h.f.x = v.x - 4; const before = h.f.hp; h.step(I()); if (h.f.hp < before) hits++; } ok(hits >= 2 && hits <= 4, `standing in a vent column over ~2 cycles gets hit a few times, not every tick (${hits} hits)`); ok(h.f.hp >= 1 && h.f.state !== 'ko', 'steam never knocks out');
  const hs = mk(1880, 60); hs.f.x = 1990; hs.f.y = byId.g1.top; hs.frame = 220 - 0; let hit2 = false; for (let t = 0; t < 400; t++) { hs.f.x = 1990; hs.f.y = byId.g1.top; const b = hs.f.hp; hs.step(I()); if (hs.f.hp < b) hit2 = true; } ok(!hit2, 'standing on the gantry above a vent is safe from the steam'); }

// ---- 6. extraction and traversal: walk the floor from the start to the emergency exit
{ const h = mk(); let got = null; h.on('extract', x => { got = x || true; }); let t = 0, maxHp = h.f.hp, minHp = h.f.hp; for (; t < 9000 && h.f.x < 3670; t++) { const i = I({ right: true }); if (t % 90 === 40) i.pressed.jump = true, i.jump = true; h.step(i); minHp = Math.min(minHp, h.f.hp); }
  ok(h.f.x >= 3670, `a floor-only run reaches the emergency exit (${t} ticks)`); ok(minHp >= 1 && h.f.state !== 'ko', `the full floor run costs ${(maxHp - minHp).toFixed(0)} of ${maxHp} hp and never knocks out`);
  for (let k = 0; k < 4; k++) h.step(I()); ok(!!h.nearby('extract'), 'the extraction prompt is available at the emergency exit'); const e = I(); e.pressed.evolve = true; h.step(e); ok(got !== null, 'pressing the extract key at the exit fires extraction'); }
{ const h = mk(30); h.step(I()); ok(!!h.nearby('extract'), 'the entry airlock is an extraction point too'); }
ok(L.extract.every(e => L.props.some(p => p.id === e.id && p.extract)), 'every extraction point has its door prop');
// ---- 7. encounter slots reserved for Phase 6B (no content): open floor wide enough, inside the right areas
{ const ap1 = L.encounters.find(e => e.id === 'AP1'); ok(ap1.x1 - ap1.x0 >= 300 && !L.props.some(p => p.at === 'floor' && p.x < ap1.x1 && p.x + size(p.s)[2] > ap1.x0), 'armored-patroller space AP1 is a clear 300+ px of floor (no props on it)'); const aq = L.encounters.filter(e => e.kind === 'aquatic parasite'); ok(aq.length === 2 && aq.every(e => water.some(z => z.x0 <= e.x0 + 1 && z.x1 >= e.x1 - 1)), 'aquatic-parasite slots sit on water spans'); }
console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASSED (' + n + ' checks)'); process.exit(fails ? 1 : 0);
