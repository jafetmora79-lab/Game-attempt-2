// Developer tool: level 1 boss and resource screenshots without a browser. usage: node tools/expedition_boss_shot.js 5 docs/expedition/art/level1
const { g, ctx, B, seed, out, shot } = require('./exp_harness'); const T = 16;
g.startExpedition({ seed }); const run = g.exp, b = run.boss; run.enemies = []; g.expHint = 0;
const draw = n => { g.followExpCam(true); run.fogInit = 0; run.updateVision(); g.drawExpedition(ctx); shot(n); };
run.robot.x = b.x - 40; run.robot.y = b.y + 70; g.t = 30; draw('boss_1_sleep.png');
run.step({}); for (let i = 0; i < 200 && !(b.state === 'windup' && b.t > 30); i++) run.step({}); draw('boss_2_windup.png');
b.state = 'stunned'; b.t = 40; b.plates = 2; run.trophy = { bone: 2, muscle: 1 }; run.robot.x = b.x - 28; run.robot.y = b.y; draw('boss_3_stunned.png');
const n = ['muscle', 'bone'].map(k => run.nodes.find(n => n.kind === k)).filter(Boolean); if (n[0]) { run.robot.x = n[0].x - 20; run.robot.y = n[0].y; draw('nodes.png'); }
b.dead = true; run.bossDown = true; run.trophy = { bone: 8, muscle: 6 }; run.cargo.biomass = 5; run.cargo.scrap = 2; run.end('success', 'extracted'); g.finishExpedition(); g.sum.t = 200; g.drawExpSum(ctx); shot('result_first_kill.png');
