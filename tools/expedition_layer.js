// Developer tool: dump a region of the static world layer (what the game pre-renders) to a PNG at native art resolution.
// usage: node tools/expedition_layer.js seed tx ty tw th scale out.png
global.window = global; const fs = require('fs'), path = require('path'), { decodePng, encodePng } = require('./png_lib');
const [seed, tx, ty, tw, th, sc, out] = [+process.argv[2] || 5, +process.argv[3] || 0, +process.argv[4] || 0, +process.argv[5] || 20, +process.argv[6] || 13, +process.argv[7] || 2, process.argv[8] || 'layer.png'];
['data/expedition.js', 'data/expedition_art.js', 'src/expedition.js', 'src/expedition_decor.js', 'src/expedition_world_art.js'].forEach(f => require('../' + f));
const B = window.BTK, atlas = decodePng(fs.readFileSync(path.join(__dirname, '../assets/expedition/atlas.png'))), world = B.Expedition.generate(seed), L = B.ExpeditionWorldArt.build(world, seed, atlas);
const w = tw * 32, h = th * 32, px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((ty * 32 + y) * L.w + tx * 32 + x) * 4, d = (y * w + x) * 4; for (let k = 0; k < 4; k++) px[d + k] = L.data[s + k]; }
fs.writeFileSync(out, encodePng(w, h, px, sc)); console.log('wrote', out, w * sc, h * sc);
