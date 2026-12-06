/* Expedition visual decoration rules (pure data, no DOM, no collision): deterministic from the expedition seed.
   It only DESCRIBES floor variants, damage overlays and infestation decals; nothing here changes the tile grid, so it can never block a route, a door, a node or the pad.
   Infestation grows from plausible attachment points (room corners, drains, wall cracks, pipes, props) and thickens with depth; the entrance stays clean; the centre of a room stays open.
   B.ExpeditionDecor.build(world, seed) -> { decals:[{k,x,y,room,ox,oy,flip,a}], lights:[{x,y,kind,r}] }  (x,y logical px, decals anchored top-left of their cell)
   floorKind / floorOverlay / densityAt / faceVariant are pure functions of (tile, seed). */
(function () {
  const B = window.BTK = window.BTK || {}, X = B.EXPEDITION, E = B.Expedition, TL = E.TILE, T = X.tile, RW = X.room.w, RH = X.room.h;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const faceVariant = (tx, ty, seed) => { const h = hash(tx, ty, seed + 3); return h < 0.5 ? 0 : h < 0.74 ? 1 : h < 0.9 ? 2 : 3; };
  const roomOf = (w, tx, ty) => { const gx = Math.floor(tx / RW), gy = Math.floor(ty / RH); return w.rooms.find(r => r.gx === gx && r.gy === gy) || null; };
  /** how infested a room is: none at the entrance, growing with depth into the facility, more in hostile / hazard rooms */
  function roomDensity(w, a) { if (!a || a.type === 'entrance') return 0; const maxD = Math.max(1, ...w.depth); return Math.min(1, 0.25 + 0.65 * ((w.depth[a.id] || 0) / maxD) + (a.type === 'hostile' ? 0.2 : a.type === 'hazard' ? 0.1 : 0)); }
  const densityAt = (w, tx, ty) => roomDensity(w, roomOf(w, tx, ty));
  /** which floor panel: the master panel almost everywhere; hazard stripes on the threshold of every doorway; the odd reinforced panel / drain. All share the master's border ring. */
  function floorKind(tx, ty, seed, w) {
    if (tx % RW === 0 || ty % RH === 0) return 'floorHazard';
    const h = hash(tx, ty, seed), lx = tx % RW, ly = ty % RH, lane = Math.abs(lx - (RW >> 1)) <= 2 || Math.abs(ly - (RH >> 1)) <= 2;
    if (h < 0.012 && !lane) return 'floorGrate'; if (h < 0.09) return 'floorReinf'; if (h < 0.24) return 'floorB'; return 'floorM';
  }
  const OV = [[0.07, 'ovScratch', 0.55], [0.10, 'ovRust', 0.5], [0.125, 'ovCrack', 0.75], [0.155, 'ovStain', 0.3], [0.165, 'ovChip', 0.8], [0.19, 'ovDust', 0.4], [0.20, 'ovResidue', 0.45]];
  const ovBase = (tx, ty, seed) => { const h = hash(tx, ty, seed + 21); for (const o of OV) if (h < o[0]) return o; return null; };
  /** at most one damage / dirt overlay per panel, never the same prominent mark next to itself (W, N, NW, NE) */
  function floorOverlay(tx, ty, seed, w) {
    const k = floorKind(tx, ty, seed, w); if (k === 'floorGrate' || k === 'floorHazard') return null; const o = ovBase(tx, ty, seed); if (!o) return null;
    for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0]]) { const p = ovBase(tx + dx, ty + dy, seed); if (p && p[1] === o[1]) return null; }
    return { k: o[1], a: o[2], dx: Math.floor(hash(tx, ty, seed + 22) * 5) - 2, dy: Math.floor(hash(tx, ty, seed + 23) * 5) - 2 };
  }
  function build(w, seed) {
    const decals = [], lights = [], tile = (x, y) => (x < 0 || y < 0 || x >= w.cols || y >= w.rows) ? TL.WALL : w.tile[y * w.cols + x], floor = (x, y) => tile(x, y) === TL.FLOOR, mx = RW >> 1, my = RH >> 1;
    w.rooms.forEach(a => {
      const dens = roomDensity(w, a), rr = k => hash(a.id * 131 + k, seed, 17), ix0 = a.ox + 1, iy0 = a.oy + 1, ix1 = a.ox + RW - 2, iy1 = a.oy + RH - 2, plaza = (x, y) => Math.abs(x - (a.ox + mx)) <= 3 && Math.abs(y - (a.oy + my)) <= 3;
      // loose mechanical debris along the walls of every room (decor only, no collision)
      for (let n = 0; n < 2; n++) if (rr(600 + n) < 0.5) { const side = Math.floor(rr(610 + n) * 4), t = rr(620 + n); const x = side < 2 ? (side ? ix1 : ix0) : ix0 + 1 + Math.floor(t * (ix1 - ix0 - 1)), y = side >= 2 ? (side === 2 ? iy0 : iy1) : iy0 + 1 + Math.floor(t * (iy1 - iy0 - 1)); if (floor(x, y) && !plaza(x, y) && !(a.type === 'entrance' && Math.abs(x - (a.ox + mx)) < 4)) decals.push({ k: 'pDebris', x: x * T, y: y * T, room: a.id, ox: 2, oy: 8 }); }
      if (dens <= 0) return;
      // room corners: tendrils from the two top corners; pods / eggs / fungus / roots in the bottom corners
      [[ix0, iy0, 'orgCornerL', 0], [ix1, iy0, 'orgCornerR', 1]].forEach(([x, y, k, i]) => { if (rr(i) < dens * 1.1 && floor(x, y)) decals.push({ k, x: i ? (x + 1) * T - 24 : x * T, y: y * T, room: a.id }); });
      [[ix0, iy1, 0], [ix1, iy1, 1]].forEach(([x, y, i]) => { if (rr(10 + i) < dens && floor(x, y)) { const k = ['orgPods', 'orgEggs', 'orgFungus', 'orgRoots', 'oEggStalk'][Math.floor(rr(20 + i) * 5)]; decals.push({ k, x: x * T, y: y * T, room: a.id, bottom: true }); } });
      // wall-base tendrils along the north wall (away from the door lane), floor tendrils creeping from walls
      for (let x = ix0 + 1; x < ix1 - 1; x++) if (Math.abs(x - (a.ox + mx)) > 3 && rr(100 + x) < dens * 0.5 && floor(x, iy0)) decals.push({ k: 'orgBase', x: x * T, y: iy0 * T, room: a.id });
      for (let n = 0, N = Math.round(6 + 14 * dens); n < N; n++) { const side = Math.floor(rr(300 + n) * 4), t = rr(310 + n); const x = side < 2 ? (side ? ix1 : ix0) : ix0 + 1 + Math.floor(t * (ix1 - ix0 - 1)), y = side >= 2 ? (side === 2 ? iy0 : iy1) : iy0 + 1 + Math.floor(t * (iy1 - iy0 - 1)); if (rr(320 + n) < dens * 0.85 && floor(x, y) && !plaza(x, y)) decals.push({ k: 'oFloorTend', x: x * T, y: y * T, room: a.id, ox: -4, oy: -4 }); }
      // clusters (pods, eggs, fungus) against the walls of the deeper rooms
      for (let n = 0; n < 4; n++) if (rr(700 + n) < dens * 0.55 && dens > 0.45) { const side = Math.floor(rr(710 + n) * 4), t = rr(720 + n); const x = side < 2 ? (side ? ix1 : ix0) : ix0 + 1 + Math.floor(t * (ix1 - ix0 - 1)), y = side >= 2 ? (side === 2 ? iy0 : iy1) : iy0 + 1 + Math.floor(t * (iy1 - iy0 - 1)); if (floor(x, y) && !plaza(x, y)) decals.push({ k: ['orgPods', 'orgEggs', 'orgFungus', 'oEggStalk'][Math.floor(rr(730 + n) * 4)], x: x * T, y: y * T, room: a.id, bottom: true }); }
      // from the drains and from damaged props: growth needs something to grow from
      for (let y = iy0; y <= iy1; y++) for (let x = ix0; x <= ix1; x++) { const kk = floorKind(x, y, seed, w); if (kk === 'floorGrate' && rr(400 + x * 7 + y) < dens + 0.2) decals.push({ k: 'oDrain', x: x * T, y: y * T, room: a.id, ox: -2, oy: -2 }); else if (tile(x, y) === TL.BLOCK && rr(500 + x * 13 + y) < dens * 0.3) decals.push({ k: 'oMoss', x: x * T, y: y * T, room: a.id, ox: -2, oy: 6 }); }
      // stains and residue only near walls, never in the open middle of the room
      for (let n = 0; n < 3; n++) if (rr(200 + n) < dens * 0.6) { const x = ix0 + Math.floor(rr(210 + n) * (ix1 - ix0 + 1)), y = iy0 + Math.floor(rr(220 + n) * (iy1 - iy0 + 1)); if (floor(x, y) && !plaza(x, y) && (x - ix0 < 3 || ix1 - x < 3 || y - iy0 < 3 || iy1 - y < 3)) decals.push({ k: n % 2 ? 'orgStain' : 'oResidue', x: x * T, y: y * T, room: a.id, a: 0.9 }); }
      decals.filter(d => d.room === a.id && /Pods|Eggs|Fungus|Corner|Stalk|Residue/.test(d.k)).forEach(d => lights.push({ x: d.x + T / 2, y: d.y + T / 2, kind: 'purple', r: 26 }));
    });
    return { decals, lights };
  }
  B.ExpeditionDecor = { build, faceVariant, hash, floorKind, floorOverlay, densityAt, roomDensity };
})();
