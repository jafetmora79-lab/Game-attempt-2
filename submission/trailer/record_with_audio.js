// Records a real-gameplay clip WITH the game's own audio (tapped at the AudioContext destination).
// Usage: NODE_PATH=$(npm root -g) node submission/trailer/record_with_audio.js <clip> [baseUrl]   (serve submission/release/build on :8124 for the exact release build)
// Writes raw/<clip>.webm (video ~25 fps), raw/<clip>.audio.webm, raw/<clip>.json (event times in seconds since the video started).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const clip = process.argv[2], base = process.argv[3] || 'http://localhost:8124/index.html';
const SC = { lab: { stage: 3, lin: 'devourer', beaten: 1, wait: 6 }, splice: { stage: 3, lin: 'devourer', beaten: 1, splice: 1, wait: 5 }, expedition: { stage: 2, beaten: 1, exp: 1 }, evolution: { stage: 2, beaten: 1, evo: 1 },
  fight_dv_butcher: { stage: 3, lin: 'devourer', beaten: 2, champ: 2 }, fight_nm_vesper: { stage: 4, lin: 'nightmare', beaten: 3, champ: 3 }, fight_jug_bastion: { stage: 5, lin: 'juggernaut', beaten: 4, champ: 4 } };
const TAP = () => { const oc = AudioNode.prototype.connect; AudioNode.prototype.connect = function (t, ...a) { const r = oc.call(this, t, ...a); try { if (t instanceof AudioDestinationNode && !window.__rec) { const md = t.context.createMediaStreamDestination(); window.__chunks = []; const rec = new MediaRecorder(md.stream, { mimeType: 'audio/webm' }); rec.ondataavailable = e => window.__chunks.push(e.data); rec.start(200); window.__rec = rec; window.__recT0 = performance.now(); oc.call(this, md); } } catch (e) {} return r; }; };
(async () => { const o = SC[clip]; const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const t0 = Date.now(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: path.join(__dirname, 'raw'), size: { width: 1920, height: 1080 } } }); await ctx.addInitScript(TAP); const pg = await ctx.newPage();
  const ev = {}; const mark = n => { ev[n] = (Date.now() - t0) / 1000; };
  await pg.goto(base); await pg.waitForTimeout(3500); await pg.keyboard.press('Shift');
  await pg.evaluate(o => { const B = window.BTK, g = window.game; B.Save.reset(); const d = B.Save.data; d.stage = o.stage; d.lineage = o.lin || null; d.named = true; d.name = '007'; d.evolved = true; d.prologue = 1; d.beaten = B.LAB.champ.slice(0, o.beaten).map(e => e.id); d.money = 420; d.inv = { biomass: 40, muscle: 12, bone: 10, neural: 6, rare: 3 }; B.Tutorial.ensure(d); d.tut.on = false; d.abil = { jugCard: 1, jugDone: 1, nmCard: 1, nmDone: 1, dvCard: 1, dvDone: 1 }; B.Save.save(); if (o.lin) B.Lineage.apply(o.lin); g.state = 'lab'; B.Lab.enter(g);
    if (o.evo) { const L = B.Lab; L.lab().growth = 999; L.lab().invest = { 2: 9 }; L.lab().level = 3; ['carapace', 'regen', 'muscle'].forEach(k => { L.lab().adapt[k] = 1; }); } }, o);
  await pg.waitForTimeout(1500); mark('ready');
  if (o.splice) { await pg.evaluate(() => { BTK.Lab.d().lab.growth = 300; BTK.Splice.begin('muscle'); }); await pg.waitForTimeout(500); mark('scene'); await pg.waitForTimeout(o.wait * 1000); }
  else if (o.evo) { await pg.evaluate(() => window.game.beginEvolution()); mark('scene'); await pg.waitForTimeout(14000); }
  else if (o.exp) { await pg.evaluate(() => { window.game.startExpedition({ level: 1, seed: 11 }); }); mark('scene'); for (let i = 0; i < 80; i++) { await pg.waitForTimeout(500); if (await pg.evaluate(() => !window.game.expIn && !window.game.expEnter && window.game.state === 'exped')) break; } mark('control');
    for (const k of ['KeyD', 'KeyW', 'KeyA', 'KeyS', 'KeyD']) { await pg.keyboard.down(k); await pg.waitForTimeout(1700); await pg.keyboard.up(k); } }
  else if (o.champ != null) { await pg.evaluate(c => window.game.startFight(BTK.LAB.champ[c]), o.champ);
    for (let i = 0; i < 80; i++) { await pg.waitForTimeout(500); if (await pg.evaluate(() => window.game.state === 'match' && window.game.match && window.game.match.phase === 'fight')) break; if (i % 3 === 2) await pg.keyboard.press('Enter'); } mark('fight');
    const sp = o.lin === 'juggernaut' ? 'KeyI' : 'KeyU'; const tEnd = Date.now() + 26000;
    while (Date.now() < tEnd) { const d = await pg.evaluate(() => { const m = window.game.match; if (!m || m.phase !== 'fight') return -1; const p = m.fighters[0]; if (p.hp < p.stats.hp * 0.3) return -2; return Math.abs(p.x - m.fighters[1].x); }); if (d === -1) break; if (d === -2) { await pg.keyboard.up('KeyD'); await pg.keyboard.down('KeyA'); await pg.waitForTimeout(150); await pg.keyboard.up('KeyA'); await pg.keyboard.press('Space'); continue; }
      if (d > 85) await pg.keyboard.down('KeyD'); else { await pg.keyboard.up('KeyD'); await pg.keyboard.press(Math.random() < 0.18 ? sp : ['KeyJ', 'KeyK', 'KeyL'][Math.floor(Math.random() * 3)]); } await pg.waitForTimeout(110); } await pg.keyboard.up('KeyD'); mark('fightEnd'); }
  else { mark('scene'); await pg.waitForTimeout(o.wait * 1000); }
  mark('end');
  const b64 = await pg.evaluate(() => new Promise(res => { const r = window.__rec; if (!r) return res(null); r.onstop = () => { const fr = new FileReader(); fr.onload = () => res({ t0: window.__recT0, d: fr.result.split(',')[1] }); fr.readAsDataURL(new Blob(window.__chunks, { type: 'audio/webm' })); }; r.stop(); }));
  const v = pg.video(); await ctx.close(); const p = await v.path(); fs.renameSync(p, path.join(__dirname, 'raw', clip + '.webm'));
  if (b64) { fs.writeFileSync(path.join(__dirname, 'raw', clip + '.audio.webm'), Buffer.from(b64.d, 'base64')); ev.audioT0ms = b64.t0; } ev.hasAudio = !!b64;
  fs.writeFileSync(path.join(__dirname, 'raw', clip + '.json'), JSON.stringify(ev)); await b.close(); console.log(clip, JSON.stringify(ev)); })();
