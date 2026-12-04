/* Step sequencer for data/music.js. One track at a time, scheduled a fraction of a second ahead from Game.audioTick() (60 Hz) with Web Audio timestamps,
   so timing stays tight even when frames are late. Fades between tracks; pause ducks it through the music bus. All instruments are oscillators and filtered noise. */
(function () {
  const B = window.BTK, A = B.Audio, M = B.Music = { cur: null, id: null };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function osc(c, dst, f0, f1, dur, type, vol, t, att, lp) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const a = att || 0.005; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let n = o; if (lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; } n.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + 0.03);
  }
  function nz(c, dst, dur, vol, f, t, type, q) {
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = A.noiseBuf; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 0.8;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(dst); s.start(t); s.stop(t + dur + 0.03);
  }
  const DEG = (tr, d, oct) => hz(tr.root + tr.scale[d % 7] + 12 * Math.floor(d / 7) + 12 * (oct || 0));
  const DRUM = {
    kick: (c, d, v, t) => osc(c, d, 135, 42, 0.17, 'sine', v, t), snare: (c, d, v, t) => { nz(c, d, 0.14, v, 1900, t, 'bandpass', 0.7); osc(c, d, 200, 120, 0.09, 'triangle', v * 0.5, t); },
    hat: (c, d, v, t) => nz(c, d, 0.035, v, 7500, t, 'highpass', 1), tom: (c, d, v, t) => osc(c, d, 170, 70, 0.22, 'sine', v, t),
    clang: (c, d, v, t) => { osc(c, d, 523, 520, 0.45, 'square', v, t, 0.003, 3000); osc(c, d, 797, 790, 0.35, 'square', v * 0.7, t, 0.003, 3500); nz(c, d, 0.2, v * 0.8, 2600, t, 'bandpass', 2); }
  };
  function play(c, dst, tr, lay, ch, d, t, sd, nextCh) {
    const v = lay.vol || 0.1, up = ch === 'X' ? 1.4 : 1;
    if (DRUM[lay.inst]) return DRUM[lay.inst](c, dst, v * up, t);
    const f = DEG(tr, +ch, lay.oct || 0); let len = sd; for (let i = 1; i < 16; i++) { if (nextCh(i) === '-') len += sd; else break; }
    if (lay.inst === 'bass') osc(c, dst, f, f, len * 0.95, 'sawtooth', v, t, 0.006, 520);
    else if (lay.inst === 'lead') { osc(c, dst, f, f, len * 0.95, 'square', v, t, 0.01, 2600); osc(c, dst, f * 1.004, f * 1.004, len * 0.95, 'sawtooth', v * 0.4, t, 0.01, 1800); }
    else if (lay.inst === 'bell') { osc(c, dst, f, f, 1.6, 'sine', v, t, 0.004); osc(c, dst, f * 2.01, f * 2.01, 0.9, 'triangle', v * 0.4, t, 0.004); osc(c, dst, f * 3.2, f * 3.2, 0.4, 'sine', v * 0.15, t, 0.004); }
    else if (lay.inst === 'drone') { osc(c, dst, f, f, len, 'sawtooth', v, t, len * 0.4, 320); osc(c, dst, f * 1.005, f * 1.005, len, 'triangle', v * 0.6, t, len * 0.4, 400); }
  }
  M.play = function (id) {
    if (id === M.id) return; const c = A.ctx; M.id = id; M.stop(1.2); const tr = B.MUSIC[id]; if (!tr || !id) return;
    M.cur = { id, tr, step: 0, bar: 0, next: 0, g: null, started: false, ended: false };
  };
  M.stop = function (fade) {
    const cur = M.cur; if (!cur) return; M.cur = null; if (!cur.g || !A.ctx) return; const t = A.ctx.currentTime; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setTargetAtTime(0, t, (fade || 1) / 3);
    setTimeout(() => { try { cur.g.disconnect(); } catch (e) {} }, (fade || 1) * 1000 + 300);
  };
  M.update = function () {
    const cur = M.cur, c = A.ctx; if (!cur || !c || A.mute || c.state !== 'running' || cur.ended) return;
    if (!cur.g) { cur.g = c.createGain(); cur.g.gain.value = 1; cur.g.connect(A.bus.music); }
    const tr = cur.tr, sd = 60 / tr.bpm / 4, now = c.currentTime, bars = tr.layers[0].pat.length;
    if (!cur.next || cur.next < now - 0.5) cur.next = now + 0.06;
    while (cur.next < now + 0.2) {
      const t = cur.next, s = cur.step, b = cur.bar;
      tr.layers.forEach(lay => { const row = lay.pat[b % lay.pat.length], ch = row[s]; if (ch && ch !== '.' && ch !== '-') play(c, cur.g, tr, lay, ch, 0, t, sd, i => row[s + i] === undefined ? '.' : row[s + i]); });
      if (s === 0 && tr.pad) { const ch = tr.pad[b % tr.pad.length], len = sd * 16; ch.forEach(d => { osc(c, cur.g, DEG(tr, d, 1), DEG(tr, d, 1), len * 1.05, 'triangle', 0.05, t, len * 0.35, 900); osc(c, cur.g, DEG(tr, d, 1) * 1.003, DEG(tr, d, 1) * 1.003, len * 1.05, 'sawtooth', 0.018, t, len * 0.4, 600); }); }
      cur.next += sd; if (++cur.step >= 16) { cur.step = 0; if (++cur.bar >= bars) { if (tr.once) { cur.ended = true; return; } cur.bar = 0; } }
    }
  };
})();
