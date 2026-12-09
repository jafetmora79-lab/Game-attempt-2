/* Cinematic definitions for src/cine.js: the campaign ending. The new-campaign opening is in data/cine_intro.js. */
(function () {
  const B = window.BTK, R = B.Render, S = 60;
  const dust = (ctx, t, n, a) => { for (let i = 0; i < n; i++) { const x = (i * 83 + t * (0.1 + (i % 4) * 0.05)) % 480, y = (i * 47 - t * (0.08 + (i % 3) * 0.04) + 2700) % 270; ctx.fillStyle = 'rgba(255,200,120,' + (a * (0.5 + 0.5 * Math.sin(t * 0.04 + i))) + ')'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } };
  // ---- DEPRECATED / ARCHIVED (definitive narrative revision): this single legacy ending is UNREACHABLE. data/endings.js loads after this file and redefines `B.Cine.defs.ending` as an accessor that returns the current lineage's ending (ending_devourer / _nightmare / _juggernaut), and the true ending has its own id. Its Voss lines ("I was wrong.") contradict the approved story for every lineage but the Devourer, so it must never be played; it is kept only as a record (tools/narrative_revision_test.js checks that it cannot be reached).
  // ---- campaign ending (plays once, after a legitimate victory over the final championship opponent; also previewable from the developer room). One cinematic for all three lineages:
  // only the closing line and the summary change. Everything on the summary is a recorded save value.
  const LIN = { juggernaut: ['JUGGERNAUT', 'It endured everything they built.'], devourer: ['DEVOURER', 'It took what it needed and became more.'], nightmare: ['NIGHTMARE', 'It never stood still long enough to be caught.'] };
  const lin = () => LIN[(B.Save && B.Save.data && B.Save.data.lineage) || 'devourer'] || LIN.devourer;
  const summary = (ctx, t) => {
    const d = (B.Save && B.Save.data) || {}, x = 110, y = 52, w = 260, a = Math.min(1, Math.max(0, (t - 20) / 30)); if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(x, y, w, 150); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 149, w, 1);
    R.text(ctx, 'CAMPAIGN SUMMARY', 240, y + 8, '#9affc4', { align: 'center', shadow: false });
    const rows = [['Lineage', lin()[0]], ['Final evolution', 'Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][d.stage || 1]], ['Championship victories', String(d.wins || 0)], ['Total defeats', String(d.losses || 0)], ['Highest combo', d.bestCombo ? d.bestCombo + ' hits' : '-'], ['Opponents defeated', String((d.beaten || []).length)]];
    rows.forEach(([k, v], i) => { if (t < 40 + i * 16) return; const yy = y + 26 + i * 16; R.text(ctx, k, x + 14, yy, '#a0b8a8', { shadow: false }); R.text(ctx, v, x + w - 14, yy, '#f5e0a0', { align: 'right', shadow: false }); });
    ctx.globalAlpha = 1;
  };
  const closing = (ctx, t) => {
    const a = k => Math.min(1, Math.max(0, (t - k) / 30)); ctx.globalAlpha = a(20); R.text(ctx, 'They engineered their champions.', 240, 96, '#c8b088', { align: 'center' }); ctx.globalAlpha = a(100); R.text(ctx, 'You raised yours.', 240, 112, '#ffe08a', { align: 'center' });
    ctx.globalAlpha = a(190); R.text(ctx, 'BRED TO KILL', 240, 140, '#f5b53a', { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1;
  };
  const dim = ctx => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); };
  B.Cine.defs.ending = { id: 'ending', cinema: true, scenes: [
    { dur: 5 * S, fadeIn: 30, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }],
      top: (ctx, t) => { const a = Math.min(1, t / 40); ctx.globalAlpha = a; R.text(ctx, 'CHAMPIONSHIP COMPLETE', 240, 108, '#ffb040', { font: 'font_big', align: 'center', outline: true }); if (t > 80) { ctx.globalAlpha = Math.min(1, (t - 80) / 30); R.text(ctx, 'SPECIMEN 007 - CHAMPION', 240, 130, '#e8dcc0', { align: 'center' }); } ctx.globalAlpha = 1; },
      sfx: [{ t: 0, n: 'cineDrone' }, { t: 20, n: 'cineHit' }, { t: 80, n: 'evoReady' }] },
    { dur: 6 * S, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }],
      text: [{ t0: 20, t1: 190, s: 'VOSS', y: 110, w: 400, col: '#ff8a6a' }, { t0: 30, t1: 190, s: '"Your specimen has exceeded every projected biological limit."', y: 122, w: 400, cps: 0.8 }, { t0: 230, t1: 340, s: '"I was wrong."', y: 122, w: 400, col: '#ffe08a', cps: 0.5 }],
      sfx: [{ t: 30, n: 'msg' }, { t: 230, n: 'cineRise' }] },
    { dur: 8 * S, cam: { cx: [260, 222], cy: [130, 120], z: [1.25, 1.9] }, layers: [{ kind: 'lab', power: 1 }, { kind: 'fn', draw: (ctx, t) => { dust(ctx, t, 24, 0.3); } }],
      top: (ctx, t) => { if (t > 150) { ctx.globalAlpha = Math.min(1, (t - 150) / 30); R.text(ctx, lin()[1], 240, 218, '#c8b088', { align: 'center', outline: true }); } if (t > 260) { ctx.globalAlpha = Math.min(1, (t - 260) / 30); R.text(ctx, 'MARA: "Not bad for a failed experiment, Doc."', 240, 232, '#ffe08a', { align: 'center', outline: true }); } ctx.globalAlpha = 1; },
      sfx: [{ t: 10, n: 'tank' }, { t: 60, n: 'heartbeat' }, { t: 200, n: 'heartbeat' }, { t: 330, n: 'bubbles' }] },
    { dur: 6 * S, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }], top: summary, sfx: [{ t: 20, n: 'msg' }] },
    { dur: 7 * S, fadeOut: 60, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }], top: closing, sfx: [{ t: 20, n: 'cineRise' }, { t: 190, n: 'cineHit' }, { t: 195, n: 'cineGlitch' }] }
  ] };
})();
