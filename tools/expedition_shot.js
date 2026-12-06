// Developer tool: renders expedition frames to PNG WITHOUT a browser (see tools/exp_harness.js). usage: node tools/expedition_shot.js [seed] [outDir]
const { g, ctx, B, seed, out, shot, tick, fs, path, W, H } = require('./exp_harness');
g.startExpedition({ seed }); g.drawExpedition(ctx); shot('exp_start.png');
const E = B.Expedition, w = g.exp.world, run = g.exp, T = 16;
// teleport the robot to interesting places for the other shots
const room = t => w.rooms.find(r => r.type === t); const at = (r, dx, dy) => { run.robot.x = (r.ox + 10) * T + dx; run.robot.y = (r.oy + 6) * T + dy; g.followExpCam(true); };
['resource', 'hazard', 'hostile', 'extraction'].forEach(t => { const r = room(t); if (!r) return; at(r, 0, 0); run.visited[r.id] = 1; if (t === 'hostile') { const p = run.enemies.find(e => e.kind === 'predator' && e.room === r.id); if (p) { run.robot.x = p.x + 52; run.robot.y = p.y; g.followExpCam(true); tick(1); for (let i = 0; i < 14; i++) run.step({}); } } g.t += 20; g.drawExpedition(ctx); shot('exp_' + t + '.png'); });
const n = run.nodes.find(n => !n.depleted); run.robot.x = n.x; run.robot.y = n.y; g.followExpCam(true); for (let i = 0; i < 30; i++) run.step({ harvest: true }); g.drawExpedition(ctx); shot('exp_harvest.png');
run.step({ pulse: true }); for (let i = 0; i < 6; i++) run.step({}); g.drawExpedition(ctx); shot('exp_pulse.png');
run.robot.x = w.pad.x; run.robot.y = w.pad.y; g.followExpCam(true); for (let i = 0; i < 40; i++) run.step({ extract: true }); g.drawExpedition(ctx); shot('exp_pad.png');
run.cargo = { biomass: 6, genetic: 2, scrap: 3 }; run.robot.x = w.pad.x; run.robot.y = w.pad.y; for (let i = 0; i < 80; i++) run.step({ extract: true }); g.state = 'exped'; g.finishExpedition(); g.sum.t = 200; g.drawExpSum(ctx); shot('exp_result_ok.png');
g.startExpedition({ seed }); g.exp.cargo.biomass = 4; g.exp.robot.hull = 0.5; g.exp.hurt(5, { x: 0, y: 0 }); g.exp.step({}); g.finishExpedition(); g.sum.t = 200; g.drawExpSum(ctx); shot('exp_result_fail.png');
// stage C: the most infested room at gameplay scale (robot centred), a wall / corner close-up, and the whole room at 1x
g.startExpedition({ seed, noEnemies: true }); { const D = B.ExpeditionDecor, dc = D.build(g.exp.world, seed), cnt = {}; dc.decals.forEach(d => { cnt[d.room] = (cnt[d.room] || 0) + 1; }); const best = g.exp.world.rooms.filter(r => r.type !== 'extraction').sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0))[0] || g.exp.world.rooms[1]; g.exp.visited[best.id] = 1; g.exp.visited[0] = 1;
  const tag = process.env.EXPZ ? '_overview' : ''; g.expHint = 0; g.t = 30;
  g.exp.robot.x = (best.ox + 10) * T; g.exp.robot.y = (best.oy + 7) * T; g.exp.robot.face = 0.4; g.expBot.dir = 3; g.followExpCam(true); g.drawExpedition(ctx); shot('stageC_room' + tag + '.png');
  if (!process.env.EXPZ) { g.exp.robot.x = (best.ox + 4) * T; g.exp.robot.y = (best.oy + 4.5) * T; g.expBot.dir = 5; g.followExpCam(true); g.drawExpedition(ctx); shot('stageC_corner.png'); } }
// stage B: the robot driving in all eight directions inside the real renderer (crops around the robot, 4 driving frames per direction)
{ const dirs = [['north', { up: true }], ['north-east', { up: true, right: true }], ['east', { right: true }], ['south-east', { down: true, right: true }], ['south', { down: true }], ['south-west', { down: true, left: true }], ['west', { left: true }], ['north-west', { up: true, left: true }]];
  g.startExpedition({ seed, noEnemies: true }); const r0 = g.exp.world.rooms[0], cw = 96, ch = 80, cols = 4, mw = cols * cw, mh = dirs.length / 1 * ch; const mos = new Uint8ClampedArray(mw * mh * 4);
  dirs.forEach(([nm, inp], row) => { g.exp.robot.x = (r0.ox + 10) * T; g.exp.robot.y = (r0.oy + 6.5) * T; g.exp.robot.vx = g.exp.robot.vy = 0; g.expBot.lx = g.exp.robot.x; g.expBot.ly = g.exp.robot.y; g.expBot.idle = 99; for (let i = 0; i < 12; i++) { g.exp.step(inp); g.trackBot(g.exp); } g.followExpCam(true);
    for (let f = 0; f < cols; f++) { for (let i = 0; i < 3; i++) { g.exp.step(inp); g.trackBot(g.exp); } g.followExpCam(true); g.expHint = 0; g.drawExpedition(ctx); const rx = Math.round((g.exp.robot.x - g.expCam.x) * 2), ry = Math.round((g.exp.robot.y - g.expCam.y) * 2); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const sx = rx - cw / 2 + x, sy = ry - ch / 2 - 6 + y, d = ((row * ch + y) * mw + f * cw + x) * 4; if (sx < 0 || sy < 0 || sx >= W || sy >= H) { mos[d + 3] = 255; continue; } const si = (sy * W + sx) * 4; mos[d] = ctx.px[si]; mos[d + 1] = ctx.px[si + 1]; mos[d + 2] = ctx.px[si + 2]; mos[d + 3] = 255; } } });
  fs.writeFileSync(path.join(out, 'stageB_drive_8dir.png'), ctx.png(mos, mw, mh, 2)); }
console.log('wrote', out);
