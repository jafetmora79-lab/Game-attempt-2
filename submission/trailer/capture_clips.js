// Records short real-gameplay clips from a locally served build (no cheats beyond a prepared save; HP/bio are NOT touched).
// Usage: python3 -m http.server 8123 (repo root or release build) ; NODE_PATH=$(npm root -g) node submission/trailer/capture_clips.js <clip> [baseUrl]
//   clips: fight_devourer_butcher | fight_nightmare_vesper | fight_juggernaut_bastion | lab_idle | evolution
// Output: submission/trailer/raw/<clip>.webm (Playwright records ~25 fps; for true 60 fps use OBS / a screen recorder on the same URL and the same scenario).
// Convert: ffmpeg -i raw/<clip>.webm -vf "fps=60,scale=1920:1080:flags=neighbor" -c:v libx264 -crf 14 -pix_fmt yuv420p raw/<clip>.mp4
const { chromium } = require('playwright'); const path = require('path'); const clip = process.argv[2] || 'fight_devourer_butcher', base = process.argv[3] || 'http://localhost:8123/index.html';
const SC = { fight_devourer_butcher: { stage: 3, lin: 'devourer', beaten: 2, champ: 2 }, fight_nightmare_vesper: { stage: 4, lin: 'nightmare', beaten: 3, champ: 3 }, fight_juggernaut_bastion: { stage: 5, lin: 'juggernaut', beaten: 4, champ: 4 }, lab_idle: { stage: 3, lin: 'devourer', beaten: 1 }, evolution: { stage: 2, beaten: 1, evo: 1 } };
(async () => { const o = SC[clip]; const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: path.join(__dirname, 'raw'), size: { width: 1920, height: 1080 } } }); const pg = await ctx.newPage();
  await pg.goto(base); await pg.waitForTimeout(3500);
  await pg.evaluate(o => { const B = window.BTK, g = window.game; B.Save.reset(); const d = B.Save.data; d.stage = o.stage; d.lineage = o.lin || null; d.named = true; d.name = '007'; d.evolved = true; d.prologue = 1; d.beaten = B.LAB.champ.slice(0, o.beaten).map(e => e.id); d.money = 420; d.inv = { biomass: 40, muscle: 12, bone: 10, neural: 6, rare: 3 }; B.Tutorial.ensure(d); d.tut.on = false; d.abil = { jugCard: 1, jugDone: 1, nmCard: 1, nmDone: 1, dvCard: 1, dvDone: 1 }; B.Save.save(); if (o.lin) B.Lineage.apply(o.lin); g.state = 'lab'; B.Lab.enter(g);
    if (o.evo) { const L = B.Lab; L.lab().growth = 999; L.lab().invest = { 2: 9 }; L.lab().level = 3; ['carapace', 'regen', 'muscle'].forEach(k => { L.lab().adapt[k] = 1; }); } }, o); await pg.waitForTimeout(2000);
  if (o.evo) { await pg.evaluate(() => window.game.beginEvolution()); await pg.waitForTimeout(14000); }
  else if (o.champ != null) { await pg.evaluate(c => window.game.startFight(BTK.LAB.champ[c]), o.champ);
    for (let i = 0; i < 80; i++) { await pg.waitForTimeout(500); if (await pg.evaluate(() => window.game.state === 'match' && window.game.match && window.game.match.phase === 'fight')) break; if (i % 3 === 2) await pg.keyboard.press('Enter'); }
    const sp = o.lin === 'nightmare' ? 'KeyU' : o.lin === 'juggernaut' ? 'KeyI' : 'KeyU';
    for (let t = 0; t < 120; t++) { const d = await pg.evaluate(() => { const m = window.game.match; if (!m || m.phase !== 'fight') return -1; return Math.abs(m.fighters[0].x - m.fighters[1].x); }); if (d < 0) break;
      if (d > 85) { await pg.keyboard.down('KeyD'); } else { await pg.keyboard.up('KeyD'); await pg.keyboard.press(t % 7 === 0 ? sp : ['KeyJ', 'KeyK', 'KeyL'][t % 3]); } await pg.waitForTimeout(110); } await pg.keyboard.up('KeyD'); }
  else await pg.waitForTimeout(8000);
  const v = pg.video(); await ctx.close(); const p = await v.path(); require('fs').renameSync(p, path.join(__dirname, 'raw', clip + '.webm')); await b.close(); console.log('wrote raw/' + clip + '.webm'); })();
