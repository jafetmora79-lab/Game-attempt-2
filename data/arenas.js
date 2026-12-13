/* Championship arenas (generated with PixelLab references, see tools/pl_arena.py / build_*_world.py / build_arena_layers.py).
   Every arena is a 1200x270 side-view world; the floor line (fighters' feet) is B.K.GROUND = 236. Coordinates are world pixels. mir(x) mirrors a point about the arena centre.
   Only what moves is described here: everything else is the static world image. */
window.BTK = window.BTK || {};
(function () {
  const B = window.BTK, WW = 1200, mir = x => WW - 1 - x;
  /** mirrored copy of a list of points/rects (x, w) */
  const both = (list, wkey) => list.concat(list.map(o => Object.assign({}, o, { x: mir(o.x) - (wkey ? (o[wkey] - 1) : 0) })));
  B.ARENAS = {
    corrosion: {
      id: 'corrosion', name: 'THE CORROSION CHAMBER', dir: 'assets/arena/corrosion/', amb: 'corrosion', fluid: [236, 214, 20], glass: '#fff6b0',
      tanks: [{ x: 424, y: 112, w: 38, h: 48, sy: 0, calm: 1 }, { x: 738, y: 112, w: 38, h: 48, sy: 48, calm: 0.8 }],
      // pipe outlets that really exist in the art: the boiler elbow and the tower pipe (left bay) and their mirror images
      steam: both([{ x: 248, y: 57, vx: 0.12 }, { x: 166, y: 61, vx: -0.05 }]).map((o, i) => i >= 2 ? Object.assign(o, { vx: -o.vx }) : o),
      drips: both([{ x: 459, y: 168, fall: 24 }]),
      gauges: both([{ x: 100, y: 143, r: 5 }, { x: 114, y: 143, r: 5 }]).map((g, i) => g),
      monitors: both([{ x: 337, y: 124, w: 13, h: 19 }], 'w'),
      lights: both([{ x: 211, y: 125, col: [255, 170, 60], mode: 'flicker' }, { x: 310, y: 153, col: [255, 60, 40], mode: 'blink' }, { x: 104, y: 155, col: [255, 60, 40], mode: 'blink2' }, { x: 510, y: 138, col: [255, 150, 40], mode: 'flicker' }]),
      lamps: both([{ x: 320, y: 6, w: 60 }, { x: 405, y: 30, w: 50 }]),
    },
    hollow: {
      id: 'hollow', name: 'THE HOLLOW', dir: 'assets/arena/hollow/', amb: 'hollow', fluid: [236, 90, 40], glass: '#ffb090',
      tanks: [{ x: 250, y: 117, w: 45, h: 62, sy: 0, calm: 1 }, { x: 578, y: 107, w: 43, h: 63, sy: 62, calm: 0.45, central: true }, { x: 904, y: 117, w: 45, h: 62, sy: 125, calm: 0.9 }],
      steam: both([{ x: 176, y: 198, vx: 0.08 }, { x: 186, y: 198, vx: 0.1 }, { x: 191, y: 136, vx: 0.15 }]).map((o, i) => i >= 3 ? Object.assign(o, { vx: -o.vx }) : o),
      drips: [],
      gauges: [],
      monitors: both([{ x: 439, y: 173, w: 10, h: 11 }], 'w'),
      lights: both([{ x: 322, y: 186, col: [255, 120, 40], mode: 'blink' }, { x: 404, y: 186, col: [255, 90, 40], mode: 'blink2' }, { x: 473, y: 186, col: [255, 140, 50], mode: 'flicker' }, { x: 457, y: 165, col: [255, 90, 40], mode: 'blink' }]),
      ring: { x: 600, y: 22, rx: 88, ry: 26, col: [255, 170, 70] },
      crowd: both([{ x: 0, y: 78, w: 220, h: 22 }, { x: 330, y: 122, w: 52, h: 17 }, { x: 410, y: 128, w: 52, h: 16 }, { x: 480, y: 131, w: 58, h: 16 }], 'w'),
    },
    // Static rooms (one world image; only lights, drips and steam move). Ascension / Slaughterhouse / Foundry / Cage: ChatGPT and PixelLab panels joined in tools/extend_arena.py and by hand.
    ascension: { id: 'ascension', name: 'THE ASCENSION CHAMBER', dir: 'assets/arena/ascension/', tanks: [], steam: [], drips: [],
      lights: [{ x: 600, y: 90, col: [255, 214, 120], mode: 'flicker' }] },
    slaughter: { id: 'slaughter', name: 'THE SLAUGHTERHOUSE', dir: 'assets/arena/slaughter/', fluid: [150, 20, 20], tanks: [], steam: [], drips: both([{ x: 150, y: 120, fall: 60 }]),
      lights: both([{ x: 166, y: 50, col: [255, 150, 60], mode: 'flicker' }, { x: 520, y: 94, col: [255, 50, 40], mode: 'blink' }]) },
    foundry: { id: 'foundry', name: 'THE FOUNDRY', dir: 'assets/arena/foundry/', tanks: [], steam: [], drips: [],
      lights: both([{ x: 45, y: 205, col: [255, 140, 40], mode: 'flicker' }, { x: 305, y: 195, col: [255, 120, 30], mode: 'flicker' }]) },
    cage: { id: 'cage', name: 'THE BROKEN CAGE', dir: 'assets/arena/cage/', tanks: [], steam: [], drips: [],
      lights: both([{ x: 60, y: 98, col: [255, 40, 30], mode: 'blink' }, { x: 380, y: 52, col: [255, 40, 30], mode: 'blink2' }, { x: 175, y: 28, col: [255, 40, 30], mode: 'flicker' }]) },
    labzero: { id: 'labzero', name: 'LABORATORY ZERO', dir: 'assets/arena/labzero/', fluid: [120, 220, 170], tanks: [], steam: [],
      drips: both([{ x: 213, y: 14, fall: 40 }, { x: 306, y: 40, fall: 30 }]),
      lights: both([{ x: 233, y: 182, col: [255, 170, 60], mode: 'flicker' }, { x: 448, y: 184, col: [255, 170, 60], mode: 'blink2' }, { x: 40, y: 150, col: [120, 255, 190], mode: 'flicker' }]) },
  };
})();
