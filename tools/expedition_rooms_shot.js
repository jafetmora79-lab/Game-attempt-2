// Developer tool: one room of every shape (and a chamber room) rendered with the fog lifted, to check the walls. usage: node tools/expedition_rooms_shot.js 1 docs/expedition/art/fog
const { g, ctx, B, out, shot } = require('./exp_harness'); const T = 16, got = {};
for (let seed = 1; seed < 80 && Object.keys(got).length < 7; seed++) { g.startExpedition({ seed, noEnemies: true }); const run = g.exp, w = run.world; const r = w.rooms.find(r => r.type !== 'entrance' && !got[r.chambers.length ? 'chamber' : r.shape] && (r.chambers.length || !got[r.shape]));
  if (!r) continue; const key = r.chambers.length ? 'chamber' : r.shape; got[key] = 1; run.seen.fill(1); run.vis.fill(1); run.robot.x = (r.ox + 10) * T; run.robot.y = (r.oy + 6.5) * T; g.expHint = 0; g.t = 30; g.followExpCam(true); g.drawExpedition(ctx); shot('room_' + key + '.png'); }
console.log(Object.keys(got).join(' '));
