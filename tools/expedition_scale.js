// Developer tool: prop SCALE COMPARISON sheet. Robot (100%) and every environmental sprite on one ground line at native art pixels (x3 for review), with height rulers.
// usage: node tools/expedition_scale.js [out.png]
global.window = global; const fs = require('fs'), { decodePng, encodePng } = require('./png_lib'); require('../data/expedition_art.js'); require('../data/expedition_robot.js');
const B = window.BTK, R = B.EXPEDITION_ART, M = B.EXPEDITION_ROBOT, A = decodePng(fs.readFileSync(__dirname + '/../assets/expedition/atlas.png')), RB = decodePng(fs.readFileSync(__dirname + '/../assets/expedition/robot.png'));
const ids = (process.argv[3] || 'robot,crateS:pCrateDmg,crate,crateL,barrel,pDrum,nScrap,biomass,nGen,terminal,pWork,pTank,pTankDmg,pVent,pPipes,pDebris').split(',');
const W = 520, H = 130, px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { px[i * 4] = 44; px[i * 4 + 1] = 36; px[i * 4 + 2] = 38; px[i * 4 + 3] = 255; }
const GY = 118, put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; };
const bbox = (im, x0, y0, w, h) => { let a = 1e9, b = 1e9, c = -1, d = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (im.data[((y0 + y) * im.width + x0 + x) * 4 + 3] > 0) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return [a, b, c, d]; };
function blit(im, sx, sy, sw, sh, dx, dy) { const bb = bbox(im, sx, sy, sw, sh); for (let y = bb[1]; y <= bb[3]; y++) for (let x = bb[0]; x <= bb[2]; x++) { const i = ((sy + y) * im.width + sx + x) * 4; if (im.data[i + 3] > 0) put(dx + x - bb[0], dy + y - bb[3], im.data[i], im.data[i + 1], im.data[i + 2]); } return [bb[2] - bb[0] + 1, bb[3] - bb[1] + 1]; }
const robotH = (() => { const b = bbox(RB, 0, 2 * M.h, M.w, M.h); return b[3] - b[1] + 1; })();
for (const f of [0.25, 0.5, 1, 1.5]) for (let x = 0; x < W; x += 2) put(x, GY - Math.round(robotH * f), f === 1 ? 120 : 80, f === 1 ? 110 : 70, 60);
let x = 8; const rows = [];
ids.forEach(id => { const [lab, key] = id.includes(':') ? id.split(':') : [id, id]; let s;
  if (lab === 'robot') { s = blit(RB, 0, 2 * M.h, M.w, M.h, x, GY); x += s[0] + 6; s = blit(RB, 0, 4 * M.h, M.w, M.h, x, GY); }
  else { const r = R[key]; if (!r) { rows.push(lab + ' MISSING'); return; } s = blit(A, r[0], r[1], r[2], r[3], x, GY); }
  rows.push(lab + ' ' + s[0] + 'x' + s[1] + ' = ' + Math.round(100 * s[1] / robotH) + '%'); x += s[0] + 6; });
fs.writeFileSync(process.argv[2] || 'docs/expedition/art/scale_sheet.png', encodePng(W, H, px, 3)); console.log('robot height', robotH, '\n' + rows.join('\n'));
