/* Developer testing room (dev only; the player build never loads this): six forms, collision/camera overlays, animation viewer,
   original-vs-corrected comparison, training chamber, evolution, arena width, stat editing. */
(function () {
  const B = window.BTK, K = B.K, R = () => B.Render, $ = id => document.getElementById(id);
  const g = window.game = new B.Game($('c'), { scale: 2, startState: 'match', onReady: () => Promise.all(['butcher', 'spitter', 'vesper'].map(k => R2().loadOpponent(B.creatures[k], B.LAB.champ.find(e => e.id === k)))).then(ready) });
  function R2() { return B.Render; }
  g.boot(); B.Save.save = () => {};   // the developer room never writes the campaign save
  const ids = B.FORM_ORDER.concat(['leech', 'leechFirst', 'butcher', 'spitter', 'vesper', 'jug3', 'jug4', 'jug5', 'jug6', 'nm3', 'nm4', 'nm5', 'nm6', 'bastion', 'ravager', 'myceliarch', 'sovereign']); let mode = 'train';
  const V = { f: null, playing: true, acc: 0, tick: 0, orig: {} };
  function fill(sel, vals, cur) { sel.innerHTML = ''; vals.forEach(v => { const o = document.createElement('option'); o.textContent = v; o.value = v; if (v === cur) o.selected = true; sel.appendChild(o); }); }
  const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src + '?v=' + B.VERSION; });
  function ready() {
    fill($('selP'), ids, 'stage2'); fill($('selO'), ids, 'leechFirst'); fill($('vc'), ids, 'stage2');
    g.muteSfx = true; g.player = B.creatures.stage2; g.enemy = B.creatures.leechFirst; start(); fillAnims(); timing(); colText();
    const ensure = k => { const d = B.creatures[k]; if (!d || (d.sheets && d.sheets.idle)) return Promise.resolve(); return R2().loadOpponent(d, (B.LAB.champ || []).find(e => e.id === k || e.creature === k) || null); };      // the later champions load their sheets on demand
    ['selP', 'selO'].forEach(i => $(i).onchange = () => Promise.all([ensure($('selP').value), ensure($('selO').value)]).then(() => { g.player = B.creatures[$('selP').value]; g.enemy = B.creatures[$('selO').value]; start(); timing(); colText(); }));
    $('combatLoad').onclick = () => {
      const stage = $('combatPreset').value, gene = $('combatGene').value;
      $('selP').value = stage; $('selO').value = stage === 'stage2' ? 'leechFirst' : 'butcher';
      B.K.POLISH.enabled = $('combatPolish').checked;
      const lab = B.Lab.lab(), original = lab.adapt; lab.adapt = gene ? { [gene]: 2 } : {};
      try { g.player = B.Lab.bred(B.creatures[stage]); } finally { lab.adapt = original; }
      g.enemy = B.creatures[$('selO').value]; $('dummy').value = 'cpu'; $('p1ctl').value = 'human'; start(); timing(); colText();
    };
    $('combatPolish').onchange = () => { B.K.POLISH.enabled = $('combatPolish').checked; start(); };
    $('selArena') && ($('selArena').onchange = start); $('preVesper') && ($('preVesper').onclick = () => { const e = B.LAB.champ.find(x => x.id === 'vesper'); g.introSeen = {}; const d = B.creatures[e.creature]; Promise.all([B.Arena.use('hollow'), B.Render.loadOpponent(d, e)]).then(() => g.beginIntro(e)); }); $('preSpitter') && ($('preSpitter').onclick = () => { const e = B.LAB.champ.find(x => x.id === 'spitter'); g.introSeen = {}; const d = B.creatures[e.creature]; Promise.all([B.Arena.use('corrosion'), B.Render.loadOpponent(d, e)]).then(() => g.beginIntro(e)); });
    B.PREVIEW = true;      // previews never write the campaign save
    const pre = id => { const e = B.LAB.champ.find(x => x.id === id), d = B.creatures[e.creature]; g.introSeen = {}; Promise.all([B.Render.loadOpponent(d, e), B.Render.loadIntroArt(e), e.arena && B.Arena ? B.Arena.use(e.arena) : null]).then(() => g.beginIntro(e)); };
    $('preLeech') && ($('preLeech').onclick = () => pre('leech')); $('preButcher') && ($('preButcher').onclick = () => pre('butcher'));
    $('pvIntro') && ($('pvIntro').onclick = () => g.beginCine('intro', () => start())); document.querySelectorAll('.pvEnd').forEach(b => { b.onclick = () => g.beginCine(b.dataset.e, () => start()); }); $('pvEnding') && ($('pvEnding').onclick = () => g.beginCine('ending', () => start()));
    const hit = n => { const m = g.match; if (!m || g.state === 'cine') return; const a = m.fighters[0], d = m.fighters[1], mv = a.def.moves.attack, box = { x: d.x - 10, y: d.y - 60, w: 20, h: 40 }; a.moveId = 'attack'; for (let i = 0; i < n; i++) m.strike(a, d, mv, box, box, null); };
    $('pvCombo') && ($('pvCombo').onclick = () => { start(); const w = setInterval(() => { if (g.match && g.match.phase === 'fight') { clearInterval(w); hit(3); } }, 100); });
    $('pvCallouts') && ($('pvCallouts').onclick = () => { const m = g.match; if (!m) return; ['COUNTER HIT', 'PUNISH', 'GUARD BREAK', 'AIR COMBO', 'SPECIAL READY'].forEach((t, i) => setTimeout(() => m.callout(t, '#ffb040', i), i * 700)); });
    $('pvLadder') && ($('pvLadder').onclick = () => { B.Lab.enter(g); B.Lab.ui.open = 'terminal'; B.Lab.ui.tab.terminal = 'champ'; });
    $('reset').onclick = start; addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') start(); });
    document.querySelectorAll('input[name=mode]').forEach(r => r.onchange = () => setMode(r.value));
    $('diff').onchange = () => { if (g.ai) g.ai.set($('diff').value); };
    ['p1ctl', 'aprof'].forEach(i => $(i).onchange = start);
    setInterval(aiPanel, 120);
    $('dmg').oninput = () => { $('dmgv').textContent = $('dmg').value; if (g.match) g.match.cfg.dmgMul = +$('dmg').value; };
    $('stm').oninput = () => { $('stmv').textContent = $('stm').value; if (g.match) g.match.cfg.stMul = +$('stm').value; };
    $('spd').oninput = () => { $('spdv').textContent = $('spd').value; g.speed = +$('spd').value; };
    $('pause').onchange = () => { g.paused = $('pause').checked; }; $('step').onclick = () => { g.paused = true; $('pause').checked = true; g.stepOnce = true; };
    ['oHit', 'oHurt', 'oAnchor', 'oPush', 'oCam'].forEach(i => $(i).onchange = ovl); ovl();
    ['ihp1', 'ist1', 'ihp2', 'ist2'].forEach(i => $(i).onchange = cfg);
    $('vc').onchange = () => { fillAnims(); initViewer(); }; $('va').onchange = initViewer;
    $('vprev').onclick = () => { V.playing = false; stepViewer(-1); }; $('vnext').onclick = () => { V.playing = false; stepViewer(1); }; $('vplay').onclick = () => { V.playing = !V.playing; };
    [['v1', 1], ['v2', 0.5], ['v4', 0.25]].forEach(([i, v]) => $(i).onclick = () => { $('vs').value = v; });
    // lineage preview: replays the divergence screen / mutation sequence on top of the room; nothing is ever saved (Save.save is disabled here and the replay path never applies a mutation)
    const GENE = { none: { fights: 0 }, defensive: { fights: 4, block: 14, guardBreak: 4, heavy: 10 }, agile: { fights: 4, evade: 12, aerial: 6, punish: 6 }, devourer: { fights: 4, feed: 8, varied: 8, extract: 2 } };
    const lnBack = () => { g.dv = null; g.mu = null; g.state = 'match'; g.paused = false; };
    $('lnMut').onclick = () => { B.Lineage.dev = true; g.devBack = lnBack; B.Lineage.startMutation(g, $('lnSel').value, true); };
    $('evo').onclick = () => evolveBy(1); $('devo').onclick = () => evolveBy(-1);
    $('aw').oninput = () => { $('awv').textContent = $('aw').value; arenaW(); };
    $('applystats').onclick = () => { applyStats(); start(); };
    $('orgSpawn').onclick = () => { if (g.train) { g.train.org.state = 'gone'; g.train.org.respawn = 1; } };
    $('orgFeed').onclick = () => { if (g.train) g.train.biomass = Math.min(B.TRAIN.goal, g.train.biomass + 20); };
    $('orgFull').onclick = () => { if (g.train) g.train.biomass = B.TRAIN.goal; };
    $('orgReset').onclick = () => { g.startTraining(); g.train.on('sfx', () => {}); };
    $('colapply').onclick = colApply; $('colcopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('colj').value); $('colmsg').textContent = 'copied'; };
    g.hooks.draw = ctx => { if (mode === 'assets') { drawAssets(ctx); return true; } if (mode === 'viewer') { drawViewer(ctx); return true; } if (mode === 'compare') { drawCompare(ctx); return true; } return false; };
    g.hooks.tick = () => { if (mode === 'viewer' || mode === 'compare') { tickViewer(); return true; } return false; };
    fill($('hForm'), B.FORM_ORDER.slice(0, 5), B.FORM_ORDER[0]);
    const hs = () => { const f = B.STAGES[B.FORM_ORDER.indexOf($('hForm').value) + 1] || B.STAGES[1]; return f; };
    const hunt = async () => { g.muteSfx = true; const sec = $('hSector').value; if (sec === 'S02') await R().loadDrain(); g.startHunt(hs(), { sector: sec, preview: sec === 'S02' }); g.hunt.on('sfx', () => {}); hcfg(); };
    function hcfg() { const h = g.hunt; if (!h) return; h.cam.k = +$('hk').value; h.cam.dead = +$('hdz').value; h.cam.lookDist = +$('hla').value; const P = h.lv.parallax; document.querySelectorAll('.hp').forEach(e => { P[e.dataset.k] = +e.value; e.nextElementSibling.textContent = e.value; }); $('hkv').textContent = $('hk').value; $('hdzv').textContent = $('hdz').value; $('hlav').textContent = $('hla').value; }
    document.querySelectorAll('.hp,#hk,#hdz,#hla').forEach(e => e.oninput = hcfg);
    document.querySelectorAll('.hl').forEach(e => e.onchange = () => { R().hunt.layers[+e.dataset.i] = e.checked; });
    $('hRestart').onclick = () => { mode = 'hunt'; document.querySelector('input[value=hunt]').checked = true; hunt(); }; $('hForm').onchange = () => { if (mode === 'hunt') hunt(); };
    $('hGate').onclick = () => { if (g.hunt) g.hunt.openGate(!g.hunt.gateOpen); };
    $('hSector').onchange = () => { if (mode === 'hunt') hunt(); };
    $('hExtract').onclick = () => { if (g.hunt) { g.hunt.f.x = g.hunt.lv.id === 'S02' ? 3660 : 1800; g.hunt.cam.snap(g.hunt.f); g.hunt.emit('extract', {}); g.hunt.flash = 'EXTRACTED'; } };
    $('oTerr').onchange = ovl; const H = () => g.hunt;
    $('eSpawn').onclick = () => { const h = H(); if (!h) return; const e = new B.Enemy($('eType').value, h.f.x + 90 * h.f.facing, h, { dir: -h.f.facing, hpMul: h.diff }); e.state = 'idle'; h.enemies.push(e); };
    $('eClear').onclick = () => { const h = H(); if (h) { h.enemies = []; h.pending = []; } };
    $('dDrop').onclick = () => { const h = H(); if (h) h.loot.push({ x: h.f.x + 50 * h.f.facing, y: h.f.y - 30, vx: 0.5 * h.f.facing, vy: -3, kind: $('dKind').value, t: 0, rest: false }); };
    $('dKill').onclick = () => { const h = H(); if (!h) return; const e = h.enemies.filter(x => !x.dead).sort((a, b) => Math.abs(a.x - h.f.x) - Math.abs(b.x - h.f.x))[0]; if (e) { e.damage(999, h.f.facing); h.killed(e); } };
    $('wdiff').oninput = () => { $('wdv').textContent = $('wdiff').value; if (H()) H().diff = +$('wdiff').value; };
    $('wStart').onclick = () => { const h = H(); if (!h) return; const i = h.waveState.findIndex(w => !w.started); if (i >= 0) { if (h.lv.waves[i].deep) h.openGate(true); h.startWave(i); } };
    $('hInfHp').onclick = () => { const h = H(); if (h) { h.cfg.infiniteHp[0] = !h.cfg.infiniteHp[0]; h.cfg.infiniteSt[0] = h.cfg.infiniteHp[0]; h.say('INFINITE HP ' + (h.cfg.infiniteHp[0] ? 'ON' : 'OFF'), 90); } };
    const fillAn = () => fill($('aAn'), Object.keys(B.enemyAtlas[$('aCr').value].anims)); $('aCr').onchange = fillAn; fillAn();
    setInterval(() => { const h = H(); if (h && $('eFreeze').checked) h.enemies.forEach(e => { if (!e.dead && e.state !== 'spawn') { e.cd = 99; e.vx = 0; } }); }, 16);
    setInterval(info, 250);
  }
  function setMode(m) { mode = m; if (m === 'hunt') { $('hRestart').onclick(); return; } if (m === 'assets') return; if (m === 'viewer' || m === 'compare') initViewer(); if (m === 'chamber') { g.startTraining(); g.train.on('sfx', () => {}); } else if (m === 'train') start(); }
  function ovl() { g.debug = { hit: $('oHit').checked, hurt: $('oHurt').checked, anchor: $('oAnchor').checked, push: $('oPush').checked, cam: $('oCam').checked, terrain: $('oTerr') && $('oTerr').checked }; }
  function cfg() { const m = g.match; if (!m) return; m.cfg.infiniteHp = [$('ihp1').checked, $('ihp2').checked]; m.cfg.infiniteSt = [$('ist1').checked, $('ist2').checked]; }
  function arenaW() {
    const w = +$('aw').value, c = K.WW / 2, l = c - w / 2 + K.LEFT, r = c + w / 2 - K.LEFT; if (g.match) { g.match.bounds = { l, r }; g.match.fighters.forEach(f => { f.x = Math.max(l, Math.min(r, f.x)); }); }
    g.cam.bounds = { l: c - w / 2, r: c + w / 2 }; g.cam.snap(g.match ? g.match.fighters : []);
  }
  function applyStats() { const d = g.player, o = g.enemy; if ($('php').value) d.stats.hp = +$('php').value; if ($('ohp').value) o.stats.hp = +$('ohp').value; }
  function start() {
    if (g.state === 'training') g.state = 'match';
    g.newMatch({ timer: 999, dmgMul: +$('dmg').value, stMul: +$('stm').value }); const m = g.match; $('php').value = g.player.stats.hp; $('ohp').value = g.enemy.stats.hp;
    g.ai.set($('diff').value); g.ai.setProfile($('aprof').value === 'auto' ? null : $('aprof').value);
    // player side: a human, or the same utility AI the opponents use (watch it fight the opponent AI)
    const pc = $('p1ctl').value; g.ai0 = pc === 'human' ? null : new B.AI(m, 0, pc.replace('AI ', ''), 'default'); g.hooks.input = g.ai0 ? () => g.ai0.input() : null;
    m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); m.fighters[0].x = 540; m.fighters[1].x = 660; cfg(); g.ghost = [1, 1];
    $('psp') && (g.match.fighters[0].stats.speed = g.player.stats.speed * +$('psp').value); arenaW(); g.cam.snap(m.fighters);
    let jt = 0;
    g.dummy = (mm) => { const d = $('dummy').value, i = B.emptyInput(); if (d === 'cpu') return g.ai.input();
      if (d === 'crouch') i.crouch = true; if (d === 'block high') i.block = true; if (d === 'block low') { i.block = true; i.crouch = true; }
      if (d === 'jumper') { if (++jt % 90 === 0) { i.jump = i.pressed.jump = true; } }
      { const k = { 'repeat spit': 'high', 'repeat barrage': 'sp1', 'repeat bite': 'atk', 'repeat slash': 'atk', 'repeat double slash': 'high', 'repeat dive': 'sp1', 'repeat glide': 'sp2' }[d]; if (k && mm.phase === 'fight' && ++jt % 150 === 1) i[k] = i.pressed[k] = true; }
      return i; };
    if (B.Arena) { const ar = $('selArena') && $('selArena').value; if (ar) B.Arena.use(ar); else B.Arena.stop(); }      // the developer room can host any arena (data/arenas.js); a rematch keeps it
    g.state = 'match'; g.menuSel = 0; if (mode === 'chamber') { g.startTraining(); g.train.on('sfx', () => {}); }
    $('pspv').textContent = $('psp').value;
  }
  $('psp') && setTimeout(() => $('psp').oninput = () => { $('pspv').textContent = $('psp').value; if (g.match) g.match.fighters[0].stats.speed = g.player.stats.speed * +$('psp').value; }, 0);
  /** AI decision visibility: what the opponent AI currently does and WHY, from the data it actually used (its delayed view, never the live opponent) */
  function aiPanel() {
    const el = $('aidbg'); if (!el) return; const a = g.ai, m = g.match; if (!a || !m || mode !== 'train') { el.textContent = '-'; return; }
    const d = a.dbg, f = m.fighters[1], pr = a.profile(f.def), e = a.ev.slice(-8).map(x => x.k).join(' ');
    el.textContent = [
      'profile   ' + pr.name + (pr.enabled === false ? ' (design only)' : '') + '  level ' + a.level,
      'action    ' + (a.cur ? a.cur.id : '-') + '  (' + d.why + ')',
      'scores    ' + d.scores.map(x => x.id + ' ' + x.s).join(' | '),
      'perceives dist ' + d.obs.dx + '  state ' + d.obs.state + '  move ' + d.obs.move + '  air ' + d.obs.air + '  threat ' + d.obs.threat + '  (view is ' + d.obs.delay + ' ticks old)',
      'own       hp ' + d.res.hp + '%  stamina ' + d.res.st + '%  bio ' + d.res.bio,
      'learned   ' + Object.keys(a.adapt).map(k => k + ' ' + a.adapt[k].toFixed(2)).join('  '),
      'last seen ' + (e || '-'),
      'stats P1  jumps ' + m.stats[0].jumps + ' airHit ' + m.stats[0].airHit + ' tired ' + m.stats[0].tired + ' aerials ' + m.stats[0].aerials].join('\n');
  }
  function evolveBy(d) { const i = ids.indexOf($('selP').value), j = Math.max(0, Math.min(5, i + d)); if (i > 5) return; $('selP').value = ids[j]; $('selP').onchange(); }
  // ---- collision profile editor
  function colText() { const d = g.player; $('colj').value = JSON.stringify(d.col); $('colmsg').textContent = d.name; }
  function colApply() { try { const c = JSON.parse($('colj').value); if (!c.push || !c.hurt) throw new Error('needs push + hurt'); g.player.col = c; $('colmsg').textContent = 'applied live to ' + g.player.name; } catch (e) { $('colmsg').textContent = 'invalid: ' + e.message; } }
  // ---- timing table
  const phases = mv => { let s = 0, a = 0, r = 0; mv.ticks.forEach((t, i) => { if (i < mv.active[0]) s += t; else if (i <= mv.active[1]) a += t; else r += t; }); return [s, a, r]; };
  function timing() {
    let h = '';
    [g.player, g.enemy].forEach(d => { h += `<b class="hot">${d.name}</b> ${d.temp ? '<i>(temporary art states)</i>' : ''}<table><tr><th>move</th><th>lvl</th><th>start</th><th>active</th><th>recov</th><th>dmg</th><th>stun</th><th>block</th><th>sta</th><th>bio</th></tr>`;
      Object.entries(d.moves).forEach(([n, mv]) => { const [s, a, r] = phases(mv); h += `<tr><td>${mv.name || n}</td><td>${mv.level}</td><td>${s}</td><td>${a}</td><td>${r}</td><td>${mv.dmg}</td><td>${mv.hitstun}</td><td>${mv.blockstun}</td><td>${mv.stamina}</td><td>${mv.bioCost || '-'}</td></tr>`; }); h += '</table>'; });
    $('timing').innerHTML = h;
  }
  // ---- viewer / comparison
  function fillAnims() { const d = B.creatures[$('vc').value]; fill($('va'), Object.keys(d.anims)); }
  async function origSheet(d, a) {
    const key = (d.origDir || `assets/sprites_orig/${d.id}/`) + a + '.png'; if (V.orig[key] === undefined) V.orig[key] = await loadImg(key); return V.orig[key];
  }
  function initViewer() {
    const d = B.creatures[$('vc').value], a = $('va').value; V.def = d; V.anim = a; V.tick = 0; V.acc = 0;
    const f = V.f = new B.Fighter(d, 0, { cfg: { infiniteSt: [0, 0], infiniteHp: [0, 0], stMul: 1, dmgMul: 1 }, tele() {}, sfx() {}, pop() {} }); f.x = 240; f.facing = 1; f.state = 'idle'; f.setAnim(a);
    const mv = Object.entries(d.moves).find(([n, m]) => m.anim === a); V.mv = mv ? mv[0] : null;
    if (V.mv) { f.state = 'move'; f.moveId = V.mv; f.seq = 0; f.tick = 0; }
    f.animT = 0; V.origImg = null; V.origOk = false; if (mode === 'compare') origSheet(d, a).then(im => { V.origImg = im; V.origOk = true; });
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
    const f = V.f; if (!f) return; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, 480, 270); R().arena(ctx, 360, 0, 5);
    f.y = K.GROUND; f.lift = V.mv && V.def.moves[V.mv].lift ? V.def.moves[V.mv].lift[f.seq] : 0; f.x = 240; ctx.save(); ctx.translate(-0, 0);
    R().fighter(ctx, f); ctx.translate(0, 0);
    if (g.debug.hurt) f.hurts.forEach(h => { ctx.strokeStyle = '#4ed08a'; ctx.strokeRect(h.x0 + 0.5, h.y0 + 0.5, h.x1 - h.x0, h.y1 - h.y0); });
    if (g.debug.push) { const p = f.pushRect; ctx.strokeStyle = '#4a90e0'; ctx.strokeRect(p.x0 + 0.5, p.y0 + 0.5, p.x1 - p.x0, p.y1 - p.y0); }
    if (g.debug.hit && V.mv) { const w = f.hitRect; ctx.strokeStyle = f.activeNow ? '#ff3a2a' : '#7a3a3a'; ctx.strokeRect(w.x0 + 0.5, w.y0 + 0.5, w.x1 - w.x0, w.y1 - w.y0); }
    if (g.debug.anchor) { ctx.fillStyle = '#ff0'; ctx.fillRect(237, K.GROUND, 7, 1); ctx.fillRect(240, K.GROUND - 3, 1, 7); }
    ctx.restore();
  }
  function drawCompare(ctx) {
    const f = V.f, d = V.def; if (!f) return; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, 480, 270); R().arena(ctx, 360, 0, 5);
    const Rn = R(), [cw, ch] = d.cell, [ax, ay] = d.anchor, fi = f.frame(), flip = d.nativeFacing !== 1;   // both shown facing right
    const draw = (sheet, cx, label, col) => {
      if (!sheet) { Rn.text(ctx, 'NO ORIGINAL SHEET FOR THIS ANIMATION', cx, 120, '#a8905a', { align: 'center' }); return; }
      ctx.save(); ctx.translate(cx, K.GROUND); if (flip) { ctx.scale(-1, 1); ctx.drawImage(sheet, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); } else ctx.drawImage(sheet, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); ctx.restore();
      ctx.fillStyle = '#ffff00'; ctx.fillRect(cx - 3, K.GROUND, 7, 1); ctx.strokeStyle = 'rgba(255,255,0,0.35)'; ctx.beginPath(); ctx.moveTo(0, K.GROUND + 0.5); ctx.lineTo(480, K.GROUND + 0.5); ctx.stroke();
      Rn.text(ctx, label, cx, 40, col, { align: 'center', outline: true });
    };
    const orig = V.origImg, fixed = d.sheets[V.anim];
    draw(orig, 120, 'ORIGINAL', '#ff8060'); draw(fixed, 360, 'CORRECTED', '#4ed08a');
    Rn.text(ctx, `${d.name}  /  ${V.anim}  /  frame ${fi + 1}`, 240, 16, '#f5b53a', { align: 'center' }); Rn.text(ctx, 'yellow line = ground; watch foot slide, size pulsing and flicker', 240, 28, '#a8905a', { align: 'center' });
    const ay2 = d.cell[1]; ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, K.GROUND - Math.round(ay * 0.0) - 0, 0, 0);
  }
  const BG = { dark: '#0a0608', green: '#1d4a30', rust: '#6a3a1e', white: '#e8e8e8', magenta: '#ff00ff' }; let aPage = 0;
  function drawAssets(ctx) {
    const Rn = R(), A = B.feedingAtlas.rects, kinds = ['terrain', 'props', 'fg']; ctx.fillStyle = BG[$('aBg').value]; ctx.fillRect(0, 0, K.W, K.H);
    { const c = $('aCr').value, an = $('aAn').value, m = B.enemyAtlas[c], a2 = m.anims[an], sh = Rn.eSheets[c][an]; if (sh) { const [cw, ch] = m.cell, t = g.t, fi = a2.loop ? Math.floor(t * a2.fps / 60) % a2.n : Math.min(a2.n - 1, Math.floor((t % 180) * a2.fps / 60));
      ctx.drawImage(sh, fi * cw, 0, cw, ch, 380, 20, cw, ch); ctx.drawImage(sh, fi * cw, 0, cw, ch, 380, 20 + ch + 4, cw, ch); for (let i = 0; i < a2.n; i++) ctx.drawImage(sh, i * cw, 0, cw, ch, 4 + i * (cw + 2) % 470, 214 + 0, cw, ch);
      Rn.text(ctx, c + ' / ' + an + ' ' + a2.n + 'f @' + a2.fps, 380, 8, '#f5b53a', { shadow: false }); } }
    let x = 4, y = 4, rowH = 0; kinds.forEach(k => { Object.keys(A[k]).forEach(id => { const r = A[k][id]; if (x + r[2] > K.W - 4) { x = 4; y += rowH + 4; rowH = 0; } if (y + r[3] > K.H) return; ctx.drawImage(Rn.fAtlas, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); x += r[2] + 4; rowH = Math.max(rowH, r[3]); }); });
  }
  function info() {
    const F = g.fps; $('fps').textContent = `FPS ${(1000 / F.avg).toFixed(0)}   frame ${F.avg.toFixed(1)} ms   worst ${F.worst.toFixed(1)} ms   draw ${(F.draw || 0).toFixed(2)} ms   camera x ${g.cam.x.toFixed(1)} / world ${K.WW}`;
    if ((mode === 'viewer' || mode === 'compare') && V.f) { const f = V.f, d = V.def, a = d.anims[V.anim]; let s = `${d.name} / ${V.anim} - sheet frame ${f.frame() + 1}/${a.frames}`;
      if (V.mv) { const mv = d.moves[V.mv], [st, ac, re] = phases(mv); s += `<br>seq ${f.seq + 1}/${mv.seq.length} tick ${f.tick + 1}/${mv.ticks[f.seq]} - ${f.seq < mv.active[0] ? 'STARTUP' : f.seq <= mv.active[1] ? '<b class="hot">ACTIVE (damaging)</b>' : 'RECOVERY'}<br>startup ${st} / active ${ac} / recovery ${re} ticks<br>hitbox ${JSON.stringify(mv.box)}`; } $('vinfo').innerHTML = s; }
    if (g.state === 'hunt' && g.hunt) { const h = g.hunt, c = h.cam; $('tele').textContent = `HUNT  ${h.zoneName}  x ${h.f.x.toFixed(0)} y ${h.f.y.toFixed(0)} ${h.f.state}  cam ${c.x.toFixed(1)},${c.y.toFixed(1)} look ${c.look.toFixed(0)}  gate ${h.gateOpen ? 'open' : 'closed'}  hp ${h.f.hp.toFixed(0)}  prompt ${h.prompt}`; return; }
    if (g.state === 'training' && g.train) { const t = g.train; $('tele').textContent = `TRAINING  biomass ${t.biomass.toFixed(1)}/${B.TRAIN.goal}  kills ${t.kills}  organism ${t.org.state} hp ${t.org.hp.toFixed(1)}  player hp ${t.f.hp.toFixed(1)} st ${t.f.st.toFixed(0)}  ${t.f.state}`; return; }
    const m = g.match; if (m) { const [p, o] = m.fighters; $('tele').textContent = `phase ${m.phase}  P1 ${p.state} hp ${p.hp.toFixed(0)} st ${p.st.toFixed(0)} bio ${p.bio.toFixed(0)}  |  opp ${o.state} hp ${o.hp.toFixed(0)} st ${o.st.toFixed(0)} bio ${o.bio.toFixed(0)}  |  separation ${Math.abs(p.x - o.x).toFixed(0)}/${K.MAXSEP}  order ${m.order}\n` + JSON.stringify(m.stats[0]) + '\n' + JSON.stringify(m.stats[1]); }
  }
})();
