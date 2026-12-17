/* Game shell: loop, screens (title, controls, match, pause, end), overlays. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, In = B.Input, A = B.Audio;
  const SETTINGS = { difficulty: 'normal', volume: 0.5, timer: 60, vol: { master: 0.5, music: 0.7, amb: 0.7, sfx: 0.9 } };
  try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('btk.settings') || '{}')); } catch (e) {}
  const applyVol = () => { const v = SETTINGS.vol = Object.assign({ master: 0.5, music: 0.7, amb: 0.7, sfx: 0.9 }, SETTINGS.vol || {}); if (!SETTINGS.vol.set && SETTINGS.volume !== 0.5) v.master = SETTINGS.volume; Object.keys(v).forEach(k => { if (typeof v[k] === 'number') A.v[k] = v[k]; }); A.vol = A.v.master; },
  saveSettings = () => { try { localStorage.setItem('btk.settings', JSON.stringify(SETTINGS)); } catch (e) {} };

  class Game {
    constructor(canvas, opts) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.ctx.imageSmoothingEnabled = false; this.opts = opts || {};
      this.state = 'loading'; this.t = 0; this.acc = 0; this.last = 0; this.sel = 0; this.menuSel = 0; this.progress = 0; this.fps = { dt: 0, avg: 16.7, worst: 0, frames: 0 };
      this.player = B.creatures.stage2; this.enemy = B.creatures.leechFirst; this.cam = new B.Camera(); this.mode = 'free'; this.debug = {}; this.speed = 1; this.paused = false; this.stepOnce = false;
      this.title = null; this.match = null; this.ai = null; this.dummy = null; this.hooks = {};
      window.addEventListener('resize', () => this.fit()); if (window.visualViewport) visualViewport.addEventListener('resize', () => this.fit()); document.addEventListener('visibilitychange', () => { if (document.hidden) { In.clearAll(); if (this.state === 'match' || this.state === 'training' || this.state === 'hunt' || this.state === 'exped') this.pause(); } }); window.addEventListener('blur', () => { if (this.state === 'match' || this.state === 'training' || this.state === 'hunt' || this.state === 'exped') this.pause(); });
      this.fit();
    }
    fit() { const touch = navigator.maxTouchPoints > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches), vp = window.visualViewport, style = getComputedStyle(document.body), w = (vp ? vp.width : innerWidth) - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0), h = (vp ? vp.height : innerHeight) - parseFloat(style.paddingTop || 0) - parseFloat(style.paddingBottom || 0); const s = this.opts.scale || (touch ? Math.min(w / K.W, h / K.H) : Math.max(1, Math.floor(Math.min(w / K.W, h / K.H)))); this.scale = s; this.canvas.style.width = K.W * s + 'px'; this.canvas.style.height = K.H * s + 'px'; }
    async boot() {
      In.load(); In.attach(window); applyVol();
      const pos = e => { const r = this.canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) * K.W / r.width), Math.floor((e.clientY - r.top) * K.H / r.height)]; };
      this.canvas.addEventListener('pointermove', e => { const [x, y] = pos(e); B.Lab.move(x, y); B.Lineage.move(x, y); if (e.buttons & 1 && this.state === 'lab' && B.Lab.drag) B.Lab.drag(x, y); });
      this.canvas.addEventListener('wheel', e => { if (this.state === 'lab' && B.Lab.scroll && B.Lab.scroll(e.deltaY > 0 ? 1 : -1)) e.preventDefault(); }, { passive: false });
      this.canvas.addEventListener('pointerdown', e => { if (e.timeStamp - (this._lastTap || -1e9) < 250) return; this._lastTap = e.timeStamp; e.preventDefault(); if (this.loadError) { location.reload(); return; } A.init(); const [x, y] = pos(e); if (this.state === 'lab') B.Lab.click(this, x, y); else if (this.state === 'mutate') B.Lineage.click(this, x, y); else if (this.state === 'evolve') this.advanceEvolve(); else if (this.state === 'exped') this.expTap(x, y); else if (this.state === 'intro') this.skipIntro(); else if (this.state === 'cine') this.cineTap(x, y); else this.tapMenu(x, y); });
      this.canvas.addEventListener('touchstart', () => A.init(), { passive: true });
      window.addEventListener('keydown', () => A.init(), { once: false });
      requestAnimationFrame(t => this.frame(t));
      B.Save.load(); const all = Object.values(B.creatures).filter((d, i, a) => a.indexOf(d) === i && !d.lazy);
      const cur = B.STAGES && B.STAGES[(B.Save.data.lab && B.Save.data.lab.level) || 1], late = d => d.stageNo >= 3 && d !== cur && !!d.dir && !/leech|specimen|worm/.test(d.dir), now = all.filter(d => !late(d)), later = all.filter(late);      // jam load: the late forms are minutes away, so they stream in after the title instead of blocking it
      try { await R.loadAll(now, p => { this.progress = p; }); R.lift(now); R.procWalk(now); await R.loadFeeding(); await R.loadEnemies(); }
      catch (err) { this.loadError = err.message || 'Asset load failed'; console.error(err); return; }
      this.title = new B.Match(B.creatures.stage2, B.creatures.leechFirst); this.cam.snap(this.title.fighters); this.state = this.opts.startState || 'title'; this.tsub = 'splash';
      if (later.length) (window.requestIdleCallback || (f => setTimeout(f, 200)))(() => R.loadLate(later));
      if (this.preloadExpeditionAssets) (window.requestIdleCallback || (f => setTimeout(f, 0)))(() => this.preloadExpeditionAssets());
      if (B.Voices) B.Voices.enable();      // creature recordings: small, fetched behind the title, decoded as soon as audio starts
      if (B.Cine && B.Cine.defs.intro) B.Cine.preload(B.Cine.defs.intro);      // fetched while the player is on the title screen, so NEW GAME starts at once
      if (this.opts.onReady) this.opts.onReady(this);
    }
    // ---- the story: Training -> Evolution -> first official fight -> reward
    S() { return B.Save.data; }
    startTraining() {
      const d = this.S(); this.mode = 'training'; const tr = this.train = new B.Training(B.STAGES[1], { biomass: d.biomass });
      tr.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); tr.say('HUNT THE SPECIMEN: [' + In.label('atk') + '] BITE, [' + In.label('high') + '/' + In.label('low') + '] HIGH/LOW, [' + In.label('block') + '] BLOCK');
      this.cam.snap([tr.f]); this.state = 'training'; this.menuSel = 0; this.t = 0; this.back = 'training';
    }
    startHunt(def, o) {
      o = o || {}; const d = this.S(), lv = B.sectorLevel(o.sector || 'S01', o.preview), L = B.Lab; const stage = Math.max(1, def ? B.STAGES.indexOf(def) : d.stage); def = L.bred(B.STAGES[stage]); this.mode = 'hunt';
      const h = this.hunt = new B.Hunt(def, lv, { stage, contract: L.activeContract(), lootMul: Math.max(0.35, 1 - 0.3 * (d.hunts || 0)) , diff: o.diff || 1 });
      h.f.hp = h.f.stats.hp * L.hp(); h.tl = L.newTele();
      h.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); h.on('extract', () => this.extract()); h.on('contract', c => { (d.contractsDone = d.contractsDone || []).push(c.id); (d.claim = d.claim || []).push(c.id); d.contract = null; B.Save.save(); });
      this.state = 'hunt'; this.back = 'hunt'; this.t = 0; this.menuSel = 0;
    }
    // ---- extraction: bank what the hunt carried, then the laboratory exchange
    extract() {
      const h = this.hunt, d = this.S(), L = B.Lab, n = h.heldCount; d.inv = d.inv || {}; B.MAT_ORDER.forEach(k => { d.inv[k] = (d.inv[k] || 0) + (h.held[k] || 0); }); d.hunts = (d.hunts || 0) + 1; d.extractions = (d.extractions || 0) + 1; if (L) L.stash();
      L.setHp(h.f.hp / h.f.stats.hp); const before = Object.assign({}, L.lab().prog), un = L.commit(h.tl, { alive: true, extracted: true }); B.Save.save(); const prog = [];
      const msg = (n ? 'EXTRACTED - ' + n + ' ITEMS BANKED' : 'EXTRACTED') + (un.length ? '.  ADAPTATION READY: ' + un[0] : '');
      this.sum = { msg, rows: B.MAT_ORDER.filter(k => h.held[k]).map(k => [B.MATERIALS[k].short, h.held[k], B.MATERIALS[k].col, k]), prog, contract: h.contractDone ? h.contract : null, sel: 0, value: h.heldValue, kills: h.stat.kills, smashed: h.stat.smashed, rare: h.stat.rare, time: Math.round(h.frame / 60), adapt: '', hp: Math.round(100 * h.f.hp / h.f.stats.hp), t: 0 };
      this.state = 'extsum'; this.hunt = null; this.match = null; B.sound('extract'); if (B.Tutorial) B.Tutorial.mark(d, 'extracted');
    }
    // ---- laboratory hub (see lab.js / labui.js / data/lab.js)
    /** new campaign: the skippable cinematic, then the (still dim) laboratory and the first tutorial step. Continuing a save never plays it. */
    newCampaign() {
      const d = this.S(); d.cineSeen = 1; if (B.Tutorial) B.Tutorial.begin(d); B.Save.save();
      this.beginCine('intro', () => { this.toLab(); if (B.Tutorial) B.Tutorial.enterLab(this); if (!this.S().named) B.Lab.beginNaming(true); });      // the first fight comes after the first evolution (startPrologue is kept but unused)
    }
    /** FIRST BOUT (new campaigns only): a short, forgiving exhibition fight right after the intro, so a first-time player is fighting within about two minutes. It uses the Pit's house fighter (Stage II body) against the Leech with generous assists; nothing is rewarded, recorded or lost, and the specimen is untouched. */
    startPrologue() {
      const entry = B.LAB.champ[0], go = () => { this.mode = 'prologue'; this.player = B.Lab.bred(B.STAGES[2]); this.enemy = B.creatures[entry.creature]; this.newMatch({ story: true, rounds: 1, sideDmg: B.PROLOGUE.sideDmg.slice() }); this.mode = 'prologue'; this.ai = new B.AI(this.match, 1, 'easy'); this.back = 'match'; };
      if (entry.arena && B.Arena) B.Arena.use(entry.arena).then(go).catch(go); else go();
    }
    finishPrologue() { const d = this.S(); d.prologue = 1; B.Save.save(); this.toLab(); if (B.Tutorial) B.Tutorial.enterLab(this); if (!this.S().named) B.Lab.beginNaming(true); }
    toLab(msg) { if (B.Arena) B.Arena.stop(); this.match = null; this.train = null; this.hunt = null; this.dummy = null; this.practice = null; B.Lab.enter(this, msg); if (this.pendingEnding) { this.pendingEnding = false; this.beginCine('ending', () => { if (B.Endings && B.Endings.trueDue()) this.beginCine('ending_true', () => { B.Endings.markTrue(); this.toTitle(); }); else this.toTitle(); }); } }      // the campaign ending plays once, on the way back to the lab after the final victory
    toTitle() { if (B.Arena) B.Arena.stop(); this.state = 'title'; this.tsub = 'main'; this.menuSel = 0; this.match = null; this.train = null; this.hunt = null; this.cam.snap(this.title.fighters); }
    beginEvolution() {
      const L = B.Lab, from = L.stage(); if (B.Lineage.pending() && L.evoStatus().ok) { const lin = B.Lineage.resolve(); if (!B.Lineage.confirm(lin)) return; L.ui.open = null; B.Lineage.startMutation(this, lin); return; }      // the lineage is resolved from the purchased attributes, never chosen
      if (!L.evolve()) return; const lab = L.lab(), seen = !!lab.seenEvo[from];
      this.ev = L.newEvo(from, from + 1, seen); this.state = 'evolve'; L.ui.open = null; L.save();
    }
    /** skip the animation to the result (when it has been seen before), or leave the result screen */
    advanceEvolve() { const e = this.ev, reveal = e.pre + e.morph; if (e.t >= reveal + 30) this.finishEvolve(); else if (e.skippable) { e.t = reveal; B.sound('evoReveal'); } }
    finishEvolve() {
      const L = B.Lab, e = this.ev; L.lab().seenEvo[e.from] = true; L.applyEvolution(e.to); if (e.t < e.pre + e.morph) B.sound('evolve'); if (e.from === 1 && B.Tutorial) B.Tutorial.afterEvolve(this);
      const gain = e.to === 2 ? 'NEW: LEAP, CROUCH, HIGH/LOW STRIKES, BLOCK. THE LEECH WAITS AT THE TERMINAL.' : 'EVOLVED TO STAGE ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][e.to];
      this.toLab(gain); L.ui.open = 'chamber'; L.ui.tab.chamber = 'status';
    }
    startEvolve() { this.ev = B.Lab.newEvo(1, 2, true); this.state = 'evolve'; }   // developer room training chamber only
    heroDef(stage) { return B.Lab.bred(B.STAGES[Math.max(1, stage)]); }
    /** championship fight: load the opponent on demand, play its introduction once per visit to the lab, then launch */
    startFight(entry) {
      const L = B.Lab; entry = entry || B.LAB.champ[0]; if (!L.canEnter(entry) || this.loadingOpp) return; const def = B.creatures[entry.creature];
      if (this.healthGate(entry)) return;
      if (!def._loaded && def.lazy) { this.loadingOpp = true; B.Lab.say('Loading opponent...'); R.loadOpponent(def, entry).then(() => { this.loadingOpp = false; this.startFight(entry); }).catch(err => { this.loadingOpp = false; console.error(err); B.Lab.say('Opponent failed to load. Select FIGHT to retry.'); }); return; }
      const pre = Promise.all([entry.arena && B.Arena ? B.Arena.use(entry.arena) : null, R.loadIntroArt(entry)]).catch(() => {});      // the arena is loaded first: the introduction is staged inside it
      if (entry.intro && !(this.introSeen || {})[entry.id]) { this.introSeen = this.introSeen || {}; this.loadingOpp = true; pre.then(() => { this.loadingOpp = false; this.beginIntro(entry); }); return; }
      this.launchFight(entry);
    }
    /** an injured specimen is stopped (critical) or asked about (wounded, low health) before any championship fight, rematches included */
    healthGate(entry) {
      const L = B.Lab, ok = L.canFight(); if (ok && (!L.atRisk() || this.riskTaken)) return false;
      if (this.state !== 'lab') this.toLab(); const mx = L.bred(B.STAGES[L.stage()]).stats.hp, hp = Math.round(L.hp() * mx) + '/' + mx;
      const medical = () => { L.ui.open = 'medical'; B.sound('door'); };
      L.ui.confirm = !ok ? { title: 'CANNOT FIGHT', text: 'Your specimen is critically injured. Treat it at the medical station before it can fight again.', ok: 'MEDICAL', fn: medical }
        : { title: L.injury() ? 'WOUNDED SPECIMEN' : 'LOW HEALTH', text: 'Health ' + hp + '. ' + (L.injury() ? 'Lose again and it cannot fight until it is treated. Complete recovery clears the wound.' : 'It starts the fight this hurt.'), ok: 'FIGHT ANYWAY', fn: () => { this.riskTaken = true; this.startFight(entry); } };
      B.sound('ui'); return true;
    }
    launchFight(entry) {
      this.riskTaken = false;
      const d = this.S(), L = B.Lab; this.fightEntry = entry; if (entry.id === 'leech' && B.Tutorial && !B.PREVIEW) B.Tutorial.mark(d, 'briefed');
      const go = () => { this.mode = 'story'; this.player = this.heroDef(d.stage); this.enemy = B.creatures[entry.creature]; this.newMatch({ story: true }); this.back = 'match';
        this.match.fighters[0].hp = this.match.fighters[0].stats.hp * L.hp(); this.tele = L.newTele(); if (this.ai.setChampion) this.ai.setChampion(entry.id, this.ai.level); };      // each champion fights at its own level (src/ai.js B.CHAMPION)
      if (entry.arena && B.Arena) B.Arena.use(entry.arena).then(go).catch(go); else go();      // an entry with its own arena (data/arenas.js) loads it before the fight starts
    }
    storyEnd() {
      const m = this.match, d = this.S(), L = B.Lab, won = m.result && m.result.winner === 0; if (this.rewarded) return; this.rewarded = true;
      const e = this.fightEntry || B.LAB.champ[0], st = m.stats[0], f = m.fighters[0], kinds = ['atk', 'high', 'low', 'special', 'aerial'].filter(k => st.hits[k] > 0).length, T = { block: st.blocks, regular: st.hits.atk + st.hits.aerial, special: st.hits.special, evade: st.evades, taken: st.taken, guardBreak: st.guardBreaks, heavy: st.hits.high + st.hits.low, aerial: st.hits.aerial, punish: st.punishes, varied: kinds >= 2 ? kinds : 0 };
      if (L.beaten(e.id)) Object.keys(T).forEach(k => { T[k] = Math.floor(T[k] * 0.5); });      // a rematch teaches half as much: no farming the same opponent
      this.spoils = null;
      this.coach = won ? [] : B.Coach.analyze(m, 0, { lab: L });
      const before = Object.assign({}, L.lab().prog); this.unlockMsg = L.commit(T, { alive: won }); this.prog = [];
      if (won) { const r = L.recordWin(e); this.reward = r.prize; this.firstWin = r.first; L.setHp(f.hp / f.stats.hp); L.lab().injury = 0; this.spoils = L.paySpoils(e); }
      else { d.losses++; this.reward = 0; L.recordDefeat(); }
      d.lastResult = won ? 'win' : 'loss';      // read by the tank (src/tankpet.js mood) and nothing else
      { const lin = B.LineageCues && B.LineageCues.lineageOf ? B.LineageCues.lineageOf(f.def) : null;      // first-time events that Mara writes about (data/messages.js), each from recorded counters
        if (won && !d.narrow && f.hp / f.stats.hp <= 0.2) d.narrow = 1;
        if (!d.retalFirst && (st.retals || 0) >= 1) d.retalFirst = 1;
        if (!d.nmCombo && lin === 'nightmare' && st.combo >= 5) d.nmCombo = 1;
        if (!d.dvFeed && lin === 'devourer' && (st.healed || 0) >= 10 && (st.feeds || 0) >= 2) d.dvFeed = 1; }
      if (B.Endings) B.Endings.addRun(d, m);      // running totals for the fighting-style grade
      if (won && e.final && !d.ending && L.stage() >= 6) {      // the ending only plays for a fully evolved branch (the Sovereign cannot even be entered below Stage VI)
       d.ending = 1; if (B.Endings) B.Endings.finish(d); this.pendingEnding = true; }      // only a legitimate victory over the final opponent (it is not built yet, so this never fires today)
      this.newRecord = false; if (st.combo >= 2 && st.combo > (d.bestCombo || 0)) { d.bestCombo = st.combo; this.newRecord = true; }      // personal record kept in the save (default 0 for old saves)
      d.bestHit = Math.max(d.bestHit || 0, Math.round(st.comboDmg || 0));
      B.Save.save(); B.sound(won ? 'victory' : 'defeat'); if (this.newRecord) setTimeout(() => B.sound('record'), 900);
    }
    newMatch(opts) {
      this.rewarded = false; if (!(opts && opts.story)) { this.mode = 'free'; if (B.Arena) B.Arena.stop(); }      // only a championship fight with its own arena keeps it
      const m = this.match = new B.Match(this.player, this.enemy, Object.assign({ timer: SETTINGS.timer, rounds: 3, sideDmg: (B.ASSIST[SETTINGS.difficulty] || [1, 1]).slice() }, opts || {})); this.cam.snap(m.fighters);
      m.on('sfx', n => { if (!this.muteSfx) B.sound(n); });
      this.ai = new B.AI(m, 1, SETTINGS.difficulty); this.ghost = [1, 1]; this.t = 0; this.state = 'match'; this.menuSel = 0;
      if (this.hooks.newMatch) this.hooks.newMatch(m);
    }
    pause() { if (this.state === 'exped' && this.expLift) return; if (this.state === 'exped' && this.expBag) this.closeBag();      // the cargo bay is not left open under the pause menu
       if ((this.state === 'match' && this.match.phase !== 'over') || this.state === 'training' || this.state === 'hunt' || this.state === 'exped') { this.back = this.state; this.state = 'pause'; this.menuSel = 0; B.sound('ui'); } }
    // ------------------------------------------------------------------ loop
    frame(now) {
      requestAnimationFrame(t => this.frame(t));
      const dt = Math.min(100, now - (this.last || now)); this.last = now;
      this.fps.dt = dt; this.fps.avg += (dt - this.fps.avg) * 0.05; this.fps.worst = Math.max(dt, this.fps.worst * 0.99);
      this.acc += dt * this.speed; let n = 0;
      while (this.acc >= 1000 / 60 && n < 6) { this.acc -= 1000 / 60; this.tick(); n++; }
      if (this.acc > 1000) this.acc = 0;
      const t0 = performance.now(); this.draw(); this.fps.draw = performance.now() - t0;
    }
    tick() {
      if (this.hooks.tick && this.hooks.tick()) return;
      if (this._ls !== this.state) { In.transition(this._ls, this.state); this._ls = this.state; }          // a screen change never leaks pending presses into the next screen
      this.t++; this.titleAge = this.state === 'title' ? (this.titleAge || 0) + 1 : 0; this.audioTick(); if (this.state === 'cine') In.menuQ.forEach((c, i) => { if (c === 'Space') In.menuQ[i] = 'Enter'; });
      let k; while ((k = In.menu())) this.menuKey(k);
      if (this.state === 'title') { const m = this.title; m.step(B.emptyInput(), B.emptyInput()); if (m.phase !== 'intro') { m.phase = 'intro'; m.pt = 0; } }
      else if (this.state === 'training') {
        const inp = In.poll(); if (inp.pause) { this.pause(); return; } const tr = this.train; tr.step(inp); this.cam.update([tr.f]);
        if (tr.ready && inp.pressed.evolve) { const d = this.S(); d.biomass = tr.biomass; B.Save.save(); this.startEvolve(); }
        if (tr.frame % 120 === 0) { this.S().biomass = tr.biomass; B.Save.save(); }
      } else if (this.state === 'hunt') { const inp = In.poll(); if (inp.pause) { this.pause(); return; } if (this.paused && !this.stepOnce) return; this.stepOnce = false; this.hunt.step(inp); if (B.Tutorial) { B.Tutorial.tick(this); B.Tutorial.input(this, inp); }
      } else if (this.state === 'exped') { this.stepExpedition();
      } else if (this.state === 'expsum') { In.poll(); this.sum.t++;
      } else if (this.state === 'lab') { In.poll(); const Tu = B.Tutorial; if (Tu) { Tu.tick(this); Tu.anticipate(this); Tu.stepAnt(); } B.Lab.stepPower(); if (this.t % 30 === 0 && B.Msgs && !B.Lab.ui.ant) B.Msgs.check();
      } else if (this.state === 'extsum') { In.poll(); this.sum.t++;
      } else if (this.state === 'evolve') { In.poll(); B.Lab.evoStep(this.ev); this.ev.t++;      // the result stays until the player dismisses it
      } else if (this.state === 'mutate') { In.poll(); B.Lineage.tick(this);
      } else if (this.state === 'intro') { In.poll(); this.stepIntro();
      } else if (this.state === 'cine') { In.poll(); this.stepCine(); }
      else if (this.state === 'match') {
        const frozen = !this.paused && B.Finisher && B.Finisher.tick(this);      // the match finisher's hit freeze (ticked first: its words keep moving through any slow motion)
        if (B.SpecialFX && !this.paused && B.SpecialFX.holds(this)) return;      // the special moment: presses made during it stay queued
        if (frozen) return;
        const inp = In.poll(); if (inp.pause) { if (B.Abilities && B.Abilities.active()) B.Abilities.skip(this); else { this.pause(); return; } }
        if (this.paused && !this.stepOnce) return; this.stepOnce = false;
        if (B.Abilities && B.Abilities.gate(this, inp)) return;      // the guided moment's slow motion (presses are kept)
        const m = this.match, slow = B.Finisher ? B.Finisher.slow(m) : 0; if (slow ? this.t % slow : m.phase === 'ko' && m.koT < 70 && this.t % 2) return;     // brief slow motion on the knockout (slower, and longer, for a finisher)
        const other = this.dummy ? this.dummy(m, 1) : this.ai.input();
        const round = m.round; m.step(m.backGuardInput(this.hooks.input ? this.hooks.input(inp) : inp), other);
        if (m.round !== round || (m.phase === 'count' && m.pt <= 1)) this.cam.snap(m.fighters); else this.cam.update(m.fighters);      // every round (and the count that opens it) starts with the camera already on the fighters
        if (B.SpecialFX) { B.SpecialFX.after(this); const c = B.SpecialFX.state() && B.SpecialFX.state().cast; if (c && c.side === 1 && c.t === 0) m.warn(0); }      // the warning must be answerable, even mid-attack
        if (B.LeechLesson) B.LeechLesson.step(this);
        if (B.LineageCues) B.LineageCues.step(this);
        if (B.Abilities) B.Abilities.step(this);
        if (this.mode === 'practice') B.Practice.tick(this);
        if (m.phase === 'over' && this.state === 'match') { this.state = 'end'; this.menuSel = 0; if (this.mode === 'story') { this.storyEnd(); if (this.pendingEnding) this.toLab(); } }      // the final victory goes straight into the ending: no rematch, no stop in the lab
      }
    }
    /** one ambience scene per screen; the music/ambience duck while the game is paused */
    audioTick() {
      const st = this.state, S = { title: 'menu', lab: 'lab', extsum: 'lab', evolve: 'lab', diverge: 'lab', mutate: 'lab', card: 'lab', hunt: 'hunt', exped: 'hunt', expsum: 'lab', training: 'hunt', match: 'pit', end: 'pit', intro: 'pit', cine: 'cine', loading: 'none' };
      const want = st === 'cine' && this.cine && this.cine.def.ownAudio ? 'none' : st === 'pause' ? (this.back === 'hunt' || this.back === 'training' || this.back === 'exped' ? 'hunt' : 'pit') : (st === 'controls' || st === 'skills') ? (this.from === 'title' ? 'menu' : this.from === 'lab' ? 'lab' : 'pit') : (S[st] || 'none');
      const amb = B.Arena && B.Arena.ready && B.Arena.def && B.Arena.def.amb, wantA = want === 'pit' && amb ? amb : want;      // a championship arena has its own ambience scene
      if (A.want !== wantA) A.setScene(wantA); A.duck(st === 'pause'); A.update();
      if (B.Music) { B.Music.play(this.musicFor(st)); B.Music.update(); }
      if (st === 'match' && this.match) { const m = this.match; if (m.frame < 5) this._lowCrowd = false; if (!this._lowCrowd && m.fighters.some(f => f.hp / f.stats.hp < 0.2 && f.state !== 'ko')) { this._lowCrowd = true; A.crowd('gasp'); } }
    }
    /** which music track belongs to the current screen (null = none). Fight music starts with the countdown and stops at the knockout; each opponent has its own tracks. */
    musicFor(st) {
      const expTrack = () => { const l = this.exp && this.exp.world && this.exp.world.level, b = this.exp && this.exp.boss; if (b && !b.dead) { const k = (b.state !== 'sleep' || this.expBoss ? 'boss_' : 'lair_') + b.key; if (B.MUSIC && B.MUSIC[k]) return k; }      // the boss floor has its own score: a lurking one, and the fight
        return B.MUSIC && B.MUSIC['exp_' + l] ? 'exp_' + l : 'hunt'; };      // each expedition level has its own track
      const opp = () => ((this.fightEntry && this.fightEntry.id) || (this.enemy && this.enemy.short || '').toLowerCase() || 'leech');
      if (st === 'pause' || st === 'controls' || st === 'skills') { const b = st === 'pause' ? this.back : this.from; return b === 'exped' ? expTrack() : b === 'hunt' || b === 'training' ? 'hunt' : b === 'match' || b === 'end' ? this.musicFor('match') : b === 'lab' ? 'lab' : b === 'title' ? 'menu' : null; }
      if (st === 'cine') return (this.cine && this.cine.def.music && B.MUSIC[this.cine.def.music]) ? this.cine.def.music : null;      // the ending cinematics carry their own score
      if (st === 'lab' && B.Lab && B.Lab.ui.droneUp && B.MUSIC.drone_refit) return 'drone_refit';      // a new drone being built has its own cue
      if (st === 'title') return 'menu'; if (st === 'evolve' || st === 'mutate') return 'evolution'; if (st === 'lab' || st === 'extsum' || st === 'expsum' || st === 'card' || st === 'diverge') return 'lab'; if (st === 'exped') return expTrack(); if (st === 'hunt' || st === 'training') return 'hunt';
      if (st === 'intro') { const id = this.intro && this.intro.entry && this.intro.entry.id; return B.MUSIC['intro_' + id] ? 'intro_' + id : null; }
      if (st === 'match') { const m = this.match; if (!m || m.phase === 'intro' || m.phase === 'ko' || m.phase === 'over') return null; const k = 'pit_' + opp(); return B.MUSIC[k] ? k : 'pit_leech'; }
      if (st === 'end') { const r = this.match && this.match.result; return r && r.winner === 0 ? 'victory' : r && r.winner === 1 ? 'defeat' : null; }      // a dark, serious result theme (it plays once)
      return null;
    }
    // ------------------------------------------------------------------ menus
    /** the form whose abilities the Skills sheet shows: the one in the fight, else the one in the lab */
    skillForm() { return (this.from === 'lab' || !this.match) ? B.STAGES[B.Lab.stage()] : this.match.fighters[0].def; }
    openSkills() { this.from = this.state; this.state = 'skills'; if (B.Abilities) B.Abilities.page = 0; }
    items() {
      const list = this.menuItems(), at = list.indexOf('CONTROLS');
      if (this.state === 'pause' && this.match && this.back === 'match' && at >= 0 && B.Abilities && B.Abilities.pages(this.match.fighters[0].def).length) list.splice(at, 0, 'SKILLS');
      return list;
    }
    menuItems() {
      if (this.state === 'title') { if (this.tsub === 'options') { const v = SETTINGS.vol, f = k => '  < ' + Math.round(v[k] * 10) + ' >'; return ['DIFFICULTY  < ' + SETTINGS.difficulty.toUpperCase() + ' >', 'MASTER' + f('master'), 'MUSIC' + f('music'), 'AMBIENCE' + f('amb'), 'EFFECTS' + f('sfx'), 'BACK']; } if (this.tsub !== 'main') return []; return (B.Save.has() ? ['CONTINUE', 'NEW GAME'] : ['NEW GAME']).concat(['SETTINGS', 'CONTROLS', 'CREDITS']); }
      if (this.state === 'expsum') return B.Tutorial && this.sum && this.sum.res && this.sum.res.ok && B.Tutorial.labFirst(this.S()) ? ['RETURN TO THE LAB'] : ['ANOTHER EXPEDITION', 'RETURN TO THE LAB'];
      if (this.state === 'pause' && this.back === 'exped') return ['RESUME', 'CONTROLS', 'ABANDON EXPEDITION'];
      if (this.state === 'pause' && this.mode === 'prologue' && this.back === 'match') return ['RESUME', 'CONTROLS', 'BACK TO THE LAB'];
      if (this.state === 'pause') return this.mode === 'practice' && this.back === 'match' ? ['RESUME', 'WORM: ' + B.Practice.MODES[B.Practice.mode], 'CONTROLS', 'BACK TO THE LAB'] : this.back === 'training' || this.back === 'hunt' ? ['RESUME', 'CONTROLS'].concat(B.Tutorial && B.Tutorial.active(this.S()) ? ['SKIP TUTORIAL'] : [], ['QUIT TO TITLE']) : this.forfeits() ? ['RESUME', 'FORFEIT AND RETRY', 'CONTROLS', 'FORFEIT TO TITLE'] : ['RESUME', 'REMATCH', 'CONTROLS', 'QUIT TO TITLE'];
      if (this.state === 'end' && this.mode === 'prologue') return ['CONTINUE', 'REMATCH'];
      if (this.state === 'end') return this.mode === 'story' ? (B.Lab.canFight() ? ['REMATCH'] : []).concat(['BACK TO THE LAB', 'QUIT TO TITLE']) : ['REMATCH', 'QUIT TO TITLE'];
      if (this.state === 'card') return ['BEGIN THE FIRST FIGHT'];
      return [];
    }
    /** leaving a championship fight from the pause menu is a defeat: restarting or quitting must not dodge the injury */
    forfeits() { return this.mode === 'story' && this.back === 'match' && !!this.match && !this.rewarded; }
    forfeit() { if (!this.forfeits()) return; const d = this.S(), f = this.match.fighters[0]; this.rewarded = true; d.losses++;
      // walking out is a loss on the record, not a knockout: the specimen keeps the health it left with (never less than a defeat leaves) and takes no injury
      B.Lab.setHp(Math.max(B.LAB.medical.defeatHp, f.hp / f.stats.hp)); B.Save.save(); }
    again() { if (this.mode === 'prologue') this.startPrologue(); else if (this.mode === 'story') this.startFight(this.fightEntry); else this.newMatch(); }
    menuKey(k) {
      if (this.state === 'skills') { if (k === 'ok' && !B.Abilities.next(this.skillForm())) { B.sound('ui'); return; } if (k === 'ok' || k === 'back') { B.Abilities.page = 0; this.state = this.from || 'title'; B.sound('ui'); } return; }
      if (this.state === 'controls') return this.controlsKey(k); if (this.state === 'lab') return B.Lab.key(this, k);
      if (this.state === 'extsum') { if (k === 'left' || k === 'right' || k === 'up' || k === 'down') { this.sum.sel = 1 - (this.sum.sel | 0); B.sound('ui'); } else if (this.sum.t > 20 && (k === 'ok' || k === 'back')) { const feedNow = k === 'ok' && this.sum.sel === 1; this.toLab(this.sum.msg); if (feedNow) { B.Lab.ui.open = 'chamber'; B.Lab.ui.tab.chamber = 'feed'; } } return; }
      if (this.state === 'mutate') return B.Lineage.key(this, k);
      if (this.state === 'evolve') { if (k === 'ok' || k === 'back') this.advanceEvolve(); return; }
      if (this.state === 'cine') { if (k === 'back') this.skipCine(); else this.advanceCine(); return; }
      if (this.state === 'intro') { this.nextIntro(); return; }
      if (this.state === 'title') {
        if (this.tsub === 'splash') { this.tsub = 'main'; this.menuSel = 0; this.titleAge = Math.max(this.titleAge || 0, 110); B.sound('ok'); return; }      // a key press skips the entrance
        if (this.tsub === 'credits') { if (k === 'ok' || k === 'back') { this.tsub = 'main'; this.menuSel = 0; B.sound('ui'); } return; }
        if (k === 'back') { if (this.tsub === 'options') { this.tsub = 'main'; this.menuSel = 0; B.sound('ui'); } return; }
        if (k === 'ok') { const s = this.items()[this.menuSel]; if (s && (s.startsWith('DIFFICULTY') || /^(MASTER|MUSIC|AMBIENCE|EFFECTS)/.test(s))) return this.menuKey('right'); if (s === 'CONTROLS') { this.from = 'title'; this.state = 'controls'; this.sel = 0; B.sound('ok'); return; } if (s === 'SETTINGS') { this.tsub = 'options'; this.menuSel = 0; B.sound('ok'); return; } if (s === 'CREDITS') { this.tsub = 'credits'; B.sound('ok'); return; } if (s === 'BACK') { this.tsub = 'main'; this.menuSel = 0; B.sound('ui'); return; } }
      }
      const it = this.items(); if (!it.length) return;
      if (k === 'up') { this.menuSel = (this.menuSel + it.length - 1) % it.length; B.sound('ui'); }
      else if (k === 'down') { this.menuSel = (this.menuSel + 1) % it.length; B.sound('ui'); }
      else if (k === 'rematch' && this.state === 'end') { this.again(); }
      else if (k === 'left' || k === 'right') {
        const d = k === 'right' ? 1 : -1, s = it[this.menuSel] || '';
        if (this.state === 'title' && s.startsWith('DIFFICULTY')) { const L = ['easy', 'normal', 'hard']; SETTINGS.difficulty = L[(L.indexOf(SETTINGS.difficulty) + d + 3) % 3]; saveSettings(); B.sound('ui'); }
        const VK = { MASTER: 'master', MUSIC: 'music', AMBIENCE: 'amb', EFFECTS: 'sfx' }, vk = VK[s.split(' ')[0]]; if (this.state === 'title' && vk) { const v = SETTINGS.vol; v[vk] = Math.max(0, Math.min(1, Math.round((v[vk] + d * 0.1) * 10) / 10)); v.set = 1; A.setCat(vk, v[vk]); saveSettings(); B.sound('ui'); }
      } else if (k === 'ok') {
        B.sound('ok'); const s = it[this.menuSel];
        if (s === 'NEW GAME') { B.Save.reset(); this.newCampaign(); }
        else if (s === 'CONTINUE') { if (this.mode === 'prologue' && this.state === 'end') this.finishPrologue(); else this.toLab(); }
        else if (s === 'BACK TO THE LAB') { if (this.mode === 'prologue') this.finishPrologue(); else this.toLab(); }
        else if (s === 'BEGIN THE FIRST FIGHT') this.startFight();
        else if (s === 'REMATCH') this.again();
        else if (s && s.startsWith('WORM: ')) B.Practice.cycle();
        else if (s === 'FORFEIT AND RETRY') { this.forfeit(); this.again(); }
        else if (s === 'FORFEIT TO TITLE') { this.forfeit(); this.toTitle(); }
        else if (s === 'SKIP TUTORIAL') { B.Tutorial.skip(this.S()); }
        else if (s === 'RESUME') { this.state = this.back || 'match'; }
        else if (s === 'CONTROLS') { this.from = this.state; this.state = 'controls'; this.sel = 0; }
        else if (s === 'SKILLS') this.openSkills();
        else if (s === 'QUIT TO TITLE') this.toTitle();
        else this.expMenu(s);
      } else if (k === 'back') { if (this.state === 'pause') this.state = this.back || 'match'; else if (this.state === 'end') { this.state = 'title'; this.menuSel = 0; this.cam.snap(this.title.fighters); } }
    }
    /** tap / click on a menu row: select it and confirm (also works with a mouse) */
    tapMenu(x, y) {
      const st = this.state; if (st === 'controls') { if (In.cap) { In.cancelCapture(); return; } const h = (this.hits || []).find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); if (h) { this.sel = h.i; In.menuQ.push('Enter'); } return; }
      if (st === 'skills') { In.menuQ.push('Enter'); return; }
      if (st === 'extsum') { const h = (this.hits || []).find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); if (h) this.sum.sel = h.i; In.menuQ.push('Enter'); return; }
      if (st === 'title' && (this.tsub === 'splash' || this.tsub === 'credits')) { In.menuQ.push('Enter'); return; }
      if (!['title', 'pause', 'end', 'card', 'expsum'].includes(st)) return;
      const h = (this.hits || []).find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); if (h) { this.menuSel = h.i; In.menuQ.push('Enter'); }
    }
    /** Controls screen. While a key is being captured the keyboard goes to Input.capKey (Esc always cancels); these menu keys only run when NOT capturing. */
    controlsKey(k) {
      if (In.cap) { if (k === 'back') In.cancelCapture(); return; }
      const acts = Object.keys(B.ACTION_LABEL), n = acts.length + 2;
      if (k === 'up') this.sel = (this.sel + n - 1) % n; else if (k === 'down') this.sel = (this.sel + 1) % n;
      else if (k === 'ok') { B.sound('ok'); if (this.sel < acts.length) In.beginCapture(acts[this.sel]); else if (this.sel === acts.length) In.reset(); else this.leaveControls(); }
      else if (k === 'back') this.leaveControls();
    }
    leaveControls() { In.cancelCapture(); In.save(); this.state = this.from || 'title'; }
    // ------------------------------------------------------------------ drawing
    draw() {
      if (this.hooks.draw && this.hooks.draw(this.ctx)) return;
      if (B.Lab && B.Lab.hiBegin) B.Lab.hiBegin();
      const ctx = this.ctx; ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H);
      if (this.state === 'loading') { if (this.loadError) { if (R.img.font_small) { R.text(ctx, 'LOAD FAILED - TAP TO RETRY', 240, 128, '#ff8270', { align: 'center' }); R.text(ctx, this.loadError.slice(0, 54), 240, 148, '#f5b53a', { align: 'center' }); } else { ctx.fillStyle = '#ff8270'; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText('LOAD FAILED - TAP TO RETRY', 240, 135); } return; } R.img.font_small ? R.text(ctx, 'LOADING ' + Math.round(this.progress * 100) + '%', 240, 130, '#f5b53a', { align: 'center' }) : null; ctx.fillStyle = '#f5b53a'; ctx.fillRect(140, 146, Math.round(200 * this.progress), 3); return; }
      this.hits = []; if (this.state === 'title') return this.drawTitle(ctx);
      if (this.state === 'skills') { if (this.from === 'lab') B.Lab.draw(ctx, this); else this.drawScene(ctx, this.match, false); return B.Abilities.drawSheet(ctx, B.UI, this.skillForm()); }
      if (this.state === 'controls') { if (this.from === 'pause' && this.back === 'exped') this.drawExpedition(ctx); else if (this.from === 'pause' && this.back === 'hunt') this.drawHunt(ctx); else if (this.from === 'pause' && this.back === 'training') this.drawTraining(ctx); else if (this.from === 'pause' && this.match) this.drawScene(ctx, this.match, false); else this.drawScene(ctx, this.title, false); return this.drawControls(ctx); }
      if (this.state === 'exped') return this.drawExpedition(ctx); if (this.state === 'pause' && this.back === 'exped') return this.drawExpPause(ctx); if (this.state === 'expsum') return this.drawExpSum(ctx);
      if (this.state === 'hunt' || (this.state === 'pause' && this.back === 'hunt')) { this.drawHunt(ctx); if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90); return; }
      if (this.state === 'extsum') return this.drawExtSum(ctx);
      if (this.state === 'lab') return B.Lab.draw(ctx, this);
      if (this.state === 'evolve') return B.Lab.drawEvolve(ctx, this);
      if (this.state === 'mutate') return B.Lineage.draw(ctx, this);
      if (this.state === 'cine') return this.drawCine(ctx);
      if (this.state === 'intro') return this.drawIntro(ctx);
      if (this.state === 'card') return this.drawCard(ctx);
      if (this.state === 'training' || (this.state === 'pause' && this.back === 'training')) { this.drawTraining(ctx); if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90); return; }
      const m = this.match; this.drawScene(ctx, m, true);
      if (this.state === 'pause') this.drawMenu(ctx, 'PAUSED', this.items(), 150, 90);
      if (this.state === 'end') this.drawEnd(ctx);
    }
    /** camera-space scene: slow back layers, then the world (fighters, fx, debug) translated by the camera, then the foreground */
    drawScene(ctx, m, hud) {
      if (B.Arena) B.Arena.paused = this.state === 'pause';
      let ox = 0, oy = 0; if (m.shakeT > 0 && m.shakeAmp) { ox = ((m.frame * 7) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; oy = ((m.frame * 5) % (m.shakeAmp * 2 + 1)) - m.shakeAmp; }
      const cx = this.cam.ix, FX = B.SpecialFX; if (FX) { const [sx, sy] = FX.shake(m); ox += sx; oy += sy; } const FN = B.Finisher; if (FN) { const [sx, sy] = FN.shake(m); ox += sx; oy += sy; } ctx.save(); if (FX) FX.zoom(ctx, m, cx); if (FN) FN.zoom(ctx, m, cx); if (B.Abilities && m === this.match) B.Abilities.zoom(ctx, m, cx); ctx.translate(ox, oy);
      R.arena(ctx, cx, 0, 5); if (FX) FX.dim(ctx, m); if (FN) FN.dim(ctx, m);
      ctx.save(); ctx.translate(-cx, 0); R.stains(ctx, m);
      const order = m.fighters.slice().sort((a, b) => (a.state === 'ko' ? -1 : 0) - (b.state === 'ko' ? -1 : 0) || (a.state === 'move' ? 1 : 0) - (b.state === 'move' ? 1 : 0));
      if (FX) FX.behind(ctx, m); order.forEach(f => R.fighter(ctx, FX ? FX.pose(f, m) : f)); R.fx(ctx, m); if (FX) FX.world(ctx, m); ctx.restore();
      R.arena(ctx, cx, 5, 7); ctx.save(); ctx.translate(-cx, 0); R.lamps(ctx, this.t); ctx.restore();
      if (this.debug && (this.debug.hit || this.debug.hurt || this.debug.anchor || this.debug.push || this.debug.cam)) { ctx.save(); ctx.translate(-cx, 0); this.drawDebug(ctx, m.fighters, m); ctx.restore(); }
      ctx.restore();
      if (m.hitstop > 3 && m.shakeAmp >= 3) { ctx.fillStyle = 'rgba(255,230,200,0.08)'; ctx.fillRect(0, 0, K.W, K.H); }
      if (hud) { if (!(FX && FX.state() && FX.state().m === m && FX.state().cast)) { ctx.save(); ctx.translate(-cx, 0); R.pops(ctx, m); ctx.restore(); this.hudAndOverlay(ctx, m); } }
      if (FX) FX.overlay(ctx, m); if (hud && B.LeechLesson && m === this.match) B.LeechLesson.draw(ctx, this); if (hud && B.LineageCues && m === this.match) B.LineageCues.draw(ctx, this); if (hud && B.Abilities && m === this.match) B.Abilities.draw(ctx, this);
    }
    /** the three collision systems, drawn separately: PUSH blue, HURT green, HIT red (dim before/after the active frames) */
    drawDebug(ctx, fighters, m) {
      const D = this.debug, rect = (r, col, dash) => { ctx.strokeStyle = col; ctx.setLineDash(dash || []); ctx.strokeRect(Math.round(r.x0) + 0.5, Math.round(r.y0) + 0.5, Math.round(r.x1 - r.x0), Math.round(r.y1 - r.y0)); ctx.setLineDash([]); };
      fighters.forEach(f => {
        if (D.push) rect(f.pushRect, '#4a90e0');
        if (D.hurt) f.hurts.forEach(h => rect(h, '#4ed08a'));
        if (D.hit && f.moveDef) { const r = f.hitRect; rect(r, f.activeNow ? '#ff3a2a' : '#7a3a3a', f.activeNow ? null : [2, 2]); }
        if (D.anchor) { const x = Math.round(f.x), y = Math.round(f.y); ctx.fillStyle = '#ffff00'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7); }
      });
      if (D.hit && m && m.projectiles) m.projectiles.forEach(p => rect({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2 }, '#ff3a2a'));
      if (D.cam) { ctx.strokeStyle = '#f0c030'; const c = this.cam; ctx.strokeRect(Math.round(c.x) + 0.5, 0.5, K.W - 1, K.H - 1); ctx.strokeStyle = '#a06020'; ctx.strokeRect(K.LEFT + 0.5, 4.5, K.RIGHT - K.LEFT, K.H - 8); if (m && m.bounds) { ctx.strokeStyle = '#ff8040'; ctx.strokeRect(m.bounds.l + 0.5, 8.5, m.bounds.r - m.bounds.l, K.H - 16); } }
    }
    drawHunt(ctx) {
      const h = this.hunt, f = h.f; let ox = 0, oy = 0; if (h.shakeT > 0 && h.shakeAmp) { ox = (h.frame * 7) % (h.shakeAmp * 2 + 1) - h.shakeAmp; oy = (h.frame * 5) % (h.shakeAmp * 2 + 1) - h.shakeAmp; }
      ctx.save(); ctx.translate(ox, oy);
      R.huntScene(ctx, h, this.t, { world: [c => { R.huntAtmos(c, h, h.frame); R.loot(c, h); h.enemies.slice().sort((p, q) => (q.dead ? 1 : 0) - (p.dead ? 1 : 0)).forEach(e => R.enemy(c, e)); R.fighter(c, f); R.fx(c, h); R.pops(c, h);
        if (this.debug && (this.debug.hurt || this.debug.hit)) h.enemies.forEach(e => { const hb = e.hurt(), at = e.hit(); if (this.debug.hurt && hb) { c.strokeStyle = '#4ed08a'; c.strokeRect(hb.x + 0.5, hb.y + 0.5, hb.w - 1, hb.h - 1); } if (this.debug.hurt && e.sealed) { const s = e.shell(); c.strokeStyle = '#8fb4e0'; c.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); } if (this.debug.hit && at) { c.strokeStyle = '#ff3a2a'; c.strokeRect(at.x + 0.5, at.y + 0.5, at.w - 1, at.h - 1); } });
        const D = this.debug; if (D && (D.hit || D.hurt || D.push || D.anchor || D.terrain || D.cam)) { { const od = this.debug; this.debug = Object.assign({}, od, { cam: false }); this.drawDebug(c, [f], null); this.debug = od; }
          if (D.terrain) { c.strokeStyle = '#f0c030'; h.platforms.forEach(p => c.strokeRect(p.x0 + 0.5, p.top + 0.5, p.x1 - p.x0, 3)); c.strokeStyle = '#ff8040'; c.beginPath(); c.moveTo(0, h.lv.ground + 0.5); c.lineTo(h.lv.width, h.lv.ground + 0.5); c.stroke(); if (!h.gateOpen) c.strokeRect(h.lv.solids[0].x + 0.5, h.lv.ground - 80 + 0.5, h.lv.solids[0].w, 80); c.strokeStyle = '#4ed08a'; c.strokeRect(h.bounds.l + 0.5, 4.5, h.bounds.r - h.bounds.l, 10); }
          if (D.cam) { c.strokeStyle = '#f0c030'; c.strokeRect(h.cam.x + 0.5, h.cam.y + 0.5, K.W - 1, K.H - 1); c.strokeStyle = '#a06020'; c.strokeRect(h.cam.x + K.W / 2 - h.cam.dead + 0.5, h.cam.y + 20.5, h.cam.dead * 2, K.H - 40); } } }] });
      ctx.restore(); R.huntHud(ctx, this);
    }
    drawTraining(ctx) {
      const tr = this.train, f = tr.f, o = tr.org, cx = this.cam.ix; let ox = 0, oy = 0; if (tr.shakeT > 0 && tr.shakeAmp) { ox = (tr.frame * 7) % (tr.shakeAmp * 2 + 1) - tr.shakeAmp; oy = (tr.frame * 5) % (tr.shakeAmp * 2 + 1) - tr.shakeAmp; }
      ctx.save(); ctx.translate(ox, oy); R.arena(ctx, cx, 0, 5); ctx.save(); ctx.translate(-cx, 0);
      if (o.state !== 'gone') R.organism(ctx, o, this.t);
      R.fighter(ctx, f); R.fx(ctx, tr); ctx.restore(); R.arena(ctx, cx, 5, 7); ctx.save(); ctx.translate(-cx, 0); R.lamps(ctx, this.t); R.pops(ctx, tr);
      if (this.debug && (this.debug.hit || this.debug.hurt || this.debug.anchor || this.debug.push || this.debug.cam)) { this.drawDebug(ctx, [f], null); const r = tr.orgRect; ctx.strokeStyle = '#4ed08a'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h); }
      if (tr.carcassNear && !tr.ready) { R.text(ctx, '[' + In.label('feed') + '] HOLD TO FEED', o.x, o.y - 22, '#3fbf80', { align: 'center', outline: true }); }
      ctx.restore(); ctx.restore(); R.trainHud(ctx, this);
    }
    drawCard(ctx) {
      ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); R.arena(ctx, 480, 0, 5); ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, K.W, K.H);
      R.panel(ctx, 70, 18, 340, 234); R.text(ctx, 'STAGE II  -  ADAPTATION', 240, 28, '#f5b53a', { font: 'font_big', align: 'center', outline: true });
      const d = B.STAGES[2], im = d.sheets.idle, fi = Math.floor(this.t / 4) % d.anims.idle.frames; ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(240 - 28, 119, 56, 2);
      ctx.drawImage(im, fi * d.cell[0], 0, d.cell[0], d.cell[1], 240 - d.anchor[0], 118 - d.anchor[1], d.cell[0], d.cell[1]);
      const lines = [['YOU HAVE EVOLVED.', '#3fbf80'], ['NEW:  LEAP - CROUCH - HIGH/LOW STRIKES - BLOCKS', '#d8d0c0'], ['', 0], ['THE FIRST OFFICIAL FIGHT:  YOU AGAINST THE LEECH.', '#d8d0c0'], ['IT IS FASTER AND HEAVIER. YOU ARE THE UNDERDOG.', '#a8905a'], ['WATCH ITS TELLS. BLOCK, THEN STRIKE BACK.', '#a8905a']];
      let y = 134; lines.forEach(([l, c]) => { if (l) R.text(ctx, l, 240, y, c, { align: 'center' }); y += 11; });
      this.drawMenu(ctx, null, this.items(), 150, 212);
    }
    hudAndOverlay(ctx, m) {
      R.hud(ctx, this); if (this.mode === 'practice') B.Practice.draw(ctx, this);
      const f = m.fighters;
      if (m.phase === 'intro') {
        const k = Math.min(1, m.pt / 22), e = 1 - Math.pow(1 - k, 3), out = m.pt > 108 ? (m.pt - 108) / 22 : 0;
        const lx = -150 + (60 + 150) * e - out * 200, rx = 480 + 150 - (60 + 150 + 0) * e + out * 200;
        ctx.fillStyle = 'rgba(10,6,8,0.55)'; ctx.fillRect(0, 92, 480, 54);
        R.text(ctx, f[0].def.name, lx, 98, '#f5b53a', { font: 'font_big', outline: true }); R.text(ctx, f[1].def.name, rx, 122, '#d8d0c0', { font: 'font_big', align: 'right', outline: true });
        if (m.pt > 24 && m.pt < 112) R.text(ctx, 'VS', 240, 104, '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      } else if (m.phase === 'count') {
        if (m.cfg.rounds > 1 && m.pt < 120) R.text(ctx, 'ROUND ' + m.round, 240, 66, '#d8d0c0', { font: 'font_big', align: 'center', outline: true });
        const n = 3 - Math.floor(m.pt / 60), s = m.pt >= 180 ? 'FIGHT!' : String(Math.max(1, n));
        { const fight = m.pt >= 120, k = (m.pt % 60) / 60, pop = fight ? Math.min(1, (m.pt - 120) / 10) : Math.max(0, 1 - k * 4), s = fight ? 3 : 5; ctx.save(); ctx.globalAlpha = fight ? Math.min(1, (m.pt - 120) / 6) : 1; B.TitleArt.word(ctx, fight ? 'FIGHT!' : String(3 - Math.floor(m.pt / 60)), 240, fight ? 72 : 66 - Math.round(pop * 4), s, fight); ctx.restore(); }
      } else if (m.phase === 'fight' && this.mode === 'prologue' && m.fightFrames < 1500) {      // the controls strip belongs to the very first fight only
        const tx = B.Input, hint = [[tx.label('atk'), 'Attack'], [tx.label('high'), 'High'], [tx.label('low'), 'Low'], ['BACK', 'Block'], ['DOWN+BACK', 'Low block'], ['DBL-TAP', 'Run']]; if (f[0].def.moves.special1) hint.push([tx.label('sp1') + tx.label('sp2'), 'Specials']); B.UI.keyRow(ctx, hint, f[0].def.moves.special1 ? 220 : 253, Math.min(1, ((this.mode === 'prologue' ? 1500 : 420) - m.fightFrames) / 60));
      } else if (m.phase === 'ko' || m.phase === 'over') {
        if (m.finisher && B.Finisher) B.Finisher.draw(ctx, m);      // DOMINANCE / NATURAL SELECTION take the K.O.'s place
        else B.TitleArt.word(ctx, m.result && m.result.timeout ? 'TIME!' : 'K.O.', 240, 72, 3, true);      // the same forged lettering as FIGHT!
      }
    }
    drawTitle(ctx) {
      const T = this.t, W = K.W, H = K.H, TA = B.TitleArt, tag = "CHAMPIONS AREN'T BORN. THEY'RE BRED.";
      if (R.img.title_ws) return this.drawTitleTerminal(ctx, R.img.title_ws, tag);      // the generated workstation fills the screen; logo and menu live on its monitor
      TA.back(ctx, this); TA.logo(ctx, 12, T, TA.spotX(T));
      if (this.tsub === 'splash') {
        R.text(ctx, tag, 240, 96, '#d8b878', { align: 'center', outline: true });
        if (Math.floor(T / 30) % 2 === 0) R.text(ctx, 'PRESS ANY KEY', 240, 168, '#ffe08a', { align: 'center', outline: true });
      } else if (this.tsub === 'credits') {
        const L = ['BRED TO KILL', '', 'SPRITE ART: CHATGPT IMAGE GENERATION (AI)', 'BACKGROUND ASSETS: PIXELLAB (AI)', 'ENGINE: PLAIN HTML5 CANVAS, NO DEPENDENCIES', 'SOUND AND MUSIC: SYNTHESIZED IN-ENGINE, NO SAMPLES', '', 'THANK YOU FOR PLAYING'];
        L.forEach((s, i) => R.text(ctx, s, 240, 104 + i * 12, i === 0 ? '#f5b53a' : '#e8e0d0', { align: 'center', outline: true })); R.text(ctx, 'ENTER / ESC  BACK', 240, 236, '#a89478', { align: 'center', outline: true });
      } else {
        const it = this.items(), opt = this.tsub === 'options', w = opt ? 168 : 136, h = 17, gap = it.length > 5 ? 19 : 20, top = 110, x = 240 - w / 2;
        R.text(ctx, opt ? 'SETTINGS' : tag, 240, top - 15, opt ? '#f5b53a' : '#d8b878', { align: 'center', outline: true });
        it.forEach((s, i) => { const y = top + i * gap; this.hits.push({ x, y, w, h, i }); TA.button(ctx, x, y, w, h, s, i === this.menuSel, T); });
        R.text(ctx, (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'TAP AN OPTION' : opt ? 'W/S SELECT   A/D CHANGE   ENTER OPEN   ESC BACK' : 'W/S SELECT    ENTER CONFIRM', 240, 236, '#a89478', { align: 'center', outline: true });
      }
      ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6);
      if (this.t < 40) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - this.t / 40) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    /** one star per lineage that has won the championship, in the lineage's colour (kept across new games) */
    drawWinStars(ctx, right, y) {
      const won = B.Endings ? B.Endings.cleared() : [], COL = { juggernaut: '#9ab0b8', devourer: '#f5b53a', nightmare: '#e0584a' };
      const STAR = ['....#....', '...###...', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'];
      ['juggernaut', 'devourer', 'nightmare'].filter(k => won.includes(k)).forEach((k, i) => { const x = right - 9 - i * 12; STAR.forEach((row, j) => { for (let n = 0; n < 9; n++) if (row[n] === '#') { ctx.fillStyle = '#140a04'; ctx.fillRect(x + n + 1, y + j + 1, 1, 1); ctx.fillStyle = COL[k]; ctx.fillRect(x + n, y + j, 1, 1); } }); });
    }
    drawTitleTerminal(ctx, WS, tag) {      // full-screen workstation image; its monitor screen is x 98..381, y 36..200
      const T = this.t, W = K.W, H = K.H, TA = B.TitleArt, SX = 102, SW = 276, age = this.titleAge || 0, shake = TA.shake(age), typed = Math.max(0, age - TA.SETTLED);
      ctx.save(); ctx.translate(0, shake); ctx.drawImage(WS, 0, 0);
      TA.machine(ctx, WS, T, this.tsub === 'splash' && typed > 0 && typed < tag.length);
      ctx.save(); ctx.beginPath(); ctx.rect(98, 36, 284, 165); ctx.clip();
      { const y = 36 + (T * 0.7) % 220 - 40; ctx.fillStyle = 'rgba(120,255,160,0.025)'; ctx.fillRect(98, Math.round(y), 284, 22); ctx.fillRect(98, Math.round(y) + 7, 284, 8); }      // the tube's refresh band
      if (age < TA.SETTLED) TA.logoIn(ctx, 40, age); else TA.logo(ctx, 40, T, TA.spotX(T), Math.min(1, typed / 50));
      ctx.restore();
      if (age >= TA.SETTLED) this.drawWinStars(ctx, 374, 42);
      const say = (s, y, col) => R.text(ctx, s, 239, y, col, { align: 'center' });
      if (this.tsub === 'splash') { if (typed > 0) R.text(ctx, tag.slice(0, typed), 239 - Math.round(R.textW(tag) / 2), 126, '#d8b878'); if (age > 110 && Math.floor(T / 30) % 2 === 0) say('PRESS ANY KEY', 156, '#ffe08a'); }
      else if (this.tsub === 'credits') {
        ['SPRITE ART: CHATGPT IMAGES (AI)', 'BACKGROUND ASSETS: PIXELLAB (AI)', 'PLAIN HTML5 CANVAS ENGINE', 'SYNTHESIZED SOUND AND MUSIC', 'THANK YOU FOR PLAYING'].forEach((s, i) => say(s, 114 + i * 11, i === 4 ? '#f5b53a' : '#e8e0d0')); say('ENTER / ESC  BACK', 184, '#a89478');
      } else {
        const it = this.items(), rh = it.length > 5 ? 14 : 15, top = 114;
        it.forEach((s, i) => { if (typed < i * 3) return; const y = top + i * rh, sel = i === this.menuSel; this.hits.push({ x: SX, y: y - 3, w: SW, h: rh - 1, i }); if (sel) { ctx.fillStyle = 'rgba(245,181,58,0.20)'; ctx.fillRect(SX, y - 3, SW, rh - 2); ctx.fillStyle = '#f5b53a'; ctx.fillRect(SX, y - 3, 1, rh - 2); }
          R.text(ctx, (sel ? '> ' : '  ') + s, SX + 8, y, sel ? '#ffe08a' : '#a8905a'); });
      }
      if (age < 18) {      // the monitor warms up: a line, then the picture opens from it
        const open = Math.max(0, (age - 6) / 12), half = Math.round(82 * open * open);
        ctx.fillStyle = '#010402'; ctx.fillRect(98, 36, 284, 82 - half); ctx.fillRect(98, 118 + half, 284, 83 - half);
        if (age > 2) { ctx.fillStyle = 'rgba(190,255,200,' + (1 - open).toFixed(2) + ')'; const w = Math.min(284, (age - 2) * 48); ctx.fillRect(240 - w / 2, 117, w, 2); }
      }
      ctx.restore();
      ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6);
      if (age < 24) { ctx.fillStyle = 'rgba(0,0,0,' + (0.8 * (1 - age / 24)).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    drawExtSum(ctx) {
      const u = this.sum, a = Math.min(1, u.t / 12); ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, 480, 270); ctx.globalAlpha = a;
      const x = 120, y = 28, w = 240, rows = Math.max(1, u.rows.length), h = 120 + rows * 12; R.panel(ctx, x, y, w, h);
      R.text(ctx, 'EXTRACTION COMPLETE', 240, y + 10, '#f5b53a', { align: 'center' });
      let cy = y + 28; R.text(ctx, 'CARRIED OUT', x + 12, cy, '#a89070', { shadow: false }); cy += 12;
      if (!u.rows.length) { R.text(ctx, 'NOTHING', x + 16, cy, '#7a6a58', { shadow: false }); cy += 12; }
      u.rows.forEach(r => { const n = Math.min(r[1], Math.floor(u.t / 3)); R.text(ctx, r[0], x + 16, cy, r[2], { shadow: false }); R.text(ctx, 'x' + n, x + w - 16, cy, '#e8dcc0', { align: 'right', shadow: false }); cy += 12; });
      cy += 4; const L = [['VALUE', u.value], ['ORGANISMS DOWN', u.kills], ['CONTAINERS SMASHED', u.smashed], ['RARE VARIANTS', u.rare], ['TIME', Math.floor(u.time / 60) + ':' + String(u.time % 60).padStart(2, '0')], ['CONDITION', u.hp + '%']];
      L.forEach(r => { R.text(ctx, r[0], x + 12, cy, '#a89070', { shadow: false }); R.text(ctx, String(r[1]), x + w - 12, cy, r[0] === 'RARE VARIANTS' && r[1] ? '#f5d060' : '#e8dcc0', { align: 'right', shadow: false }); cy += 11; });
      if (u.adapt) R.text(ctx, 'ADAPTATION READY: ' + u.adapt, 240, cy + 4, '#6fd08c', { align: 'center', shadow: false });
      if (u.t > 20 && (u.t >> 5) % 2 === 0) R.text(ctx, B.Pad && B.Pad.active ? 'PRESS ' + B.Pad.name(B.Pad.ok) : 'PRESS ENTER', 240, y + h + 8, '#ffe08a', { align: 'center' });
      this.hits = [{ x: 0, y: 0, w: 480, h: 270, i: 0 }]; ctx.globalAlpha = 1;
    }
    drawMenu(ctx, title, items, x, y) {
      const w = 180, h = 22 + items.length * 16 + (title ? 16 : 0);
      R.panel(ctx, x, y, w, h); let cy = y + 10;
      if (title) { R.text(ctx, title, x + w / 2, cy, '#f5b53a', { align: 'center' }); cy += 16; }
      items.forEach((s, i) => { const sel = i === this.menuSel; (this.hits = this.hits || []).push({ x: x + 4, y: cy - 4, w: w - 8, h: 16, i }); if (sel) R.panel(ctx, x + 8, cy - 3, w - 16, 14, 'sel'); R.text(ctx, s, x + w / 2, cy, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); cy += 16; });
    }
    drawControls(ctx) {
      ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, 100, 10, 280, 250);
      R.text(ctx, 'CONTROLS', 240, 24, '#f5b53a', { align: 'center' });
      const acts = Object.keys(B.ACTION_LABEL); let y = 36;
      acts.forEach((a, i) => { const sel = i === this.sel; if (sel) R.panel(ctx, 108, y - 3, 264, 13, 'sel'); R.text(ctx, B.ACTION_LABEL[a], 118, y, sel ? '#ffe08a' : '#a8905a'); R.text(ctx, In.rebind === a ? 'PRESS A KEY...' : In.label(a), 360, y, In.rebind === a ? '#ff3a2a' : '#d8d0c0', { align: 'right' }); y += 13; });
      const sel = this.sel === acts.length; if (sel) R.panel(ctx, 108, y - 3, 264, 13, 'sel'); R.text(ctx, 'RESET TO DEFAULTS', 240, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' });
      R.text(ctx, 'ENTER: CHANGE KEY    ESC: BACK', 240, 242, '#6a5a50', { align: 'center' });
    }
    drawEnd(ctx) {
      const m = this.match, r = m.result || {}, win = r.winner === 0, draw = r.winner === -1;
      ctx.fillStyle = 'rgba(10,6,8,0.72)'; ctx.fillRect(0, 0, K.W, K.H); R.panel(ctx, 50, 18, 380, 234);
      R.text(ctx, draw ? 'DRAW' : win ? 'VICTORY' : 'DEFEAT', 240, 26, draw ? '#d8d0c0' : win ? '#f5b53a' : '#ff3a2a', { font: 'font_big', align: 'center', outline: true });
      R.text(ctx, (r.timeout ? 'TIME OVER  -  ' : 'KNOCKOUT  -  ') + 'FIGHT LASTED ' + (m.fightFrames / 60).toFixed(1) + 's', 240, 48, '#a8905a', { align: 'center' });
      const rows = [['', m.fighters[0].def.short, m.fighters[1].def.short], ['REGULAR HITS', 'hits.atk'], ['HIGH HITS', 'hits.high'], ['LOW HITS', 'hits.low'], ['SPECIAL HITS', 'hits.special'], ['BLOCKS', 'blocks'], ['EVASIONS', 'evades'], ['GUARD BREAKS', 'guardBreaks'], ['SPECIALS USED', 'specials'], ['DAMAGE DEALT', 'dealt'], ['DAMAGE TAKEN', 'taken'], ['HEALTH DRAINED', 'healed']];
      let y = 62; const get = (s, p) => p.split('.').reduce((o, k) => o[k], s);
      rows.forEach((r2, i) => {
        if (i === 0) { R.text(ctx, r2[1], 330, y, '#f5b53a', { align: 'right' }); R.text(ctx, r2[2], 400, y, '#d8d0c0', { align: 'right' }); y += 12; return; }
        R.text(ctx, r2[0], 70, y, '#a8905a'); [0, 1].forEach(s => { let v = get(m.stats[s], r2[1]); R.text(ctx, typeof v === 'number' && v % 1 ? v.toFixed(0) : String(v), s ? 400 : 330, y, '#d8d0c0', { align: 'right' }); }); y += 11;
      });
      if (this.mode === 'story') { const d = this.S(); R.text(ctx, win ? 'FIRST FIGHT WON:  +' + (this.reward || 0) + ' MONEY  (TOTAL ' + d.money + ')' : 'THE LEECH WINS THIS ONE. BLOCK ITS TELLS, THEN STRIKE BACK.', 240, 197, win ? '#f5b53a' : '#a8905a', { align: 'center' }); }
      this.menuSel = Math.min(this.menuSel, 1); const it = this.items(); y = 212;
      it.forEach((s, i) => { const sel = i === this.menuSel, x = 120 + i * 130; this.hits.push({ x: x - 8, y: y - 6, w: 116, h: 21, i }); if (sel) R.panel(ctx, x - 6, y - 4, 112, 17, 'sel'); R.text(ctx, i === 0 ? 'REMATCH [R]' : 'TITLE [ESC]', x + 50, y, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); });
      if (this.menuSel === 0 && false) y = 0;
    }
  }
  B.Game = Game; B.SETTINGS = SETTINGS;
})();
