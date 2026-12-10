"""Audition page for the creature audio:  python tools/build_sound_review.py [out.html]
Self-contained: the rendered files of assets/audio are embedded, and tools/audio/synth_voices_old.js (the earlier synth) is inlined for comparison.
Run tools/audio/build_creature_audio.py first. Nothing here touches the game's own audio."""
import base64, glob, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'monster_sounds.html')
audio = os.path.join(root, 'assets', 'audio')
clips = {os.path.relpath(p, audio).replace('\\', '/')[:-4].replace('creatures/', ''): base64.b64encode(open(p, 'rb').read()).decode()
         for p in sorted(glob.glob(os.path.join(audio, '**', '*.mp3'), recursive=True))}
man = json.load(open(os.path.join(audio, 'manifest.json'), encoding='utf-8'))
used = sorted({k for v in man['files'].values() for k in v})
credits = [[k, man['sources'][k]['author'].replace('&amp;', '&').replace('\n', ' '), man['sources'][k]['license'], man['sources'][k]['source']] for k in used]
voices = open(os.path.join(root, 'tools/audio/synth_voices_old.js'), encoding='utf-8').read()

page = r"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bred to Kill - creature voices, prototype</title>
<style>
body{background:#150b0c;color:#e8d8c0;font:15px/1.45 system-ui,sans-serif;margin:0 auto;padding:0 16px 40px;max-width:900px}
h1{color:#f5b53a;margin:16px 0 2px;font-size:24px}h2{color:#f5b53a;margin:0;font-size:19px}p{margin:4px 0}.s{color:#b9a48c}
header{position:sticky;top:0;background:#150b0c;padding:10px 0;border-bottom:1px solid #5a3226;display:flex;gap:14px;align-items:center;flex-wrap:wrap;z-index:2}
.c{border:1px solid #5a3226;border-radius:10px;padding:12px 14px;margin:14px 0;background:#221213}
.r{display:grid;grid-template-columns:130px 1fr;gap:8px;align-items:start;margin-top:8px;border-top:1px solid #3a221c;padding-top:8px}
.r>b{font-weight:600;padding-top:6px}.g{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button,select{background:#4e2218;color:#fff0c0;border:1px solid #c8844a;border-radius:6px;padding:6px 11px;cursor:pointer;font:inherit}
button:hover{background:#6e3322}button.on{background:#f5b53a;color:#1a0c08}button.old{background:#262022;color:#b9a48c;border-color:#6a5a52}button.old.on{background:#b9a48c;color:#1a0c08}
button:disabled{opacity:.45;cursor:default}#stop{background:#7a1d14;font-weight:700}
details{margin-top:18px}table{border-collapse:collapse;font-size:13px}td{padding:2px 10px 2px 0;vertical-align:top}a{color:#f5b53a}
@media(max-width:560px){.r{grid-template-columns:1fr}}
</style></head><body>
<h1>Creature voices: prototype of four</h1>
<p class="s">Gold-edged buttons are the new sounds, made from real recordings. Grey buttons are the earlier synthesised ones. <b>A then B</b> plays old, a pause, then new. The game still uses its old audio.</p>
<header><button id="stop" disabled>Stop</button><label class="s">Volume <input id="vol" type="range" min="0" max="1" step="0.05" value="0.8"></label><span id="now" class="s">Loading sounds...</span></header>
<div id="list"></div>
<div class="c"><h2>Simulated fight</h2><p class="s">Attacks, blows, reactions, specials, then the loser's death and the winner's roar, overlapping as they would in a match (no music or crowd).</p>
<div class="g" style="margin-top:8px"><select id="fa"></select> <span class="s">against</span> <select id="fb"></select><button id="fight">Play fight</button></div></div>
<details><summary>Recordings used and their licences</summary><p class="s">All CC0 or public domain: no attribution required.</p><table id="cred"></table></details>
<script>
__VOICES__
</script><script>
const CLIPS = __CLIPS__, CREDITS = __CREDITS__, STRIKE = __STRIKE__, V = BTK.Voices;
const WHO = {
  stage3: { name: 'Devourer III', say: 'Tiger throat over a pig\'s chest grunt, with wet tearing.', special: 'RAVENOUS BITE', blow: 'flesh' },
  jug6:   { name: 'Juggernaut VI', say: 'Lion and alligator slowed far down, bear and elephant behind the roar.', special: 'BONE BREAKER', blow: 'armor' },
  nm6:    { name: 'Nightmare VI', say: 'Barn owl screech pulled low, cat hiss, tiger snarl, insect wings.', special: 'PHANTOM STRIKE', blow: 'flesh' },
  leech:  { name: 'The Leech', say: 'Wet flesh, low pig gulps, alligator breath.', special: 'PARASITIC LUNGE', blow: 'wet' }
};
const KINDS = [['Attack', 'attack', 3], ['Takes damage', 'hurt', 3], ['Victory roar', 'win', 1], ['Defeat', 'death', 1], ['Special', 'special', 1]];
const $ = id => document.getElementById(id), buf = {};
const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.connect(ctx.destination);
const master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
$('vol').oninput = () => master.gain.value = +$('vol').value;

// everything one preview plays goes through its own bus, so Stop (or the next preview) can silence all of it at once
let session = null, errors = 0;
function stop() {
  if (!session) return; const s = session; session = null; s.timers.forEach(clearTimeout);
  s.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012); setTimeout(() => { s.sources.forEach(n => { try { n.stop(); } catch (e) {} }); s.bus.disconnect(); }, 90);
  if (s.button) s.button.classList.remove('on'); $('stop').disabled = true; $('now').textContent = 'Stopped';
}
function begin(label, button, seconds) {
  stop(); ctx.resume(); const bus = ctx.createGain(); bus.connect(master); session = { bus, sources: [], timers: [], button, voice: {} };
  if (button) button.classList.add('on'); $('stop').disabled = false; $('now').textContent = label; const s = session;
  s.timers.push(setTimeout(() => { if (session !== s) return; session = null; if (button) button.classList.remove('on'); $('stop').disabled = true; $('now').textContent = 'Ready'; }, seconds * 1000 + 150));
  return s;
}
/** a rendered clip, `at` seconds from now. channel: a creature has one throat, so its new cry cuts off its last one */
function clip(s, key, at, gain, channel, rate) {
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buf[key]; g.gain.value = gain || 1; n.playbackRate.value = rate || 1; n.connect(g); g.connect(s.bus);
  const t = ctx.currentTime + 0.01 + (at || 0);
  if (channel) { const p = s.voice[channel]; if (p && p.end > t) { p.g.gain.setTargetAtTime(0, t, 0.02); p.n.stop(t + 0.12); } s.voice[channel] = { n, g, end: t + n.buffer.duration }; }
  n.start(t); s.sources.push(n);
}
const synth = (s, args, at) => s.timers.push(setTimeout(() => { if (session === s) V.render(ctx, s.bus, noise, ...args); }, (at || 0) * 1000));
const original = (id, kind) => kind === 'attack' ? ['effort', id] : kind === 'hurt' ? ['hit', id === 'stage3' ? 'jug6' : 'stage3', id, 1] : kind === 'win' ? ['win', id, '-', 0] : kind === 'death' ? ['death', id] : ['special', id, WHO[id].special, 0.3];
const last = {};
function pick(id, kind, n) { let i = 1 + Math.floor(Math.random() * n); if (n > 1 && i === last[id + kind]) i = 1 + i % n; last[id + kind] = i; return i; }
const secs = key => buf[key].duration;

const el = (tag, cls, text, to) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (to) to.appendChild(e); return e; };
const btn = (to, label, cls, fn) => { const b = el('button', cls, label, to); b.onclick = () => fn(b); b.disabled = true; return b; };
for (const [id, w] of Object.entries(WHO)) {
  const box = el('div', 'c', '', $('list')); box.dataset.id = id; el('h2', '', w.name, box); el('p', 's', w.say, box);
  for (const [title, kind, n] of KINDS) {
    const row = el('div', 'r', '', box); el('b', '', kind === 'special' ? w.special : title, row); const g = el('div', 'g', '', row), name = w.name + ' - ' + (kind === 'special' ? w.special : title.toLowerCase());
    btn(g, 'Old', 'old', b => { const s = begin(name + ' (old)', b, 1.6); synth(s, original(id, kind)); });
    for (let i = 1; i <= n; i++) btn(g, n > 1 ? 'New ' + i : 'New', '', b => { const k = id + '/' + kind + '_' + i, s = begin(name + (n > 1 ? ' ' + i : '') + ' (new)', b, secs(k)); clip(s, k, 0); });
    if (n > 1) btn(g, 'Random', '', b => { const i = pick(id, kind, n), k = id + '/' + kind + '_' + i, s = begin(name + ' ' + i + ' (random)', b, secs(k)); clip(s, k, 0); });
    if (kind === 'hurt') btn(g, 'With the blow', '', b => { const k = id + '/hurt_' + pick(id, kind, n), s = begin(name + ' with the blow', b, secs(k) + 0.05); clip(s, 'impacts/' + w.blow + '_' + (1 + Math.floor(Math.random() * 2)), 0, 0.8); clip(s, k, 0.04); });
    btn(g, 'A then B', '', b => { const k = id + '/' + kind + '_1', lead = kind === 'win' ? 2.0 : 1.6, s = begin(name + ': old, then new', b, lead + secs(k)); synth(s, original(id, kind)); clip(s, k, lead); });
  }
}
for (const [id, w] of Object.entries(WHO)) { for (const sel of ['fa', 'fb']) el('option', '', w.name, $(sel)).value = id; }
$('fb').value = 'leech';
const fb = btn($('fight').parentNode, 'Play fight', '', b => {
  const ids = [$('fa').value, $('fb').value], plan = []; let t = 0.2, who = 0; const rate = () => 0.97 + Math.random() * 0.06;
  for (let turn = 0; turn < 9; turn++) {
    const a = ids[who], d = ids[1 - who], special = turn === 3 || turn === 6;
    if (special) { plan.push([a + '/special_1', t, 1, 'v' + who]); t += STRIKE[a]; }
    else { plan.push([a + '/attack_' + pick(a, 'attack', 3), t, 0.9, 'v' + who, rate()]); t += 0.2; }
    plan.push(['impacts/' + WHO[d].blow + '_' + (1 + Math.floor(Math.random() * 2)), t, 0.8, null, rate()]);
    if (turn === 8) { plan.push([d + '/death_1', t + 0.05, 1, 'v' + (1 - who)]); t += 1.7; plan.push([a + '/win_1', t, 1, 'v' + who]); break; }
    if (special || Math.random() < 0.7) plan.push([d + '/hurt_' + pick(d, 'hurt', 3), t + 0.04, 0.9, 'v' + (1 - who), rate()]);
    t += (special ? 1.1 : 0.45) + Math.random() * 0.45; if (Math.random() < 0.65) who = 1 - who;
  }
  const s = begin('Fight: ' + WHO[ids[0]].name + ' against ' + WHO[ids[1]].name, b, Math.max(...plan.map(p => p[1] + secs(p[0]))));
  plan.forEach(p => clip(s, ...p));
});
$('fight').remove(); fb.id = 'fight';
$('stop').onclick = stop;
for (const [k, author, lic, url] of CREDITS) { const tr = el('tr', '', '', $('cred')); el('td', '', k, tr); el('td', '', author, tr); el('td', '', lic, tr); const a = el('a', '', 'source', el('td', '', '', tr)); a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
// decode everything before any button can be pressed, as the game would before a fight
Promise.all(Object.entries(CLIPS).map(([k, b64]) => ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer).then(a => buf[k] = a).catch(e => { errors++; console.error(k, e); }))).then(() => {
  document.querySelectorAll('button:not(#stop)').forEach(b => b.disabled = false);
  $('now').textContent = errors ? errors + ' sounds failed to load' : 'Ready';
});
</script></body></html>
"""
for key, value in [('__VOICES__', voices), ('__CLIPS__', json.dumps(clips)), ('__CREDITS__', json.dumps(credits).replace('</', '<\\/')), ('__STRIKE__', json.dumps(man['special_strike_seconds']))]:
    page = page.replace(key, value)
open(out, 'w', encoding='utf-8').write(page)
print(out, len(clips), 'clips', os.path.getsize(out) // 1024, 'KB')
