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
  function roomDensity(w, a) { if (!a || a.type === 'entrance') return 0; const maxD = Math.max(1, ...w.depth); return Math.min(1, 0.32 + 0.68 * ((w.depth[a.id] || 0) / maxD) + (a.type === 'hostile' ? 0.2 : a.type === 'hazard' ? 0.1 : 0)); }
  const densityAt = (w, tx, ty) => roomDensity(w, roomOf(w, tx, ty));
  /** which floor panel: the master panel almost everywhere; hazard stripes on the threshold of every doorway; the odd reinforced panel / drain. All share the master's border ring. */
  function floorKind(tx, ty, seed, w) {
    if (tx % RW === 0 || ty % RH === 0) return 'floorHazard';
    const h = hash(tx, ty, seed), lx = tx % RW, ly = ty % RH, lane = Math.abs(lx - (RW >> 1)) <= 2 || Math.abs(ly - (RH >> 1)) <= 2;
    if (h < 0.012 && !lane) return 'floorGrate'; if (h < 0.09) return 'floorReinf'; if (h < 0.24) return 'floorB'; return 'floorM';
  }
  const OV = [[0.08, 'ovScratch', 0.5], [0.095, 'ovRust', 0.45], [0.107, 'ovCrack', 0.75], [0.137, 'ovStain', 0.3], [0.147, 'ovChip', 0.8], [0.177, 'ovDust', 0.4], [0.192, 'ovResidue', 0.4]];
  /** wear gathers where things happen: against walls, beside obstacles and pools; the open middle of a room stays quiet */
  const wearAt = (w, tx, ty) => { if (!w) return 1; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = tx + i, y = ty + j; if (x < 0 || y < 0 || x >= w.cols || y >= w.rows) return 1.7; const c = w.tile[y * w.cols + x]; if (c === TL.WALL || c === TL.BLOCK || c === TL.TOXIC) return 1.7; } return 0.55; };
  const ovBase = (tx, ty, seed, w) => { const h = hash(tx, ty, seed + 21) / wearAt(w, tx, ty); for (const o of OV) if (h < o[0]) return o; return null; };
  /** at most one damage / dirt overlay per panel, never the same prominent mark next to itself (W, N, NW, NE) */
  function floorOverlay(tx, ty, seed, w) {
    const k = floorKind(tx, ty, seed, w); if (k === 'floorGrate' || k === 'floorHazard') return null; const o = ovBase(tx, ty, seed, w); if (!o) return null;
    for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0]]) { const p = ovBase(tx + dx, ty + dy, seed, w); if (p && p[1] === o[1]) return null; }
    return { k: o[1], a: o[2], fy: hash(tx, ty, seed + 24) < 0.5, dx: Math.floor(hash(tx, ty, seed + 22) * 5) - 2, dy: Math.floor(hash(tx, ty, seed + 23) * 5) - 2 };
  }
  /** Prop arrangements: every connected group of BLOCK tiles (the generator's collision stamps) becomes ONE believable arrangement with a theme (storage, research, chemical, damaged containment, maintenance),
      sized against the robot. The collision footprint stays the tile group; the sprites are chosen to fill it (a 1x1 tile holds a crate, a terminal or a pair of small things; 2x1 a workstation / large crate; 2x2 a large crate / tank pair).
      Returns [{k, x, y, sh:[rx,ry], theme, room}]: x = centre, y = ground line of the sprite (logical px), plus extra organic decals for damaged containment. */
  const THEMES = ['storage', 'research', 'chem', 'damaged', 'maint'];
  function plan(w, seed, decals) {
    const out = [], C = w.cols, tile = (x, y) => (x < 0 || y < 0 || x >= C || y >= w.rows) ? 0 : w.tile[y * C + x], isB = (x, y) => tile(x, y) === TL.BLOCK, used = new Uint8Array(C * w.rows);
    const free = (x, y) => isB(x, y) && !used[y * C + x], mark = (x, y, ww, hh) => { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) used[(y + j) * C + x + i] = 1; };
    const comp = new Int32Array(C * w.rows).fill(-1); let nc = 0;       // component id per BLOCK tile (theme is chosen per component)
    for (let y = 0; y < w.rows; y++) for (let x = 0; x < C; x++) if (isB(x, y) && comp[y * C + x] < 0) { const st = [[x, y]]; comp[y * C + x] = nc; while (st.length) { const [a, b] = st.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = a + dx, ny = b + dy; if (isB(nx, ny) && comp[ny * C + nx] < 0) { comp[ny * C + nx] = nc; st.push([nx, ny]); } }); } nc++; }
    const themeOf = id => { const h = hash(id, seed, 91); return THEMES[Math.floor(h * THEMES.length)]; };
    const put = (k, x, y, rx, ry, th, tx, ty) => out.push({ k, x, y, sh: [rx, ry], theme: th, room: (roomOf(w, tx, ty) || {}).id });
    for (let y = 0; y < w.rows; y++) for (let x = 0; x < C; x++) {
      if (!free(x, y)) continue; let th = themeOf(comp[y * C + x]); if (th === 'damaged' && (roomOf(w, x, y) || {}).type === 'entrance') th = 'storage'; const h = hash(x, y, seed + 93), cx = x * T, cy = (y + 1) * T;
      if (free(x + 1, y) && free(x, y + 1) && free(x + 1, y + 1)) {   // 2x2
        mark(x, y, 2, 2); const mx = cx + T, by = cy + T;
        if (th === 'chem') { put('pTankL', mx - 7, by - 2, 8, 3, th, x, y); put(h < 0.5 ? 'pTankL' : 'pTankLDmg', mx + 8, by - 2, 8, 3, th, x, y); }
        else if (th === 'damaged') { put('pTankLDmg', mx - 6, by - 2, 9, 3, th, x, y); put('pCrateDmg', mx + 9, by - 3, 7, 3, th, x, y); decals.push({ k: 'oMoss', x: mx - 14, y: by - 8, room: (roomOf(w, x, y) || {}).id, ox: 0, oy: 4 }); decals.push({ k: 'oResidue', x: mx - 6, y: by - 6, room: (roomOf(w, x, y) || {}).id, a: 0.9, ox: 0, oy: 2 }); }
        else if (th === 'research') { put('pWorkL', mx - 2, by - 3, 12, 4, th, x, y); put('pCase', mx + 10, by - 2, 7, 3, th, x, y); }
        else if (th === 'maint') { put('pVent', mx - 8, by - 2, 8, 3, th, x, y); put('pPipes', mx + 9, by - 2, 7, 3, th, x, y); }
        else put('pCrateL', mx, by - 3, 13, 5, th, x, y);
      } else if (free(x + 1, y)) {   // 2x1
        mark(x, y, 2, 1); const mx = cx + T, by = cy;
        if (th === 'research') put('pWorkL', mx, by - 2, 12, 4, th, x, y); else if (th === 'chem') { put('pBarrel', mx - 8, by - 2, 5, 2, th, x, y); put('pBarrel', mx + 1, by - 1, 5, 2, th, x, y); put('pDrum', mx + 9, by - 2, 4, 2, th, x, y); }
        else if (th === 'maint') { put('pVent', mx - 8, by - 2, 8, 3, th, x, y); put('pCase', mx + 9, by - 2, 7, 3, th, x, y); }
        else if (th === 'damaged') { put('pCrateDmg', mx - 8, by - 2, 7, 3, th, x, y); put('pDebris', mx + 8, by - 1, 7, 2, th, x, y); }
        else { put(h < 0.5 ? 'pCrateL' : 'crate', mx, by - 2, 13, 5, th, x, y); }
      } else {   // 1x1
        mark(x, y, 1, 1); const mx = cx + T / 2, by = cy;
        if (th === 'research') put(h < 0.6 ? 'terminal' : 'pCase', mx, by - 1, 8, 3, th, x, y);
        else if (th === 'chem') { put('pBarrel', mx - 4, by - 2, 4, 2, th, x, y); put(h < 0.5 ? 'pDrum' : 'pBarrel', mx + 4, by - 1, 4, 2, th, x, y); }
        else if (th === 'maint') put(h < 0.5 ? 'pVent' : 'pPipes', mx, by - 1, 8, 3, th, x, y);
        else if (th === 'damaged') put('pCrateDmg', mx, by - 1, 7, 3, th, x, y);
        else { if (h < 0.35) { put('pCrateS', mx - 3, by - 2, 5, 2, th, x, y); put('pCrateS', mx + 4, by - 1, 5, 2, th, x, y); } else put('crate', mx, by - 1, 9, 4, th, x, y); }
      }
    }
    return out;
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
      // wall-base growth spreads as connected runs outward from the corner growths (never across the door lane)
      [[ix0, 1, 0], [ix1, -1, 1]].forEach(([sx, dir, i]) => { if (rr(i) >= dens * 1.1 || !floor(sx, iy0)) return; const len = Math.round(2 + dens * 5 * rr(40 + i)); for (let k = 1; k <= len; k++) { const x = sx + dir * k; if (Math.abs(x - (a.ox + mx)) <= 3 || !floor(x, iy0)) break; decals.push({ k: 'orgBase', x: x * T, y: iy0 * T, room: a.id, flip: k % 2 === 1 }); } });
      for (let n = 0, N = Math.round(8 + 18 * dens); n < N; n++) { const side = Math.floor(rr(300 + n) * 4), t = rr(310 + n); const x = side < 2 ? (side ? ix1 : ix0) : ix0 + 1 + Math.floor(t * (ix1 - ix0 - 1)), y = side >= 2 ? (side === 2 ? iy0 : iy1) : iy0 + 1 + Math.floor(t * (iy1 - iy0 - 1)); if (rr(320 + n) < dens * 0.85 && floor(x, y) && !plaza(x, y)) decals.push({ k: 'oFloorTend', x: x * T, y: y * T, room: a.id, ox: -4, oy: -4 }); }
      // clusters (pods, eggs, fungus) against the walls of the deeper rooms
      for (let n = 0; n < 6; n++) if (rr(700 + n) < dens * 0.6 && dens > 0.4) { const side = Math.floor(rr(710 + n) * 4), t = rr(720 + n); const x = side < 2 ? (side ? ix1 : ix0) : ix0 + 1 + Math.floor(t * (ix1 - ix0 - 1)), y = side >= 2 ? (side === 2 ? iy0 : iy1) : iy0 + 1 + Math.floor(t * (iy1 - iy0 - 1)); if (floor(x, y) && !plaza(x, y)) decals.push({ k: ['orgPods', 'orgEggs', 'orgFungus', 'oEggStalk'][Math.floor(rr(730 + n) * 4)], x: x * T, y: y * T, room: a.id, bottom: true }); }
      // from the drains and from damaged props: growth needs something to grow from
      for (let y = iy0; y <= iy1; y++) for (let x = ix0; x <= ix1; x++) { const kk = floorKind(x, y, seed, w); if (kk === 'floorGrate' && rr(400 + x * 7 + y) < dens + 0.2) decals.push({ k: 'oDrain', x: x * T, y: y * T, room: a.id, ox: -2, oy: -2 }); else if (tile(x, y) === TL.BLOCK && rr(500 + x * 13 + y) < dens * 0.3) decals.push({ k: 'oMoss', x: x * T, y: y * T, room: a.id, ox: -2, oy: 6 }); }
      // stains and residue only near walls, never in the open middle of the room
      for (let n = 0; n < 3; n++) if (rr(200 + n) < dens * 0.6) { const x = ix0 + Math.floor(rr(210 + n) * (ix1 - ix0 + 1)), y = iy0 + Math.floor(rr(220 + n) * (iy1 - iy0 + 1)); if (floor(x, y) && !plaza(x, y) && (x - ix0 < 3 || ix1 - x < 3 || y - iy0 < 3 || iy1 - y < 3)) decals.push({ k: n % 2 ? 'orgStain' : 'oResidue', x: x * T, y: y * T, room: a.id, a: 0.9 }); }
      decals.filter(d => d.room === a.id && /Pods|Eggs|Fungus|Corner|Stalk|Residue/.test(d.k)).forEach(d => lights.push({ x: d.x + T / 2, y: d.y + T / 2, kind: 'purple', r: 26 }));
    });
    decals.forEach(q => { if (q.flip === undefined && !/Corner/.test(q.k)) q.flip = hash(q.x, q.y, seed + 99) < 0.5; });
    const props = plan(w, seed, decals); props.forEach(p => { if (p.theme === 'damaged' && /Tank|Dmg/.test(p.k)) lights.push({ x: p.x, y: p.y - 10, kind: 'purple', r: 22 }); });
    return { decals: decals.filter(d => tile(Math.floor((d.x + 8) / T), Math.floor((d.y + 8) / T)) !== TL.WALL), lights: lights.filter(l => tile(Math.floor(l.x / T), Math.floor(l.y / T)) !== TL.WALL), props };
  }
  B.ExpeditionDecor = { build, faceVariant, hash, floorKind, floorOverlay, densityAt, roomDensity };
})();
