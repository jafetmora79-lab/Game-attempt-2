/* Synthesised impact sounds (no audio files, no runtime AI). Created on the first key press. */
(function () {
  const B = window.BTK;
  const A = B.Audio = {
    ctx: null, vol: 0.5, mute: false,
    init() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = this.vol; this.out.connect(this.ctx.destination);
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = n; } catch (e) {} },
    setVol(v) { this.vol = v; if (this.out) this.out.gain.value = this.mute ? 0 : v; },
    tone(f0, f1, dur, type, vol, delay) { if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02); },
    noise(dur, vol, f, delay, q) { if (!this.ctx || this.mute) return; const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 0.8; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur + 0.02); },
    play(n) {
      switch (n) {
        case 'hit': this.noise(0.12, 0.7, 900); this.tone(180, 60, 0.12, 'square', 0.25); break;
        case 'hitheavy': this.noise(0.22, 0.9, 500); this.tone(120, 38, 0.25, 'sawtooth', 0.35); this.tone(260, 90, 0.1, 'square', 0.2); break;
        case 'block': this.noise(0.08, 0.5, 2600, 0, 3); this.tone(520, 300, 0.07, 'triangle', 0.25); break;
        case 'swing': this.noise(0.12, 0.25, 1800, 0, 1.4); break;
        case 'windup': this.tone(90, 160, 0.18, 'sawtooth', 0.12); this.noise(0.16, 0.18, 700); break;
        case 'bite': case 'chomp': break;
        case 'jump': this.tone(160, 420, 0.12, 'triangle', 0.2); break;
        case 'land': this.noise(0.07, 0.3, 300); break;
        case 'guardbreak': this.noise(0.3, 0.8, 1200, 0, 0.5); this.tone(300, 60, 0.35, 'sawtooth', 0.3); break;
        case 'ko': this.tone(220, 40, 0.8, 'sawtooth', 0.4); this.noise(0.5, 0.7, 400); break;
        case 'beep': this.tone(440, 440, 0.12, 'square', 0.2); break;
        case 'go': this.tone(660, 880, 0.3, 'square', 0.28); this.noise(0.15, 0.3, 1500); break;
        case 'bell': this.tone(880, 860, 0.7, 'sine', 0.3); this.tone(1320, 1300, 0.5, 'sine', 0.15); break;
        case 'ui': this.tone(520, 620, 0.05, 'square', 0.12); break;
        case 'step': this.noise(0.04, 0.12, 380, 0, 1.2); break;
        case 'door': this.noise(0.35, 0.35, 260, 0, 0.7); this.tone(70, 45, 0.4, 'sawtooth', 0.18); this.noise(0.08, 0.3, 2200, 0.32, 3); break;
        case 'loot': this.tone(700, 1100, 0.07, 'square', 0.14); this.tone(1100, 1500, 0.06, 'square', 0.1, 0.06); break;
        case 'vent': this.noise(0.25, 0.3, 700, 0, 2); this.tone(120, 100, 0.2, 'square', 0.08); break;
        case 'crack': this.noise(0.12, 0.5, 4200, 0, 3); this.tone(900, 300, 0.1, 'triangle', 0.12); break;
        case 'nest': this.tone(70, 40, 0.5, 'sawtooth', 0.16); this.noise(0.4, 0.25, 400, 0, 0.7); break;
        case 'smash': this.noise(0.22, 0.6, 1100); this.tone(150, 70, 0.12, 'square', 0.2); break;
        case 'neural': this.tone(900, 1300, 0.07, 'triangle', 0.14); this.tone(1300, 1800, 0.07, 'triangle', 0.1, 0.07); break;
        case 'rare': this.tone(700, 1000, 0.08, 'square', 0.14); this.tone(1000, 1400, 0.08, 'square', 0.12, 0.08); this.tone(1400, 2100, 0.18, 'sine', 0.14, 0.16); break;
        case 'steam': this.noise(0.5, 0.1, 3500, 0, 0.5); break;
        case 'hum': this.tone(55, 54, 1.6, 'sine', 0.05); this.tone(110, 108, 1.4, 'sine', 0.02); break;
        case 'growl': this.tone(95, 48, 0.7, 'sawtooth', 0.05); this.noise(0.5, 0.06, 240, 0, 0.6); break;
        case 'ok': this.tone(420, 840, 0.1, 'square', 0.18); break;
      }
    }
  };
  B.sound = n => A.play(n);
})();
