/* Expedition visual decoration layer (pure data, no DOM, no collision): deterministic from the expedition seed.
   It only DESCRIBES decals and lights; nothing here changes the tile grid, so it can never block a route, a door, a node or the extraction pad.
   B.ExpeditionDecor.build(world, seed) -> { decals:[{k,x,y,room}], lights:[{x,y,kind,r}] }  (x,y in logical px; decals are anchored top-left of their 16 px tile cell)
   B.ExpeditionDecor.faceVariant(tx, ty, seed) -> 0 plain, 1 pipes, 2 amber lamp, 3 hatch (which wall-front sprite a tile uses; lamps emit light) */
(function () {
  const B = window.BTK = window.BTK || {}, X = B.EXPEDITION, E = B.Expedition, TL = E.TILE, T = X.tile, RW = X.room.w, RH = X.room.h;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const faceVariant = (tx, ty, seed) => { const h = hash(tx, ty, seed + 3); return h < 0.5 ? 0 : h < 0.74 ? 1 : h < 0.9 ? 2 : 3; };
  function build(w, seed) {
    const decals = [], lights = [], tile = (x, y) => (x < 0 || y < 0 || x >= w.cols || y >= w.rows) ? TL.WALL : w.tile[y * w.cols + x], floor = (x, y) => tile(x, y) === TL.FLOOR;
    const maxD = Math.max(1, ...w.depth), mx = RW >> 1, my = RH >> 1;
    // wall lamps: every amber-lamp wall face lights the floor in front of it
    for (let ty = 0; ty < w.rows; ty++) for (let tx = 0; tx < w.cols; tx++) if (tile(tx, ty) === TL.WALL && tile(tx, ty + 1) !== TL.WALL && floor(tx, ty + 1) && faceVariant(tx, ty, seed) === 2) lights.push({ x: tx * T + T / 2, y: (ty + 1) * T + 2, kind: 'amber', r: 54 });
    w.rooms.forEach(a => {
      // how infested the room is: grows with depth into the facility, more in hostile / hazard rooms, none in the entrance
      const dens = a.type === 'entrance' ? 0 : Math.min(1, 0.25 + 0.65 * ((w.depth[a.id] || 0) / maxD) + (a.type === 'hostile' ? 0.2 : a.type === 'hazard' ? 0.1 : 0));
      const rr = k => hash(a.id * 131 + k, seed, 17), ix0 = a.ox + 1, iy0 = a.oy + 1, ix1 = a.ox + RW - 2, iy1 = a.oy + RH - 2;
      // corners: tendrils from the two top corners, pods / eggs / fungus / roots in the bottom corners
      [[ix0, iy0, 'orgCornerL', 0], [ix1, iy0, 'orgCornerR', 1]].forEach(([x, y, k, i]) => { if (rr(i) < dens * 1.1) decals.push({ k, x: i ? (x + 1) * T - 24 : x * T, y: y * T, room: a.id }); });
      [[ix0, iy1, 0], [ix1, iy1, 1]].forEach(([x, y, i]) => { if (rr(10 + i) < dens) { const k = ['orgPods', 'orgEggs', 'orgFungus', 'orgRoots'][Math.floor(rr(20 + i) * 4)]; decals.push({ k, x: x * T + (i ? 0 : 0), y: y * T, room: a.id, bottom: true }); } });
      // wall-base tendrils along the north wall, away from the door lane
      for (let x = ix0 + 1; x < ix1 - 1; x++) if (Math.abs(x - (a.ox + mx)) > 3 && rr(100 + x) < dens * 0.28 && floor(x, iy0)) decals.push({ k: 'orgBase', x: x * T, y: iy0 * T, room: a.id });
      // a stain or two on open floor (decals only: they never hide a node, the pad or a hazard because those draw above)
      for (let n = 0; n < 2; n++) if (rr(200 + n) < dens * 0.7) { const x = ix0 + 1 + Math.floor(rr(210 + n) * (ix1 - ix0 - 2)), y = iy0 + 1 + Math.floor(rr(220 + n) * (iy1 - iy0 - 2)); if (floor(x, y) && (Math.abs(x - (a.ox + mx)) > 3 || Math.abs(y - (a.oy + my)) > 2)) decals.push({ k: 'orgStain', x: x * T, y: y * T, room: a.id }); }
      // purple glow from infested corners, crimson light is added by the renderer around living predators
      decals.filter(d => d.room === a.id && /Pods|Eggs|Fungus|CornerL|CornerR/.test(d.k)).forEach(d => lights.push({ x: d.x + T / 2, y: d.y + T / 2, kind: 'purple', r: 26 }));
    });
    return { decals, lights };
  }
  B.ExpeditionDecor = { build, faceVariant, hash };
})();
