// Developer tool: level 1 monsters in a lit room (poses, boss damage states). usage: node tools/expedition_monster_shot.js 5 docs/expedition/art/level1
const { g, ctx, B, seed, shot } = require('./exp_harness');
g.startExpedition({ seed }); const run = g.exp, b = run.boss; g.expHint = 0; g.expMsgs = [];
const make = kind => run.spawn({ id: kind === 'predator' ? 900 : 901, room: b.room, kind, x: b.x, y: b.y }), h = make('predator'), s = make('scavenger');
b.x = (b.box.x0 + b.box.x1) / 2; b.y = (b.box.y0 + b.box.y1) / 2;
const draw = n => { g.followExpCam(true); run.fogInit = 0; run.updateVision(); g.drawExpedition(ctx); shot(n); };
const put = (e, dx, dy) => { e.x = b.x + dx; e.y = b.y + dy; e.look = null; };
run.enemies = [h, s]; run.robot.x = b.x + 56; run.robot.y = b.y - 8;
put(h, 104, 16); h.state = 'chase'; h.stun = 0; put(s, 52, 30); s.stun = 0;
b.state = 'stalk'; b.dx = 1; b.dy = 0.2; g.t = 8; draw('monsters_1_stalk.png');
b.state = 'stunned'; b.t = 30; b.plates = 2; b.dx = 1; b.dy = 0; h.state = 'stunned'; h.stun = 60; s.stun = 60; draw('monsters_2_stunned_one_cut.png');
b.state = 'windup'; b.t = 30; b.plates = 1; b.dx = -0.2; b.dy = 1; put(h, 20, 36); h.state = 'attack'; h.stun = 0; put(s, 96, 20); s.stun = 0; draw('monsters_3_windup_two_cut.png');
