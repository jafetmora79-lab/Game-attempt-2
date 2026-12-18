// Records a fight played by a rule-based bot using only real key presses (jump-ins, blocks, specials, normals). No HP/resource changes.
// Also records the game's MUSIC bus and SFX bus as separate audio tracks (raw/<clip>.music.webm / .sfx.webm) so the trailer can use the game's own music as a continuous bed.
// Usage: NODE_PATH=$(npm root -g) node fight_choreo.js <name> <champIndex> <stage> <lineage> <beatenCount> [maxSeconds]   (serve submission/release/build on :8124)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [name, champ, stage, lin, beaten, maxS] = process.argv.slice(2); const base = 'http://localhost:8124/index.html';
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const t0 = Date.now(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: path.join(__dirname, 'raw'), size: { width: 1920, height: 1080 } } }); const pg = await ctx.newPage();
  const T = () => +((Date.now() - t0) / 1000).toFixed(2), ev = { log: [] }, L = (k) => ev.log.push([T(), k]);
  await pg.goto(base); await pg.waitForTimeout(3500); await pg.keyboard.press('Shift');
  await pg.evaluate(o => { const B = window.BTK, g = window.game; B.Save.reset(); const d = B.Save.data; d.stage = +o.stage; d.lineage = o.lin; d.named = true; d.name = '007'; d.evolved = true; d.prologue = 1; d.beaten = B.LAB.champ.slice(0, +o.beaten).map(e => e.id); d.money = 420; B.Tutorial.ensure(d); d.tut.on = false; d.abil = { jugCard: 1, jugDone: 1, nmCard: 1, nmDone: 1, dvCard: 1, dvDone: 1 }; B.Save.save(); B.Lineage.apply(o.lin); g.state = 'lab'; B.Lab.enter(g);
    const c = B.Audio.ctx, mk = bus => { const md = c.createMediaStreamDestination(), ch = []; const r = new MediaRecorder(md.stream, { mimeType: 'audio/webm' }); r.ondataavailable = e => ch.push(e.data); B.Audio.bus[bus].connect(md); r.start(200); return { r, ch, t0: performance.now() }; }; window.__m = mk('music'); window.__s = mk('sfx'); window.__tref = performance.now(); }, { stage, lin, beaten });
  await pg.waitForTimeout(1200); ev.ready = T();
  await pg.evaluate(c => window.game.startFight(BTK.LAB.champ[c]), +champ);
  for (let i = 0; i < 80; i++) { await pg.waitForTimeout(500); if (await pg.evaluate(() => window.game.state === 'match' && window.game.match && window.game.match.phase === 'fight')) break; if (i % 3 === 2) await pg.keyboard.press('Enter'); } ev.fight = T();
  const sp = lin === 'juggernaut' ? 'KeyI' : 'KeyU', K = pg.keyboard, end = Date.now() + (+maxS || 70) * 1000; let nextSp = 0, nextJump = 0, lastBlock = 0, ko = null;
  const ATT = ['idle', 'walk', 'crouch', 'air', 'hit', 'blockstun', 'land', 'ko', 'win', 'guardbreak', 'block', 'intro', 'launch'];
  if (process.env.AIPLAY) { await pg.evaluate(lv => { const g = window.game; window.__ai0 = new BTK.AI(g.match, 0, lv); g.hooks.input = () => window.__ai0.input(); }, process.env.AIPLAY); ev.aiplay = process.env.AIPLAY; ev.states = {}; while (Date.now() < end) { const s = await pg.evaluate(() => { const m = window.game.match; if (!m) return null; const p = m.fighters[0], o = m.fighters[1]; return { ph: m.phase, ps: p.state, os: o.state, y: p.y < p.ground - 4, hp: p.hp / p.stats.hp, oh: o.hp / o.stats.hp, w: m.result && m.result.winner }; }); if (!s || s.ph === 'ko' || s.ph === 'over' || s.ph === 'result') { ko = s; break; } const k = s.ps + (s.y ? '+air' : ''); ev.states[k] = (ev.states[k] || 0) + 1; if (['block', 'blockstun', 'air'].includes(s.ps) || s.y) L(k); if (s.ps === 'move') L('move'); ev.min = Math.min(ev.min == null ? 1 : ev.min, s.hp); await pg.waitForTimeout(120); } }
  while (!process.env.AIPLAY && Date.now() < end) {
    const s = await pg.evaluate(() => { const m = window.game.match; if (!m) return null; const p = m.fighters[0], o = m.fighters[1]; return { ph: m.phase, d: Math.abs(p.x - o.x), ps: p.state, os: o.state, ph0: p.hp / p.stats.hp, oh: o.hp / o.stats.hp, w: m.result && m.result.winner }; });
    if (!s || s.ph === 'ko' || s.ph === 'over' || s.ph === 'result') { ko = s; break; } if (s.ph !== 'fight') { await pg.waitForTimeout(100); continue; }
    ev.seen=ev.seen||{}; ev.seen[s.os]=(ev.seen[s.os]||0)+1; ev.seen['P_'+s.ps]=(ev.seen['P_'+s.ps]||0)+1; const now = Date.now(), oppAtk = !ATT.includes(s.os) && s.d < 230;
    if (s.ps === 'hit' || s.ps === 'ko') { await pg.waitForTimeout(90); continue; }
    if (oppAtk && now - lastBlock > 250) { await K.up('KeyD'); await K.down('KeyA'); await K.down('Space'); L('block'); await pg.waitForTimeout(380); await K.up('Space'); await K.up('KeyA'); lastBlock = Date.now(); continue; }
    if (s.ph0 < 0.4 && s.d < 200) { await K.down('KeyA'); await K.down('Space'); await pg.waitForTimeout(300); await K.up('Space'); await K.up('KeyA'); continue; }
    if (s.d > 190) { await K.down('KeyD'); await pg.waitForTimeout(110); continue; }
    if (s.d > 100 && now > nextJump) { await K.down('KeyD'); await K.press('KeyW'); L('jump'); await pg.waitForTimeout(260); await K.press(['KeyK', 'KeyJ', 'KeyL'][Math.floor(Math.random() * 3)]); L('jumpatk'); await pg.waitForTimeout(260); await K.up('KeyD'); nextJump = now + 2600; continue; }
    if (s.d > 100) { await K.down('KeyD'); await pg.waitForTimeout(100); continue; }
    await K.up('KeyD');
    if (now > nextSp) { await K.press(sp); L('special'); nextSp = now + 2200; await pg.waitForTimeout(450); continue; }
    await K.press(['KeyJ', 'KeyJ', 'KeyK', 'KeyL'][Math.floor(Math.random() * 4)]); L('atk'); await pg.waitForTimeout(150);
  }
  await K.up('KeyD'); ev.over = T(); ev.final = ko; await pg.waitForTimeout(4500); ev.end = T();
  const grab = k => pg.evaluate(k => new Promise(res => { const m = window[k]; m.r.onstop = () => { const fr = new FileReader(); fr.onload = () => res({ off: (m.t0 - window.__tref) / 1000, d: fr.result.split(',')[1] }); fr.readAsDataURL(new Blob(m.ch, { type: 'audio/webm' })); }; m.r.stop(); }), k);
  const mu = await grab('__m'), sf = await grab('__s'); const tref = await pg.evaluate(() => window.__tref);
  const v = pg.video(); await ctx.close(); fs.renameSync(await v.path(), path.join(__dirname, 'raw', name + '.webm'));
  fs.writeFileSync(path.join(__dirname, 'raw', name + '.music.webm'), Buffer.from(mu.d, 'base64')); fs.writeFileSync(path.join(__dirname, 'raw', name + '.sfx.webm'), Buffer.from(sf.d, 'base64')); ev.tref = tref; ev.musicOff = mu.off; ev.sfxOff = sf.off;
  fs.writeFileSync(path.join(__dirname, 'raw', name + '.json'), JSON.stringify(ev)); await b.close();
  const cnt = {}; ev.log.forEach(e => cnt[e[1]] = (cnt[e[1]] || 0) + 1); console.log(JSON.stringify(ev.states||ev.seen)); console.log(name, 'fight@', ev.fight, 'over@', ev.over, JSON.stringify(ko), JSON.stringify(cnt)); })();
