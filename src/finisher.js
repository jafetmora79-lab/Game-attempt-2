/* MATCH FINISHERS. When the player's special or ultimate is the blow that wins the whole MATCH, the K.O. is replaced by a short announcement:
   DOMINANCE (special) or NATURAL SELECTION (ultimate). src/combat.js decides that the blow qualifies (m.finisher); this file only presents it.
   Presentation only: a short freeze, a shake, a darker arena and the words. No damage, frames or results change. */
(function () {
  const B = window.BTK = window.BTK || {};
  const F = B.Finisher = {};
  const W = 480, H = 270, Y = 104;      // Y = the middle of the lettering
  // ticks at 60 Hz. freeze = the match holds still; len = the whole announcement; grow = the scale-in; fade = the fade-out at the end
  const KIND = F.KIND = {
    dominance: { text: 'DOMINANCE', metal: 'gold', len: 90, freeze: 9, grow: 8, from: 1.4, fade: 24, dim: 0.26, shake: 2, sound: 'ramhit', flash: null },
    selection: { text: 'NATURAL SELECTION', metal: 'crimson', len: 120, freeze: 15, grow: 18, from: 1.5, fade: 30, dim: 0.4, shake: 3, sound: 'quake', flash: [120, 8, 20] }
  };
  const clamp = v => Math.max(0, Math.min(1, v));
  /** which announcement this match earned, or null. An ultimate is a move the game opens with its cut-in (src/specialfx.js) */
  F.kind = function (m) {
    const q = m && m.finisher; if (!q) return null;
    const f = m.fighters[q.side];
    return B.SpecialFX && B.SpecialFX.isUltimate(f.def, q.name) ? 'selection' : 'dominance';
  };
  /** the running announcement: {d, t} while it is on screen */
  const live = m => { const q = m && m.finisher; if (!q || q.t < 0) return null; const d = KIND[F.kind(m)]; return q.t < d.len ? { d, t: q.t } : null; };
  /** once per game tick, before the match is stepped. true = hold the match still (the hit freeze) */
  F.tick = function (game) {
    const m = game.match, q = m && m.finisher; if (!q) return false;
    if (q.t < 0) {
      if (B.SpecialFX && B.SpecialFX.volleying(m)) return false;      // a volley ultimate finishes landing first: the announcement belongs to its last hit
      q.t = 0; const d = KIND[F.kind(m)];
      m.hitstop = 0; m.call = null; if (B.sound) B.sound(d.sound);
      return true;
    }
    const d = KIND[F.kind(m)];
    if (q.t < d.len) q.t++;
    return q.t < d.freeze;
  };
  F.shake = function (m) {
    const a = live(m); if (!a || a.t >= 16) return [0, 0];
    const k = Math.ceil(a.d.shake * (1 - a.t / 16)); return [a.t % 2 ? k : -k, a.t % 3 ? -(k >> 1) : k >> 1];
  };
  /** over the arena, under the fighters: both creatures stay lit */
  F.dim = function (ctx, m) {
    const a = live(m); if (!a) return;
    const al = a.d.dim * Math.min(clamp(a.t / 6), clamp((a.d.len - a.t) / a.d.fade));
    if (al > 0) { ctx.fillStyle = 'rgba(12,2,6,' + al.toFixed(2) + ')'; ctx.fillRect(-8, -8, W + 16, H + 16); }
  };
  F.draw = function (ctx, m) {
    const a = live(m); if (!a) return;
    const d = a.d, t = a.t, R = B.Render;
    if (d.flash && t < 12) { ctx.fillStyle = 'rgba(' + d.flash.join(',') + ',' + (0.4 * (1 - t / 12)).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }      // one flash, once
    const k = clamp(t / d.grow), s = d.from + (1 - d.from) * (1 - Math.pow(1 - k, 3));
    ctx.save(); ctx.globalAlpha = Math.min(clamp((t + 2) / 6), clamp((d.len - t) / d.fade)); ctx.translate(W / 2, Y); ctx.scale(s, s);
    const word = B.BloodFont && B.BloodFont.word(d.text, d.metal);      // the blood lettering, the blood starting to run once the words have landed
    if (word) { const x = -Math.round(word.w / 2), y = -Math.round(word.h / 2); ctx.drawImage(word.c, x, y); B.BloodFont.drips(ctx, word, x, y, t, clamp((t - d.grow) / 45)); }
    else R.text(ctx, d.text, 0, -6, '#e8dcc0', { font: 'font_big', align: 'center', outline: true });
    ctx.restore();
  };
})();
