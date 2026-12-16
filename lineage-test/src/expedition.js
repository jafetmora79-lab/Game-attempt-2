/* REMOTE EXPEDITION (prototype): the pure simulation of one top-down expedition. No drawing, no DOM, no save access (see expedition_ui.js for the screens and for the one place that touches the lab).
   - B.Expedition.generate(seed): deterministic room-based territory (5-8 rooms, six templates), validated to be fully connected with a hazard-free route to the extraction pad.
   - new B.Expedition({ seed }).step(input): one fixed 60 Hz tick of the robot, resource nodes, the two hostile organisms, the defensive pulse and extraction.
   - B.Expedition.settle(saveData, run): the only function that moves anything into the persistent lab inventory (success only, and only once).
   Input for step(): { left, right, up, down, harvest (held), pulse (pressed this tick), extract (held) }. Everything numeric comes from data/expedition.js. */
(function () {
  const B = window.BTK, X = B.EXPEDITION;
  const FLOOR = 0, WALL = 1, BLOCK = 2, TOXIC = 3, PAD = 4;
  const T = X.tile, RW = X.room.w, RH = X.room.h;
  const rngOf = seed => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const rint = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const DIRS = [[0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']];

  // ------------------------------------------------------------------ generation
  /** one attempt at a layout; null when the validation fails (the caller then tries the next derived seed) */
  function attempt(seed, level) {
    const r = rngOf(seed), G = X.grid, n = rint(r, X.rooms.min, X.rooms.max), cell = {}, rooms = [], key = (x, y) => x + ',' + y;
    const add = (gx, gy) => { const room = { id: rooms.length, gx, gy, type: 'standard', doors: { n: 0, e: 0, s: 0, w: 0 }, links: [] }; cell[key(gx, gy)] = room; rooms.push(room); return room; };
    const gx0 = rint(r, 0, G.w - 1); rint(r, 0, G.h - 1); add(gx0, G.h - 1);      // the entrance is on the bottom row: its south wall is the edge of the map, where the entrance door stands
    const link = (a, b) => { a.links.push(b.id); b.links.push(a.id); };
    while (rooms.length < n) {
      const cand = []; rooms.forEach(a => DIRS.forEach(([dx, dy]) => { const x = a.gx + dx, y = a.gy + dy; if (x >= 0 && y >= 0 && x < G.w && y < G.h && !cell[key(x, y)]) cand.push([a, x, y]); }));
      const [a, x, y] = pick(r, cand); link(a, add(x, y));
    }
    rooms.forEach(a => DIRS.forEach(([dx, dy]) => { const b = cell[key(a.gx + dx, a.gy + dy)]; if (b && b.id > a.id && !a.links.includes(b.id) && r() < 0.3) link(a, b); }));       // a few loops so the map is not a pure tree
    rooms.forEach(a => a.links.forEach(id => { const b = rooms[id]; DIRS.forEach(([dx, dy, d]) => { if (a.gx + dx === b.gx && a.gy + dy === b.gy) a.doors[d] = 1; }); }));
    // distances from the entrance (room 0): the extraction chamber is the farthest room
    const dd = rooms.map(() => -1); dd[0] = 0; const q = [0]; while (q.length) { const a = rooms[q.shift()]; a.links.forEach(id => { if (dd[id] < 0) { dd[id] = dd[a.id] + 1; q.push(id); } }); }
    if (dd.some(v => v < 0)) return null;
    // the boss lair is a farthest room, cut back to a single door (nothing lies behind it); the extraction chamber is the farthest of the others, so leaving never means crossing the lair
    const far = Math.max(...dd), bossId = pick(r, rooms.filter(a => dd[a.id] === far).map(a => a.id)), boss = rooms[bossId], parent = boss.links.find(id => dd[id] === far - 1);
    boss.links.forEach(id => { if (id !== parent) { const b = rooms[id]; b.links = b.links.filter(v => v !== bossId); DIRS.forEach(([dx, dy, d]) => { if (b.gx + dx === boss.gx && b.gy + dy === boss.gy) b.doors[d] = 0; if (boss.gx + dx === b.gx && boss.gy + dy === b.gy) boss.doors[d] = 0; }); } }); boss.links = [parent];
    const far2 = Math.max(...rooms.filter(a => a.id !== bossId).map(a => dd[a.id])), exId = pick(r, rooms.filter(a => a.id !== bossId && a.id !== 0 && dd[a.id] === far2).map(a => a.id));
    rooms[0].type = 'entrance'; rooms[exId].type = 'extraction'; boss.type = 'boss';
    const mid = rooms.filter(a => a.id !== 0 && a.id !== exId && a.id !== bossId); const need = ['resource', 'hostile', 'hazard'];
    const order = mid.map(a => a).sort(() => r() - 0.5); need.forEach((t, i) => { if (order[i]) order[i].type = t; });
    order.slice(need.length).forEach(a => { let u = r(), acc = 0; const fill = X.levels[level].filler || X.filler; for (const k of Object.keys(fill)) { acc += fill[k]; if (u < acc) { a.type = k; break; } } });
    // tiles: everything is wall, rooms are carved out
    const cols = G.w * RW, rows = G.h * RH, tile = new Uint8Array(cols * rows).fill(WALL), at = (x, y) => y * cols + x, reserved = new Set(), mx = RW >> 1, my = RH >> 1, hw = X.doorWidth >> 1;
    const hard = new Set(), lane = (ox, oy, x, y) => { reserved.add(at(ox + x, oy + y)); hard.add(at(ox + x, oy + y)); }, plaza = (ox, oy, x, y) => reserved.add(at(ox + x, oy + y));
    rooms.forEach(a => {
      a.ox = a.gx * RW; a.oy = a.gy * RH;
      for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) tile[at(a.ox + x, a.oy + y)] = FLOOR;
      for (let k = -hw; k <= hw; k++) {
        if (a.doors.n) { tile[at(a.ox + mx + k, a.oy)] = FLOOR; for (let y = 0; y <= my; y++) lane(a.ox, a.oy, mx + k, y); }
        if (a.doors.s) { tile[at(a.ox + mx + k, a.oy + RH - 1)] = FLOOR; for (let y = my; y < RH; y++) lane(a.ox, a.oy, mx + k, y); }
        if (a.doors.w) { tile[at(a.ox, a.oy + my + k)] = FLOOR; for (let x = 0; x <= mx; x++) lane(a.ox, a.oy, x, my + k); }
        if (a.doors.e) { tile[at(a.ox + RW - 1, a.oy + my + k)] = FLOOR; for (let x = mx; x < RW; x++) lane(a.ox, a.oy, x, my + k); }
        if (a.id === 0) for (let y = my; y < RH - 1; y++) lane(a.ox, a.oy, mx + k, y);      // clear floor from the entrance door into the room
        for (let j = -hw - 1; j <= hw + 1; j++) { plaza(a.ox, a.oy, mx + k, my + j); plaza(a.ox, a.oy, mx + j, my + k); }        // the central plaza stays clear: every door lane meets in the middle
      }
    });
    // ---- room SHAPES: the rectangle interior is trimmed into L, cross, octagon, pillared and cave-like rooms. The door lanes and the central plaza (reserved) are never cut, so every room stays connected.
    const SH = X.shapes, shapeKeys = Object.keys(SH);
    const pickShape = () => { let u = r() * shapeKeys.reduce((s, k) => s + SH[k], 0); for (const k of shapeKeys) { u -= SH[k]; if (u <= 0) return k; } return 'rect'; };
    const wallOff = (a, x, y) => { if (x < 1 || y < 1 || x > RW - 2 || y > RH - 2) return; const c = at(a.ox + x, a.oy + y); if (!reserved.has(c)) tile[c] = WALL; };
    const block = (a, x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) wallOff(a, x, y); };
    rooms.forEach(a => {
      if (a.type === 'boss') { a.shape = 'arena';[[3, 3], [15, 3], [3, 8], [15, 8]].forEach(([x, y]) => block(a, x, y, 2, 2)); return; }     // an open floor with four pillars: what the boss can be made to charge into
      a.shape = pickShape(); const cw = rint(r, 5, 8), ch = rint(r, 3, 5), c = [[1, 1, 1, 1], [RW - 1 - cw, 1, -1, 1], [1, RH - 1 - ch, 1, -1], [RW - 1 - cw, RH - 1 - ch, -1, -1]];
      if (a.shape === 'L') { const k = c[rint(r, 0, 3)]; block(a, k[0], k[1] < RH / 2 ? 1 : RH - 1 - ch, cw + 1, ch + 1); }
      else if (a.shape === 'cross') { const w2 = rint(r, 4, 6), h2 = rint(r, 3, 4); block(a, 1, 1, w2, h2); block(a, RW - 1 - w2, 1, w2, h2); block(a, 1, RH - 1 - h2, w2, h2); block(a, RW - 1 - w2, RH - 1 - h2, w2, h2); }
      else if (a.shape === 'octagon') { const k = rint(r, 4, 6); for (let j = 0; j < k; j++) for (let i = 0; i < k - j; i++) { wallOff(a, 1 + i, 1 + j); wallOff(a, RW - 2 - i, 1 + j); wallOff(a, 1 + i, RH - 2 - j); wallOff(a, RW - 2 - i, RH - 2 - j); } }
      else if (a.shape === 'pillars') { const xs = [3, 7, 11, 15], ys = [3, 8]; xs.forEach(x => ys.forEach(y => { if (r() < 0.7 && ![[0, 0], [1, 0], [0, 1], [1, 1]].some(([i, j]) => reserved.has(at(a.ox + x + i, a.oy + y + j)))) block(a, x, y, 2, 2); })); }   // whole pillars only, two tiles apart (a lane or the plaza never cuts one into a stub)
      else if (a.shape === 'cave') {
        for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { const e = Math.min(x - 1, RW - 2 - x, y - 1, RH - 2 - y); if (e < 3 && r() < 0.5 - e * 0.15) wallOff(a, x, y); }
        for (let pass = 0; pass < 2; pass++) { const snap = tile.slice(); for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && snap[at(a.ox + x + i, a.oy + y + j)] === WALL) n++; const cc = at(a.ox + x, a.oy + y); if (reserved.has(cc)) continue; if (n >= 5) tile[cc] = WALL; else if (n <= 2) tile[cc] = FLOOR; } }
      }
    });
    // ---- TIDY: no hairline walls, one-tile nooks or diagonal pinch points inside a room, and no sealed pockets; door lanes and the plaza (reserved) are never touched
    rooms.forEach(a => {
      if (a.type === 'boss') return;
      const inRoom = (x, y) => x >= 1 && y >= 1 && x <= RW - 2 && y <= RH - 2, T_ = (x, y) => tile[at(a.ox + x, a.oy + y)], op = (x, y) => T_(x, y) !== WALL, set = (x, y, c) => { if (inRoom(x, y) && !reserved.has(at(a.ox + x, a.oy + y))) { tile[at(a.ox + x, a.oy + y)] = c; return true; } return false; };
      for (let pass = 0; pass < 6; pass++) { let ch = 0;
        for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { const c = T_(x, y);
          if (c === WALL) { if ((op(x, y - 1) && op(x, y + 1)) || (op(x - 1, y) && op(x + 1, y))) ch += set(x, y, FLOOR) ? 1 : 0; }
          else { const wn = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => !op(x + dx, y + dy)).length; if (wn >= 3) ch += set(x, y, WALL) ? 1 : 0; } }
        for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) if (op(x, y)) { if (!op(x - 1, y) && !op(x + 1, y)) ch += (set(x - 1, y, FLOOR) || set(x + 1, y, FLOOR)) ? 1 : 0; else if (!op(x, y - 1) && !op(x, y + 1)) ch += (set(x, y - 1, FLOOR) || set(x, y + 1, FLOOR)) ? 1 : 0; }   // a one-tile passage is widened
        for (let y = 0; y < RH - 1; y++) for (let x = 0; x < RW - 1; x++) for (const [dx, dy] of [[1, 1], [1, -1]]) { const y2 = y + dy; if (y2 < 0 || y2 >= RH) continue; if (op(x, y) && op(x + dx, y2) && !op(x + dx, y) && !op(x, y2)) ch += (set(x + dx, y, FLOOR) || set(x, y2, FLOOR)) ? 1 : 0; }
        if (!ch) break; }
      const cx = mx, cy = my, seen = new Set([cx + ',' + cy]), st = [[cx, cy]]; while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= RW || ny >= RH || !op(nx, ny) || seen.has(nx + ',' + ny)) continue; seen.add(nx + ',' + ny); st.push([nx, ny]); } }
      for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) if (op(x, y) && !seen.has(x + ',' + y)) tile[at(a.ox + x, a.oy + y)] = WALL;
      let bad = 0; for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { if (op(x, y)) { if ((!op(x - 1, y) && !op(x + 1, y)) || (!op(x, y - 1) && !op(x, y + 1)) || [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => !op(x + dx, y + dy)).length >= 3) bad++; } else if ((op(x, y - 1) && op(x, y + 1)) || (op(x - 1, y) && op(x + 1, y))) bad++; }
      if (bad) { a.shape = 'rect'; for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) tile[at(a.ox + x, a.oy + y)] = FLOOR; }   // a shape that cannot be made clean falls back to a plain room
    });
    // ---- CHAMBERS: a walled room INSIDE a room (1 tile of wall, one doorway), holding better loot; fog hides it until the robot sees through the doorway
    const CH = X.chambers; rooms.forEach(a => {
      a.chambers = []; if (a.type === 'entrance' || a.type === 'extraction' || a.type === 'boss' || r() > CH.chance) return;
      for (let tries = 0; tries < 150; tries++) {
        const iw = rint(r, CH.w[0], CH.w[1]), ih = rint(r, CH.h[0], CH.h[1]), tw = iw + 2, th = ih + 2, x0 = rint(r, 3, RW - 3 - tw), y0 = rint(r, 3, RH - 3 - th); let ok = true;
        for (let y = y0 - 1; y <= y0 + th && ok; y++) for (let x = x0 - 1; x <= x0 + tw && ok; x++) { const c = at(a.ox + x, a.oy + y), inner = x >= x0 && y >= y0 && x < x0 + tw && y < y0 + th; if (tile[c] !== FLOOR || (inner ? reserved.has(c) : hard.has(c))) ok = false; }   // the chamber (walls included) stays off every door lane and the central plaza, so a doorway never ends in a chamber wall; the 1-tile margin around it is open floor off the lanes
        if (!ok) continue;
        const rsv0 = new Set(reserved);
        const side = rint(r, 0, 3), dw = (side % 2 === 0 ? iw : ih) >= 5 ? 3 : 2, door = [];
        for (let y = y0; y < y0 + th; y++) for (let x = x0; x < x0 + tw; x++) { if (x > x0 && x < x0 + tw - 1 && y > y0 && y < y0 + th - 1) continue; tile[at(a.ox + x, a.oy + y)] = WALL; }
        const span = side % 2 === 0 ? iw : ih, s0 = rint(r, 0, span - dw);
        for (let k = 0; k < dw; k++) { let x, y; if (side === 0) { x = x0 + 1 + s0 + k; y = y0; } else if (side === 2) { x = x0 + 1 + s0 + k; y = y0 + th - 1; } else if (side === 3) { x = x0; y = y0 + 1 + s0 + k; } else { x = x0 + tw - 1; y = y0 + 1 + s0 + k; } tile[at(a.ox + x, a.oy + y)] = FLOOR; door.push([x, y]); const ox = side === 3 ? -1 : side === 1 ? 1 : 0, oy = side === 0 ? -1 : side === 2 ? 1 : 0; for (let d = 1; d <= 2; d++) reserved.add(at(a.ox + x + ox * d, a.oy + y + oy * d)); reserved.add(at(a.ox + x, a.oy + y)); }
        const cells = []; for (let y = y0 + 1; y < y0 + th - 1; y++) for (let x = x0 + 1; x < x0 + tw - 1; x++) { reserved.add(at(a.ox + x, a.oy + y)); cells.push([a.ox + x, a.oy + y]); }
        { const bx0 = a.ox + x0 - 3, by0 = a.oy + y0 - 3, bx1 = a.ox + x0 + tw + 2, by1 = a.oy + y0 + th + 2, o_ = (x, y) => tile[at(x, y)] !== WALL, inCh = (x, y) => x >= a.ox + x0 && y >= a.oy + y0 && x < a.ox + x0 + tw && y < a.oy + y0 + th; let dirty = false;   // the chamber must not leave a one-tile passage, nook or pinch between itself and the room walls
          for (let y = by0; y <= by1 && !dirty; y++) for (let x = bx0; x <= bx1 && !dirty; x++) { if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1 || !o_(x, y)) continue; if ((!o_(x - 1, y) && !o_(x + 1, y)) || (!o_(x, y - 1) && !o_(x, y + 1)) || [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => !o_(x + dx, y + dy)).length >= 3 || [[1, 1], [1, -1]].some(([dx, dy]) => o_(x + dx, y + dy) && !o_(x + dx, y) && !o_(x, y + dy))) dirty = true; }
          if (dirty) { for (let y = y0; y < y0 + th; y++) for (let x = x0; x < x0 + tw; x++) tile[at(a.ox + x, a.oy + y)] = FLOOR; reserved.forEach(c => { if (!rsv0.has(c)) reserved.delete(c); }); continue; } }
        a.chambers.push({ x: a.ox + x0, y: a.oy + y0, w: tw, h: th, cells, door: door.map(d => [a.ox + d[0], a.oy + d[1]]) }); break;
      }
    });
    const free = (a, x, y) => tile[at(a.ox + x, a.oy + y)] === FLOOR && !reserved.has(at(a.ox + x, a.oy + y));
    const rects = (a, count, wlo, whi, hlo, hi, code, margin, hug) => { let placed = 0; for (let tries = 0; tries < 60 && placed < count; tries++) {
      const w = rint(r, wlo, whi), h = rint(r, hlo, hi); let x = rint(r, margin, RW - 1 - margin - w), y = rint(r, margin, RH - 1 - margin - h); let ok = true;
      if (hug && r() < 0.9) { const along = r() < 0.5, far = r() < 0.5; const m2 = margin + 1; if (along) y = far ? RH - 1 - m2 - h : m2; else x = far ? RW - 1 - m2 - w : m2; }       // two free tiles between the wall and the prop: a route about three robot footprints wide stays open along every wall       // props mostly stand along a wall (one floor tile off it), not scattered in the middle
      for (let j = -1; j <= h && ok; j++) for (let i = -1; i <= w && ok; i++) { const tx = x + i, ty = y + j; if (i >= 0 && j >= 0 && i < w && j < h) { if (!free(a, tx, ty)) ok = false; } else if (tx > 0 && ty > 0 && tx < RW - 1 && ty < RH - 1 && tile[at(a.ox + tx, a.oy + ty)] === code) ok = false; }       // a one-tile gap between obstacles keeps every pocket reachable
      if (!ok) continue; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tile[at(a.ox + x + i, a.oy + y + j)] = code; placed++; } };
    rooms.forEach(a => {
      const tp = X.templates[a.type]; rects(a, rint(r, tp.pools[0], tp.pools[1]), 3, 5, 2, 3, TOXIC, 2); rects(a, rint(r, tp.stamps[0], tp.stamps[1]), 1, 3, 1, 2, BLOCK, 2, true);
      if (a.type === 'extraction') for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) tile[at(a.ox + mx + i, a.oy + my + j)] = PAD;
    });
    // flood fills over the tile grid (a 10 px robot fits through any one-tile gap, so tile connectivity is robot connectivity)
    const fill = (sx, sy, safe) => { const seen = new Uint8Array(cols * rows), st = [at(sx, sy)]; seen[st[0]] = 1; while (st.length) { const p = st.pop(), x = p % cols, y = (p / cols) | 0; DIRS.forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return; const c = nx + ny * cols, v = tile[c]; if (seen[c] || v === WALL || v === BLOCK || (safe && v === TOXIC)) return; seen[c] = 1; st.push(c); }); } return seen; };
    const e0 = rooms[0], ex = rooms[exId], sx = e0.ox + mx, sy = e0.oy + RH - 3, padX = ex.ox + mx, padY = ex.oy + my;
    let reach = fill(sx, sy, false);
    for (let pass = 0; pass < 4; pass++) {      // ground sealed off by props: the crates around the pocket are cleared (whole prop at a time) and the fill repeated
      const bad = []; for (let c = 0; c < tile.length; c++) if (tile[c] !== WALL && tile[c] !== BLOCK && !reach[c]) bad.push(c); if (!bad.length) break;
      const clear = new Set(), st = []; bad.forEach(c => DIRS.forEach(([dx, dy]) => { const n = c + dy * cols + dx; if (tile[n] === BLOCK && !clear.has(n)) { clear.add(n); st.push(n); } }));
      while (st.length) { const p = st.pop(); DIRS.forEach(([dx, dy]) => { const n = p + dy * cols + dx; if (tile[n] === BLOCK && !clear.has(n)) { clear.add(n); st.push(n); } }); }
      clear.forEach(c => { tile[c] = FLOOR; }); reach = fill(sx, sy, false); }
    const safe = fill(sx, sy, true);
    for (let c = 0; c < tile.length; c++) if (tile[c] !== WALL && tile[c] !== BLOCK && !reach[c]) return null;   // ground still sealed off (e.g. by rock): the territory is thrown away and the next derived seed is tried
    if (!safe[at(padX, padY)]) return null; if (rooms.some(a => !reach[at(a.ox + mx, a.oy + my)])) return null;
    if (rooms.some(a => a.chambers.some(c => c.cells.some(([x, y]) => !safe[at(x, y)])))) return null;
    // contents
    const nodes = [], enemies = [], spots = a => { const out = []; for (let y = 2; y < RH - 2; y++) for (let x = 2; x < RW - 2; x++) { const c = at(a.ox + x, a.oy + y); if (tile[c] === FLOOR && safe[c] && !reserved.has(c)) out.push([a.ox + x, a.oy + y]); } return out; };
    const claimed = new Set(), take = a => { const s = spots(a).filter(p => !claimed.has(p[0] + ',' + p[1])); if (!s.length) return null; const p = pick(r, s); claimed.add(p[0] + ',' + p[1]); return p; };
    const centre = p => ({ x: p[0] * T + T / 2, y: p[1] * T + T / 2 });
    const LV = X.levels[level], roll = mix => { let u = r(); const ks = Object.keys(mix); for (const k of ks) { u -= mix[k]; if (u <= 0) return k; } return ks[ks.length - 1]; };
    rooms.forEach(a => {
      const tp = X.templates[a.type];
      for (let i = rint(r, tp.nodes[0], tp.nodes[1]); i > 0; i--) { const p = take(a); if (!p) break; const kind = roll(LV.mix), rs = X.resources[kind]; nodes.push(Object.assign({ id: nodes.length, room: a.id, kind, amount: rint(r, rs.amount[0], rs.amount[1]), progress: 0, depleted: false }, centre(p))); }
      for (let i = rint(r, tp.predators[0], tp.predators[1]); i > 0; i--) { const p = take(a); if (!p) break; enemies.push(Object.assign({ id: enemies.length, room: a.id, kind: 'predator' }, centre(p))); }
      for (let i = rint(r, tp.scavengers[0], tp.scavengers[1]); i > 0; i--) { const p = take(a); if (!p) break; enemies.push(Object.assign({ id: enemies.length, room: a.id, kind: 'scavenger' }, centre(p))); }
    });
    rooms.forEach(a => a.chambers.forEach(c => {            // chamber loot: better than the room around it (genetic samples first), sometimes guarded
      const cells = c.cells.slice(); const pull = () => cells.length ? cells.splice(Math.floor(r() * cells.length), 1)[0] : null;
      for (let i = rint(r, CH.nodes[0], CH.nodes[1]); i > 0; i--) { const p = pull(); if (!p) break; const kind = roll(LV.chamberMix), rs = X.resources[kind]; nodes.push(Object.assign({ id: nodes.length, room: a.id, kind, amount: rint(r, rs.amount[0], rs.amount[1]) + 1, progress: 0, depleted: false, chamber: true }, centre(p))); }
      if (a.type === 'hostile' && r() < CH.guard) { const p = pull(); if (p) enemies.push(Object.assign({ id: enemies.length, room: a.id, kind: 'predator', chamber: true }, centre(p))); }
    }));
    {      // THE TRAPPED CACHE: in the deepest room that has a chamber, one extra-rich pod far from the doorway. No random numbers, so every layout stays exactly as it was.
      const used = n => nodes.some(o => Math.hypot(o.x - n.x, o.y - n.y) < 12) || enemies.some(o => Math.hypot(o.x - n.x, o.y - n.y) < 20), deep = (x, y) => x.sort((p, q) => dd[q.id] - dd[p.id] || p.id - q.id);
      const kind = Object.keys(LV.chamberMix).sort((a, b) => LV.chamberMix[b] - LV.chamberMix[a])[0], put = (room, p, chamber) => nodes.push(Object.assign({ id: nodes.length, room: room.id, kind, amount: X.resources[kind].amount[1] + X.cache.extra, progress: 0, depleted: false, cache: true, chamber }, centre(p)));
      const ch = deep(rooms.filter(a => a.chambers.length))[0];
      if (ch) { const c = ch.chambers[0], doorAt = c.door[0] || [c.x, c.y], cand = c.cells.map(p => ({ p, d: Math.hypot(p[0] - doorAt[0], p[1] - doorAt[1]) })).filter(o => !used(centre(o.p))).sort((a, b) => b.d - a.d)[0]; if (cand) put(ch, cand.p, true); }
      if (!nodes.some(n => n.cache)) {      // no chamber on this map: the pod sits in the far corner of the deepest ordinary room instead
        const room = deep(rooms.filter(a => a.type === 'standard' || a.type === 'hostile' || a.type === 'resource'))[0];
        if (room) { const cx = room.ox + mx, cy = room.oy + my, cand = spots(room).filter(p => !used(centre(p))).sort((p, q) => Math.hypot(q[0] - cx, q[1] - cy) - Math.hypot(p[0] - cx, p[1] - cy))[0]; if (cand) put(room, cand, false); } }
    }
    return { seed, cols, rows, tile, rooms, nodes, enemies, spawn: { x: sx * T + T / 2, y: sy * T + T / 2 }, entrance: { x: sx * T + T / 2, y: (e0.oy + RH - 1) * T }, pad: { x: padX * T + T / 2, y: padY * T + T / 2, r: T * 1.5 }, extractionRoom: exId, bossRoom: bossId, level: LV.id, depth: dd, w: cols * T, h: rows * T };
  }
  /** deterministic: the same seed always gives the same territory. A failed validation moves to a derived seed, so every seed still produces a valid map. */
  function generate(seed, level) { seed = seed | 0; level = X.levels[level] ? level : 1; for (let k = 0; k < 40; k++) { const w = attempt((seed + k * 7919) | 0, level); if (w) { w.seed = seed; w.attempt = k; return w; } } throw new Error('expedition generation failed for seed ' + seed); }
  /** ASCII dump for debugging and the tests (# wall, X obstacle, ~ toxic, P pad, S start, n/g/s nodes, p/c enemies) */
  function ascii(w) {
    const rows = []; for (let y = 0; y < w.rows; y++) { let s = ''; for (let x = 0; x < w.cols; x++) s += ' #X~P'[w.tile[y * w.cols + x]]; rows.push(s.split('')); }
    const put = (o, ch) => { rows[(o.y / T) | 0][(o.x / T) | 0] = ch; }; put(w.spawn, 'S'); w.nodes.forEach(n => put(n, n.kind[0])); w.enemies.forEach(e => put(e, e.kind === 'predator' ? 'p' : 'c'));
    return rows.map(s => s.join('')).join('\n');
  }

  // ------------------------------------------------------------------ the run
  const LAST = { wind: 80, speed: 1.3 };      // the boss's last charge: a long tell, then faster than any before
  class Expedition {
    constructor(o) {
      o = o || {}; this.seed = (o.seed == null ? Math.floor(Math.random() * 2147483647) : o.seed) | 0; this.world = generate(this.seed, o.level); this.rng = rngOf(this.seed ^ 0x5bd1e995);
      const S = X.robot, w = this.world; this.S = Object.assign({}, S, o.robot || {}); this.P = Object.assign({}, X.predator, X.levels[w.level].predator); /* a level can sharpen its predators */ this.on_ = {}; this.frame = 0; this.status = 'run'; this.reason = ''; this.settled = false;
      this.robot = { x: w.spawn.x, y: w.spawn.y, vx: 0, vy: 0, hull: this.S.hull, battery: this.S.battery, pulseCd: 0, hurt: 0, face: 0, moving: false };
      this.cargo = {}; Object.keys(X.resources).forEach(k => { this.cargo[k] = 0; }); this.trophy = {}; this.eggs = []; this.bossDown = false; this.lures = this.S.lures || 0; this.decoy = null; this.harvest = { target: null, p: 0 }; this.extract = 0; this.pulseFx = 0; this.visited = { [w.rooms[0].id]: 1 }; this.stat = { harvested: 0, hits: 0, pulses: 0, stunned: 0, distance: 0, frames: 0, culled: 0, bossFrames: 0 };
      this.seen = new Uint8Array(w.cols * w.rows); this.vis = new Uint8Array(w.cols * w.rows); this.seenVer = 0; this.nodes = w.nodes.map(n => Object.assign({}, n)); this.enemies = o.noEnemies ? [] : w.enemies.map(e => this.spawn(e));
      this.floorNo = o.floor || 1; this.trapped = false; this.trapDoors = [];
      this.boss = o.noEnemies || o.noBoss ? null : this.spawnBoss();
      this.saw = o.saw !== false; this.extractor = !!o.extractor; this.sealed = new Set(); this.relays = []; this.cells = []; this.elite = null; this.code = false; this.lock = null; this.alarm = false; this.carryRelays = o.chain ? (o.chain.relays || 0) : 0;      // relays already started on the floors above
      if (o.cells) this.placeCells(); if (o.locks && this.boss) this.placeLock(); else if (o.locks && o.relayHere && !o.noEnemies) this.placeRelay(o.floor || 1);
      this.tutorial = !!o.tutorial; if (this.tutorial) this.setupTutorial();
      this.floor = o.floor || 1; this.chain = o.chain || null; this.fdrain = 1; if (o.carry) this.carryIn(o.carry); if (this.floor > 1) this.applyFloor();
      if (!o.noEnemies && !this.tutorial && X.levels[w.level].extraHunters) this.addHunters(X.levels[w.level].extraHunters);
      this.updateVision();
    }
    /** a deeper floor: the robot arrives with what the last floor left it (hull, battery, cargo, decoys, the tally of hits) */
    carryIn(c) { const r = this.robot; r.hull = Math.min(this.S.hull, c.hull); r.battery = Math.min(this.S.battery, c.battery); Object.keys(c.cargo).forEach(k => { this.cargo[k] = c.cargo[k]; }); this.lures = c.lures; Object.keys(c.stat).forEach(k => { this.stat[k] = c.stat[k]; }); }
    /** the floor modifiers of data/expedition.js: richer nodes, some ordinary nodes turned into the level's best material, more hunters (never tougher ones), a faster battery drain */
    applyFloor() {
      const F = X.descent.floor[this.floor]; if (!F) return; const best = X.descent.best[this.world.level], rs = X.resources[best];
      this.fdrain = F.drain || 1;
      this.nodes.forEach(n => { if (n.cache) { n.amount = Math.round(n.amount * F.mat); return; } const share = (X.levels[this.world.level].rare || [])[this.floor]; if (n.kind === 'biomass' && rs && this.rng() < (share != null ? share : F.rare)) { n.kind = best; n.amount = rint(this.rng, rs.amount[0], rs.amount[1]); } n.amount = Math.max(1, Math.round(n.amount * F.mat)); });
      const np = this.enemies.filter(e => e.kind === 'predator').length;
      this.addHunters(Math.min(3, Math.ceil(np * (F.threat - 1) - 0.01)));
    }
    /** more predators, away from the entrance */
    addHunters(extra) {
      const reach = this.reachable(), w = this.world;
      const rooms = w.rooms.filter(a => (a.type === 'hostile' || a.type === 'standard' || a.type === 'resource') && reach.rooms[a.id]);
      for (let i = 0; i < extra && rooms.length; i++) { const a = rooms[(i * 2 + Math.floor(this.rng() * rooms.length)) % rooms.length], p = this.spotIn(reach.rooms[a.id]); if (Math.hypot(p.x - w.spawn.x, p.y - w.spawn.y) < 110) continue; this.enemies.push(this.spawn({ id: this.enemies.length, room: a.id, kind: 'predator', x: p.x, y: p.y })); }
    }
    /** open floor tiles that can be driven to from the entrance (with the lair sealed, if it is), grouped by room */
    reachable() {
      const w = this.world, C = w.cols, start = Math.floor(w.spawn.x / T) + Math.floor(w.spawn.y / T) * C, seen = new Set([start]), q = [start], rooms = {};
      for (let h = 0; h < q.length; h++) { const c = q[h], x = c % C, y = (c / C) | 0, a = this.roomAt(x * T + 8, y * T + 8); if (a && w.tile[c] === FLOOR) (rooms[a.id] = rooms[a.id] || []).push(c);
        for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, n = ny * C + nx; if (nx < 0 || ny < 0 || nx >= C || ny >= w.rows || seen.has(n) || this.sealed.has(n) || w.tile[n] === WALL || w.tile[n] === BLOCK) continue; seen.add(n); q.push(n); } }
      return { seen, rooms };
    }
    /** a clear spot (floor all around, away from nodes) in a room, deterministic from the run's own random stream */
    spotIn(tiles) {
      const w = this.world, C = w.cols, clear = c => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (w.tile[c + j * C + i] !== FLOOR) return false; const x = (c % C) * T + 8, y = ((c / C) | 0) * T + 8; return this.nodes.every(n => Math.hypot(n.x - x, n.y - y) > 20) && this.relays.concat(this.cells).every(n => Math.hypot(n.x - x, n.y - y) > 40); };
      const good = tiles.filter(clear), list = good.length ? good : tiles, c = list[Math.floor(this.rng() * list.length)];
      return { x: (c % C) * T + 8, y: ((c / C) | 0) * T + 8 };
    }
    /** side rooms: not the entrance, not the lair; the ones farthest from the lair first */
    sideRooms(rooms) {
      const w = this.world, lair = w.rooms[w.bossRoom], far = a => Math.abs(a.gx - lair.gx) + Math.abs(a.gy - lair.gy);
      return w.rooms.filter(a => a.id !== 0 && a.id !== w.bossRoom && rooms[a.id]).sort((a, b) => far(b) - far(a) || a.id - b.id);
    }
    placeCells() {
      const r = this.reachable(), list = this.sideRooms(r.rooms);
      for (let i = 0; i < X.cells.count && list.length; i++) { const a = list[(i * 2 + 1) % list.length]; this.cells.push(Object.assign({ id: i, taken: false }, this.spotIn(r.rooms[a.id]))); }
    }
    /** the open tiles on the edge of the boss's lair: its doorways */
    lairDoors() {
      const w = this.world, a = w.rooms[w.bossRoom], C = w.cols, doors = [];
      for (let y = a.oy; y < a.oy + RH; y++) for (let x = a.ox; x < a.ox + RW; x++) { const edge = x === a.ox || y === a.oy || x === a.ox + RW - 1 || y === a.oy + RH - 1, c = y * C + x; if (edge && w.tile[c] !== WALL && w.tile[c] !== BLOCK) doors.push(c); }
      return doors;
    }
    /** the lair shuts behind the drone once it is well inside (and able to cut the boss): nobody leaves until the boss is down. The doors open again when it dies. */
    stepTrap() {
      const b = this.boss; if (!b || b.dead || this.trapped || !this.saw || this.tutorial) return;
      const q = b.box, r = this.robot, m = T * 1.5;
      if (r.x > q.x0 + m && r.x < q.x1 - m && r.y > q.y0 + m && r.y < q.y1 - m) {
        this.trapped = true; this.trapDoors = this.lairDoors().filter(c => !this.sealed.has(c)); this.trapDoors.forEach(c => this.sealed.add(c)); this.emit('lock', 'trap'); this.emit('sfx', 'clank');
      }
    }
    /** seal the lair's doorways and put what opens them somewhere that can still be reached */
    placeLock() {
      const w = this.world, need = X.levels[w.level].lock; if (!need) return;
      const doors = this.lairDoors();
      doors.forEach(c => this.sealed.add(c));
      const r = this.reachable(), list = this.sideRooms(r.rooms);
      if (!list.length) { this.sealed.clear(); return; }                    // a layout with nowhere to put the key stays open
      this.lock = { doors, relays: need.relays || 0, elite: !!need.elite, open: false };
      for (let i = 0; i < Math.max(0, this.lock.relays - this.carryRelays); i++) this.relays.push(Object.assign({ id: i, on: false }, this.spotIn(r.rooms[list[i % list.length].id])));
      if (this.lock.elite) { const room = list[this.lock.relays % list.length], p = this.spotIn(r.rooms[room.id]), e = this.spawn({ id: this.enemies.length, room: room.id, kind: 'predator', x: p.x, y: p.y }); e.elite = true; this.enemies.push(e); this.elite = e; }
      this.tryOpen();      // relays already started on the floors above may be all it asks for
    }
    /** the first expedition: the entrance room is shut off, with a few pods, the pad, and (once something has been harvested) one weak hunter to stun. Nothing in it can end the run. */
    setupTutorial() {
      const w = this.world, a = w.rooms[0], C = w.cols;
      this.boss = null; this.enemies = []; this.cells = []; this.relays = []; this.elite = null; this.lock = null; this.sealed.clear();
      for (let y = a.oy; y < a.oy + RH; y++) for (let x = a.ox; x < a.ox + RW; x++) { const c = y * C + x, edge = x === a.ox || y === a.oy || x === a.ox + RW - 1 || y === a.oy + RH - 1; if (w.tile[c] === TOXIC) w.tile[c] = FLOOR; if (edge && w.tile[c] !== WALL && w.tile[c] !== BLOCK) this.sealed.add(c); }
      const tiles = this.reachable().rooms[a.id] || [], clear = c => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (w.tile[c + j * C + i] !== FLOOR) return false; return true; };
      const at = c => ({ x: (c % C) * T + T / 2, y: ((c / C) | 0) * T + T / 2 }), spots = tiles.filter(clear).map(at).sort((p, q) => dist(p, w.spawn) - dist(q, w.spawn)), used = [{ x: w.spawn.x, y: w.spawn.y }];
      const take = from => { for (let i = Math.floor(spots.length * from), n = 0; n < spots.length; n++, i = (i + 1) % spots.length) if (used.every(u => dist(u, spots[i]) > 38)) { used.push(spots[i]); return spots[i]; } return spots[spots.length - 1]; };
      const pad = take(0.97);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) w.tile[(Math.floor(pad.y / T) + j) * C + Math.floor(pad.x / T) + i] = PAD;
      w.pad = { x: pad.x, y: pad.y, r: T * 1.5 };
      this.S = Object.assign({}, this.S, { cargo: Math.max(this.S.cargo, 18) });      // the practice drone can carry the whole first evolution: 4 muscle (12 growth) and 3 bone
      this.nodes = [['muscle', 2, 0.3], ['muscle', 2, 0.6], ['bone', 3, 0.45]].map(([kind, amount, from], id) => Object.assign({ id, room: a.id, kind, amount, progress: 0, depleted: false }, take(from)));
      this.hunterAt = take(0.75); this.hunterOut = false; this.amb = null;
      const sp = take(0.52); this.scav = this.spawn({ id: 0, room: a.id, kind: 'scavenger', x: sp.x, y: sp.y }); this.scav.tut = true; this.enemies.push(this.scav);
      this.P = Object.assign({}, this.P, { damage: 4, detect: 400, giveUp: 600, leash: 900 });
    }
    /** the practice run's second lesson: the moment the drone starts to extract, a hunter comes out of the dark. Close enough, time crawls and the game says press SPACE (the pulse pushes it back and stuns it). */
    stepAmbush() {
      const r = this.robot, a = this.amb;
      if (!a) { if (this.extract > 0.1 && this.onPad() && this.cargoUsed() > 0) {
        let p = null; for (let k = 0; k < 40 && !p; k++) { const q = this.freeNear(r.x, r.y, 120); if (q && dist(q, r) > 60) p = q; } p = p || this.hunterAt;
        const h = this.spawn({ id: 1, room: this.world.rooms[0].id, kind: 'predator', x: p.x, y: p.y }); h.state = 'chase'; h.tut = true; this.enemies.push(h); this.amb = { st: 'come', h, p0: this.stat.pulses }; this.hunterOut = true; this.emit('scare', h); this.emit('sfx', 'growl'); }
        return; }
      if (a.st === 'come' && dist(a.h, r) < 52) { a.st = 'slow'; this.slow = true; r.pulseCd = 0; r.battery = Math.max(r.battery, 40); this.emit('sfx', 'alarm'); }
      else if (a.st === 'slow' && this.stat.pulses > a.p0) { a.st = 'done'; this.slow = false; this.emit('sfx', 'ok'); }
    }
    relaysOn() { return this.relays.filter(r => r.on).length; }
    /** every relay started so far on this trip: the floors above plus this one */
    relaysAll() { return this.relaysOn() + this.carryRelays; }
    /** a floor above the lair holds one of the lair's relays (and the lift down stays shut until it runs) */
    placeRelay(fl) { const r = this.reachable(), list = this.sideRooms(r.rooms); if (!list.length) return; this.relays.push(Object.assign({ id: 0, on: false }, this.spotIn(r.rooms[list[fl % list.length].id]))); }
    tryOpen() {
      const k = this.lock; if (!k || k.open || this.relaysAll() < k.relays || (k.elite && !this.code)) return;
      k.open = true; this.sealed.clear(); this.emit('lock', 'open'); this.emit('sfx', 'clank');
    }
    /** a deeper floor sharpens the boss: every number in the floor's `boss` table multiplies the same number of its definition */
    scaledBoss(def) {
      const f = ((X.descent && X.descent.floor) || [])[this.floorNo || 1], m = f && f.boss; if (!m) return def;
      const out = Object.assign({}, def); Object.keys(m).forEach(k => { if (typeof out[k] === 'number') out[k] = Math.round(out[k] * m[k] * 1000) / 1000; }); return out;
    }
    spawnBoss() {
      const w = this.world, a = w.rooms[w.bossRoom], key = X.levels[w.level].boss, def = this.scaledBoss(X.boss[key]), x = (a.ox + RW / 2) * T, y = (a.oy + 3) * T;
      return { key, def, room: a.id, x, y, hx: x, hy: y, state: 'sleep', t: 0, plates: def.plates, dx: 0, dy: 1, run: 0, dead: false, box: { x0: (a.ox + 1) * T, y0: (a.oy + 1) * T, x1: (a.ox + RW - 1) * T, y1: (a.oy + RH - 1) * T } };
    }
    /** the boss body is blocked by rock and by the edge of its lair (it never follows through the door) */
    bossBlocked(x, y, h) { const q = this.boss.box; return x - h < q.x0 || y - h < q.y0 || x + h > q.x1 || y + h > q.y1 || this.solidBox(x, y, h); }
    bossMove(dx, dy) { const b = this.boss, h = b.def.size / 2; let ok = true; if (dx) { if (this.bossBlocked(b.x + dx, b.y, h)) ok = false; else b.x += dx; } if (dy) { if (this.bossBlocked(b.x, b.y + dy, h)) ok = false; else b.y += dy; } return ok; }
    stepBoss() {
      const b = this.boss; if (!b) return; if (b.dead) { b.t++; return; }      // t keeps counting for the crash animation
      if (b.state === 'lastwind' || b.state === 'lastcharge') { this.stepLastCharge(); return; }
      const D = b.def, r = this.robot, q = b.box, here = r.x > q.x0 && r.x < q.x1 && r.y > q.y0 && r.y < q.y1, rage = 1 + (D.plates - b.plates) * D.rage, d = dist(b, r), aim = () => { const l = d || 1; b.dx = (r.x - b.x) / l; b.dy = (r.y - b.y) / l; };
      b.t++; if (b.state !== 'sleep') this.stat.bossFrames = (this.stat.bossFrames || 0) + 1;      // time spent fighting it (boss trials)
      // she lays while she is up and about (eggs + living hatchlings never exceed the cap)
      if (D.eggs && b.state !== 'sleep' && b.state !== 'stunned' && (b.eggT = (b.eggT || 0) + 1) >= D.eggs.every && this.eggs.length + this.enemies.filter(e => e.hatched && !e.dead).length < D.eggs.max) { b.eggT = 0; this.eggs.push({ x: b.x, y: b.y, t: 0 }); this.emit('boss', 'egg'); }
      if (!here && b.state !== 'sleep' && b.state !== 'stunned' && b.state !== 'charge') { b.state = 'sleep'; b.t = 0; }
      if (b.state === 'sleep') { if (here) { b.state = 'stalk'; b.t = 0; this.emit('boss', 'wake'); this.emit('sfx', 'growl'); } else if (Math.hypot(b.hx - b.x, b.hy - b.y) > 2) { const l = Math.hypot(b.hx - b.x, b.hy - b.y); this.bossMove((b.hx - b.x) / l * D.stalkSpeed, (b.hy - b.y) / l * D.stalkSpeed); } return; }
      if (b.state === 'stalk') { aim(); this.bossMove(b.dx * D.stalkSpeed * rage, b.dy * D.stalkSpeed * rage); if (b.t > 70 / rage) { b.state = 'windup'; b.t = 0; this.emit('sfx', 'growl'); } }
      else if (b.state === 'windup') { const wu = D.windup * (b.again ? 0.75 : 1); if (b.t < wu * 0.6 / rage) aim(); if (b.t >= wu / rage) { b.state = 'charge'; b.t = 0; b.run = 0; } }      // the direction locks before it launches: that is the moment to step aside
      else if (b.state === 'charge') {
        const sp = D.chargeSpeed * rage, n = Math.ceil(sp / 2);
        for (let i = 0; i < n; i++) { if (!this.bossMove(b.dx * sp / n, b.dy * sp / n)) { if (b.run >= D.minCharge) { b.state = 'stunned'; this.emit('boss', 'slam'); this.emit('sfx', 'clank'); } else b.state = 'recover'; b.t = 0; break; } b.run += sp / n; }
      } else if (b.state === 'stunned') { if (b.t >= D.stun) { b.state = 'recover'; b.t = 0; } return; }
      else if (b.state === 'recover') { if (b.t >= D.recover) { if (D.double && b.plates <= D.double && !b.again) { b.again = true; b.state = 'windup'; b.t = 0; if (!b.warned) { b.warned = true; this.emit('boss', 'double'); } this.emit('sfx', 'growl'); } else { b.again = false; b.state = 'stalk'; b.t = 0; } } }
      if (b.state !== 'recover' && dist(b, r) < D.size / 2 + this.S.size / 2) this.hurt(b.state === 'charge' ? D.damage : D.touch, b);
    }
    stepEggs() {
      const D = this.boss && this.boss.def.eggs; if (!D) return;
      this.eggs = this.eggs.filter(g => { if (++g.t < D.hatch) return true; const e = this.spawn({ id: this.enemies.length, room: this.boss.room, kind: 'predator', x: g.x, y: g.y }); e.hatched = true; this.enemies.push(e); this.emit('sfx', 'growl'); return false; });
    }
    /** one armour plate cut from the stunned boss; the last one kills it. The haul rides outside the cargo bay (it is lashed to the hull) and is banked on extraction like everything else */
    cutPlate() {
      const b = this.boss, D = b.def, add = o => Object.keys(o).forEach(k => { this.trophy[k] = (this.trophy[k] || 0) + o[k]; });
      b.plates--; add(D.plate); this.emit('sfx', 'loot');
      if (b.plates <= 0) { this.eggs = []; b.state = 'lastwind'; b.t = 0; b.tries = 0; this.emit('boss', 'last'); this.emit('sfx', 'growl'); } else { b.state = 'recover'; b.t = 0; this.emit('boss', 'plate'); }
    }
    /** the last charge: stripped of everything, it throws itself at the drone one more time. Step aside and the wall finishes it. */
    stepLastCharge() {
      const b = this.boss, D = b.def, r = this.robot; b.t++;
      if (b.state === 'lastwind') { if (b.t < LAST.wind * 0.65) { const l = dist(b, r) || 1; b.dx = (r.x - b.x) / l; b.dy = (r.y - b.y) / l; } if (b.t >= LAST.wind) { b.state = 'lastcharge'; b.t = 0; b.run = 0; this.emit('sfx', 'growl'); } return; }
      const sp = D.chargeSpeed * LAST.speed, n = Math.ceil(sp / 2);
      for (let i = 0; i < n; i++) {
        if (dist(b, r) < D.size / 2 + this.S.size / 2) this.hurt(D.damage, b);
        if (!this.bossMove(b.dx * sp / n, b.dy * sp / n)) { if (b.run >= D.minCharge || ++b.tries >= 3) this.finishBoss(); else { b.state = 'lastwind'; b.t = 0; } return; }      // too short a run only staggers it: it lines up again
        b.run += sp / n;
      }
    }
    /** it hits the wall and stays down: the core is the drone's */
    finishBoss() {
      const b = this.boss; if (!b || b.dead) return;
      b.dead = true; b.state = 'dead'; b.t = 0; b.plates = 0; this.eggs = []; this.bossDown = true;
      if (this.trapped) { this.trapDoors.forEach(c => this.sealed.delete(c)); this.trapped = false; this.emit('lock', 'open'); }      // the lair lets the drone out again
      Object.keys(b.def.core).forEach(k => { this.trophy[k] = (this.trophy[k] || 0) + b.def.core[k]; });
      this.emit('boss', 'dead'); this.emit('sfx', 'clank');
      if (X.levels[this.world.level].lock && X.levels[this.world.level].lock.alarm && this.lock) { this.alarm = true; this.emit('lock', 'alarm'); }
    }
    /** FOG OF WAR (Pixel Dungeon style): recursive shadowcasting from the robot over the tile grid. Walls block sight, props do not. vis = in view now, seen = ever seen (remembered). */
    updateVision() {
      const w = this.world, C = w.cols, Rw = w.rows, rad = this.S.vision || X.vision.radius, vis = this.vis, seen = this.seen, tile = w.tile; vis.fill(0);
      const ox = Math.floor(this.robot.x / T), oy = Math.floor(this.robot.y / T); let fresh = 0;
      const mark = (x, y) => { if (x < 0 || y < 0 || x >= C || y >= Rw) return; const i = y * C + x; vis[i] = 1; if (!seen[i]) { seen[i] = 1; fresh++; } };
      const opaque = (x, y) => x < 0 || y < 0 || x >= C || y >= Rw || tile[y * C + x] === WALL || this.sealed.has(y * C + x), r2      /* a shut door blocks sight: the lair stays dark until it opens */ = rad * rad + rad;
      mark(ox, oy);
      const MX = [[1, 0, 0, -1, -1, 0, 0, 1], [0, 1, -1, 0, 0, -1, 1, 0], [0, 1, 1, 0, 0, -1, -1, 0], [1, 0, 0, 1, -1, 0, 0, -1]];
      const scan = (o, row, start, end) => {
        if (start < end) return; let next = start;
        for (let i = row; i <= rad; i++) {
          let blocked = false;
          for (let dx = -i, dy = -i; dx <= 0; dx++) {
            const lS = (dx - 0.5) / (dy + 0.5), rS = (dx + 0.5) / (dy - 0.5); if (start < rS) continue; if (end > lS) break;
            const X_ = ox + dx * MX[0][o] + dy * MX[1][o], Y_ = oy + dx * MX[2][o] + dy * MX[3][o];
            if (dx * dx + dy * dy <= r2) mark(X_, Y_);
            if (blocked) { if (opaque(X_, Y_)) { next = rS; continue; } blocked = false; start = next; }
            else if (opaque(X_, Y_) && i < rad) { blocked = true; scan(o, i + 1, start, lS); next = rS; }
          }
          if (blocked) break;
        }
      };
      for (let o = 0; o < 8; o++) scan(o, 1, 1.0, 0.0);
      if (fresh) this.seenVer = (this.seenVer || 0) + fresh;
    }
    on(n, f) { (this.on_[n] = this.on_[n] || []).push(f); return this; }
    emit(n, a) { (this.on_[n] || []).forEach(f => f(a)); }
    spawn(e) {
      const o = Object.assign({}, e, { hx: e.x, hy: e.y, vx: 0, vy: 0, kx: 0, ky: 0, stun: 0, t: 0, dead: false, cornered: 0, stuck: 0, calm: 0, cd: 0, windup: 0, face: 1 });
      if (e.kind === 'predator') { o.state = 'patrol'; o.wp = [{ x: e.x, y: e.y }]; for (let i = 0; i < 3; i++) { const p = this.freeNear(e.x, e.y, X.predator.territory); if (p) o.wp.push(p); } o.wi = 0; o.pause = 0; } else { o.state = 'wander'; o.goal = null; o.pause = 30 + Math.floor(this.rng() * 60); }
      return o;
    }
    /** a random walkable point within a radius of (x, y) (null if none found); used for patrol points and scavenger wandering */
    freeNear(x, y, rad) { for (let k = 0; k < 12; k++) { const a = this.rng() * 6.283, d = this.rng() * rad, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (!this.solidBox(px, py, 5) && this.tileAt(px, py) !== TOXIC && this.clearLine(x, y, px, py)) return { x: px, y: py }; } return null; }
    /** true when nothing solid lies on the straight segment (patrol points and wander goals must be in plain sight of their anchor, never behind a wall) */
    clearLine(x0, y0, x1, y1) { const l = Math.hypot(x1 - x0, y1 - y0); for (let d = 0; d <= l; d += 4) if (this.solidAt(x0 + (x1 - x0) * d / (l || 1), y0 + (y1 - y0) * d / (l || 1))) return false; return true; }
    // ---- terrain
    tileAt(px, py) { const w = this.world, tx = Math.floor(px / T), ty = Math.floor(py / T); if (tx < 0 || ty < 0 || tx >= w.cols || ty >= w.rows) return WALL; return w.tile[ty * w.cols + tx]; }
    solidAt(px, py) { const c = this.tileAt(px, py); return c === WALL || c === BLOCK || (this.sealed !== undefined && this.sealed.has(Math.floor(px / T) + Math.floor(py / T) * this.world.cols)); }
    solidBox(x, y, h) { return this.solidAt(x - h, y - h) || this.solidAt(x + h - 0.01, y - h) || this.solidAt(x - h, y + h - 0.01) || this.solidAt(x + h - 0.01, y + h - 0.01); }
    /** move a box of half-size h along each axis separately so it slides along walls and never ends inside one. Returns the distance really moved. */
    slide(o, dx, dy, h) {
      const x0 = o.x, y0 = o.y;
      if (dx) { o.x += dx; if (this.solidBox(o.x, o.y, h)) { o.x = dx > 0 ? Math.floor((o.x + h) / T) * T - h - 0.001 : Math.floor((o.x - h) / T + 1) * T + h + 0.001; if (this.solidBox(o.x, o.y, h)) o.x = x0; } }
      if (dy) { o.y += dy; if (this.solidBox(o.x, o.y, h)) { o.y = dy > 0 ? Math.floor((o.y + h) / T) * T - h - 0.001 : Math.floor((o.y - h) / T + 1) * T + h + 0.001; if (this.solidBox(o.x, o.y, h)) o.y = y0; } }
      return Math.hypot(o.x - x0, o.y - y0);
    }
    /** 4-connected tile route between two points (centres of the tiles), or null. Used only when a creature is blocked by an obstacle: the map is small (a few thousand tiles) and the route is refreshed every quarter second at most. */
    route(x0, y0, x1, y1) {
      const w = this.world, cols = w.cols, sx = Math.floor(x0 / T), sy = Math.floor(y0 / T), gx = Math.floor(x1 / T), gy = Math.floor(y1 / T), n = cols * w.rows, prev = new Int32Array(n).fill(-2), q = [sy * cols + sx]; prev[q[0]] = -1;
      const solid = c => { const v = w.tile[c]; return v === WALL || v === BLOCK; };
      for (let h = 0; h < q.length; h++) { const c = q[h], x = c % cols, y = (c / cols) | 0; if (x === gx && y === gy) break; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= w.rows) continue; const k = ny * cols + nx; if (prev[k] !== -2 || solid(k)) continue; prev[k] = c; q.push(k); } }
      const goal = gy * cols + gx; if (prev[goal] === -2) return null; const out = []; for (let c = goal; c !== -1; c = prev[c]) out.unshift({ x: (c % cols) * T + T / 2, y: ((c / cols) | 0) * T + T / 2 }); out.shift(); return out;
    }
    /** walk towards a point: straight when the way is open, along a tile route when an obstacle is in the way. Returns the distance moved. */
    steer(e, tx, ty, sp, h) {
      const dx = tx - e.x, dy = ty - e.y, l = Math.hypot(dx, dy); if (l < 0.01) return 0; const step = Math.min(sp, l);
      let open = true; for (let d = 4; d < l && open; d += 4) if (this.solidBox(e.x + dx / l * d, e.y + dy / l * d, h)) open = false;       // is the straight line free for a body this size?
      if (open) { e.path = null; return this.slide(e, dx / l * step, dy / l * step, h); }
      if (!e.path || --e.pathT <= 0) { e.path = this.route(e.x, e.y, tx, ty); e.pathT = 15; } const p = e.path;
      while (p && p.length && Math.hypot(p[0].x - e.x, p[0].y - e.y) < 2) p.shift(); if (!p || !p.length) return this.slide(e, dx / l * step, dy / l * step, h);
      const px = p[0].x - e.x, py = p[0].y - e.y, pl = Math.hypot(px, py); return this.slide(e, px / pl * Math.min(sp, pl), py / pl * Math.min(sp, pl), h);
    }
    // ---- helpers for the HUD and the tests
    cargoUsed() { return Object.keys(this.cargo).reduce((s, k) => s + this.cargo[k] * X.resources[k].weight, 0); }
    cargoFree() { return this.S.cargo - this.cargoUsed(); }
    /** throw units out of the bay to make room: they stay on the floor under the drone and can be picked up again */
    drop(kind, n) {
      n = Math.min(n, this.cargo[kind] || 0); if (n <= 0) return 0; const r = this.robot;
      let q = this.nodes.find(o => o.dropped && !o.depleted && o.kind === kind && dist(r, o) < 20);
      if (!q) { q = { id: this.nodes.length, room: (this.roomAt(r.x, r.y) || {}).id, kind, amount: 0, progress: 0, depleted: false, dropped: true, x: r.x, y: r.y }; this.nodes.push(q); }
      q.amount += n; this.cargo[kind] -= n; this.stat.harvested -= n; return n;
    }
    roomAt(px, py) { const w = this.world, gx = Math.floor(px / T / RW), gy = Math.floor(py / T / RH); return w.rooms.find(a => a.gx === gx && a.gy === gy) || null; }
    onPad() { const p = this.world.pad, r = this.robot; return Math.abs(r.x - p.x) <= p.r && Math.abs(r.y - p.y) <= p.r; }
    padDistance() { return dist(this.robot, this.world.pad); }
    /** what the robot would harvest right now: the nearest unspent node or harvestable (stunned / cornered) scavenger within reach */
    findTarget() {
      const r = this.robot, reach = this.S.harvestReach; let best = null, bd = 1e9;
      this.nodes.forEach(n => { if (n.depleted) return; const d = dist(r, n), s = n.dropped ? d + 1000 : d; if (d <= reach && s < bd) { bd = s; best = { type: 'node', ref: n }; } });      // what the drone put down itself comes last, or it would be picked straight back up
      this.enemies.forEach(e => { if (e.dead || e.kind !== 'scavenger' || !(e.stun > 0 || e.cornered >= 30)) return; const d = dist(r, e); if (d <= reach && d < bd) { bd = d; best = { type: 'creature', ref: e }; } });
      // TISSUE EXTRACTOR: a stunned hunter gives once. Not the hatchlings (the mother lays for ever), and not the code carrier before its code is taken
      if (this.extractor) this.enemies.forEach(e => { if (e.dead || e.kind !== 'predator' || !(e.stun > 0) || e.milked || e.hatched || (e === this.elite && !this.code)) return; const d = dist(r, e); if (d <= reach && d < bd) { bd = d; best = { type: 'hunter', ref: e }; } });
      const b = this.boss; if (b && !b.dead && b.state === 'stunned') { const d = dist(r, b) - b.def.size / 2; if (d <= reach && d < bd) { bd = d; best = { type: 'boss', ref: b }; } }
      this.eggs.forEach(g => { const d = dist(r, g); if (d <= reach && d < bd) { bd = d; best = { type: 'egg', ref: g }; } });
      this.relays.forEach(n => { if (n.on) return; const d = dist(r, n); if (d <= reach && d < bd) { bd = d; best = { type: 'relay', ref: n }; } });
      this.cells.forEach(n => { if (n.taken) return; const d = dist(r, n); if (d <= reach && d < bd) { bd = d; best = { type: 'cell', ref: n }; } });
      const el = this.elite; if (el && !this.code && !el.dead && el.stun > 0) { const d = dist(r, el); if (d <= reach && d < bd) { bd = d; best = { type: 'code', ref: el }; } }
      return best;
    }
    // ---- one tick
    step(inp) {
      if (this.status !== 'run') return; inp = inp || {}; const S = this.S, r = this.robot; this.frame++;  this.stat.frames++;
      // movement: eight directions, diagonals normalised, accelerate towards the wanted velocity, brake when released
      let ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), ay = (inp.down ? 1 : 0) - (inp.up ? 1 : 0); const al = Math.hypot(ax, ay); if (al) { ax /= al; ay /= al; }
      const wx = ax * S.speed, wy = ay * S.speed, dvx = wx - r.vx, dvy = wy - r.vy, dl = Math.hypot(dvx, dvy), along = al && (r.vx * ax + r.vy * ay) >= 0, rate = al && along ? S.accel : S.decel;
      if (dl > 0) { const k = Math.min(1, rate / dl); r.vx += dvx * k; r.vy += dvy * k; }
      const moved = this.slide(r, r.vx, r.vy, S.size / 2); if (moved < Math.hypot(r.vx, r.vy) * 0.5) { if (Math.abs(r.vx) > 0.01 && this.solidBox(r.x + Math.sign(r.vx) * 0.5, r.y, S.size / 2)) r.vx = 0; if (Math.abs(r.vy) > 0.01 && this.solidBox(r.x, r.y + Math.sign(r.vy) * 0.5, S.size / 2)) r.vy = 0; }
      r.moving = al > 0; this.stat.distance += moved; if (al) r.face = Math.atan2(ay, ax); if (r.hurt > 0) r.hurt--; if (r.pulseCd > 0) r.pulseCd--; if (this.pulseFx > 0) this.pulseFx--;
      const rm = this.roomAt(r.x, r.y); if (rm) this.visited[rm.id] = 1;
      { const vt = Math.floor(r.x / T) + Math.floor(r.y / T) * this.world.cols; if (vt !== this.visTile || this.frame % 10 === 0) { this.visTile = vt; this.updateVision(); } }
      // battery
      const D = X.drain; const bq = this.boss, cold = bq && bq.def.chill && !bq.dead && bq.state !== 'sleep' && r.x > bq.box.x0 && r.x < bq.box.x1 && r.y > bq.box.y0 && r.y < bq.box.y1 ? bq.def.chill : 1;
      if (cold > 1 && !this.chilled) { this.chilled = true; this.emit('boss', 'chill'); }
      r.battery = Math.max(0, r.battery - (D.idle + (r.moving ? D.move : 0) + (this.harvest.p > 0 && inp.harvest ? D.harvest : 0)) * (X.levels[this.world.level].drain || 1) * this.fdrain * cold / 60);
      if (this.decoy && --this.decoy.t <= 0) { this.decoy = null; this.emit('lure', 'end'); }
      if (inp.lure) this.dropLure();
      if (inp.pulse) this.firePulse();
      this.stepHarvest(inp); this.stepExtract(inp);
      if (this.tutorial) { r.battery = Math.max(r.battery, 40); r.hull = Math.max(r.hull, 20); this.stepAmbush(); }
      this.enemies.forEach(e => { if (!e.dead) this.stepEnemy(e); }); this.stepBoss(); this.stepEggs(); this.stepTrap();
      if (this.tileAt(r.x, r.y) === TOXIC) { r.hull = Math.max(0, r.hull - X.hazard.dps / 60); this.hazardT = (this.hazardT || 0) + 1; if (this.hazardT % 40 === 1) this.emit('sfx', 'hit'); }
      if (this.status !== 'run') return;
      if (r.hull <= 0) this.end('failed', 'hull'); else if (r.battery <= 0) this.end('failed', 'battery');
    }
    end(status, reason) { if (this.status !== 'run') return; this.status = status; this.reason = reason; this.emit('end', { status, reason }); }
    abandon() { this.end('failed', 'abandoned'); }
    /** the DECOY: a noisy beacon dropped where the drone stands. Hunters near it go to it and ignore the drone for a few seconds (they still bite what is right next to them). */
    dropLure() {
      const r = this.robot; if (this.decoy || this.lures <= 0) return false; if (r.battery < X.lure.cost) { this.emit('sfx', 'block'); this.emit('weak'); return false; }
      r.battery -= X.lure.cost; this.lures--; this.decoy = { x: r.x, y: r.y, t: X.lure.time }; this.emit('lure', 'drop'); this.emit('sfx', 'clank'); return true;
    }
    firePulse() {
      const S = this.S, r = this.robot; if (r.pulseCd > 0) return false; if (r.battery < S.pulseCost) { this.emit('sfx', 'block'); this.emit('weak'); return false; }
      r.battery -= S.pulseCost; r.pulseCd = S.pulseCooldown; this.pulseFx = 22; this.stat.pulses++; this.emit('sfx', 'clank');
      this.eggs = this.eggs.filter(g => dist(r, g) > S.pulseRadius);
      this.enemies.forEach(e => { if (e.dead) return; const d = dist(r, e); if (d > S.pulseRadius) return; const a = d > 0.01 ? Math.atan2(e.y - r.y, e.x - r.x) : 0; e.kx = Math.cos(a) * S.pulsePush; e.ky = Math.sin(a) * S.pulsePush; e.stun = Math.round(S.pulseStun * (e.kind === 'scavenger' ? X.scavenger.stunMul : 1)); e.windup = 0; e.prev = e.state === 'stunned' ? e.prev : e.state; e.state = 'stunned'; this.stat.stunned++; });
      return true;
    }
    stepHarvest(inp) {
      const S = this.S, h = this.harvest, t = inp.extract && this.onPad() ? null : this.findTarget();      // one key does both: on the pad it extracts
      if (inp.harvest && t) {
        if (!h.target || h.target.ref !== t.ref) { h.target = t; h.p = 0; }
        h.p += t.type === 'boss' ? (this.saw ? S.harvestSpeed / t.ref.def.cutTime : 0) : S.harvestSpeed / ({ relay: X.relayTime, cell: 30, code: 60, egg: 30 }[t.type] || S.harvestTime);
        if (h.p >= 1) { h.p = 0; this.complete(t); }
      } else { h.p = Math.max(0, h.p - 0.03); if (!t) { h.target = null; h.p = 0; } else if (!inp.harvest) h.target = t; }
    }
    /** a finished harvest: units are removed from the source and added to the cargo in one step, so nothing can be taken twice */
    complete(t) {
      if (t.type === 'boss') { this.cutPlate(); return; }
      if (t.type === 'relay') { t.ref.on = true; if (this.chain) this.chain.relays = (this.chain.relays || 0) + 1; this.enemies.forEach(e => { if (!e.dead && e.kind === 'predator' && e.stun <= 0 && dist(e, t.ref) < X.relayNoise) { e.state = 'chase'; e.stuck = 0; e.hx = t.ref.x; e.hy = t.ref.y; e.calm = 0; } }); this.emit('lock', 'relay'); this.emit('sfx', 'growl'); this.tryOpen(); return; }
      if (t.type === 'egg') { this.eggs = this.eggs.filter(g => g !== t.ref); this.robot.battery = Math.min(this.S.battery, this.robot.battery + this.boss.def.eggs.yolk); this.emit('lock', 'egg'); this.emit('sfx', 'loot'); return; }
      if (t.type === 'cell') { t.ref.taken = true; this.robot.battery = Math.min(this.S.battery, this.robot.battery + X.cells.charge); this.emit('lock', 'cell'); this.emit('sfx', 'loot'); return; }
      if (t.type === 'code') { this.code = true; this.emit('lock', 'code'); this.emit('sfx', 'loot'); this.tryOpen(); return; }
      const free = this.cargoFree(); let kind, units;
      if (t.type === 'node') { const n = t.ref; kind = n.kind; units = Math.min(n.amount, Math.floor(free / X.resources[kind].weight)); if (units > 0) { n.amount -= units; if (n.amount <= 0) { n.amount = 0; n.depleted = true; } } }
      else if (t.type === 'hunter') { kind = t.ref.tissue || (t.ref.tissue = this.rng() < 0.5 ? 'muscle' : 'bone'); units = free >= X.resources[kind].weight ? 1 : 0; if (units) t.ref.milked = true; }
      else { const e = t.ref; kind = 'biomass'; units = Math.min(X.scavenger.biomass, Math.floor(free / X.resources.biomass.weight)); if (units > 0) { e.dead = true; e.harvested = true; this.stat.culled = (this.stat.culled || 0) + units; } }
      if (units <= 0) { this.emit('full', { kind, target: t }); this.emit('sfx', 'block'); return; }
      if (t.type === 'node' && t.ref.cache) { this.enemies.forEach(e => { if (!e.dead && e.kind === 'predator' && e.stun <= 0 && dist(e, t.ref) < X.cache.noise) { e.state = 'chase'; e.stuck = 0; e.hx = t.ref.x; e.hy = t.ref.y; e.calm = 0; } }); this.emit('lock', 'cache'); this.emit('sfx', 'growl'); }
      this.cargo[kind] += units; this.stat.harvested += units; this.emit('harvest', { kind, units, from: t.type }); this.emit('sfx', 'loot');
    }
    stepExtract(inp) {
      const S = this.S; if (inp.extract && this.onPad()) { const cap = this.tutorial && this.cargoUsed() > 0 && !(this.amb && this.amb.st === 'done') ? 0.35 : 1; this.extract = Math.min(cap, this.extract + 1 / S.extractTime); if (this.extract >= 1) { this.extract = 1; this.end('success', 'extracted'); } } else this.extract = Math.max(0, this.extract - 0.05);
    }
    hurt(dmg, from) {
      const r = this.robot; if (r.hurt > 0) return false; r.hull = Math.max(0, r.hull - dmg); r.hurt = this.S.hurtGrace; this.stat.hits++;
      const a = Math.atan2(r.y - from.y, r.x - from.x); r.vx += Math.cos(a) * X.predator.push; r.vy += Math.sin(a) * X.predator.push; this.emit('hit', { dmg }); this.emit('sfx', 'hit'); return true;
    }
    // ---- hostile organisms
    stepEnemy(e) {
      const r = this.robot, P = this.P, Sc = e.tut ? Object.assign({}, X.scavenger, { flee: 0.5, fleeRange: 46 }) : X.scavenger, size = (e.kind === 'predator' ? P.size : Sc.size) / 2; e.t++;
      if (e.cd > 0) e.cd--; if (e.calm > 0) e.calm--;
      if (Math.abs(e.kx) + Math.abs(e.ky) > 0.05) { this.slide(e, e.kx, e.ky, size); e.kx *= 0.84; e.ky *= 0.84; }
      if (e.stun > 0) { e.stun--; e.state = 'stunned'; if (e.stun === 0) e.state = e.kind === 'predator' ? (dist(e, r) < P.detect ? 'chase' : 'return') : 'wander'; return; }
      const d = dist(e, r), toward = (tx, ty, sp) => this.steer(e, tx, ty, sp, size);
      if (e.kind === 'scavenger') {
        if (e.state !== 'flee' && d < Sc.fleeRange) { e.state = 'flee'; e.stuck = 0; } else if (e.state === 'flee' && d > Sc.calmRange) { e.state = 'wander'; e.cornered = 0; }
        if (e.state === 'flee') {
          const a = Math.atan2(e.y - r.y, e.x - r.x); let best = 0, bm = -1;
          for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const ox = e.x, oy = e.y, m = this.slide(e, Math.cos(a + off) * Sc.flee, Math.sin(a + off) * Sc.flee, size); if (m > bm + 0.2) { bm = m; best = off; if (off === 0 && m > Sc.flee * 0.8) break; } e.x = ox; e.y = oy; }
          const m = this.slide(e, Math.cos(a + best) * Sc.flee, Math.sin(a + best) * Sc.flee, size); e.cornered = m < Sc.flee * 0.4 && d < Sc.fleeRange ? e.cornered + 1 : Math.max(0, e.cornered - 2);
        } else {
          e.cornered = 0; if (e.pause > 0) e.pause--; else if (!e.goal) { e.goal = this.freeNear(e.hx, e.hy, 60); e.pause = 60; if (!e.goal) e.pause = 120; }
          else if (toward(e.goal.x, e.goal.y, Sc.speed) < 0.05 || dist(e, e.goal) < 3) { e.goal = null; e.pause = 50 + Math.floor(this.rng() * 110); }
        }
        return;
      }
      // territorial predator
      const dc = this.decoy;
      if (dc && e.state !== 'attack' && dist(e, dc) < X.lure.radius) {      // the decoy: go and gnaw at it; the drone is ignored unless it stands right next to the hunter
        e.lured = true; e.state = 'chase'; e.stuck = 0; if (dist(e, dc) > 8) toward(dc.x, dc.y, X.lure.speed);
        if (d < P.attackRange && e.cd === 0) { e.state = 'attack'; e.windup = P.windup; } return;
      }
      if (e.lured) { e.lured = false; e.state = 'return'; e.calm = 40; }
      const loud = this.alarm ? 2.5 : 1;
      if (e.state === 'patrol') {
        if (e.pause > 0) e.pause--; else { const w = e.wp[e.wi]; if (toward(w.x, w.y, P.patrolSpeed) < 0.05 || dist(e, w) < 4) { e.wi = (e.wi + 1) % e.wp.length; e.pause = 40 + Math.floor(this.rng() * 50); } }
        if (d < P.detect * loud && e.calm === 0 && r.hull > 0) { e.state = 'chase'; e.stuck = 0; this.emit('alert', e); }
      } else if (e.state === 'chase') {
        const m = toward(r.x, r.y, P.chaseSpeed); e.stuck = m < P.chaseSpeed * 0.3 ? e.stuck + 1 : 0;
        if (d < P.attackRange && e.cd === 0) { e.state = 'attack'; e.windup = P.windup; }
        else if (d > P.giveUp * loud || (!this.alarm && dist(e, { x: e.hx, y: e.hy }) > P.leash) || e.stuck > 60) { e.state = 'return'; e.calm = P.calm; }
      } else if (e.state === 'attack') {
        if (--e.windup <= 0) { if (dist(e, r) < P.attackRange + 5) this.hurt(e.hatched ? this.boss.def.eggs.bite : P.damage, e); e.cd = P.cooldown; e.state = d > P.giveUp * loud ? 'return' : 'chase'; }
      } else if (e.state === 'return') {
        const m = toward(e.hx, e.hy, P.returnSpeed); e.stuck = m < 0.2 ? e.stuck + 1 : 0; if (dist(e, { x: e.hx, y: e.hy }) < 6 || e.stuck > 90) { e.state = 'patrol'; e.stuck = 0; e.pause = 30; }
      }
    }
  }
  // ---- THE DESCENT: one chain object follows an expedition from floor to floor
  const DS = () => X.descent;
  Expedition.newChain = function (level, seed, tier) { return { id: ((seed >>> 0) + '-' + Date.now().toString(36)), level, seed: seed | 0, floors: DS().floors, floor: 1, tier: tier || 1, secured: {}, xfer: {}, busy: false, done: false }; };
  Expedition.floorSeed = (chain, floor) => floor <= 1 ? chain.seed : (chain.seed + (floor - 1) * 7919) | 0;
  Expedition.canDescend = function (run) { const c = run.chain; return !!(DS().enabled && c && !run.tutorial && run.status === 'success' && !run.bossDown && !run.relays.some(q => !q.on) && !c.done && !c.busy && c.floor < c.floors); };
  Expedition.transferCap = run => DS().transfer[(run.chain && run.chain.tier) || run.tier || 1] || 0;
  const weightOf = sel => Object.keys(sel).reduce((a, k) => a + (sel[k] || 0) * X.resources[k].weight, 0);
  /** what to send up: the materials the next evolution is short of first, then the heaviest-value ones, up to the transfer capacity. `need` = {labMaterial: count still missing} (may be empty) */
  Expedition.autoSelect = function (run, need) {
    const cap = Expedition.transferCap(run), sel = {}; let left = cap; need = need || {};
    const kinds = Object.keys(run.cargo).filter(k => run.cargo[k] > 0 && X.resources[k].lab !== 'scrap').sort((a, b) => (need[X.resources[b].lab] ? 1 : 0) - (need[X.resources[a].lab] ? 1 : 0) || X.resources[b].weight - X.resources[a].weight);
    const pass = onlyNeeded => kinds.forEach(k => { const rs = X.resources[k], want = need[rs.lab] || 0; if (onlyNeeded && !want) return; for (let n = (sel[k] || 0); n < run.cargo[k] && rs.weight <= left && (!onlyNeeded || n < want); n++) { sel[k] = (sel[k] || 0) + 1; left -= rs.weight; } });
    pass(true); pass(false); return sel;
  };
  /** the lift: sends the chosen cargo up (banked into the lab at once, so it can never be lost) and removes it from the robot. Once per floor, never more than the transfer capacity. Returns the rows sent, or null when refused. */
  Expedition.transfer = function (d, run, sel) {
    const c = run.chain; if (!c || c.xfer[c.floor]) return null; sel = sel || {};
    const clean = {}; Object.keys(sel).forEach(k => { const n = Math.min(Math.floor(sel[k] || 0), run.cargo[k] || 0); if (n > 0 && X.resources[k]) clean[k] = n; });
    if (weightOf(clean) > Expedition.transferCap(run)) return null;
    c.xfer[c.floor] = 1; d.inv = d.inv || {}; const rows = [];
    Object.keys(clean).forEach(k => { const n = clean[k], rs = X.resources[k]; run.cargo[k] -= n; c.secured[k] = (c.secured[k] || 0) + n; if (rs.lab === 'scrap') d.scrap = (d.scrap || 0) + n; else d.inv[rs.lab] = (d.inv[rs.lab] || 0) + n; rows.push({ kind: k, n, lab: rs.lab, name: rs.name, col: rs.col }); });
    return rows;
  };
  /** the options for the next floor: the same robot, the same cargo, a little battery back, no hull. Marks the chain busy so the lift cannot fire twice. */
  Expedition.descend = function (run) {
    const c = run.chain; if (!Expedition.canDescend(run)) return null; c.busy = true; c.floor++; const r = run.robot;
    return { seed: Expedition.floorSeed(c, c.floor), floor: c.floor, chain: c, carry: { hull: r.hull, battery: Math.min(run.S.battery, r.battery + run.S.battery * DS().battery), cargo: Object.assign({}, run.cargo), lures: run.lures, stat: Object.assign({}, run.stat) } };
  };
  /** was the drone order filled by this run? Cargo already sent up by the lift counts too, and the run statistics carry across the floors */
  Expedition.judge = function (job, run) {
    const up = (run.chain && run.chain.secured) || {}, have = k => (run.cargo[k] || 0) + (up[k] || 0), items = Object.keys(X.resources).reduce((n, k) => n + have(k), 0), s = run.stat;
    switch (job.kind) {
      case 'cargo': return have(job.type) >= job.n;
      case 'clean': return s.hits === 0 && items >= job.n;
      case 'cull': return (s.culled || 0) >= job.n;
      case 'swift': return items >= job.n && s.frames <= job.secs * 60;
      case 'deep': return (run.floor || 1) >= job.n && items >= job.items;
      case 'boss': return Object.keys(run.trophy).length > 0;
      case 'bosstime': return run.bossDown && run.world.level === job.level && (s.bossFrames || 0) <= job.secs * 60;
      default: return false;
    }
  };
  /** move the contents of a finished run into the persistent lab. Success only, once only. Returns what was banked (the rows the summary shows). */
  Expedition.settle = function (d, run) {
    if (run.settled) return run.result; run.settled = true; const ex = d.expedition = Object.assign({ runs: 0, ok: 0, failed: 0 }, d.expedition || {}); ex.runs++;
    const res = { ok: run.status === 'success', reason: run.reason, rows: [], money: 0, units: 0, time: Math.round(run.frame / 60), hull: Math.round(run.robot.hull), battery: Math.round(run.robot.battery), lost: Object.assign({}, run.cargo), seed: run.seed, floors: run.floor || 1, secured: [] };
    if (run.chain) { run.chain.done = true; Object.keys(run.chain.secured).forEach(k => { const rs = X.resources[k]; res.secured.push({ kind: k, n: run.chain.secured[k], lab: rs.lab, name: rs.name, col: rs.col }); }); }
    if (res.ok) {
      ex.ok++; d.inv = d.inv || {}; d.money = d.money || 0;
      Object.keys(run.cargo).forEach(k => { const n = run.cargo[k]; if (!n) return; const rs = X.resources[k]; res.units += n; res.rows.push({ kind: k, n, lab: rs.lab, name: rs.name, col: rs.col }); if (rs.lab === 'scrap') d.scrap = (d.scrap || 0) + n; else d.inv[rs.lab] = (d.inv[rs.lab] || 0) + n; });
      res.lost = {};
      // the active drone order, judged on what came up
      const job = d.contract && window.BTK.CONTRACTS && window.BTK.CONTRACTS.find(c => c.id === d.contract);
      if (job && Expedition.judge(job, run)) { (d.contractsDone = d.contractsDone || []).push(job.id); (d.claim = d.claim || []).push(job.id); d.contract = null; res.contract = job; }
      // what was cut from the boss, and the once-only reward for clearing the level
      const bank = (k, n) => { if (k === 'money') { res.money += n; d.money += n; } else d.inv[k] = (d.inv[k] || 0) + n; res.units += k === 'money' ? 0 : n; };
      const again = !!(ex.cleared && ex.cleared[run.world.level]); res.trophy = {}; Object.keys(run.trophy).forEach(k => { const n = again ? Math.floor(run.trophy[k] * X.repeatPay) : run.trophy[k]; if (n) res.trophy[k] = n; }); Object.keys(res.trophy).forEach(k => bank(k, res.trophy[k]));
      if (run.bossDown) { ex.slain = ex.slain || {}; ex.slain[run.world.level] = d.wins || 0; }
      if (run.bossDown) { ex.cleared = ex.cleared || {}; const lv = run.world.level; res.bossDown = true; if (!ex.cleared[lv]) { ex.cleared[lv] = 1; res.first = Object.assign({}, X.boss[X.levels[lv].boss].first); Object.keys(res.first).forEach(k => bank(k, res.first[k])); } }
      d.hunts = (d.hunts || 0) + 1; d.extractions = (d.extractions || 0) + 1;     // a completed expedition is the lab's field run (messages, objectives)
    } else ex.failed++;
    run.result = res; return res;
  };
  Expedition.generate = generate; Expedition.ascii = ascii; Expedition.TILE = { FLOOR, WALL, BLOCK, TOXIC, PAD };
  B.Expedition = Expedition;
})();
