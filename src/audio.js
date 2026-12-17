/* Audio: everything is synthesised with the Web Audio API (no sample files, nothing to license, nothing to download).
   Graph:  voices -> bus (sfx | amb | music) -> master -> compressor -> speakers.   Four volume categories: master, music, ambience, effects.
   The context is created on the first key press / click (browser autoplay rule), suspended while the tab is hidden, and the ambience is ducked while the game is paused.
   Ambience scenes ('menu', 'lab', 'hunt', 'pit', 'cine') are continuous layers (seamless looping noise + oscillators) cross-faded over ~1.5 s, plus randomly timed one-shots
   (drips, creaks, distant creature calls, pressure releases, crowd murmurs) scheduled from A.update() once per game tick. Voice count is capped. */
(function () {
  const B = window.BTK;
  const A = B.Audio = {
    ctx: null, vol: 0.5, mute: false, v: { master: 0.5, music: 0.7, amb: 0.7, sfx: 0.9 }, scene: 'none', want: 'none', ducked: false, voices: 0, maxVoices: 22, nextEv: 0, lastPlay: {},
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
      try {
        const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 6; this.comp.connect(c.destination);
        this.out = c.createGain(); this.out.connect(this.comp);
        this.bus = {}; ['sfx', 'amb', 'music'].forEach(k => { this.bus[k] = c.createGain(); this.bus[k].connect(this.out); });
        this.noiseBuf = this.loopNoise(c, 2); this.rumbleBuf = this.loopNoise(c, 4, 0.06);
        this.hitBus = c.createGain(); this.hitBus.gain.value = 0.6; this.hitBus.connect(this.bus.sfx);      // swings and landed blows sit lower than the other effects
        if (B.Voices) B.Voices.load();
        this.sceneNodes = {}; this.setVol();
        document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume(); });
        this.scene = 'none'; if (this.want && this.want !== 'none') this.setScene(this.want);
      } catch (e) { this.ctx = null; }
    },
    /** noise that loops without a seam: the tail is cross-faded into the head. smooth > 0 low-passes it (rumble) */
    loopNoise(c, sec, smooth) {
      const n = Math.floor(c.sampleRate * sec), f = Math.floor(c.sampleRate * 0.25), raw = new Float32Array(n + f); let y = 0;
      for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; y = smooth ? y + (w - y) * smooth : w; raw[i] = y * (smooth ? 3 : 1); }
      const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = raw[i];
      for (let i = 0; i < f; i++) { const k = i / f; d[i] = raw[i] * k + raw[n + i] * (1 - k); }
      return b;
    },
    setVol(master) {
      if (master !== undefined) { this.v.master = master; this.vol = master; }
      if (!this.ctx) return; const t = this.ctx.currentTime, k = this.mute ? 0 : 1;
      this.out.gain.setTargetAtTime(this.v.master * k, t, 0.05); this.bus.sfx.gain.setTargetAtTime(this.v.sfx, t, 0.05); this.bus.music.gain.setTargetAtTime(this.v.music * (this.ducked ? 0.35 : 1), t, 0.2);
      this.bus.amb.gain.setTargetAtTime(this.v.amb * (this.ducked ? 0.3 : 1), t, 0.25);
    },
    setCat(cat, v) { this.v[cat] = Math.max(0, Math.min(1, v)); if (cat === 'master') this.vol = this.v.master; this.setVol(); },
    duck(on) { if (this.ducked === on) return; this.ducked = on; this.setVol(); },
    // ---- one-shot voices (all cheap: oscillator or noise burst through one gain)
    voice(n) { if (this.voices >= this.maxVoices) return false; this.voices++; n.onended = () => { this.voices--; }; return true; },
    tone(f0, f1, dur, type, vol, delay, bus) {
      if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      if (!this.voice(o)) return; o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.bus[bus || 'sfx']); o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, vol, f, delay, q, bus, type) {
      if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      if (!this.voice(s)) return; s.buffer = this.noiseBuf; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 0.8; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(this.bus[bus || 'sfx']); s.start(t); s.stop(t + dur + 0.02);
    },
    /** noise swell (crowd, steam, whoosh): rises then falls, filter sweeps from f0 to f1 */
    swell(dur, vol, f0, f1, delay, bus, peak) {
      if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      if (!this.voice(s)) return; s.buffer = this.noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 0.7; fl.frequency.setValueAtTime(f0, t); fl.frequency.linearRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * (peak || 0.35)); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.bus[bus || 'sfx']); s.start(t); s.stop(t + dur + 0.05);
    },
    // ---- the pit's own instruments: everything a fight announces is struck skin and iron, low and heavy (no chip beeps)
    drum(vol, delay) { const d = delay || 0; this.tone(115, 44, 0.42, 'sine', vol, d); this.tone(72, 36, 0.5, 'triangle', vol * 0.4, d); this.noise(0.2, vol * 0.85, 240, d, 0.7, 'sfx', 'lowpass'); this.noise(0.03, vol * 0.3, 800, d, 1.2); },
    gong(f, dur, vol, delay) { const d = delay || 0; [[1, 1], [1.48, 0.6], [2.09, 0.38], [2.74, 0.2]].forEach(([m, k]) => this.tone(f * m, f * m * 0.985, dur * (1.1 - 0.18 * m), 'sine', vol * k, d)); this.noise(0.09, vol * 0.7, f * 6, d, 1.5); },
    horn(f, dur, vol, delay) {
      if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(900, t + 0.12); lp.frequency.linearRampToValueAtTime(320, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + dur); lp.connect(g); g.connect(this.bus.sfx);
      [f, f * 1.007, f * 0.5].forEach(x => { const o = c.createOscillator(); if (!this.voice(o)) return; o.type = 'sawtooth'; o.frequency.value = x; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); });
    },
    beat(vol, bus) { this.tone(62, 38, 0.16, 'sine', vol, 0, bus); this.tone(52, 34, 0.2, 'sine', vol * 0.8, 0.18, bus); },     // lub-dub
    // ---- ambience scenes: continuous layers faded in and out together
    makeScene(name) {
      const c = this.ctx, g = c.createGain(), stops = []; g.gain.value = 0; g.connect(this.bus.amb);
      const osc = (f, type, gain) => { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; og.gain.value = gain; o.connect(og); og.connect(g); o.start(); stops.push(o); };
      const nz = (buf, type, f, q, gain, lfo) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), og = c.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; og.gain.value = gain; s.connect(fl); fl.connect(og); og.connect(g); s.start(); stops.push(s);
        if (lfo) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = lfo[0]; lg.gain.value = lfo[1]; l.connect(lg); lg.connect(og.gain); l.start(); stops.push(l); } };
      if (name === 'lab') { osc(55, 'sine', 0.06); osc(110.4, 'sine', 0.025); osc(165.5, 'triangle', 0.008); nz(this.rumbleBuf, 'lowpass', 220, 0.5, 0.5); nz(this.noiseBuf, 'bandpass', 1400, 0.4, 0.012, [0.21, 0.006]); nz(this.noiseBuf, 'bandpass', 700, 1.5, 0.02, [0.9, 0.012]); }   // generator hum, ventilation, bubbling
      else if (name === 'hunt') { osc(48, 'sine', 0.04); nz(this.rumbleBuf, 'lowpass', 160, 0.6, 0.4, [0.07, 0.15]); nz(this.noiseBuf, 'bandpass', 500, 0.5, 0.012, [0.11, 0.008]); }       // distant machinery and vents
      else if (name === 'pit') { osc(50, 'sine', 0.03); nz(this.noiseBuf, 'bandpass', 520, 0.6, 0.03, [0.13, 0.015]); nz(this.noiseBuf, 'bandpass', 1500, 0.9, 0.012, [0.27, 0.008]); nz(this.rumbleBuf, 'lowpass', 200, 0.5, 0.3); }   // crowd murmur + arena machinery
      else if (name === 'corrosion') { osc(50, 'sine', 0.05); osc(100.6, 'sine', 0.018); osc(150, 'triangle', 0.006); nz(this.rumbleBuf, 'lowpass', 190, 0.5, 0.42); nz(this.noiseBuf, 'bandpass', 900, 1.4, 0.016, [0.8, 0.01]); nz(this.noiseBuf, 'bandpass', 2300, 2.5, 0.004, [0.13, 0.003]); }   // industrial chemical plant: hum, fluid bubbling, pipe hiss
      else if (name === 'hollow') { osc(36, 'sine', 0.07); osc(36.5, 'sine', 0.05); osc(72.4, 'triangle', 0.012); nz(this.rumbleBuf, 'lowpass', 130, 0.6, 0.5, [0.04, 0.12]); nz(this.noiseBuf, 'bandpass', 480, 0.5, 0.014, [0.09, 0.008]); }   // deep containment hum, distant crowd
      else if (name === 'menu') { osc(41, 'sawtooth', 0.016); osc(41.4, 'sine', 0.05); osc(82.3, 'sine', 0.012); nz(this.rumbleBuf, 'lowpass', 140, 0.5, 0.35, [0.05, 0.12]); nz(this.noiseBuf, 'bandpass', 2400, 3, 0.004, [0.08, 0.003]); }
      else if (name === 'cine') { osc(38, 'sawtooth', 0.012); osc(38.3, 'sine', 0.05); nz(this.rumbleBuf, 'lowpass', 120, 0.5, 0.35, [0.04, 0.1]); }
      return { g, stops };
    },
    setScene(name) {
      this.want = name; if (!this.ctx || name === this.scene) return; const c = this.ctx, t = c.currentTime;
      const old = this.sceneNodes[this.scene]; if (old) { old.g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { old.stops.forEach(s => { try { s.stop(); } catch (e) {} }); old.g.disconnect(); }, 3500); delete this.sceneNodes[this.scene]; }
      this.scene = name; if (name === 'none') return; const s = this.sceneNodes[name] = this.makeScene(name); s.g.gain.setTargetAtTime(1, t, 0.6); this.nextEv = 0;
    },
    // ---- randomly timed environmental one-shots; called once per game tick (60 Hz)
    update() {
      if (!this.ctx || this.mute || this.scene === 'none' || this.ctx.state !== 'running') return; const now = this.ctx.currentTime;
      if (this.scene === 'menu' || this.scene === 'cine') { if (now >= (this.beatAt || 0)) { this.beat(this.scene === 'menu' ? 0.07 : 0.1, 'amb'); this.beatAt = now + 1.05; } }
      if (now < this.nextEv) return; const R = Math.random, s = this.scene; let gap = 4 + R() * 7;
      if (s === 'lab') { const k = R(); if (k < 0.3) this.play('drip'); else if (k < 0.55) this.play('buzz'); else if (k < 0.8) this.play('steam'); else this.play('bubbles'); gap = 3 + R() * 6; }
      else if (s === 'hunt' && this.sector === 'drain') { const k = R(); if (k < 0.34) this.play('drip'); else if (k < 0.6) this.play('waterLap'); else if (k < 0.8) this.play('pumpThrum'); else if (k < 0.92) this.play('pipeTick'); else this.play('steam'); gap = 2.5 + R() * 5; }
      else if (s === 'hunt') { const k = R(); if (k < 0.25) this.play('creak'); else if (k < 0.5) this.play('drip'); else if (k < 0.75) this.play('distant'); else this.play('clank'); gap = 4 + R() * 8; }
      else if (s === 'pit') { const k = R(); if (k < 0.5) this.swell(1.8 + R(), 0.05, 380, 650, 0, 'amb'); else if (k < 0.8) this.play('clank'); else this.play('steam'); gap = 3 + R() * 6; }
      else if (s === 'corrosion') { const k = R(); if (k < 0.3) this.play('drip'); else if (k < 0.55) this.play('bubbles'); else if (k < 0.8) this.play('pipeTick'); else this.play('buzz'); gap = 3 + R() * 6; }
      else if (s === 'hollow') { const k = R(); if (k < 0.3) this.play('chain'); else if (k < 0.5) this.play('pressure'); else if (k < 0.75) this.swell(2.4 + R() * 1.5, 0.05, 350, 600, 0, 'amb'); else this.play('creak'); gap = 4 + R() * 7; }
      else if (s === 'menu') { if (R() < 0.5) this.play('creak'); else this.play('distant'); gap = 7 + R() * 9; }
      else gap = 20;
      this.nextEv = now + gap;
    },
    crowd(kind) {
      switch (kind) {
        case 'cheer': this.swell(1.4, 0.2, 700, 1500, 0, 'amb', 0.25); this.swell(1.1, 0.12, 400, 900, 0.1, 'amb', 0.3); break;
        case 'roar': this.swell(2.4, 0.3, 500, 1200, 0, 'amb', 0.2); this.swell(2.0, 0.2, 900, 2200, 0.15, 'amb', 0.3); this.tone(110, 90, 1.2, 'sawtooth', 0.02, 0, 'amb'); break;
        case 'gasp': this.swell(0.7, 0.18, 1500, 600, 0, 'amb', 0.15); break;
        case 'groan': this.swell(1.8, 0.16, 400, 220, 0, 'amb', 0.3); break;
        case 'boo': this.swell(2.2, 0.16, 300, 200, 0, 'amb', 0.3); this.tone(140, 100, 1.5, 'sawtooth', 0.015, 0, 'amb'); break;
        case 'murmur': this.swell(3, 0.08, 400, 700, 0, 'amb', 0.5); break;
      }
    },
    play(n, a) {
      if (!this.ctx) return; const now = performance.now(); if (now - (this.lastPlay[n] || 0) < 28 && n !== 'step') return; this.lastPlay[n] = now;     // never stack the same sound within one frame
      if (n.charCodeAt(1) === 47 && n[0] === 'v') { if (B.Voices) B.Voices.play(n); return; }      // 'v/...' = a monster's own sound (src/voices.js)
      if (!this.hitBus || !/^(swing|windup|hit|hitlow|hitheavy|airhit)$/.test(n)) return this.synth(n, a);
      const full = this.bus.sfx; this.bus.sfx = this.hitBus; try { this.synth(n, a); } finally { this.bus.sfx = full; }
    },
    synth(n, a) {
      const R = Math.random;
      switch (n) {
        // ---- combat (unchanged character)
        case 'hit': this.noise(0.12, 0.7, 900); this.tone(180, 60, 0.12, 'square', 0.25); break;
        case 'hitlow': this.noise(0.1, 0.6, 520); this.tone(105, 48, 0.13, 'triangle', 0.22); break;
        case 'hitheavy': this.noise(0.17, 0.7, 580); this.tone(115, 42, 0.19, 'sawtooth', 0.28); break;
        case 'hitheavy': this.noise(0.22, 0.9, 500); this.tone(120, 38, 0.25, 'sawtooth', 0.35); this.tone(260, 90, 0.1, 'square', 0.2); if (R() < 0.7) this.crowd('gasp'); break;
        case 'brace': this.noise(0.1, 0.42, 430); this.tone(80, 45, 0.17, 'triangle', 0.22); break;
        case 'bioCancel': this.tone(100, 170, 0.1, 'triangle', 0.2); this.noise(0.07, 0.16, 520); break;
        case 'precisionCancel': this.tone(130, 230, 0.11, 'triangle', 0.24); this.noise(0.06, 0.18, 800); this.gong(150, 0.3, 0.1); break;
        case 'comboFinish': this.tone(200, 70, 0.2, 'sawtooth', 0.2); break;
        case 'block': this.noise(0.1, 0.85, 430, 0, 0.9, 'sfx', 'lowpass'); this.tone(132, 58, 0.14, 'sine', 0.6); this.noise(0.045, 0.34, 900, 0, 2); this.tone(88, 66, 0.1, 'triangle', 0.22); break;
        case 'swing': this.noise(0.12, 0.25, 1800, 0, 1.4); break;
        case 'batlow': this.tone(880, 880, 0.14, 'square', 0.16); this.tone(590, 590, 0.2, 'square', 0.16, 0.18); this.tone(880, 880, 0.14, 'square', 0.16, 0.46); this.tone(590, 590, 0.2, 'square', 0.16, 0.64); break;
        case 'spit': this.noise(0.2, 0.45, 1400, 0, 2.2); this.tone(380, 140, 0.18, 'sawtooth', 0.14); this.tone(90, 60, 0.2, 'square', 0.1); break;
        case 'sacs': this.noise(0.3, 0.2, 500, 0, 1.2); this.tone(70, 110, 0.35, 'sine', 0.2); break;
        case 'screech': this.tone(520, 180, 0.5, 'sawtooth', 0.16); this.tone(260, 90, 0.55, 'square', 0.1); this.noise(0.4, 0.2, 2400, 0, 2); break;
        case 'windup': this.tone(90, 160, 0.18, 'sawtooth', 0.12); this.noise(0.16, 0.18, 700); break;
        case 'bite': case 'chomp': break;
        case 'cast': this.swell(0.75, 0.3, 180, 2400, 0, 'sfx', 0.85); this.tone(55, 190, 0.75, 'sawtooth', 0.12); this.tone(38, 38, 0.8, 'sine', 0.3); this.noise(0.12, 0.35, 3200, 0.7, 1.4); break;      // src/specialfx.js: the breath drawn in
        case 'crunch': this.tone(150, 34, 0.45, 'sine', 0.5); this.noise(0.09, 0.7, 2600, 0, 1.2); this.noise(0.14, 0.6, 900, 0.1, 1.6); this.noise(0.3, 0.4, 320, 0.12, 0.7); this.tone(90, 40, 0.3, 'square', 0.12, 0.1); break;      // jaws shutting
        case 'ultcast': this.tone(34, 30, 1.9, 'sine', 0.5); this.noise(0.1, 0.5, 220, 0, 0.8); this.tone(660, 1320, 0.25, 'triangle', 0.1, 0.14); this.swell(0.9, 0.18, 90, 700, 0.1, 'sfx', 0.9); break;      // the final form: the lights go out
        case 'shellclack': this.noise(0.035, 0.7, 1900, 0, 3); this.tone(240, 110, 0.07, 'square', 0.14); this.noise(0.05, 0.45, 800, 0.03, 2); break;
        case 'bonecrash': this.tone(130, 30, 0.55, 'sine', 0.55); this.noise(0.06, 0.8, 2200, 0, 2); this.noise(0.12, 0.7, 1100, 0.05, 2); this.noise(0.4, 0.5, 300, 0.08, 0.7); this.tone(200, 60, 0.18, 'square', 0.14); break;
        case 'quake': this.tone(75, 22, 0.9, 'sine', 0.65); this.noise(0.8, 0.8, 260, 0, 0.6); this.noise(0.1, 0.55, 1500, 0, 1.5); this.noise(0.25, 0.4, 700, 0.18, 1.2); break;
        case 'ramhit': this.tone(110, 38, 0.22, 'sine', 0.55); this.noise(0.05, 0.7, 1600, 0, 2.2); this.noise(0.12, 0.4, 420, 0.02, 1); break;
        case 'kohold': this.duck(true); clearTimeout(this.kd); this.kd = setTimeout(() => this.duck(false), 1100); break;
        case 'pursuit': this.noise(0.09, 0.5, 3800, 0, 2.4); this.tone(1100, 1700, 0.07, 'sawtooth', 0.1); this.tone(1700, 2300, 0.06, 'square', 0.07, 0.06); break;
        case 'rush': this.noise(0.22, 0.55, 2600, 0, 1.4); this.tone(900, 240, 0.2, 'sawtooth', 0.07); break;
        case 'vanish': this.noise(0.45, 0.4, 900, 0, 0.8); this.tone(520, 70, 0.42, 'sine', 0.22); break;
        case 'bladex': this.noise(0.07, 0.75, 4800, 0, 2.4); this.noise(0.09, 0.7, 3200, 0.07, 2.2); this.tone(1800, 500, 0.12, 'sawtooth', 0.08); this.tone(130, 45, 0.3, 'sine', 0.4, 0.07); break;
        case 'cutin': this.noise(0.22, 0.65, 3400, 0, 1.1); this.tone(1500, 220, 0.3, 'sawtooth', 0.09); this.tone(60, 45, 0.7, 'sine', 0.45); break;
        case 'ultboom': this.tone(120, 24, 1.1, 'sine', 0.6); this.noise(0.7, 0.8, 700, 0, 0.6); this.noise(0.12, 0.7, 3000, 0, 1.4); this.tone(70, 30, 0.8, 'square', 0.14, 0.04); break;
        case 'lashcrack': this.noise(0.05, 0.8, 4200, 0, 2); this.noise(0.18, 0.5, 1800, 0.04, 1); this.tone(220, 50, 0.3, 'square', 0.16); this.tone(120, 36, 0.4, 'sine', 0.45, 0.07); this.noise(0.05, 0.55, 3600, 0.16, 2); break;
        case 'jump': this.swell(0.18, 0.2, 220, 560, 0, 'sfx', 0.4); this.tone(80, 120, 0.1, 'sine', 0.18); break;
        case 'land': this.noise(0.07, 0.3, 300); break;
        case 'landheavy': this.noise(0.12, 0.45, 220); this.tone(95, 48, 0.14, 'sine', 0.25); break;
        case 'airswing': this.swell(0.15, 0.24, 420, 950, 0, 'sfx', 0.45); break;
        case 'airhit': this.noise(0.12, 0.7, 800); this.tone(180, 55, 0.15, 'sine', 0.5); break;
        case 'guardbreak': this.noise(0.35, 0.9, 620, 0, 0.7, 'sfx', 'lowpass'); this.tone(160, 32, 0.55, 'sine', 0.65); this.noise(0.05, 0.5, 1500, 0, 2); this.noise(0.04, 0.35, 1100, 0.07, 2); this.horn(55, 0.5, 0.14); break;
        case 'ko': this.tone(130, 26, 1.3, 'sine', 0.8); this.noise(0.55, 0.9, 340, 0, 0.6, 'sfx', 'lowpass'); this.noise(0.06, 0.5, 1200, 0, 2); this.noise(0.05, 0.3, 850, 0.06, 2); this.drum(0.7, 0.42); this.gong(65, 2.6, 0.3, 0.05); this.horn(49, 1.6, 0.16, 0.12); this.crowd('roar'); break;
        case 'beep': this.drum(0.75); break;
        case 'go': this.drum(0.9); this.drum(0.7, 0.09); this.horn(73, 1.1, 0.2, 0.08); this.horn(110, 1.0, 0.1, 0.08); this.gong(98, 1.4, 0.16, 0.08); this.crowd('cheer'); break;
        case 'bell': this.gong(104, 1.8, 0.34); this.tone(52, 50, 1.2, 'sine', 0.18); break;
        case 'ui': this.tone(520, 620, 0.05, 'square', 0.12); break;
        case 'chain': for (let i = 0; i < 4; i++) { const d = i * (0.05 + R() * 0.06); this.tone(1700 + R() * 900, 900, 0.05, 'triangle', 0.035, d, 'amb'); this.noise(0.03, 0.05, 3400, d, 4, 'amb'); } break;
        case 'pressure': this.swell(1.1, 0.05, 900, 400, 0, 'amb', 0.15); this.tone(70, 55, 0.5, 'sine', 0.04, 0, 'amb'); break;
        case 'spasm': this.tone(90, 55, 0.18, 'sine', 0.07, 0, 'amb'); this.swell(0.7, 0.035, 500, 200, 0.05, 'amb', 0.3); break;
        case 'step': this.noise(0.04, 0.12, 380, 0, 1.2); break;
        case 'door': this.noise(0.35, 0.35, 260, 0, 0.7); this.tone(70, 45, 0.4, 'sawtooth', 0.18); this.noise(0.08, 0.3, 2200, 0.32, 3); break;
        case 'vent': this.noise(0.25, 0.3, 700, 0, 2); this.tone(120, 100, 0.2, 'square', 0.08); break;
        case 'crack': this.noise(0.12, 0.5, 4200, 0, 3); this.tone(900, 300, 0.1, 'triangle', 0.12); break;
        case 'nest': this.tone(70, 40, 0.5, 'sawtooth', 0.16); this.noise(0.4, 0.25, 400, 0, 0.7); break;
        case 'smash': this.noise(0.22, 0.6, 1100); this.tone(150, 70, 0.12, 'square', 0.2); break;
        // ---- biological materials: a wet organic thunk under a short glassy two-note (recognisable, not a coin)
        case 'loot': this.noise(0.07, 0.35, 420, 0, 1.2); this.tone(300, 150, 0.09, 'sine', 0.22); this.tone(740, 740, 0.08, 'triangle', 0.1, 0.05); this.tone(1110, 1110, 0.12, 'triangle', 0.08, 0.1); break;
        case 'neural': this.noise(0.06, 0.3, 500, 0, 1.2); this.tone(900, 1300, 0.07, 'triangle', 0.14); this.tone(1300, 1800, 0.09, 'triangle', 0.1, 0.07); break;
        case 'rare': this.noise(0.08, 0.35, 500, 0, 1.2); this.tone(700, 1000, 0.08, 'triangle', 0.14); this.tone(1000, 1400, 0.1, 'triangle', 0.12, 0.08); this.tone(1400, 2100, 0.3, 'sine', 0.12, 0.16); this.tone(2100, 2100, 0.4, 'sine', 0.04, 0.2); break;
        case 'ok': this.tone(420, 840, 0.1, 'square', 0.18); break;
        case 'extract': this.noise(0.4, 0.3, 240, 0, 0.7); this.tone(70, 45, 0.45, 'sawtooth', 0.16); this.tone(220, 220, 0.5, 'triangle', 0.1, 0.35); this.tone(330, 330, 0.5, 'triangle', 0.09, 0.45); this.tone(440, 440, 0.8, 'triangle', 0.09, 0.55); this.swell(0.9, 0.08, 300, 900, 0.3); break;
        case 'feed': this.swell(0.7, 0.2, 300, 700, 0, 'sfx', 0.4); this.tone(120, 90, 0.3, 'sine', 0.2); this.tone(180, 140, 0.2, 'sine', 0.12, 0.2); for (let i = 0; i < 4; i++) this.tone(500 + R() * 400, 300, 0.05, 'sine', 0.06, 0.1 + i * 0.1); break;
        case 'grow': this.tone(220, 330, 0.3, 'sine', 0.14); this.tone(330, 495, 0.4, 'sine', 0.12, 0.15); for (let i = 0; i < 5; i++) this.tone(600 + R() * 600, 400, 0.04, 'sine', 0.05, 0.05 + i * 0.07); break;
        case 'adapt': this.tone(330, 330, 0.18, 'triangle', 0.16); this.tone(494, 494, 0.18, 'triangle', 0.14, 0.14); this.tone(660, 660, 0.5, 'triangle', 0.14, 0.28); this.noise(0.3, 0.1, 3000, 0.28, 2); break;
        case 'buy': this.tone(250, 200, 0.06, 'square', 0.14); this.noise(0.05, 0.2, 3500, 0, 3); this.tone(500, 500, 0.08, 'triangle', 0.1, 0.07); break;
        case 'upgrade': for (let i = 0; i < 4; i++) { this.noise(0.04, 0.3, 1800, i * 0.09, 3); this.tone(120 + i * 30, 100 + i * 30, 0.07, 'square', 0.12, i * 0.09); } this.tone(220, 440, 0.6, 'sawtooth', 0.07, 0.35); this.tone(440, 440, 0.7, 'triangle', 0.1, 0.5); break;
        case 'evoReady': this.beat(0.28); setTimeout(() => this.beat(0.28), 700); this.tone(880, 880, 0.12, 'square', 0.08, 0.5); this.tone(880, 880, 0.12, 'square', 0.08, 0.7); break;
        case 'alarm': for (let i = 0; i < 3; i++) { this.tone(740, 740, 0.16, 'square', 0.12, i * 0.3); this.tone(560, 560, 0.14, 'square', 0.12, i * 0.3 + 0.16); } break;
        case 'cineDrone': this.swell(7, 0.18, 60, 140, 0, 'sfx', 0.5); this.tone(46, 52, 7, 'sine', 0.12); this.tone(92, 88, 7, 'sine', 0.05); break;
        case 'cineHit': this.tone(100, 26, 1.6, 'sine', 0.65); this.noise(0.5, 0.7, 700, 0, 0.6); this.swell(2.2, 0.2, 2500, 200, 0.03, 'sfx', 0.05); break;
        case 'cineRise': this.swell(3.2, 0.3, 120, 2600, 0, 'sfx', 0.95); this.tone(60, 480, 3.2, 'sawtooth', 0.07); break;
        case 'cineFlash': this.noise(0.03, 0.4, 3800, 0, 4); this.tone(2400, 1200, 0.04, 'square', 0.05); break;
        case 'cineGlitch': this.noise(0.09, 0.4, 1500 + R() * 3000, 0, 2); this.tone(200 + R() * 800, 90, 0.09, 'square', 0.09); break;
        case 'cineThunder': this.swell(2.6, 0.4, 700, 90, 0, 'sfx', 0.08); this.tone(70, 30, 1.8, 'sine', 0.3, 0.1); break;
        case 'cineType': this.tone(1400 + R() * 400, 1400, 0.018, 'square', 0.035); break;
        case 'evoCharge': this.swell(1.9, 0.3, 80, 1100, 0, 'sfx', 0.97); this.tone(55, 330, 1.9, 'sawtooth', 0.09); this.tone(110, 660, 1.9, 'triangle', 0.05); this.beat(0.35); break;
        case 'evoCrackle': this.noise(0.05 + R() * 0.05, 0.3 + R() * 0.2, 2200 + R() * 3500, 0, 3); this.tone(1800 + R() * 1500, 300, 0.05, 'square', 0.05); break;
        case 'evoBurst': this.noise(0.6, 0.8, 1400, 0, 0.6); this.tone(130, 32, 1.0, 'sine', 0.55); this.tone(45, 45, 4.4, 'sine', 0.22, 0.1); this.swell(4.4, 0.22, 180, 1500, 0, 'sfx', 0.7); this.tone(220, 440, 4.2, 'sawtooth', 0.04, 0.1); break;
        case 'evoCrunch': { const k = a || 0; this.noise(0.1, 0.5, 280 + R() * 500, 0, 1.4); this.tone(150, 55, 0.12, 'square', 0.13); this.tone(180 + k * 500, 90 + k * 300, 0.18, 'triangle', 0.08, 0.02); break; }
        case 'evoClimax': this.tone(95, 24, 1.8, 'sine', 0.7); this.noise(0.8, 0.9, 500, 0, 0.5); this.swell(1.4, 0.35, 4200, 250, 0, 'sfx', 0.08); this.tone(220, 52, 0.9, 'square', 0.1, 0.04); break;
        case 'evoReveal': [233, 220, 156, 147, 110].forEach((f, i) => { this.tone(f, f, 0.2, 'square', 0.085, i * 0.13); }); this.tone(55, 55, 3.2, 'square', 0.07, 0.65); this.tone(58.3, 58.3, 3.2, 'square', 0.055, 0.65); this.tone(82, 36, 2.6, 'sine', 0.4); this.noise(0.5, 0.5, 220, 0, 0.7); break;
        case 'evoSparkle': this.tone(150 + R() * 130, 55, 0.13, 'square', 0.028); break;
        case 'evoStart': this.beat(0.35); this.swell(2.4, 0.3, 90, 600, 0, 'sfx', 0.9); this.tone(60, 160, 2.2, 'sawtooth', 0.12); break;
        case 'evolve': this.noise(0.5, 0.8, 600, 0, 0.5); this.tone(50, 30, 1.4, 'sine', 0.5); this.tone(110, 110, 2.4, 'sawtooth', 0.08, 0.1); this.tone(165, 165, 2.4, 'triangle', 0.1, 0.1); this.tone(220, 220, 2.6, 'triangle', 0.11, 0.1); this.tone(330, 330, 2.8, 'sine', 0.1, 0.35); this.tone(495, 495, 3, 'sine', 0.08, 0.6); this.swell(1.6, 0.25, 4000, 600, 0.05, 'sfx', 0.15); break;
        case 'combo2': this.tone(140, 70, 0.1, 'sine', 0.26); this.noise(0.05, 0.2, 500, 0, 1, 'sfx', 'lowpass'); break;
        case 'combo3': this.tone(150, 62, 0.14, 'sine', 0.34); this.noise(0.07, 0.3, 450, 0, 1, 'sfx', 'lowpass'); break;
        case 'combo4': this.drum(0.55); this.gong(87, 0.6, 0.14); break;
        case 'counter': this.noise(0.08, 0.7, 520, 0, 0.9, 'sfx', 'lowpass'); this.tone(150, 60, 0.18, 'sine', 0.55); this.gong(165, 0.55, 0.2); this.noise(0.04, 0.35, 1300, 0, 2.5); break;
        case 'ready': this.tone(62, 93, 0.3, 'sine', 0.3); this.tone(93, 124, 0.3, 'triangle', 0.1); this.swell(0.45, 0.1, 180, 520, 0, 'sfx', 0.7); break;
        case 'record': this.tone(520, 520, 0.1, 'triangle', 0.14); this.tone(660, 660, 0.1, 'triangle', 0.14, 0.1); this.tone(880, 880, 0.3, 'triangle', 0.14, 0.2); break;
        case 'msg': this.tone(1040, 1040, 0.05, 'square', 0.1); this.tone(1560, 1560, 0.07, 'square', 0.08, 0.07); break;
        case 'invite': for (let i = 0; i < 3; i++) this.tone(900 + i * 220, 900 + i * 220, 0.1, 'square', 0.1, i * 0.12); this.tone(1320, 1320, 0.5, 'triangle', 0.1, 0.4); break;
        case 'victory': this.tone(82, 38, 0.9, 'sine', 0.3); [110, 131, 165, 220].forEach((f, i) => { this.tone(f, f, 0.9, 'sawtooth', 0.07, 0.05 + i * 0.12); }); this.noise(0.8, 0.12, 5000, 0.05, 0.6, 'sfx', 'highpass'); this.crowd('roar'); break;
        case 'defeat': this.tone(330, 110, 1.2, 'sawtooth', 0.18); this.tone(247, 82, 1.4, 'sawtooth', 0.14, 0.2); this.crowd('groan'); break;
        case 'power': this.tone(40, 90, 1.2, 'sawtooth', 0.12); this.swell(1.4, 0.12, 200, 1200, 0, 'sfx', 0.8); this.noise(0.08, 0.3, 3000, 0.9, 3); break;
        case 'click': this.noise(0.03, 0.3, 3000, 0, 4); break;
        case 'tank': this.swell(0.9, 0.1, 600, 1400, 0, 'sfx', 0.4); for (let i = 0; i < 5; i++) this.tone(500 + R() * 500, 300, 0.04, 'sine', 0.05, i * 0.08); break;
        case 'heartbeat': this.beat(0.3); break;
        // ---- ambience one-shots (ambience bus)
        case 'drip': this.tone(1800 + R() * 600, 700, 0.07, 'sine', 0.05, 0, 'amb'); this.tone(900, 500, 0.05, 'sine', 0.025, 0.09, 'amb'); break;
        case 'buzz': this.tone(100, 100, 0.35, 'sawtooth', 0.03, 0, 'amb'); this.noise(0.3, 0.05, 2600, 0, 4, 'amb'); break;
        case 'steam': this.swell(1.1, 0.07, 3200, 2200, 0, 'amb', 0.15); break;
        // ---- drainage works (quiet, wet, mechanical)
        case 'waterLap': this.swell(1.6, 0.05, 500, 260, 0, 'amb', 0.4); this.tone(90 + R() * 30, 70, 0.5, 'sine', 0.03, 0.1); break;
        case 'pumpThrum': this.tone(48, 46, 2.4, 'sine', 0.06); this.tone(96, 92, 2.4, 'triangle', 0.025); this.swell(2.4, 0.03, 180, 120, 0, 'amb', 0.5); break;
        case 'pipeTick': this.tone(260 + R() * 80, 210, 0.07, 'square', 0.025); this.tone(130, 110, 0.18, 'sine', 0.03, 0.05); break;
        case 'splash': this.noise(0.22, 0.28, 900, 0, 0.5); this.tone(220, 90, 0.16, 'sine', 0.1); this.swell(0.4, 0.1, 1800, 500, 0, 'sfx', 0.2); break;
        case 'toxTick': this.tone(520, 330, 0.07, 'sine', 0.05); this.noise(0.08, 0.1, 2400); break;
        case 'steamWarn': this.swell(1.0, 0.09, 1400, 3200, 0, 'sfx', 0.95); this.tone(880, 880, 0.08, 'square', 0.025); this.tone(880, 880, 0.08, 'square', 0.025, 0.4); this.tone(880, 880, 0.08, 'square', 0.025, 0.8); break;
        case 'steamBurst': this.noise(0.85, 0.5, 3600, 0, 0.18); this.swell(0.85, 0.28, 4200, 1500, 0, 'sfx', 0.08); this.tone(70, 40, 0.5, 'sine', 0.18); break;
        case 'exitAlarm': this.tone(660, 660, 0.12, 'square', 0.05); this.tone(990, 990, 0.12, 'square', 0.05, 0.16); break;
        case 'bubbles': for (let i = 0; i < 6; i++) this.tone(300 + R() * 500, 600 + R() * 500, 0.06, 'sine', 0.03, i * 0.09 + R() * 0.05, 'amb'); break;
        case 'creak': { const f = 160 + R() * 120; this.tone(f, f * (0.7 + R() * 0.5), 0.5 + R() * 0.4, 'sawtooth', 0.02, 0, 'amb'); this.noise(0.4, 0.015, 900, 0.05, 6, 'amb'); break; }
        case 'distant': { const f = 70 + R() * 70, d = 0.7 + R() * 0.6; this.tone(f * 1.6, f * 0.8, d, 'sawtooth', 0.025, 0, 'amb'); this.tone(f * 2.4, f * 1.1, d, 'square', 0.01, 0.04, 'amb'); this.noise(d, 0.025, 300, 0, 1, 'amb'); break; }
        // the drone refit's machinery: motors, the rail trolley, clamps, the torch, the scanner and a module coming alive
        case 'servo': this.tone(170, 330, 0.24, 'sawtooth', 0.055); this.tone(340, 660, 0.24, 'square', 0.018); this.noise(0.2, 0.05, 1900, 0, 3); break;
        case 'servoDown': this.tone(330, 160, 0.22, 'sawtooth', 0.05); this.tone(660, 320, 0.22, 'square', 0.016); this.noise(0.18, 0.05, 1500, 0, 3); break;
        case 'rail': this.noise(0.42, 0.13, 420, 0, 1.5); this.tone(62, 92, 0.42, 'triangle', 0.09); for (let i = 0; i < 5; i++) this.noise(0.025, 0.11, 2600, i * 0.075, 4); break;
        case 'unclamp': this.noise(0.03, 0.3, 3200, 0, 4); this.tone(430, 170, 0.08, 'square', 0.1); this.noise(0.22, 0.11, 900, 0.05, 1); break;
        case 'clamp': this.tone(150, 55, 0.17, 'triangle', 0.3); this.noise(0.06, 0.34, 2400, 0, 3); this.tone(920, 880, 0.16, 'triangle', 0.07, 0.02); break;
        case 'weldzap': this.noise(0.2, 0.17, 4200, 0, 2); this.tone(118, 108, 0.2, 'sawtooth', 0.06); for (let i = 0; i < 4; i++) this.noise(0.02, 0.24, 2500 + R() * 3000, i * 0.048, 4); break;
        case 'scanbeam': this.tone(320, 1400, 0.5, 'sine', 0.08); this.tone(325, 1420, 0.5, 'triangle', 0.035); this.noise(0.5, 0.03, 6000, 0, 2); break;
        case 'energize': this.tone(220, 880, 0.22, 'triangle', 0.13); this.tone(880, 880, 0.34, 'sine', 0.08, 0.17); this.tone(1320, 1320, 0.26, 'sine', 0.045, 0.2); break;
        case 'clank': this.tone(480 + R() * 200, 300, 0.25, 'triangle', 0.03, 0, 'amb'); this.noise(0.15, 0.04, 2000, 0, 4, 'amb'); this.tone(310, 200, 0.4, 'triangle', 0.02, 0.1, 'amb'); break;
        case 'hum': this.tone(55, 54, 1.6, 'sine', 0.05); this.tone(110, 108, 1.4, 'sine', 0.02); break;
        case 'growl': this.tone(95, 48, 0.7, 'sawtooth', 0.05); this.noise(0.5, 0.06, 240, 0, 0.6); break;
      }
    }
  };
  B.sound = (n, a) => A.play(n, a);
})();
