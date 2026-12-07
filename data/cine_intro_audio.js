/* Sound for the opening (data/cine_intro.js), synthesised like the rest of the game. Everything plays through two gains of its own,
   so ending or skipping the cinematic silences and stops all of it at once. Cues are fired by the cinematic's own timeline. */
(function () {
  const B = window.BTK, C = B.Cine;
  let live = null;      // { fx, amb, nodes: Set, beds: {} } while the cinematic plays
  const A = () => B.Audio;
  function open() {
    const a = A(); if (live || !a || !a.ctx) return live;
    const fx = a.ctx.createGain(), amb = a.ctx.createGain(); fx.connect(a.bus.sfx); amb.connect(a.bus.amb);
    return (live = { fx, amb, nodes: new Set(), beds: {} });
  }
  const keep = n => { live.nodes.add(n); n.onended = () => live && live.nodes.delete(n); return n; };
  function tone(f0, f1, dur, type, vol, delay, attack) {
    const c = A().ctx, t = c.currentTime + (delay || 0), o = keep(c.createOscillator()), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.006)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(live.fx); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, f, q, delay, type, attack, f1) {
    const c = A().ctx, t = c.currentTime + (delay || 0), s = keep(c.createBufferSource()), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A().noiseBuf; s.loop = true; fl.type = type || 'bandpass'; fl.Q.value = q || 0.8; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(live.fx); s.start(t); s.stop(t + dur + 0.03);
  }
  /** a continuous layer: oscillators [freq, type, gain] and noise [buffer, filter, freq, q, gain, lfoHz, lfoDepth] */
  function bed(name, fade, oscs, noises) {
    const c = A().ctx, t = c.currentTime, g = c.createGain(), parts = [];
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + fade); g.connect(live.amb);
    oscs.forEach(([f, type, v]) => { const o = keep(c.createOscillator()), og = c.createGain(); o.type = type; o.frequency.value = f; og.gain.value = v; o.connect(og); og.connect(g); o.start(); parts.push(o); });
    noises.forEach(([buf, type, f, q, v, hz, depth]) => {
      const s = keep(c.createBufferSource()), fl = c.createBiquadFilter(), og = c.createGain(); s.buffer = A()[buf]; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; og.gain.value = v; s.connect(fl); fl.connect(og); og.connect(g); s.start(); parts.push(s);
      if (hz) { const l = keep(c.createOscillator()), lg = c.createGain(); l.frequency.value = hz; lg.gain.value = depth; l.connect(lg); lg.connect(og.gain); l.start(); parts.push(l); }
    });
    live.beds[name] = { g, parts };
  }
  function drop(name, fade) {
    const b = live.beds[name]; if (!b) return; const t = A().ctx.currentTime; delete live.beds[name];
    b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0.0001, t + fade);
    b.parts.forEach(p => { try { p.stop(t + fade + 0.05); } catch (e) {} });
  }
  const CUES = {
    // the industry: a restrained crowd and the machinery of the arena
    crowdBed: () => bed('crowd', 0.8, [[50, 'sine', 0.025]], [['noiseBuf', 'bandpass', 520, 0.6, 0.05, 0.13, 0.02], ['noiseBuf', 'bandpass', 1500, 0.9, 0.016, 0.27, 0.008], ['rumbleBuf', 'lowpass', 200, 0.5, 0.25]]),
    bell: () => { tone(880, 860, 0.8, 'sine', 0.22); tone(1320, 1300, 0.6, 'sine', 0.11); },
    cheer: () => { noise(1.7, 0.2, 700, 0.7, 0, 'bandpass', 0.45, 1500); noise(1.4, 0.12, 400, 0.7, 0.1, 'bandpass', 0.4, 900); },
    fx_swing: () => noise(0.12, 0.16, 1800, 1.4),
    fx_windup: () => { tone(90, 160, 0.18, 'sawtooth', 0.08); noise(0.16, 0.12, 700, 0.8); },
    fx_spit: () => { noise(0.2, 0.3, 1400, 2.2); tone(380, 140, 0.18, 'sawtooth', 0.09); },
    fx_block: () => { noise(0.08, 0.34, 2600, 3); tone(520, 300, 0.07, 'triangle', 0.17); },
    fx_hit: () => { noise(0.12, 0.45, 900, 0.8); tone(180, 60, 0.12, 'square', 0.17); },
    fx_hitheavy: () => { noise(0.22, 0.6, 500, 0.8); tone(120, 38, 0.25, 'sawtooth', 0.24); },
    fx_ko: () => { tone(220, 40, 0.8, 'sawtooth', 0.22); noise(0.5, 0.4, 400, 0.8); },
    fx_landheavy: () => { noise(0.12, 0.3, 220, 0.8); tone(95, 48, 0.14, 'sine', 0.18); },
    fx_land: () => noise(0.07, 0.2, 300, 0.8),
    // the money running out: a tired room and the mail arriving
    office: () => { drop('crowd', 0.4); bed('lab', 0.8, [[55, 'sine', 0.03], [110.4, 'sine', 0.012]], [['rumbleBuf', 'lowpass', 180, 0.5, 0.22]]); },
    mail: () => { tone(1040, 1040, 0.05, 'square', 0.05); tone(1560, 1560, 0.07, 'square', 0.04, 0.07); },
    // isolation: rock rumble and a thin draught far above
    mine: () => (drop('lab', 0.4), bed('mine', 1.2, [[44, 'sine', 0.035]], [['rumbleBuf', 'lowpass', 130, 0.6, 0.4, 0.06, 0.12], ['noiseBuf', 'bandpass', 420, 2.5, 0.018, 0.11, 0.012]])),
    torch: () => { noise(0.04, 0.5, 3200, 4); tone(1900, 900, 0.035, 'square', 0.08); tone(220, 120, 0.05, 'square', 0.1, 0.01); },
    stones: () => { for (let i = 0; i < 4; i++) noise(0.05, 0.14 - i * 0.025, 1400 + i * 500, 5, i * 0.11 + (i % 2) * 0.04); noise(0.5, 0.03, 600, 1, 0.05); },
    pulse: () => { tone(66, 40, 0.2, 'sine', 0.3); tone(54, 34, 0.26, 'sine', 0.22, 0.19); noise(0.25, 0.04, 260, 2); },
    surge: () => { tone(48, 62, 1.5, 'sine', 0.3, 0, 0.5); tone(96, 92, 1.5, 'triangle', 0.07, 0, 0.6); noise(1.4, 0.07, 180, 3, 0, 'bandpass', 0.7); },
    // curiosity: mains hum and ventilation
    relay: () => { drop('mine', 0.15); noise(0.06, 0.55, 1500, 3); tone(150, 90, 0.08, 'square', 0.18); noise(0.04, 0.3, 2800, 4, 0.12); },
    labBed: () => bed('lab', 0.6, [[60, 'sine', 0.04], [120.3, 'sine', 0.018], [180, 'triangle', 0.005]], [['noiseBuf', 'bandpass', 1300, 0.5, 0.01, 0.2, 0.004], ['rumbleBuf', 'lowpass', 220, 0.5, 0.25]]),
    beep: () => { tone(988, 988, 0.07, 'square', 0.035); },
    // uncertainty: a heavier hum with something grinding under it
    strainBed: () => { drop('lab', 0.5); bed('strain', 1, [[50, 'sawtooth', 0.022], [75.4, 'sine', 0.035], [100.9, 'sine', 0.015]], [['rumbleBuf', 'lowpass', 260, 0.7, 0.4, 3.1, 0.14]]); },
    stress: () => { tone(620, 840, 0.7, 'sawtooth', 0.018, 0, 0.3); tone(633, 861, 0.7, 'sine', 0.045, 0, 0.35); noise(0.35, 0.05, 3600, 9, 0.2); },
    crack: () => { noise(0.05, 0.4, 4600, 2); noise(0.16, 0.18, 2600, 6, 0.02); tone(1600, 500, 0.09, 'triangle', 0.1); },
    alarm: () => { tone(620, 620, 0.22, 'square', 0.055); tone(465, 465, 0.26, 'square', 0.055, 0.26); },
    failure: () => { noise(0.5, 0.75, 2400, 0.4, 0, 'highpass'); noise(0.9, 0.5, 500, 0.5); tone(120, 28, 0.9, 'sine', 0.55); tone(300, 40, 0.7, 'sawtooth', 0.1, 0.08); drop('strain', 0.08); },
    // what is left
    aftermath: () => bed('after', 1.5, [[41, 'sine', 0.028]], [['rumbleBuf', 'lowpass', 110, 0.5, 0.2, 0.05, 0.06]]),
    fizz: () => { noise(0.12, 0.12, 3000, 6); noise(0.08, 0.1, 2200, 6, 0.16); tone(100, 100, 0.25, 'sawtooth', 0.025); },
    hush: () => drop('after', 0.5),
    // consequence: one low chord out of silence
    reveal: () => { tone(55, 55, 2.6, 'sine', 0.22, 0, 0.5); tone(82.4, 82.4, 2.4, 'triangle', 0.06, 0.1, 0.7); tone(130.8, 130.8, 2.2, 'sine', 0.035, 0.2, 0.9); tone(70, 34, 0.8, 'sine', 0.25, 1.15); }
  };
  C.introAudio = {
    cue(n) { const a = A(); if (!a || !a.ctx || a.mute || !open()) return; if (CUES[n]) CUES[n](); },
    /** silence now, then stop every source: nothing of the cinematic survives into the game */
    stop() {
      const l = live; if (!l) return; live = null; const a = A(), t = a.ctx.currentTime;
      [l.fx, l.amb].forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.08); });
      l.nodes.forEach(n => { try { n.stop(t + 0.1); } catch (e) {} });
      setTimeout(() => { l.fx.disconnect(); l.amb.disconnect(); }, 200);
    },
    playing: () => (live ? live.nodes.size : 0)
  };
})();
