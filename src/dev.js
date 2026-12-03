/* Developer testing room: animation viewer, training match with a dummy, overlays, timing tables, live telemetry. Dev only. */
(function () {
  const B = window.BTK, K = B.K, $ = id => document.getElementById(id);
  const g = window.game = new B.Game($('c'), { scale: 2, startState: 'match', onReady: ready });
  g.boot();
  const ids = Object.keys(B.creatures); let mode = 'train';
  const V = { f: null, playing: true, acc: 0, tick: 0 };
  function fill(sel, vals, cur) { sel.innerHTML = ''; vals.forEach(v => { const o = document.createElement('option'); o.textContent = v; o.value = v; if (v === cur) o.selected = true; sel.appendChild(o); }); }
  function ready() {
    fill($('selP'), ids, 'specimen007'); fill($('selO'), ids, 'leech'); fill($('vc'), ids, 'specimen007');
    g.muteSfx = true; start(); fillAnims(); timing();
    ['selP', 'selO'].forEach(i => $(i).onchange = () => { g.player = B.creatures[$('selP').value]; g.enemy = B.creatures[$('selO').value]; start(); timing(); });
    $('reset').onclick = start; addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat) start(); });
    document.querySelectorAll('input[name=mode]').forEach(r => r.onchange = () => { mode = r.value; if (mode === 'viewer') initViewer(); });
    $('diff').onchange = () => { if (g.ai) g.ai.set($('diff').value); };
    $('dmg').oninput = () => { $('dmgv').textContent = $('dmg').value; g.match.cfg.dmgMul = +$('dmg').value; };
    $('stm').oninput = () => { $('stmv').textContent = $('stm').value; g.match.cfg.stMul = +$('stm').value; };
    $('spd').oninput = () => { $('spdv').textContent = $('spd').value; g.speed = +$('spd').value; };
    $('pause').onchange = () => { g.paused = $('pause').checked; }; $('step').onclick = () => { g.paused = true; $('pause').checked = true; g.stepOnce = true; };
    ['oHit', 'oHurt', 'oAnchor', 'oPush'].forEach(i => $(i).onchange = ovl); ovl();
    ['ihp1', 'ist1', 'ihp2', 'ist2'].forEach(i => $(i).onchange = cfg);
    $('vc').onchange = () => { fillAnims(); initViewer(); }; $('va').onchange = initViewer;
    $('vprev').onclick = () => { V.playing = false; stepViewer(-1); }; $('vnext').onclick = () => { V.playing = false; stepViewer(1); }; $('vplay').onclick = () => { V.playing = !V.playing; };
    g.hooks.draw = ctx => { if (mode !== 'viewer') return false; drawViewer(ctx); return true; };
    g.hooks.tick = () => { if (mode === 'viewer') { tickViewer(); return true; } return false; };
    setInterval(info, 250);
  }
  function ovl() { g.debug = { hit: $('oHit').checked, hurt: $('oHurt').checked, anchor: $('oAnchor').checked, push: $('oPush').checked }; }
  function cfg() { const m = g.match; m.cfg.infiniteHp = [$('ihp1').checked, $('ihp2').checked]; m.cfg.infiniteSt = [$('ist1').checked, $('ist2').checked]; }
  function start() {
    g.newMatch({ timer: 999, dmgMul: +$('dmg').value, stMul: +$('stm').value }); const m = g.match;
    g.ai.set($('diff').value); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); m.fighters[0].x = 170; m.fighters[1].x = 310; cfg(); g.ghost = [1, 1];
    let jt = 0;
    g.dummy = (mm) => { const d = $('dummy').value, i = B.emptyInput(); if (d === 'cpu') return g.ai.input();
      if (d === 'crouch') i.crouch = true; if (d === 'block high') i.block = true; if (d === 'block low') { i.block = true; i.crouch = true; }
      if (d === 'jumper') { if (++jt % 90 === 0) { i.jump = i.pressed.jump = true; } }
      return i; };
    g.state = 'match'; g.menuSel = 0; mode = document.querySelector('input[name=mode]:checked').value; if (mode === 'viewer') initViewer();
  }
  // ---- timing table
  const phases = mv => { let s = 0, a = 0, r = 0; mv.ticks.forEach((t, i) => { if (i < mv.active[0]) s += t; else if (i <= mv.active[1]) a += t; else r += t; }); return [s, a, r]; };
  function timing() {
    let h = '';
    [g.player, g.enemy].forEach(d => { h += `<b class="hot">${d.name}</b><table><tr><th>move</th><th>lvl</th><th>start</th><th>active</th><th>recov</th><th>dmg</th><th>stun</th><th>block</th><th>sta</th><th>bio</th></tr>`;
      Object.entries(d.moves).forEach(([n, mv]) => { const [s, a, r] = phases(mv); h += `<tr><td>${mv.name || n}</td><td>${mv.level}</td><td>${s}</td><td>${a}</td><td>${r}</td><td>${mv.dmg}</td><td>${mv.hitstun}</td><td>${mv.blockstun}</td><td>${mv.stamina}</td><td>${mv.bioCost || '-'}</td></tr>`; }); h += '</table>'; });
    $('timing').innerHTML = h;
  }
  // ---- viewer
  function fillAnims() { const d = B.creatures[$('vc').value]; fill($('va'), Object.keys(d.anims)); }
  function initViewer() {
    const d = B.creatures[$('vc').value], a = $('va').value; V.def = d; V.anim = a; V.tick = 0;
    const f = V.f = new B.Fighter(d, 0, { cfg: { infiniteSt: [0, 0], infiniteHp: [0, 0], stMul: 1, dmgMul: 1 }, tele() {}, sfx() {}, pop() {} }); f.x = 240; f.facing = 1; f.state = 'idle'; f.setAnim(a);
    const mv = Object.entries(d.moves).find(([n, m]) => m.anim === a); V.mv = mv ? mv[0] : null;
    if (V.mv) { f.state = 'move'; f.moveId = V.mv; f.seq = 0; f.tick = 0; }
    f.animT = 0;
  }
  function stepViewer(dir) {
    const f = V.f, d = V.def; if (!f) return;
    if (V.mv) { const mv = d.moves[V.mv]; f.seq = (f.seq + dir + mv.seq.length) % mv.seq.length; f.tick = 0; }
    else { const a = d.anims[V.anim], t = a.ticks || 4; f.animT = (Math.floor(f.animT / t) + dir + a.frames) % a.frames * t; }
  }
  function tickViewer() {
    const f = V.f; if (!f || !V.playing) return; V.acc += +$('vs').value; if (V.acc < 1) return; V.acc -= 1;
    if (V.mv) { const mv = V.def.moves[V.mv]; if (++f.tick >= mv.ticks[f.seq]) { f.tick = 0; f.seq = (f.seq + 1) % mv.seq.length; } } else f.animT++;
  }
  function drawViewer(ctx) {
    const R = B.Render, f = V.f; if (!f) return; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, 480, 270); R.arena(ctx, 5);
    f.y = K.GROUND; f.lift = V.mv && V.def.moves[V.mv].lift ? V.def.moves[V.mv].lift[f.seq] : 0; f.x = 240;
    R.fighter(ctx, f);
    if (g.debug.hurt) { const h = f.hurt; ctx.strokeStyle = '#4ed08a'; ctx.strokeRect(h.x + 0.5, h.y + 0.5, h.w, h.h); }
    if (g.debug.hit && V.mv) { const w = B.boxWorld(V.def.moves[V.mv].box, f.x, f.y - f.lift, 1); ctx.strokeStyle = f.activeNow ? '#ff3a2a' : '#7a3a3a'; ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w, w.h); }
    if (g.debug.anchor) { ctx.fillStyle = '#ff0'; ctx.fillRect(237, K.GROUND, 7, 1); ctx.fillRect(240, K.GROUND - 3, 1, 7); }
    if (g.debug.push) { ctx.strokeStyle = '#4a90e0'; ctx.strokeRect(240 - f.stats.push + 0.5, K.GROUND - 8.5, f.stats.push * 2, 8); }
  }
  function info() {
    const F = g.fps; $('fps').textContent = `FPS ${(1000 / F.avg).toFixed(0)}   frame ${F.avg.toFixed(1)} ms   worst ${F.worst.toFixed(1)} ms   draw ${(F.draw || 0).toFixed(2)} ms`;
    if (mode === 'viewer' && V.f) { const f = V.f, d = V.def, a = d.anims[V.anim]; let s = `${d.name} / ${V.anim} - sheet frame ${f.frame() + 1}/${a.frames}`;
      if (V.mv) { const mv = d.moves[V.mv], [st, ac, re] = phases(mv); s += `<br>seq ${f.seq + 1}/${mv.seq.length} tick ${f.tick + 1}/${mv.ticks[f.seq]} - ${f.seq < mv.active[0] ? 'STARTUP' : f.seq <= mv.active[1] ? '<b class="hot">ACTIVE (damaging)</b>' : 'RECOVERY'}<br>startup ${st} / active ${ac} / recovery ${re} ticks<br>hitbox ${JSON.stringify(mv.box)}`; } $('vinfo').innerHTML = s; }
    const m = g.match; if (m) { const [p, o] = m.fighters; $('tele').textContent = `phase ${m.phase}  P1 ${p.state} hp ${p.hp.toFixed(0)} st ${p.st.toFixed(0)} bio ${p.bio.toFixed(0)}  |  opp ${o.state} hp ${o.hp.toFixed(0)} st ${o.st.toFixed(0)} bio ${o.bio.toFixed(0)}\n` + JSON.stringify(m.stats[0]) + '\n' + JSON.stringify(m.stats[1]); }
  }
})();
