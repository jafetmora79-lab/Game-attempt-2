/* Creature voices from recordings (assets/audio, built by tools/audio/build_creature_audio.py). Four creatures so far: Devourer III, Juggernaut VI, Nightmare VI and the Leech.
   The game calls B.Voices.enable() once the title is up. The engine asks for them by name through B.sound, next to its normal sounds:
     v/move/<id>/<move name>/<ms until it lands>   v/hit/<attacker>/<struck>/<heavy 1|0>   v/death/<id>   v/win/<id>/-/<delay ms>
   A creature without recordings simply stays silent here. Sounds never touch the game's dice or state. */
(function () {
  const B = window.BTK = window.BTK || {};
  const V = B.Voices = { on: false };
  const SAME = { leechFirst: 'leech', worm: 'leech' };
  // special = the move that has its own sound, strike = seconds into that sound where the blow comes, blow = what hitting this creature sounds like
  const C = V.CREATURES = {
    stage3: { special: 'RAVENOUS BITE', strike: 0.34, blow: 'flesh' }, jug6: { special: 'BONE BREAKER', strike: 0.50, blow: 'armor' },
    nm6: { special: 'PHANTOM STRIKE', strike: 0.66, blow: 'flesh' }, leech: { special: 'PARASITIC LUNGE', strike: 0.62, blow: 'wet' }
  };
  V.id = id => SAME[id] || id;
  /** the mix: everything sits under the music and the crowd */
  const LV = V.LV = { attack: 0.19, hurt: 0.34, impact: 0.16, special: 0.34, win: 0.46, death: 0.44 };

  const FILES = ['impacts/flesh_1', 'impacts/flesh_2', 'impacts/wet_1', 'impacts/wet_2', 'impacts/armor_1', 'impacts/armor_2'];
  Object.keys(C).forEach(id => ['attack_1', 'attack_2', 'attack_3', 'hurt_1', 'hurt_2', 'hurt_3', 'win_1', 'death_1', 'special_1'].forEach(n => FILES.push('creatures/' + id + '/' + n)));
  const raw = {}, buf = {}, state = {};
  let bus = null, busCtx = null;

  /** fetch every clip now; decode as soon as the audio context exists. Nothing is decoded for the first time in the middle of a blow */
  V.enable = function () {
    V.on = true;
    FILES.forEach(f => { if (!raw[f]) raw[f] = fetch('assets/audio/' + f + '.mp3?v=' + (B.VERSION || 1)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); }).catch(e => { console.error(e); return null; }); });
    return V.load();
  };
  V.load = function () {
    const A = B.Audio; if (!V.on || !A || !A.ctx) return Promise.resolve(0);
    return Promise.all(FILES.map(f => buf[f] ? 1 : raw[f].then(a => a && A.ctx.decodeAudioData(a.slice(0))).then(d => { if (d) buf[f] = d; return d ? 1 : 0; }).catch(e => { console.error(f, e); return 0; }))).then(n => n.reduce((a, b) => a + b, 0));
  };

  /** one clip into the effects bus (so the EFFECTS volume rules it). who = a creature has one throat: its new cry cuts off its last one */
  function clip(file, vol, at, who, skip) {
    const A = B.Audio, c = A.ctx, b = buf[file]; if (!b) { V.load(); return; }
    if (busCtx !== c) { busCtx = c; bus = c.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 5200; bus.Q.value = 0.5; bus.connect(A.bus.sfx); }      // the top is rolled off so the recordings sit in the room
    const n = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.005 + (at || 0), rate = 0.96 + Math.random() * 0.08, from = Math.min(skip || 0, b.duration - 0.05);
    n.buffer = b; n.playbackRate.value = rate; if (from) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); } else g.gain.value = vol;
    n.connect(g); g.connect(bus); n.start(t, from); n.onended = () => { try { n.disconnect(); g.disconnect(); } catch (e) {} };
    if (who) { const s = state[who] = state[who] || {}; if (s.n && s.end > t) { try { s.g.gain.setTargetAtTime(0, t, 0.025); s.n.stop(t + 0.15); } catch (e) {} } s.n = n; s.g = g; s.end = t + (b.duration - from) / rate; s.at = t; }
  }
  const last = {};
  const pick = (key, n) => { let i = 1 + Math.floor(Math.random() * n); if (i === last[key]) i = 1 + i % n; last[key] = i; return i; };
  const say = (id, kind, n, at, skip) => clip('creatures/' + id + '/' + kind + '_' + (n > 1 ? pick(id + kind, n) : 1), LV[kind], at, id, skip);
  const turn = (id, k) => { const s = state[id] = state[id] || {}; return (s[k] = (s[k] || 0) + 1); };

  /** the cry at the start of a special moment: not tied to the throat, so it never cuts the move's own sound */
  V.roar = function (creature) { const A = B.Audio, id = /^(stage[45]|stage6|specimen007)$/.test(creature) ? 'stage3' : V.id(creature); if (V.on && A && A.ctx && !A.mute && C[id]) clip('creatures/' + id + '/win_1', LV.special, 0); };

  V.play = function (name) {
    const A = B.Audio; if (!V.on || !A || !A.ctx || A.mute) return;
    const [, event, a, b, extra] = name.split('/'), id = V.id(a), c = C[id];
    if (event === 'move') {
      if (!c) return;
      if (b === c.special) { const wait = (+extra || 0) / 1000 + (B.SpecialFX ? B.SpecialFX.holdSec(a, b) : 0) - c.strike; say(id, 'special', 1, Math.max(0, wait), Math.max(0, -wait)); }      // lined up so the sound's blow falls on the move's first active frame
      else if (turn(id, 'swing') % 3 === 1) say(id, 'attack', 3);      // every third swing speaks: fights are fast
    } else if (event === 'hit') {
      const d = V.id(b), t = C[d], heavy = extra === '1'; if (!t) return;
      clip('impacts/' + t.blow + '_' + pick('i' + t.blow, 2), LV.impact * (heavy ? 1.25 : 1));
      const s = state[d] = state[d] || {}; if ((heavy || turn(d, 'hurt') % 2) && !(s.end > A.ctx.currentTime && A.ctx.currentTime - s.at < 0.25)) say(d, 'hurt', 3, 0.03);
    } else if (c && event === 'death') say(id, 'death', 1);
    else if (c && event === 'win') say(id, 'win', 1, (+extra || 0) / 1000);
  };
})();
