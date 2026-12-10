/* Monster voices. Every creature has a throat (how it cries), a hide (how it sounds when struck), a weapon (what lands on the other one) and a sound for each special move.
   All synthesised, like the rest of the audio. The engine asks for them by name through B.sound: 'v/<event>/<creature id>[/<move name>/<delay ms>]'.
   events: effort (attacking), hit (a blow landing: the second id is the one struck), special, spit, win, death.
   The sounds are quiet on purpose: they sit under the music and the crowd. tools/build_sound_review.py makes a page to audition every one. */
(function () {
  const B = window.BTK = window.BTK || {};
  const V = B.Voices = {};
  let R = Math.random;

  // ------------------------------------------------------------------ the throats
  // f = pitch (Hz), form = the two resonances of the mouth and chest, rough = growl flutter (Hz), buzz = how deep it flutters, breath = air in the voice, drive = grit
  const throat = (f, f1, f2, rough, buzz, breath, drive, wave) => ({ f, form: [f1, f2], rough, buzz, breath, drive, wave: wave || 'sawtooth' });

  // ------------------------------------------------------------------ the roster
  // say = what the owner reads on the review page. hide: flesh | slime | chitin | armor | fungus | core.  weapon: bite | claw | blade | cleaver | club | tendril | needle
  const C = V.CREATURES = {
    stage1: { name: 'Stage I - Specimen', say: 'Small wet squeaks, like a newborn animal', hide: 'slime', weapon: 'bite', cry: 'squeal', throat: throat(520, 1100, 2600, 24, 0.35, 0.25, 2) },
    stage2: { name: 'Stage II - Adaptation', say: 'Raspy young hiss with a higher snarl', hide: 'flesh', weapon: 'bite', cry: 'snarl', throat: throat(300, 850, 2100, 34, 0.5, 0.4, 3) },
    stage3: { name: 'Devourer III - Mutation', say: 'Wet throaty snarl, more chest', hide: 'flesh', weapon: 'bite', cry: 'snarl', throat: throat(210, 650, 1700, 38, 0.55, 0.3, 4) },
    stage4: { name: 'Devourer IV - Fortification', say: 'Deeper guttural growl with a gurgle', hide: 'flesh', weapon: 'tendril', cry: 'gurgle', throat: throat(160, 520, 1450, 30, 0.6, 0.3, 5) },
    stage5: { name: 'Devourer V - Evolution', say: 'Full predator roar, two voices at once', hide: 'chitin', weapon: 'bite', cry: 'roar', throat: throat(120, 430, 1300, 44, 0.55, 0.35, 6) },
    specimen007: { name: 'Specimen 007 - Aberration', say: 'Huge layered roar with a high screech on top', hide: 'chitin', weapon: 'bite', cry: 'twin', throat: throat(95, 380, 1150, 36, 0.6, 0.35, 7) },
    jug3: { name: 'Juggernaut III', say: 'Heavy ox-like grunt, bone hide knocks', hide: 'armor', weapon: 'club', cry: 'bellow', throat: throat(125, 360, 900, 22, 0.45, 0.2, 4) },
    jug4: { name: 'Juggernaut IV', say: 'Lower bellow, thicker armour knock', hide: 'armor', weapon: 'club', cry: 'bellow', throat: throat(100, 320, 820, 20, 0.5, 0.2, 5) },
    jug5: { name: 'Juggernaut V', say: 'Deep foghorn bellow', hide: 'armor', weapon: 'club', cry: 'bellow', throat: throat(80, 280, 740, 18, 0.55, 0.22, 6) },
    jug6: { name: 'Juggernaut VI', say: 'Earth-shaking bellow with grinding stone', hide: 'armor', weapon: 'club', cry: 'quake', throat: throat(62, 240, 660, 16, 0.6, 0.3, 7) },
    nm3: { name: 'Nightmare III', say: 'Thin sharp hiss and clicks', hide: 'flesh', weapon: 'claw', cry: 'chitter', throat: throat(430, 1500, 3200, 52, 0.7, 0.5, 3) },
    nm4: { name: 'Nightmare IV', say: 'Hawk-like shriek', hide: 'flesh', weapon: 'blade', cry: 'shriek', throat: throat(620, 1700, 3400, 40, 0.4, 0.3, 4) },
    nm5: { name: 'Nightmare V', say: 'Longer shriek that breaks in the middle', hide: 'chitin', weapon: 'blade', cry: 'shriek', throat: throat(520, 1450, 3100, 58, 0.55, 0.35, 5) },
    nm6: { name: 'Nightmare VI', say: 'Banshee scream over a low snarl', hide: 'chitin', weapon: 'blade', cry: 'banshee', throat: throat(460, 1300, 2900, 66, 0.6, 0.4, 6) },
    leech: { name: 'The Leech', say: 'Wet sucking gurgle, slimy slaps', hide: 'slime', weapon: 'bite', cry: 'gurgle', throat: throat(190, 480, 1200, 15, 0.75, 0.35, 2, 'triangle') },
    butcher: { name: 'The Butcher', say: 'Man-like grunts and a hoarse bellow, steel cleavers', hide: 'flesh', weapon: 'cleaver', cry: 'bellow', throat: throat(135, 560, 1100, 28, 0.4, 0.45, 6) },
    spitter: { name: 'The Spitter', say: 'Gargling croak, acid sizzles', hide: 'slime', weapon: 'bite', cry: 'croak', throat: throat(230, 700, 1600, 19, 0.85, 0.3, 4, 'square') },
    vesper: { name: 'Vesper', say: 'Insect trill and a glassy shriek', hide: 'chitin', weapon: 'blade', cry: 'trill', throat: throat(780, 2200, 3800, 85, 0.65, 0.2, 2) },
    bastion: { name: 'The Bastion', say: 'Slow stone rumble, plates clanking', hide: 'armor', weapon: 'club', cry: 'quake', throat: throat(70, 230, 620, 12, 0.5, 0.35, 5) },
    ravager: { name: 'The Ravager', say: 'Rabid hound snarl and barks', hide: 'flesh', weapon: 'claw', cry: 'bark', throat: throat(240, 780, 1900, 48, 0.65, 0.4, 7) },
    myceliarch: { name: 'Rotmaw', say: 'Hollow rotten groan with spore puffs', hide: 'fungus', weapon: 'tendril', cry: 'groan', throat: throat(105, 300, 950, 9, 0.7, 0.55, 3, 'triangle') },
    sovereign: { name: 'The Sovereign', say: 'Choir-like low roar with an electric core', hide: 'core', weapon: 'needle', cry: 'choir', throat: throat(88, 400, 1500, 55, 0.35, 0.2, 6) }
  };
  const SAME = { leechFirst: 'leech', worm: 'leech', stage6: 'specimen007' };
  V.id = id => SAME[id] || (C[id] ? id : 'stage3');

  /** what each special move sounds like, in words (the review page) */
  V.SPECIAL_SAY = {
    'RAVENOUS BITE': 'sharp inhale, jaws snap shut, crunch and slurp', 'TENDRIL LASH': 'whip swish and a hard wet crack', 'PARASITIC LUNGE': 'wet suction, then a slimy slap',
    'CRUSHING CHARGE': 'three heavy stomps, a bellow, steel scraping', 'ACID SPIT': 'throat gargle, spit, sizzle', 'CHEMICAL BARRAGE': 'long gargle, three spits, heavy sizzle',
    'DIVING STRIKE': 'wing buzz and a falling shriek', 'WING GLIDE': 'fast papery wing beat', 'SEISMIC CRUSH': 'rising rumble, ground boom, falling grit', 'FORTRESS CHARGE': 'grinding plates and pounding steps',
    'FRENZIED PURSUIT': 'rapid snarling barks and scrabbling claws', 'HUNTING POUNCE': 'low snarl, leap whoosh, claws bite', 'SPORE OVERLOAD': 'swelling wheeze that bursts into spores',
    'TOXIC DISCHARGE': 'rotten gurgle, wet burst, sizzle', 'EXTINCTION PROTOCOL': 'rising power whine, then a deep blast', 'CORE DISCHARGE': 'electric charge and a zap',
    'CARAPACE GUARD': 'armour plates locking shut', 'SEISMIC SLAM': 'grunt, ground boom, falling grit', 'BONE BREAKER': 'bone creak, then one huge crack', 'LIVING FORTRESS': 'stone grind and a long deep bellow',
    'PREDATORY DASH': 'air rush and a hiss', 'AERIAL REND': 'two blade swishes and a shriek', 'PHANTOM STRIKE': 'sucked-back whisper, then a cut', 'APEX PREDATOR': 'full scream and a flurry of blades'
  };

  // ------------------------------------------------------------------ the synth
  let X = null;      // the current render: { c, out, nz, t, voices }
  const done = n => { n.onended = () => { try { n.disconnect(); } catch (e) {} }; };
  function env(g, t, dur, vol, att) { const a = Math.min(att || 0.006, dur * 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); }
  function tone(at, f0, f1, dur, vol, type, att) {
    const c = X.c, t = X.t + at, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, dur, vol, att); o.connect(g); g.connect(X.out); o.start(t); o.stop(t + dur + 0.03); done(o);
  }
  function noise(at, dur, vol, f0, f1, type, q, att) {
    const c = X.c, t = X.t + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = X.nz; s.loop = true; fl.type = type || 'bandpass'; fl.Q.value = q || 0.9;
    fl.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, dur, vol, att); s.connect(fl); fl.connect(g); g.connect(X.out); s.start(t, R()); s.stop(t + dur + 0.03); done(s);
  }
  /** one cry from a throat: pitch follows `path` (multipliers spread over the length) */
  function vox(at, th, path, dur, vol, o) {
    o = o || {}; const c = X.c, t = X.t + at, f = th.f * (o.pitch || 1) * (0.95 + R() * 0.1);
    const mix = c.createGain(), shape = c.createWaveShaper(), flutter = c.createGain(), amp = c.createGain(), stop = [];
    const curve = new Float32Array(257), k = 1 + th.drive; for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * k) / Math.tanh(k); shape.curve = curve;
    [[1, th.wave, 0.5], [0.503, 'square', 0.18], [1.012, th.wave, 0.28]].forEach(([mul, type, lv]) => {
      const osc = c.createOscillator(), g = c.createGain(); osc.type = type; osc.frequency.setValueAtTime(f * mul * path[0], t);
      path.forEach((p, i) => { if (i) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * mul * p), t + dur * i / (path.length - 1)); });
      const wob = c.createOscillator(), wg = c.createGain(); wob.frequency.value = 7 + R() * 9; wg.gain.value = f * mul * (o.wobble === undefined ? 0.035 : o.wobble); wob.connect(wg); wg.connect(osc.frequency);
      g.gain.value = lv; osc.connect(g); g.connect(mix); stop.push(osc, wob);
    });
    const air = c.createBufferSource(), ag = c.createGain(); air.buffer = X.nz; air.loop = true; ag.gain.value = th.breath * (o.breath || 1); air.connect(ag); ag.connect(mix); stop.push(air);
    mix.connect(shape);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'triangle'; lfo.frequency.value = th.rough * (0.9 + R() * 0.2); lg.gain.value = th.buzz * 0.5; flutter.gain.value = 1 - th.buzz * 0.5; lfo.connect(lg); lg.connect(flutter.gain); stop.push(lfo);
    [[th.form[0], 3.5, 1], [th.form[1], 5, 0.6]].forEach(([ff, q, lv]) => { const bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(ff * (o.pitch ? Math.sqrt(o.pitch) : 1), t); bp.frequency.linearRampToValueAtTime(ff * (o.open || 0.8), t + dur); g.gain.value = lv * 2.2; shape.connect(bp); bp.connect(g); g.connect(flutter); });
    const low = c.createBiquadFilter(), lowg = c.createGain(); low.type = 'lowpass'; low.frequency.value = Math.max(120, th.f * 2.2); lowg.gain.value = 0.35; shape.connect(low); low.connect(lowg); lowg.connect(flutter);
    const a = Math.min(o.att || 0.03, dur * 0.3); amp.gain.setValueAtTime(0.0001, t); amp.gain.linearRampToValueAtTime(vol, t + a); amp.gain.setValueAtTime(vol, t + dur * 0.6); amp.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    flutter.connect(amp); amp.connect(X.out); stop.forEach(n => { n.start(t); n.stop(t + dur + 0.05); }); done(stop[0]);
  }
  const bubbles = (at, n, f, vol, span) => { for (let i = 0; i < n; i++) { const d = at + R() * span, b = f * (0.6 + R() * 0.9); tone(d, b, b * 2.1, 0.045 + R() * 0.03, vol); } };
  const clicks = (at, n, gap, f, vol) => { for (let i = 0; i < n; i++) noise(at + i * gap * (0.8 + R() * 0.4), 0.018, vol, f * (0.8 + R() * 0.5), 0, 'bandpass', 6); };

  // ------------------------------------------------------------------ cries: `n` is how long and how proud (0.35 = a pained yelp, 1 = the victory screech)
  const CRY = {
    squeal: (th, at, d, v) => { vox(at, th, [0.9, 1.5, 1.25, 1.6, 0.8], d, v); bubbles(at, 3, 700, v * 0.12, d); },
    snarl: (th, at, d, v) => { vox(at, th, [0.85, 1.35, 1.1, 0.7], d, v); noise(at, d * 0.8, v * 0.14, 2600, 1500, 'bandpass', 1.2, 0.04); },
    gurgle: (th, at, d, v) => { vox(at, th, [1, 1.2, 0.85, 1.05, 0.65], d, v, { wobble: 0.09 }); bubbles(at, Math.ceil(d * 14), th.f * 1.8, v * 0.14, d * 0.9); },
    roar: (th, at, d, v) => { vox(at, th, [0.8, 1.45, 1.3, 0.75], d, v, { open: 1.25, att: 0.06 }); vox(at + 0.03, th, [0.9, 1.7, 1.5, 0.7], d * 0.85, v * 0.45, { pitch: 1.5 }); },
    twin: (th, at, d, v) => { vox(at, th, [0.85, 1.4, 1.2, 0.7], d, v, { open: 1.3, att: 0.07 }); vox(at + 0.05, th, [3.2, 6, 5, 3], d * 0.75, v * 0.4, { wobble: 0.08 }); noise(at, d, v * 0.12, 700, 350, 'lowpass', 1, 0.08); },
    bellow: (th, at, d, v) => { vox(at, th, [0.75, 1.15, 1.1, 0.8], d, v, { att: 0.08, wobble: 0.015 }); noise(at, d * 0.6, v * 0.14, 420, 200, 'lowpass', 1, 0.05); },
    quake: (th, at, d, v) => { vox(at, th, [0.9, 1.1, 1, 0.75], d * 1.1, v, { att: 0.12, wobble: 0.01 }); tone(at, th.f * 0.75, th.f * 0.55, d * 1.1, v * 0.5, 'sine', 0.1); clicks(at + d * 0.2, 5, d * 0.13, 900, v * 0.2); },
    chitter: (th, at, d, v) => { vox(at, th, [1, 1.3, 0.9, 1.2, 0.8], d * 0.8, v * 0.8); clicks(at, Math.ceil(d * 16), 0.05, 3200, v * 0.35); noise(at, d, v * 0.14, 5200, 3500, 'highpass', 0.8, 0.05); },
    shriek: (th, at, d, v) => { vox(at, th, [0.8, 1.55, 1.2, 1.45, 0.7], d, v, { wobble: 0.05, open: 1.1 }); noise(at, d * 0.7, v * 0.08, 4200, 2600, 'bandpass', 1.5, 0.03); },
    banshee: (th, at, d, v) => { vox(at, th, [0.7, 1.7, 1.55, 1.8, 0.6], d * 1.1, v, { wobble: 0.06 }); vox(at, th, [1, 1.2, 0.9], d, v * 0.45, { pitch: 0.28 }); },
    croak: (th, at, d, v) => { const n = Math.max(1, Math.round(d * 3.4)); for (let i = 0; i < n; i++) vox(at + i * d / n, th, [0.8, 1.25, 0.9], d / n * 1.15, v, { wobble: 0.12 }); bubbles(at, Math.ceil(d * 12), 520, v * 0.14, d); },
    trill: (th, at, d, v) => { vox(at, th, [1, 1.35, 1.15, 1.5, 0.9], d, v * 0.8, { wobble: 0.1 }); tone(at, th.f * 3.1, th.f * 4.2, d * 0.7, v * 0.12, 'triangle', 0.04); clicks(at, Math.ceil(d * 22), 0.035, 4200, v * 0.16); },
    bark: (th, at, d, v) => { const n = d > 0.6 ? 3 : 1; if (n === 1) return vox(at, th, [1.3, 1, 0.7], d, v); for (let i = 0; i < 2; i++) vox(at + i * 0.2, th, [1.1, 1.5, 0.8], 0.16, v, { att: 0.008 }); vox(at + 0.42, th, [1, 1.7, 1.4, 0.7], Math.max(0.35, d - 0.4), v); },
    groan: (th, at, d, v) => { vox(at, th, [1.1, 0.95, 1.05, 0.65], d * 1.15, v, { att: 0.12, breath: 1.4, wobble: 0.025 }); noise(at + d * 0.5, d * 0.6, v * 0.18, 900, 300, 'bandpass', 0.7, 0.06); },
    choir: (th, at, d, v) => { vox(at, th, [0.85, 1.25, 1.2, 0.8], d * 1.1, v, { att: 0.1 }); [1.5, 2.02].forEach((m, i) => vox(at + 0.04 * (i + 1), th, [1, 1.12, 0.95], d, v * 0.3, { pitch: m, wobble: 0.012 })); tone(at, 1400, 2600, d, v * 0.05, 'sawtooth', 0.2); }
  };
  const cry = (id, at, d, v) => { const c = C[id]; CRY[c.cry](c.throat, at, d, v); };

  // ------------------------------------------------------------------ blows: what lands, and what it lands on
  const WEAPON = {
    bite: (at, v) => { clicks(at, 2, 0.022, 2300, v * 0.9); noise(at, 0.07, v * 0.45, 1800, 700); },
    claw: (at, v) => { for (let i = 0; i < 3; i++) noise(at + i * 0.016, 0.07, v * 0.4, 3600 - i * 500, 1200, 'bandpass', 2); },
    blade: (at, v) => { noise(at, 0.1, v * 0.5, 6000, 2200, 'highpass', 0.8); tone(at, 2900, 2500, 0.09, v * 0.1, 'triangle'); },
    cleaver: (at, v) => { noise(at, 0.05, v * 0.7, 3200, 1400); tone(at, 920, 890, 0.22, v * 0.16, 'square', 0.002); tone(at, 1475, 1440, 0.18, v * 0.1, 'square', 0.002); tone(at, 170, 70, 0.1, v * 0.6, 'triangle'); },
    club: (at, v) => { tone(at, 110, 42, 0.18, v * 0.9, 'sine'); noise(at, 0.09, v * 0.5, 420, 160, 'lowpass'); },
    tendril: (at, v) => { noise(at, 0.025, v * 0.8, 3000, 1800, 'bandpass', 3); noise(at + 0.01, 0.09, v * 0.4, 1100, 400); },
    needle: (at, v) => { tone(at, 2200, 500, 0.09, v * 0.16, 'sawtooth'); noise(at, 0.06, v * 0.4, 5000, 2500, 'highpass'); }
  };
  const HIDE = {
    flesh: (at, v) => { tone(at, 150, 55, 0.13, v * 0.75); noise(at, 0.08, v * 0.6, 900, 250, 'lowpass'); noise(at + 0.02, 0.11, v * 0.3, 1300, 380, 'bandpass', 2.5); },
    slime: (at, v) => { noise(at, 0.16, v * 0.65, 1400, 220, 'lowpass', 3); tone(at, 210, 60, 0.12, v * 0.45); bubbles(at + 0.03, 4, 330, v * 0.22, 0.12); },
    chitin: (at, v) => { noise(at, 0.03, v * 0.8, 2800, 1900, 'bandpass', 3); tone(at, 420, 190, 0.07, v * 0.45, 'triangle'); clicks(at + 0.025, 3, 0.018, 3400, v * 0.3); tone(at, 120, 60, 0.1, v * 0.4); },
    armor: (at, v) => { tone(at, 230, 175, 0.16, v * 0.55, 'triangle', 0.002); tone(at, 84, 48, 0.2, v * 0.65); noise(at, 0.05, v * 0.5, 1500, 700, 'bandpass', 2); tone(at, 610, 590, 0.12, v * 0.08, 'square', 0.002); },
    fungus: (at, v) => { noise(at, 0.2, v * 0.5, 700, 180, 'lowpass', 0.8, 0.015); tone(at, 100, 55, 0.14, v * 0.5); noise(at + 0.06, 0.16, v * 0.14, 2600, 1500, 'bandpass', 0.7, 0.04); },
    core: (at, v) => { tone(at, 130, 50, 0.16, v * 0.65); tone(at, 880, 220, 0.11, v * 0.14, 'sawtooth'); clicks(at, 4, 0.02, 4600, v * 0.25); noise(at, 0.07, v * 0.4, 1100, 400); }
  };

  // ------------------------------------------------------------------ special moves: (id, at = when the blow comes, v)
  const whoosh = (at, d, v, f0, f1) => noise(at, d, v, f0, f1, 'bandpass', 1.4, d * 0.7);
  const boom = (at, v) => { tone(at, 90, 28, 0.6, v, 'sine'); noise(at, 0.3, v * 0.6, 500, 90, 'lowpass'); clicks(at + 0.12, 8, 0.045, 1300, v * 0.25); };
  const stomps = (at, n, gap, v) => { for (let i = 0; i < n; i++) { tone(at + i * gap, 95, 40, 0.14, v); noise(at + i * gap, 0.07, v * 0.5, 350, 150, 'lowpass'); } };
  const sizzle = (at, d, v) => { noise(at, d, v * 0.35, 5200, 3000, 'highpass', 0.6, 0.03); clicks(at, Math.ceil(d * 26), d / 20, 5200, v * 0.18); };
  const spit = (at, v) => { noise(at, 0.13, v * 0.65, 1900, 500, 'bandpass', 1.6); tone(at, 320, 110, 0.12, v * 0.3, 'sawtooth'); bubbles(at, 3, 420, v * 0.2, 0.08); };
  const SPECIAL = {
    'RAVENOUS BITE': (id, a, v) => { whoosh(a - 0.22, 0.22, v * 0.35, 500, 2600); WEAPON.bite(a, v * 1.1); noise(a + 0.04, 0.09, v * 0.6, 1100, 300, 'lowpass', 4); bubbles(a + 0.13, 7, 300, v * 0.2, 0.2); tone(a + 0.12, 180, 420, 0.2, v * 0.18, 'triangle'); },
    'TENDRIL LASH': (id, a, v) => { whoosh(a - 0.18, 0.2, v * 0.5, 400, 3200); noise(a, 0.03, v * 1.1, 3800, 2200, 'bandpass', 3); noise(a + 0.015, 0.12, v * 0.5, 1200, 300, 'lowpass', 3); },
    'PARASITIC LUNGE': (id, a, v) => { noise(a - 0.28, 0.26, v * 0.5, 260, 1500, 'bandpass', 5, 0.2); bubbles(a - 0.2, 5, 260, v * 0.2, 0.18); HIDE.slime(a, v * 1.1); },
    'CRUSHING CHARGE': (id, a, v) => { cry(id, 0, 0.45, v * 0.8); stomps(0.12, 3, 0.13, v * 0.9); noise(a, 0.3, v * 0.35, 3600, 1600, 'bandpass', 6); WEAPON.cleaver(a + 0.05, v); },
    'ACID SPIT': (id, a, v) => { vox(Math.max(0, a - 0.28), C[id].throat, [0.7, 0.9, 1.2], 0.28, v * 0.6, { wobble: 0.14 }); bubbles(Math.max(0, a - 0.25), 5, 420, v * 0.18, 0.22); spit(a, v); sizzle(a + 0.08, 0.4, v * 0.7); },
    'CHEMICAL BARRAGE': (id, a, v) => { vox(0, C[id].throat, [0.7, 1, 1.35], Math.max(0.35, a), v * 0.7, { wobble: 0.16 }); bubbles(0, 9, 380, v * 0.18, a); for (let i = 0; i < 3; i++) spit(a + i * 0.17, v); sizzle(a + 0.1, 0.7, v * 0.8); },
    'DIVING STRIKE': (id, a, v) => { SPECIAL['WING GLIDE'](id, a, v * 0.8); vox(Math.max(0, a - 0.3), C[id].throat, [1.7, 1.2, 0.75], 0.45, v * 0.7); WEAPON.blade(a, v); },
    'WING GLIDE': (id, a, v) => { for (let i = 0; i < 11; i++) noise(i * 0.045, 0.034, v * 0.75, 1500 + (i % 2) * 500, 900, 'bandpass', 2); whoosh(0.05, 0.45, v * 0.2, 700, 1800); },
    'SEISMIC CRUSH': (id, a, v) => { noise(0, Math.max(0.3, a), v * 0.35, 90, 260, 'lowpass', 1, a * 0.8); cry(id, 0, 0.4, v * 0.7); boom(a, v * 1.1); },
    'SEISMIC SLAM': (id, a, v) => { cry(id, 0, 0.35, v * 0.7); whoosh(a - 0.2, 0.2, v * 0.4, 200, 900); boom(a, v * 1.1); },
    'FORTRESS CHARGE': (id, a, v) => { noise(0, 0.55, v * 0.3, 600, 900, 'bandpass', 5, 0.15); stomps(0.08, 4, 0.12, v * 0.85); HIDE.armor(a + 0.05, v); },
    'FRENZIED PURSUIT': (id, a, v) => { for (let i = 0; i < 4; i++) vox(i * 0.13, C[id].throat, [1.1, 1.45, 0.8], 0.11, v * 0.75, { att: 0.006 }); clicks(0.05, 10, 0.05, 2400, v * 0.28); WEAPON.claw(a, v); },
    'HUNTING POUNCE': (id, a, v) => { vox(0, C[id].throat, [0.7, 0.85, 1.2], Math.max(0.25, a * 0.8), v * 0.7); whoosh(a - 0.22, 0.24, v * 0.5, 300, 2000); WEAPON.claw(a, v); tone(a, 100, 45, 0.15, v * 0.6); },
    'SPORE OVERLOAD': (id, a, v) => { noise(0, Math.max(0.35, a), v * 0.4, 250, 1300, 'bandpass', 3, a * 0.85); noise(a, 0.45, v * 0.65, 1800, 250, 'lowpass', 0.7, 0.01); tone(a, 110, 45, 0.25, v * 0.5); sizzle(a + 0.1, 0.45, v * 0.35); },
    'TOXIC DISCHARGE': (id, a, v) => { vox(Math.max(0, a - 0.32), C[id].throat, [0.7, 1, 1.4], 0.32, v * 0.65, { wobble: 0.15 }); bubbles(Math.max(0, a - 0.3), 7, 300, v * 0.2, 0.28); HIDE.fungus(a, v); sizzle(a + 0.06, 0.5, v * 0.7); },
    'EXTINCTION PROTOCOL': (id, a, v) => { tone(0, 90, 760, Math.max(0.4, a), v * 0.22, 'sawtooth', a * 0.7); tone(0, 180, 1500, Math.max(0.4, a), v * 0.1, 'square', a * 0.7); boom(a, v * 1.15); noise(a, 0.35, v * 0.4, 6000, 800, 'highpass'); cry(id, a, 0.6, v * 0.6); },
    'CORE DISCHARGE': (id, a, v) => { tone(Math.max(0, a - 0.35), 220, 1300, 0.35, v * 0.22, 'sawtooth', 0.28); clicks(Math.max(0, a - 0.3), 9, 0.032, 4800, v * 0.28); tone(a, 1600, 130, 0.22, v * 0.3, 'square'); noise(a, 0.2, v * 0.5, 4200, 900); tone(a, 90, 40, 0.25, v * 0.5); },
    'CARAPACE GUARD': (id, a, v) => { for (let i = 0; i < 3; i++) HIDE.armor(i * 0.085, v * (0.55 + i * 0.15)); cry(id, 0.05, 0.3, v * 0.5); },
    'BONE BREAKER': (id, a, v) => { vox(0, C[id].throat, [0.8, 1, 1.2], Math.max(0.25, a * 0.9), v * 0.7); clicks(Math.max(0, a - 0.2), 6, 0.032, 700, v * 0.4); noise(a, 0.05, v * 1.2, 2400, 900, 'bandpass', 2); boom(a, v * 0.9); },
    'LIVING FORTRESS': (id, a, v) => { noise(0, 0.7, v * 0.35, 300, 700, 'bandpass', 4, 0.3); cry(id, 0, 0.85, v); stomps(a, 2, 0.14, v * 0.8); },
    'PREDATORY DASH': (id, a, v) => { whoosh(0, 0.32, v * 0.6, 300, 3600); noise(0.05, 0.3, v * 0.25, 5500, 3200, 'highpass', 0.7, 0.1); cry(id, 0.02, 0.28, v * 0.45); },
    'AERIAL REND': (id, a, v) => { whoosh(a - 0.15, 0.16, v * 0.45, 900, 4200); WEAPON.blade(a, v); whoosh(a + 0.03, 0.14, v * 0.4, 1200, 4800); WEAPON.blade(a + 0.13, v); cry(id, Math.max(0, a - 0.12), 0.38, v * 0.65); },
    'PHANTOM STRIKE': (id, a, v) => { noise(0, Math.max(0.3, a), v * 0.4, 900, 4200, 'bandpass', 1.2, a * 0.97); tone(0, 700, 120, Math.max(0.3, a), v * 0.1, 'sine', a * 0.8); WEAPON.blade(a, v * 1.1); tone(a, 90, 40, 0.2, v * 0.5); },
    'APEX PREDATOR': (id, a, v) => { cry(id, 0, 0.8, v); for (let i = 0; i < 4; i++) WEAPON.blade(a + i * 0.075, v * 0.85); boom(a + 0.3, v * 0.7); }
  };

  /** the level of each family of sounds: quiet enough to sit under the music, loud enough to be there */
  const LV = V.LV = { effort: 0.11, hurt: 0.14, hit: 0.34, special: 0.3, spit: 0.28, win: 0.3, death: 0.24 };

  /** render one event into `out`, starting now. a = creature id, b = the struck creature (hit) or the move name (special), delay = seconds before the blow */
  V.render = function (ctx, out, noiseBuf, event, a, b, delay) {
    X = { c: ctx, out, nz: noiseBuf, t: ctx.currentTime + 0.005 };
    const id = V.id(a), w = Math.max(0, delay || 0);
    if (event === 'effort') cry(id, 0, 0.2, LV.effort);
    else if (event === 'hit') { const d = V.id(b), k = delay === 1 ? 1.25 : 1; WEAPON[C[id].weapon](0, LV.hit * k); HIDE[C[d].hide](0.012, LV.hit * k); if (R() < 0.75) cry(d, 0.05, 0.22 * k, LV.hurt * k); }
    else if (event === 'special') (SPECIAL[b] || SPECIAL['TENDRIL LASH'])(id, Math.max(0.12, w), LV.special);
    else if (event === 'spit') { spit(0, LV.spit); sizzle(0.06, 0.3, LV.spit * 0.6); }
    else if (event === 'win') cry(id, w, 1.15, LV.win);
    else if (event === 'death') { const c = C[id]; vox(0, c.throat, [1.25, 1.05, 0.7, 0.45], 0.95, LV.death, { wobble: 0.08 }); HIDE[c.hide](0.55, LV.death); }
  };

  V.play = function (name) {      // 'v/event/a/b/delayMs'
    const A = B.Audio; if (!A || !A.ctx || A.mute) return; const [, event, a, b, ms] = name.split('/');
    V.render(A.ctx, A.bus.sfx, A.noiseBuf, event, a, b, event === 'hit' ? +ms : (+ms || 0) / 1000);
  };
})();
