// Developer tool: five different seeds, one room type each (entrance, standard, resource, hazard, most infested), gameplay scale with the real HUD. usage: node tools/expedition_seeds.js [outDir]
process.argv[3] = process.argv[3] || process.argv[2]; process.argv[2] = '1';
const { g, ctx, B, fs, path } = require('./exp_harness'); const out = process.argv[3] || 'docs/expedition/art'; fs.mkdirSync(out, { recursive: true });
const { encodePng } = require('./png_lib'); const D = B.ExpeditionDecor, T = 16;
const plan = [[5, 'entrance'], [6, 'standard'], [13, 'resource'], [12, 'hazard'], [20, 'infested']];
plan.forEach(([seed, want]) => { g.startExpedition({ seed, noEnemies: seed !== 47 }); const run = g.exp, w = run.world, dc = D.build(w, seed), cnt = {}; dc.decals.forEach(d => { cnt[d.room] = (cnt[d.room] || 0) + 1; });
  let r = want === 'infested' ? w.rooms.slice().sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0))[0] : w.rooms.find(q => q.type === want) || w.rooms.find(q => q.type === 'standard') || w.rooms[0];
  run.visited[r.id] = 1; const cx = want === 'infested' ? 5 : 10, cy = want === 'infested' ? 4.5 : 6.5; run.robot.x = (r.ox + cx) * T; run.robot.y = (r.oy + cy) * T; g.expBot = { dir: 2, dist: 0, idle: 99, lx: run.robot.x, ly: run.robot.y, hx: 1, hy: 0 }; g.followExpCam(true); g.expHint = 0; g.t = 30; g.drawExpedition(ctx);
  fs.writeFileSync(path.join(out, 'seed_' + seed + '_' + want + '.png'), ctx.png()); console.log('seed', seed, want, 'room', r.id, r.type, 'decals', cnt[r.id] || 0); });
