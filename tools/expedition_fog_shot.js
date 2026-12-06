// Developer tool: fog-of-war / minimap screenshots without a browser. usage: node tools/expedition_fog_shot.js [seed] [outDir]
const { g, ctx, B, seed, out, shot } = require('./exp_harness');
g.startExpedition({ seed, noEnemies: true }); const run = g.exp, w = run.world, T = 16;
g.expHint = 0; g.t = 30; g.followExpCam(true); g.drawExpedition(ctx); shot('fog_1_start.png');
// walk the robot room by room along the route (teleport + vision update) to grow the minimap
const order = w.rooms.slice().sort((a, b) => (w.depth[a.id] || 0) - (w.depth[b.id] || 0));
order.slice(0, 6).forEach((r, i) => { run.robot.x = (r.ox + 10) * T; run.robot.y = (r.oy + 6) * T; run.updateVision && run.updateVision(); run.visited[r.id] = 1; if (i === 2 || i === 5) { g.followExpCam(true); g.drawExpedition(ctx); shot('fog_' + (i === 2 ? 2 : 3) + '_explored.png'); } });
console.log('done');
