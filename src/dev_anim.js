/* Developer-only animation review (Stages I-V of the evolution-line animation overhaul; pick the stage in the panel). Shows, side by side: the approved ORIGINAL idle sprite, the PREVIOUS animation (painted sheet kept in assets/source/)
   and the IMPROVED animation (rig output, tools/anim/stageN.py). Native + enlarged nearest-neighbour playback, adjustable speed, frame stepping, ground anchor, joint overlay, attack hitbox overlay.
   Never part of the player build; reads only static files. */
(function () {
  const B = window.BTK, $ = id => document.getElementById(id);
  let CELL = [155, 98], AX = 90, AY = 79, CROP = [30, 4, 135, 90], KEYS = ['walk', 'attack', 'high', 'low'];   // cell, feet anchor, visible crop (x0, y0, x1, y1): set per stage in load()
  const SRC = {};
  const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src + '?t=' + Date.now(); });
  const st = { an: 'walk', f: 0, play: true, acc: 0, speed: 1, zoom: 4, anchor: true, joints: true, hit: true, ready: false, meta: null, stage: 2 };
  async function load() {
    st.ready = false; const CH = typeof st.stage === 'string' ? B.creatures[st.stage] : null, T = CH ? st.stage : 'stage' + st.stage;
    st.face = CH ? CH.nativeFacing : -1; st.meta = CH ? { cell: CH.cell, anchor: CH.anchor, anims: {} } : await fetch('assets/source/' + T + '_rig_meta.json?t=' + Date.now()).then(r => r.json());
    CELL = st.meta.cell; AX = st.meta.anchor[0]; AY = st.meta.anchor[1]; CROP = [Math.max(0, AX - 80), 0, Math.min(CELL[0], AX + 80), Math.min(CELL[1], AY + 8)]; KEYS = CH ? Object.keys(CH.anims) : Object.keys(st.meta.anims);
    SRC.idle = await img('assets/source/' + T + '_idle_approved.png');
    for (const k of KEYS) { SRC['old_' + k] = await img('assets/source/' + T + '_' + k + (CH && !(T === 'vesper' && !['walk', 'retreat', 'special1', 'special2'].includes(k)) ? '_rig.png' : '_painted.png')); SRC['new_' + k] = await img(CH ? CH.dir + k + '.png' : 'assets/sprites/' + (st.stage === 6 ? 'specimen007' : T) + '/' + k + '.png'); }
    const sel = $('anSel'); if (sel) sel.innerHTML = KEYS.map(k => '<option>' + k + '</option>').join(''); st.an = KEYS[0]; st.f = 0; st.acc = 0;
    st.ready = true;
  }
  const form = () => typeof st.stage === 'string' ? B.creatures[st.stage] : st.stage === 6 ? B.creatures.specimen007 : Object.values(B.stageForms).find(f => f && f.id === 'stage' + st.stage);
  /** per-frame duration in ticks and the active window (frame indices) of the current animation, from the game data (gameplay timing is never edited here) */
  function timing(an) { const f = form(), mv = f.moves[an]; if (mv) return { ticks: mv.ticks, active: mv.active, n: mv.seq.length, mv }; const a = f.anims[an]; return { ticks: Array(a.frames).fill(a.ticks), active: null, n: a.frames, mv: null }; }
  function drawCell(ctx, sheet, f, z, ox, oy, o) {
    const [x0, y0, x1, y1] = CROP, w = (x1 - x0) * z, h = (y1 - y0) * z; ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1b0e10'; ctx.fillRect(ox, oy, w, h);
    if (sheet) ctx.drawImage(sheet, f * CELL[0] + x0, y0, x1 - x0, y1 - y0, ox, oy, w, h);
    const X = x => ox + (x - x0) * z, Y = y => oy + (y - y0) * z;
    if (o.anchor) { ctx.strokeStyle = '#4ed08a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ox, Y(AY) + 0.5); ctx.lineTo(ox + w, Y(AY) + 0.5); ctx.moveTo(X(AX) + 0.5, Y(AY) - 6 * z); ctx.lineTo(X(AX) + 0.5, Y(AY) + 6 * z); ctx.stroke(); }
    if (o.joints) { const J = o.joints; ctx.lineWidth = 1; Object.keys(J).forEach(k => { const p = J[k]; ctx.strokeStyle = 'rgba(80,200,255,.9)'; ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(X(q[0] + 0.5), Y(q[1] + 0.5)) : ctx.moveTo(X(q[0] + 0.5), Y(q[1] + 0.5))); ctx.stroke(); p.forEach(q => { ctx.fillStyle = '#ffe08a'; ctx.fillRect(X(q[0] + 0.5) - 2, Y(q[1] + 0.5) - 2, 4, 4); }); }); }
    if (o.hit && o.mv) { const m = o.mv.box, live = o.live, x = st.face === 1 ? AX + m.x : AX - (m.x + m.w), y = AY + m.y; ctx.strokeStyle = live ? '#ff3a2a' : 'rgba(255,58,42,.35)'; ctx.fillStyle = live ? 'rgba(255,58,42,.22)' : 'rgba(255,58,42,.06)'; ctx.fillRect(X(x), Y(y), m.w * z, m.h * z); ctx.strokeRect(X(x) + 0.5, Y(y) + 0.5, m.w * z, m.h * z); }   // sprite natively faces left: the forward box is mirrored
  }
  function frameAt() { const T = timing(st.an); return { T, f: Math.min(st.f, T.n - 1) }; }
  function render() {
    if (!st.ready) return; const { T, f } = frameAt(), z = st.zoom, [x0, y0, x1, y1] = CROP, w = (x1 - x0), h = (y1 - y0);
    const live = !!(T.active && f >= T.active[0] && f <= T.active[1]); const jt = st.meta.anims[st.an] ? st.meta.anims[st.an].joints[f] : null;
    const cols = [['ORIGINAL (approved idle)', SRC.idle, 0, null], ['PREVIOUS ' + st.an, SRC['old_' + st.an], f, null], ['IMPROVED ' + st.an, SRC['new_' + st.an], f, jt]];
    const cv = $('anBig'); cv.width = (w * z + 12) * 3; cv.height = h * z + 22; const ctx = cv.getContext('2d'); ctx.fillStyle = '#0b0709'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.font = '12px Consolas'; ctx.textBaseline = 'top';
    cols.forEach((c, i) => { const ox = i * (w * z + 12) + 4; ctx.fillStyle = i === 2 ? '#9cf0c4' : '#f5b53a'; ctx.fillText(c[0], ox, 2); drawCell(ctx, c[1], c[2], z, ox, 18, { anchor: st.anchor, joints: i === 2 && st.joints ? c[3] : null, hit: st.hit && i > 0, mv: T.mv, live }); });
    const nv = $('anNative'); nv.width = (w + 6) * 3; nv.height = h + 4; const n = nv.getContext('2d'); n.imageSmoothingEnabled = false; n.fillStyle = '#0b0709'; n.fillRect(0, 0, nv.width, nv.height);
    cols.forEach((c, i) => { const ox = i * (w + 6) + 3; n.fillStyle = '#1b0e10'; n.fillRect(ox, 2, w, h); if (c[1]) n.drawImage(c[1], c[2] * CELL[0] + x0, y0, w, h, ox, 2, w, h); });
    $('anInfo').textContent = (typeof st.stage === 'string' && (B.creatures[st.stage].pendingAnims || []).includes(st.an) ? '[PENDING - placeholder sheet, final art not supplied]  ' : '') + st.an + '  frame ' + (f + 1) + '/' + T.n + '  (' + T.ticks[f] + ' ticks)  ' + (T.active ? (live ? 'ACTIVE hitbox frame' : 'active frames ' + (T.active[0] + 1) + '-' + (T.active[1] + 1)) : 'locomotion (no hitbox)') + (T.mv ? '   dmg ' + T.mv.dmg + '  box x' + T.mv.box.x + '..' + (T.mv.box.x + T.mv.box.w) + ' y' + T.mv.box.y + '..' + (T.mv.box.y + T.mv.box.h) : '   walk: 24-tick stride of ~30 px at speed ' + form().stats.speed);
  }
  let last = 0;
  function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (!st.ready) return; if (st.play) { const T = timing(st.an); st.acc += dt * 60 * st.speed; while (st.acc >= T.ticks[Math.min(st.f, T.n - 1)]) { st.acc -= T.ticks[Math.min(st.f, T.n - 1)]; st.f = (st.f + 1) % T.n; } } render(); }
  function build() {
    const p = document.createElement('div'); p.id = 'anPanel'; p.style.cssText = 'display:none;position:fixed;inset:0;background:#0b0709f2;z-index:50;overflow:auto;padding:10px;color:#d8d0c0;font:12px Consolas,monospace';
    p.innerHTML = '<div style="margin-bottom:6px"><b style="color:#ff3a2a">ANIMATION REVIEW (developer only)</b> <button id="anClose">close</button></div>' +
      '<div style="margin-bottom:6px"><label>stage <select id="anStage">' + [1, 2, 3, 4, 5, 6].map(n => '<option value="' + n + '"' + (n === 2 ? ' selected' : '') + '>' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n] + '</option>').join('') + ['butcher', 'leech', 'spitter', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'].map(c => '<option value="' + c + '">' + c.toUpperCase() + ' (championship)</option>').join('') + '</select></label> <label>animation <select id="anSel">' + KEYS.map(k => '<option>' + k + '</option>').join('') + '</select></label> <button id="anPrev">&lt; frame</button><button id="anPlay">play/pause</button><button id="anNext">frame &gt;</button> ' +
      '<label>speed <input type="range" id="anSpd" min="0.1" max="2" step="0.05" value="1"><span id="anSpdV">1</span></label> <label>zoom <input type="range" id="anZoom" min="2" max="8" step="1" value="4"><span id="anZoomV">4</span>x</label> ' +
      '<label><input type="checkbox" id="anAnch" checked> ground anchor</label><label><input type="checkbox" id="anJnt" checked> joints (improved)</label><label><input type="checkbox" id="anHit" checked> attack hitbox</label></div>' +
      '<div id="anInfo" style="margin-bottom:6px;color:#ffe08a"></div><canvas id="anBig" style="image-rendering:pixelated;background:#0a0608"></canvas><div style="margin:8px 0 2px;color:#f5b53a">native resolution (1x)</div><canvas id="anNative" style="image-rendering:pixelated;background:#0a0608"></canvas>';
    document.body.appendChild(p);
    $('anClose').onclick = () => { p.style.display = 'none'; }; $('anStage').onchange = async () => { st.stage = isNaN($('anStage').value) ? $('anStage').value : +$('anStage').value; await load(); }; $('anSel').onchange = () => { st.an = $('anSel').value; st.f = 0; st.acc = 0; };
    $('anPrev').onclick = () => { st.play = false; const T = timing(st.an); st.f = (st.f + T.n - 1) % T.n; }; $('anNext').onclick = () => { st.play = false; const T = timing(st.an); st.f = (st.f + 1) % T.n; }; $('anPlay').onclick = () => { st.play = !st.play; };
    $('anSpd').oninput = () => { st.speed = +$('anSpd').value; $('anSpdV').textContent = st.speed; }; $('anZoom').oninput = () => { st.zoom = +$('anZoom').value; $('anZoomV').textContent = st.zoom; };
    $('anAnch').onchange = () => { st.anchor = $('anAnch').checked; }; $('anJnt').onchange = () => { st.joints = $('anJnt').checked; }; $('anHit').onchange = () => { st.hit = $('anHit').checked; };
    addEventListener('keydown', e => { if (p.style.display === 'none' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; if (e.code === 'ArrowLeft') $('anPrev').click(); if (e.code === 'ArrowRight') $('anNext').click(); if (e.code === 'Space') { e.preventDefault(); $('anPlay').click(); } });
    return p;
  }
  addEventListener('DOMContentLoaded', () => {
    const panel = build(), btn = document.createElement('button'); btn.textContent = 'Animation review: stages I-VI + championship opponents (original / previous / improved)'; btn.style.cssText = 'margin:4px 0;display:block';
    const side = document.getElementById('side'); side.insertBefore(btn, side.children[2]); btn.onclick = async () => { panel.style.display = 'block'; if (!st.ready) await load(); };
    requestAnimationFrame(loop);
  });
  B.AnimReview = { render, open: async () => { document.getElementById('anPanel').style.display = 'block'; if (!st.ready) await load(); }, st };
})();
