// Developer tool: level 3 screenshots without a browser. usage: node tools/expedition_level3_shot.js 5 docs/expedition/art/level3
const { g, ctx, B, seed, out, shot } = require('./exp_harness');
g.startExpedition({ seed, level: 3 }); const run = g.exp, b = run.boss; g.expHint = 0;
const draw = n => { g.followExpCam(true); run.fogInit = 0; run.updateVision(); g.t = 30; g.expMsgs = []; g.drawExpedition(ctx); shot(n); };
const n = run.nodes.find(n => n.kind === 'sample'); run.enemies = [];
draw('1_entrance.png'); if (n) { run.robot.x = n.x - 22; run.robot.y = n.y; draw('2_sample.png'); }
run.robot.x = b.x - 40; run.robot.y = b.y + 42; run.step({}); draw('3_warden.png');
const a = run.world.rooms.find(r => r.type === 'hostile'); if (a) { run.robot.x = (a.ox + 10) * 16; run.robot.y = (a.oy + 6) * 16; draw('4_room.png'); }
