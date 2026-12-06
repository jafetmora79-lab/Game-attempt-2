// Developer tool: level 2 screenshots without a browser. usage: node tools/expedition_level2_shot.js 5 docs/expedition/art/level2
const { g, ctx, B, seed, out, shot } = require('./exp_harness');
g.startExpedition({ seed, level: 2 }); const run = g.exp, b = run.boss; g.expHint = 0;
const draw = n => { g.followExpCam(true); run.fogInit = 0; run.updateVision(); g.t = 30; g.expMsgs = []; g.drawExpedition(ctx); shot(n); };
draw('1_entrance.png');
const n = run.nodes.find(n => n.kind === 'genetic'); if (n) { run.robot.x = n.x - 22; run.robot.y = n.y; draw('2_neural.png'); }
run.enemies = []; run.robot.x = b.x - 40; run.robot.y = b.y + 42; run.step({}); run.eggs.push({ x: b.x + 50, y: b.y + 30, t: 10 }, { x: b.x - 55, y: b.y + 45, t: 250 }); draw('3_brood_mother.png');
const a = run.world.rooms.find(r => r.type === 'hazard'); if (a) { run.robot.x = (a.ox + 10) * 16; run.robot.y = (a.oy + 6) * 16; draw('4_hazard_room.png'); }
