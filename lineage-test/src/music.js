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
  /* METAL GUITAR: stacked saws (root, fifth, octave, sub) driven through a waveshaper, then a lowpass; pm = palm-muted chug */
  let DIST = null;
  function gtr(c, dst, f, len, vol, t, pm) {
    if (!DIST) { const n = 513; DIST = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; DIST[i] = Math.tanh(x * 7) * 0.8; } }
    const g = c.createGain(), ws = c.createWaveShaper(), lp = c.createBiquadFilter(), mix = c.createGain(), d = pm ? Math.min(len, 0.12) : len; ws.curve = DIST; vol *= 0.55; lp.type = 'lowpass'; lp.frequency.value = pm ? 1500 : 2400; lp.Q.value = 0.9;
    [[f, 'sawtooth', 0.6], [f * 1.4983, 'sawtooth', 0.45], [f * 2.003, 'square', 0.18], [f * 0.5, 'sine', 0.5]].forEach(a => { const o = c.createOscillator(), og = c.createGain(); o.type = a[1]; o.frequency.value = a[0]; og.gain.value = a[2]; o.connect(og); og.connect(mix); o.start(t); o.stop(t + d + 0.06); });
    mix.connect(ws); ws.connect(lp); lp.connect(g); g.connect(dst); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setValueAtTime(vol, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.03);
  }
  /** a dark solo voice: detuned saws with a slow vibrato and a closed filter */
  function sol(c, dst, f, len, vol, t) {
    const o = c.createOscillator(), o2 = c.createOscillator(), lf = c.createOscillator(), lg = c.createGain(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f * 1.003; lf.frequency.value = 5.2; lg.gain.value = f * 0.007; lf.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 2100; const m2 = c.createGain(); m2.gain.value = 0.5; o.connect(lp); o2.connect(m2); m2.connect(lp); lp.connect(g); g.connect(dst);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + len * 0.75); g.gain.exponentialRampToValueAtTime(0.0008, t + len); [o, o2, lf].forEach(x => { x.start(t); x.stop(t + len + 0.05); });
  }
  const DEG = (tr, d, oct) => hz(tr.root + tr.scale[d % 7] + 12 * Math.floor(d / 7) + 12 * (oct || 0));
  const DRUM = {
    kick: (c, d, v, t) => osc(c, d, 135, 42, 0.17, 'sine', v, t), snare: (c, d, v, t) => { nz(c, d, 0.14, v, 1900, t, 'bandpass', 0.7); osc(c, d, 200, 120, 0.09, 'triangle', v * 0.5, t); },
    hat: (c, d, v, t) => nz(c, d, 0.035, v, 7500, t, 'highpass', 1), tom: (c, d, v, t) => osc(c, d, 170, 70, 0.22, 'sine', v, t),
    dkick: (c, d, v, t) => { osc(c, d, 170, 48, 0.12, 'sine', v, t); osc(c, d, 90, 60, 0.07, 'triangle', v * 0.5, t); nz(c, d, 0.02, v * 0.6, 3500, t, 'highpass', 1); },
    crash: (c, d, v, t) => { nz(c, d, 1.1, v, 6200, t, 'highpass', 0.6); nz(c, d, 0.5, v * 0.5, 3000, t, 'bandpass', 0.5); },
    thud: (c, d, v, t) => { osc(c, d, 80, 34, 0.5, 'sine', v, t); nz(c, d, 0.12, v * 0.5, 300, t, 'lowpass', 1); },
    clang: (c, d, v, t) => { osc(c, d, 523, 520, 0.45, 'square', v, t, 0.003, 3000); osc(c, d, 797, 790, 0.35, 'square', v * 0.7, t, 0.003, 3500); nz(c, d, 0.2, v * 0.8, 2600, t, 'bandpass', 2); }
  };
  function play(c, dst, tr, lay, ch, d, t, sd, nextCh) {
    const v = lay.vol || 0.1, up = ch === 'X' ? 1.4 : 1;
    if (DRUM[lay.inst]) return DRUM[lay.inst](c, dst, v * up, t);
    const f = DEG(tr, +ch, lay.oct || 0); let len = sd; for (let i = 1; i < 16; i++) { if (nextCh(i) === '-') len += sd; else break; }
    if (lay.inst === 'gtr') return gtr(c, dst, f, lay.pm ? sd * 0.9 : len, v * up, t, lay.pm);
    if (lay.inst === 'sol') return sol(c, dst, f, len * 0.97, v, t);
    if (lay.inst === 'brass') { osc(c, dst, f, f, len, 'sawtooth', v, t, 0.12, 1500); osc(c, dst, f * 1.006, f * 1.006, len, 'sawtooth', v * 0.7, t, 0.12, 1300); osc(c, dst, f * 2, f * 2, len, 'triangle', v * 0.3, t, 0.2, 1800); return; }
    if (lay.inst === 'chip') return osc(c, dst, f, f, len * 0.85, 'square', v, t, 0.003, 6500);
    if (lay.inst === 'tri') { osc(c, dst, f, f, len * 0.9, 'triangle', v, t, 0.004); osc(c, dst, f, f, len * 0.9, 'square', v * 0.16, t, 0.004, 900); return; }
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
