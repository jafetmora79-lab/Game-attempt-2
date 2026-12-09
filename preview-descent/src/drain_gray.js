/* Drainage Works GRAYBOX: the whole architecture in flat colour, straight from data/drain_level.js, no artwork. It is the first thing that must read as a believable underground
   facility (production order: layout -> graybox -> textures -> approval). Colour code:
     brown   solid terrain / solid mass above ceilings          slate  back wall (background architecture)      green  walkable decks (bridges, gantries, stair flights)
     dark green  supports under decks (behind the walking plane)  blue  water volumes                         yellow  doorway transitions + ladders
     red     steam hazard footprints                              magenta  reserved combat spaces (future)       violet  machinery on the rear plinth, grey: props */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, S = B.drainGeo;
  const C = { bg: '#0d1117', wall: '#222c38', wallLine: '#2f3b4a', mass: '#5c4a30', massTop: '#8a6c40', plat: '#4fc46a', support: '#245a33', water: 'rgba(40,110,220,0.62)', waterTop: '#7fb4ff', door: '#f2c230', ladder: '#e8e060', steam: 'rgba(255,60,50,0.38)', combat: 'rgba(230,60,220,0.20)', combatLine: '#e63cdc', mach: '#7a5ab0', prop: '#7d8791', found: '#8a6d4a', open: '#0b1520', pipe: '#c98a2e' };
  const ATL = () => B.drainAtlas.names;
  /** draw the whole structure in world coordinates between x0 and x1 (the caller has translated the context) */
  R.drainGrayWorld = function (ctx, lv, x0, x1, t, opt) {
    opt = opt || {}; const TOP = -80, BOT = 340, rect = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const clipX = (a, b) => [Math.max(a, x0 - 2), Math.min(b, x1 + 2)];
    // back walls (background architecture) and the solid mass above each ceiling
    lv.rooms.forEach(r => { const [a, b] = clipX(r.x0, r.x1); if (b <= a) return; rect(C.wall, a, r.ceil, b - a, BOT - r.ceil); rect(C.mass, a, TOP, b - a, r.ceil - TOP); rect(C.massTop, a, r.ceil - 2, b - a, 2);
      for (let y = r.ceil + 32; y < BOT; y += 32) rect(C.wallLine, a, y, b - a, 1); });
    (lv.openings || []).forEach(o => { if (o.x1 < x0 || o.x0 > x1) return; ctx.fillStyle = C.open; ctx.beginPath(); const w = o.x1 - o.x0, rx = w / 2, ry = o.arch ? Math.min(rx, 44) : 0; if (o.arch) { ctx.moveTo(o.x0, o.y1); ctx.lineTo(o.x0, o.y0 + ry); ctx.ellipse(o.x0 + rx, o.y0 + ry, rx, ry, 0, Math.PI, 0); ctx.lineTo(o.x1, o.y1); ctx.closePath(); } else ctx.rect(o.x0, o.y0, w, o.y1 - o.y0); ctx.fill(); });
    (lv.pilasters || []).forEach(p => { if (p.x < x0 - 30 || p.x > x1 + 30) return; const r = S.room(lv, p.x); rect(C.wallLine, p.x - 20, r.ceil, 40, BOT - r.ceil); });
    // foundations + machinery (rear plinth, behind the walking plane)
    (lv.foundations || []).forEach(f => { if (f.x1 < x0 || f.x0 > x1) return; rect(C.found, f.x0, f.y, f.x1 - f.x0, 30); rect(C.massTop, f.x0, f.y - 3, f.x1 - f.x0, 3); });
    lv.props.forEach(p => { const r = ATL()[p.s]; if (!r || p.x + r[2] < x0 || p.x > x1) return; const y = S.propY(lv, p, ATL()), at = p.at || 'floor', col = at.indexOf('plinth') === 0 || p.s === 'tanks_twin' || p.s === 'reactor' ? C.mach : C.prop; if (at === 'floor' && !(p.extract) && !opt.props && col === C.prop) return; ctx.globalAlpha = 0.85; rect(col, p.x, y, r[2], r[3]); ctx.globalAlpha = 1; });
    // pipes: thin amber lines so the connections can be read (origin, run, destination)
    lv.pipes.forEach(p => { if (p.t === 'run') { if (p.x1 < x0 || p.x0 > x1) return; rect(C.pipe, p.x0, p.y - 3, p.x1 - p.x0, 6); } else if (p.t === 'drop') { if (p.x < x0 - 10 || p.x > x1 + 10) return; const run = lv.pipes.find(q => q.id === p.run); rect(C.pipe, p.x - 3, run.y, 6, p.y1 - run.y); } });
    // terrain (solid): the profile, then everything below it
    ctx.fillStyle = C.mass; ctx.beginPath(); ctx.moveTo(Math.max(0, x0 - 4), BOT + 10); for (let x = Math.max(0, Math.floor(x0 / 4) * 4 - 4); x <= Math.min(lv.width, x1 + 4); x += 4) ctx.lineTo(x, S.terrainY(lv, x)); ctx.lineTo(Math.min(lv.width, x1 + 4), BOT + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.massTop; ctx.lineWidth = 3; ctx.beginPath(); for (let x = Math.max(0, Math.floor(x0 / 4) * 4 - 4), first = true; x <= Math.min(lv.width, x1 + 4); x += 4) { const y = S.terrainY(lv, x); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); } ctx.stroke();
    // water volumes
    lv.basins.forEach(b => { const w = S.waterSpan(lv, b); if (!w || w.x1 < x0 || w.x0 > x1) return; ctx.fillStyle = C.water; for (let x = Math.max(w.x0, x0 - 2); x < Math.min(w.x1, x1 + 2); x += 2) ctx.fillRect(x, b.surface, 2, S.terrainY(lv, x) - b.surface); rect(C.waterTop, w.x0, b.surface, w.x1 - w.x0, 2); });
    (lv.falls || []).forEach(f => { if (f.x < x0 - 20 || f.x > x1 + 20) return; const b = S.basin(lv, f.basin); ctx.fillStyle = 'rgba(160,210,255,0.55)'; ctx.fillRect(f.x, f.y, f.w, b.surface - f.y); });
    // decks and their supports
    lv.platforms.forEach(p => { if (p.x + p.w < x0 || p.x > x1) return; const piers = p.piers || [];
      if (p.y0 == null) { piers.forEach(px => { const ty = S.terrainY(lv, px); ctx.fillStyle = C.support; ctx.fillRect(px - 9, p.y + 8, 18, Math.max(0, ty - p.y - 8)); }); rect(C.plat, p.x, p.y, p.w, 6); }
      else { ctx.strokeStyle = C.plat; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(p.x, p.y0 + 3); ctx.lineTo(p.x + p.w, p.y1 + 3); ctx.stroke(); } });
    lv.ladders.forEach(l => { if (l.x < x0 - 20 || l.x > x1 + 20) return; rect(C.ladder, l.x - 5, l.y1, 10, l.y0 - l.y1); for (let y = l.y1; y < l.y0; y += 8) rect('#6a6420', l.x - 5, y, 10, 1); });
    // doorways
    lv.doors.forEach(d => { if (d.x < x0 - 60 || d.x > x1 + 60) return; const fy = S.terrainY(lv, d.x); rect(C.door, d.x - 30, fy - 90, 60, 90); rect(C.open, d.x - 24, fy - 84, 48, 84); rect(C.door, d.x - 34, fy - 94, 68, 6); });
    // hazards and combat spaces
    lv.hazards.forEach(h => { if (h.kind !== 'steam' || h.x < x0 - 40 || h.x > x1 + 40) return; rect(C.steam, h.x - 15, h.y - 56, 30, 56); rect('#ff4030', h.x - 20, h.y - 3, 40, 3); });
    (lv.encounters || []).forEach(e => { if (e.x1 < x0 || e.x0 > x1) return; ctx.fillStyle = C.combat; ctx.fillRect(e.x0, e.y - 110, e.x1 - e.x0, 110); ctx.strokeStyle = C.combatLine; ctx.setLineDash([6, 4]); ctx.lineWidth = 1; ctx.strokeRect(e.x0 + 0.5, e.y - 110 + 0.5, e.x1 - e.x0 - 1, 110 - 1); ctx.setLineDash([]); });
    if (opt.labels) { lv.rooms.forEach(r => { R.text(ctx, r.name, r.x0 + 8, 4, '#cfe0f0', { shadow: true }); R.text(ctx, r.mood, r.x0 + 8, 16, '#7f93a8', { shadow: true }); });
      (lv.encounters || []).forEach(e => R.text(ctx, e.id, e.x0 + 4, e.y - 106, '#ff8cf4', { shadow: true })); lv.basins.forEach(b => { const w = S.waterSpan(lv, b); R.text(ctx, b.name + ' basin  surface y' + b.surface, w.x0 + 10, b.surface + 4, '#cfe4ff', { shadow: true }); }); }
  };
  /** the playable graybox: same structure, camera and entities, no artwork (drain.html?gray=1) */
  R.drainGrayScene = function (ctx, h, t, o) {
    o = o || {}; const lv = h.lv, cx = h.cam.ix, cy = h.cam.iy;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, K.W, K.H); ctx.save(); ctx.translate(-cx, -cy);
    R.drainGrayWorld(ctx, lv, cx, cx + K.W, t, { props: true });
    (o.world || []).forEach(fn => fn(ctx)); ctx.restore();
  };
  /** the whole-level cross-section as one canvas (x 0..width, y -80..340), 1:1. Used by the overview export. */
  R.drainGrayOverview = function (lv) {
    const c = document.createElement('canvas'); c.width = lv.width; c.height = 420; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = C.bg; g.fillRect(0, 0, c.width, c.height); g.translate(0, 80);
    R.drainGrayWorld(g, lv, 0, lv.width, 0, { labels: true, props: true }); return c;
  };
})();
