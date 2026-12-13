/* THE BLOOD LETTERING: the owner's painted capitals and digits (assets/ui/blood_red / blood_gold, cut by tools/build_blood_font.py)
   with blood running off their feet. Used by the title logo (src/titleart.js) and the match finishers (src/finisher.js). */
(function () {
  const B = window.BTK = window.BTK || {};
  const F = B.BloodFont = {};
  const IMG = {}, CACHE = {};
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  if (typeof Image !== 'undefined') ['gold', 'crimson', 'title'].forEach(n => { const im = new Image(); im.onload = () => { IMG[n] = im; }; im.src = 'assets/ui/blood_' + n + '.png?v=' + (B.VERSION || 1); });

  /** the word as {c, w, h, shine, words: [[x0, x1]], drips}, or null until the letters have arrived. metal: 'gold', 'crimson', or 'title' (the silver sheet, cut smaller) */
  F.word = function (text, metal) {
    const im = IMG[metal], M = B.bloodMeta && B.bloodMeta[metal === 'title' ? 'title' : 'big']; if (!im || !M) return null;
    const key = text + '|' + metal; if (CACHE[key]) return CACHE[key];
    const list = [], words = []; let x = 0, start = 0, w = 0;
    for (const ch of text) {
      if (ch === ' ') { words.push([start, x + 2]); x += M.space; start = x; continue; }
      const g = M.glyphs[ch]; if (!g) continue;
      list.push([g, x, ch]); w = Math.max(w, x + g[1]); x += g[2];
    }
    words.push([start, w]);
    const c = document.createElement('canvas'); c.width = w; c.height = M.h; const cg = c.getContext('2d');
    for (const [g, at] of list) cg.drawImage(im, g[0], 0, g[1], M.h, at, 0, g[1], M.h);
    const shine = document.createElement('canvas'); shine.width = w; shine.height = M.h; const sg = shine.getContext('2d');
    sg.drawImage(c, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#fff'; sg.fillRect(0, 0, w, M.h);
    // drips hang from the lowest inked pixel of a column, spread along the word
    const drips = [];
    try {
      const px = cg.getImageData(0, 0, w, M.h).data, cols = [];
      for (let cx = 1; cx < w - 3; cx++) {
        for (let y = M.h - 1; y > M.h * 0.6; y--) { const i = (y * w + cx) * 4; if (px[i + 3] && px[i] > 60) { cols.push([cx, y]); break; } }
      }
      // the title keeps its blood where it always was, on the B and the D
      const bloody = metal === 'title' ? list.filter(([, , ch]) => ch === 'B' || ch === 'D') : list;
      const on = x => bloody.some(([g, at]) => x >= at + 2 && x < at + g[1] - 3);
      const want = metal === 'title' ? bloody.length * 2 : Math.max(4, list.length);
      cols.map((p, i) => [rnd(p[0], text.length), p]).sort((p, q) => p[0] - q[0]).forEach(([, p]) => {
        if (!on(p[0]) || drips.length >= want || drips.some(d => Math.abs(d.x - p[0]) < 10)) return;
        const n = drips.length; drips.push({ x: p[0], y: p[1] - 1, len: [2, 3, 3, 4, 6, 9][Math.floor(rnd(p[0], 5) * 6)], loose: rnd(p[0], 9) < 0.45, phase: n * 97 });
      });
    } catch (e) { /* a tainted canvas (file://): letters without drips */ }
    return (CACHE[key] = { c, w, h: M.h, shine, words, drips });
  };
  const blot = (ctx, col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  /** the running blood of a word drawn with its top left at x, y. grow 0..1 = how far it has run; t keeps the drops falling */
  F.drips = function (ctx, W, x, y, t, grow) {
    if (!(grow > 0)) return;
    for (const d of W.drips) {
      const dx = x + d.x, dy = y + d.y, len = Math.max(1, Math.round(d.len * grow));
      blot(ctx, '#100608', dx - 1, dy, 4, len + 1); blot(ctx, '#96121a', dx, dy, 2, len); blot(ctx, '#c42c28', dx, dy, 1, len);
      blot(ctx, '#100608', dx - 2, dy + len - 1, 6, 4); blot(ctx, '#800c14', dx - 1, dy + len, 4, 2); blot(ctx, '#e87864', dx, dy + len, 1, 1);
      if (d.loose && grow >= 1) { const p = (t + d.phase) % 190; if (p < 36) { ctx.globalAlpha *= 1 - p / 36; blot(ctx, '#8c0e16', dx, Math.round(dy + len + 5 + p * p * 0.012), 2, 3); ctx.globalAlpha /= 1 - p / 36; } }
    }
  };
})();
