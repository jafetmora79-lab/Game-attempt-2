/* Cinematic definitions for src/cine.js. The new-campaign intro: five scenes, about 34 seconds. Only approved art is used (the industrial intro background,
   the arena layers with the crowd, the Leech, the laboratory, the Stage I specimen). No future forms and no unapproved opponents appear. */
(function () {
  const B = window.BTK, R = B.Render, S = 60;
  const sparks = (ctx, t, n, x0, y0, w) => { for (let i = 0; i < n; i++) { const ph = (t * 0.9 + i * 53) % 90; if (ph > 7) continue; const x = x0 + ((i * 97) % w), y = y0 + ph * 1.4 + (i % 3); ctx.fillStyle = ph < 3 ? '#fff0b0' : '#f58a2a'; ctx.fillRect(Math.round(x), Math.round(y), 1, ph < 3 ? 2 : 1); } };
  const dust = (ctx, t, n, a) => { for (let i = 0; i < n; i++) { const x = (i * 83 + t * (0.1 + (i % 4) * 0.05)) % 480, y = (i * 47 - t * (0.08 + (i % 3) * 0.04) + 2700) % 270; ctx.fillStyle = 'rgba(255,200,120,' + (a * (0.5 + 0.5 * Math.sin(t * 0.04 + i))) + ')'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } };
  const dark = (ctx, a) => { ctx.fillStyle = 'rgba(4,3,6,' + a + ')'; ctx.fillRect(-40, -40, 560, 350); };
  const beam = (ctx, t, x, ph) => { const a = 0.05 + 0.035 * Math.sin(t * 0.03 + ph); ctx.fillStyle = 'rgba(255,170,70,' + a + ')'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 270); ctx.lineTo(x + 20, 270); ctx.lineTo(x - 14, 0); ctx.fill(); };
  const report = (ctx, t) => {                                     // diagnostic panel for scene 4
    const x = 300, y = 40, w = 164, h = 98, lines = [['SPECIMEN 007', '#9affc4'], ['Commercial viability:', '#a0b8a8'], ['Rejected.', '#ff6a5a'], ['Biological stability:', '#a0b8a8'], ['Unconfirmed.', '#f5b53a'], ['Disposal status:', '#a0b8a8'], ['Pending.', '#ff6a5a']];
    const a = Math.min(1, Math.max(0, (t - 40) / 20)); if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    let used = 0; lines.forEach(([s, col], i) => { const t0 = 64 + i * 30, n = Math.max(0, Math.min(s.length, Math.floor((t - t0) * 0.8))); if (n) R.text(ctx, s.slice(0, n), x + 8, y + 8 + i * 12 + (i > 0 ? 2 : 0), col, { shadow: false }); });
    if (Math.floor(t / 20) % 2 && t > 270) { ctx.fillStyle = '#ff6a5a'; ctx.fillRect(x + w - 12, y + 6, 4, 4); } ctx.globalAlpha = 1;
  };
  B.Cine.defs.intro = { id: 'intro', scenes: [
    { dur: 7 * S, fadeIn: 40, cam: { cx: [200, 280], cy: 135, z: [1.1, 1.0] },
      layers: [{ kind: 'img', src: 'assets/ui/intro_bg.png', x: 0, y: 0 }, { kind: 'fn', draw: (ctx, t) => { dark(ctx, 0.5); beam(ctx, t, 120, 0); beam(ctx, t, 300, 2); sparks(ctx, t, 7, 90, 70, 300); dust(ctx, t, 40, 0.5); if (t % 211 > 203) dark(ctx, 0.25); } }],
      text: [{ t0: 50, t1: 400, s: 'When machines became predictable, humanity found something new to put in the arena.', y: 216, w: 400, cps: 0.75 }],
      sfx: [{ t: 10, n: 'distant' }, { t: 120, n: 'clank' }, { t: 250, n: 'creak' }, { t: 330, n: 'distant' }] },
    { dur: 7 * S, cam: { cx: [200, 300], cy: 150, z: [1.0, 1.12] },
      layers: [{ kind: 'arena', camX: [60, 180] }, { kind: 'sprite', def: 'leech', anim: 'idle', x: [330, 330], y: 214, dir: -1 }, { kind: 'fn', draw: (ctx, t) => { dark(ctx, 0.28); dust(ctx, t, 36, 0.45); } }],
      text: [{ t0: 20, t1: 205, s: 'Corporations spent fortunes engineering the perfect predator.', y: 216, w: 400 }, { t0: 230, t1: 410, s: 'Biological combat became the world’s most profitable sport.', y: 216, w: 400 }],
      sfx: [{ t: 5, n: 'crowd:murmur' }, { t: 140, n: 'crowd:cheer' }, { t: 300, n: 'crowd:roar' }] },
    { dur: 8 * S, cam: { cx: [330, 150], cy: 135, z: 1.5 },
      layers: [{ kind: 'lab', power: [0.04, 1] }, { kind: 'fn', draw: (ctx, t) => { dust(ctx, t, 30, 0.35); } }],
      text: [{ t0: 30, t1: 230, s: 'You have no sponsors. No investors.', y: 232, w: 400 }, { t0: 260, t1: 450, s: 'Just an abandoned laboratory and one last chance.', y: 232, w: 400 }],
      sfx: [{ t: 40, n: 'buzz' }, { t: 110, n: 'power' }, { t: 190, n: 'power' }, { t: 270, n: 'power' }, { t: 360, n: 'tank' }, { t: 440, n: 'steam' }] },
    { dur: 8 * S, cam: { cx: [260, 222], cy: [130, 120], z: [1.25, 2.1] },
      layers: [{ kind: 'lab', power: 1 }, { kind: 'fn', draw: (ctx, t) => { if (t > 330 && t % 40 < 5) { ctx.fillStyle = 'rgba(160,20,20,0.12)'; ctx.fillRect(100, 20, 300, 230); } } }],
      top: report,
      text: [{ t0: 330, t1: 460, s: 'But you noticed something they didn’t.', y: 234, w: 400, col: '#ffe08a' }],
      sfx: [{ t: 20, n: 'heartbeat' }, { t: 80, n: 'tank' }, { t: 145, n: 'heartbeat' }, { t: 210, n: 'bubbles' }, { t: 270, n: 'heartbeat' }, { t: 335, n: 'heartbeat' }, { t: 400, n: 'heartbeat' }] },
    { dur: 4 * S, fadeIn: 30, fadeOut: 40, cam: { z: 1 }, layers: [],
      top: (ctx, t) => { const a = Math.min(1, t / 40); ctx.globalAlpha = a; R.text(ctx, 'BRED TO KILL', 240, 104, '#f5b53a', { align: 'center', font: 'font_big', outline: true }); ctx.globalAlpha = Math.min(1, Math.max(0, (t - 60) / 40)); R.text(ctx, "CHAMPIONS AREN'T BORN. THEY'RE BRED.", 240, 134, '#c8b088', { align: 'center' }); ctx.globalAlpha = 1; },
      sfx: [{ t: 0, n: 'evoReady' }] }
  ] };
})();
