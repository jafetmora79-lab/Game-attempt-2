/* Drainage Works geometry: the one place that answers "how high is the ground here", "where is the water", "which room is this". The renderer, the Hunt engine hooks,
   the hazards, the graybox and the checker all call these, so what is drawn, what collides and what hurts can never disagree. Pure functions of data/drain_level.js. */
(function () {
  const B = window.BTK, S = B.drainGeo = {};
  /** surface y of the terrain at x (the segment that starts at or before x; vertical faces belong to the right-hand segment) */
  S.seg = (lv, x) => { const t = lv.terrain; if (x <= t[0].x0) return t[0]; for (let i = t.length - 1; i >= 0; i--) if (x >= t[i].x0) return t[i]; return t[0]; };
  S.terrainY = (lv, x) => { const s = S.seg(lv, Math.min(x, lv.width - 0.001)); const k = s.x1 > s.x0 ? Math.max(0, Math.min(1, (x - s.x0) / (s.x1 - s.x0))) : 0; return s.y0 + (s.y1 - s.y0) * k; };
  S.room = (lv, x) => lv.rooms.find(r => x >= r.x0 && x < r.x1) || lv.rooms[lv.rooms.length - 1];
  S.basin = (lv, id) => lv.basins.find(b => b.id === id);
  /** the x range where a basin actually holds water: wherever the ground lies below the surface */
  S.waterSpan = (lv, b) => { let x0 = null, x1 = null; for (let x = b.x0; x <= b.x1; x += 0.5) if (S.terrainY(lv, x) > b.surface + 0.01) { if (x0 === null) x0 = x; x1 = x; } return x0 === null ? null : { x0, x1: Math.min(b.x1, x1 + 0.5) }; };
  /** the basin whose water covers x, or null */
  S.waterAt = (lv, x) => { for (const b of lv.basins) { if (x < b.x0 || x > b.x1 || S.terrainY(lv, x) <= b.surface + 0.01) continue; return b; } return null; };
  /** walking surface of a deck at x (a stair flight is sloped) */
  S.deckY = (p, x) => { if (p.y0 == null) return p.y; const k = Math.max(0, Math.min(1, (x - p.x) / p.w)); return p.y0 + (p.y1 - p.y0) * k; };
  S.deckTop = p => p.y0 == null ? p.y : Math.min(p.y0, p.y1);
  /** the three world-space positions of an outfall, resolved from the level (never from a global ground): outlet (mouth), basin surface (where it lands) and basin bottom.
      emit / ripple are the impact effect anchors and are BY DEFINITION on the surface. vol scales the effects with the pipe size. */
  S.fallGeom = (lv, f) => { const b = S.basin(lv, f.basin), cx = f.x + f.w / 2; return { outlet: { x: cx, y: f.y, w: f.w }, surface: b.surface, bottom: S.terrainY(lv, cx), emit: { x: cx, y: b.surface }, ripple: { x: cx, y: b.surface }, vol: f.w >= 24 ? 1.8 : 1 }; };
  /** y a prop rests on / hangs from; used by the renderer and the checker */
  S.propY = (lv, p, atlas) => {
    const r = atlas[p.s], at = p.at || 'floor'; if (at === 'floor') return Math.round(S.terrainY(lv, p.x + r[2] / 2)) - r[3]; if (at === 'wall') return p.y; if (at === 'ceil') return S.room(lv, p.x).ceil;
    if (at === 'chain') return S.room(lv, p.x).ceil + (p.drop || 40); if (at.indexOf('plinth:') === 0) return lv.foundations.find(f => f.id === at.slice(7)).y - r[3];
    if (at.indexOf('deck:') === 0) { const d = lv.platforms.find(q => q.id === at.slice(5)); return S.deckY(d, p.x + r[2] / 2) - r[3]; } return p.y;
  };
})();
