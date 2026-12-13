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
    // Rotmaw's overgrown room: three ChatGPT panels joined by tools/build_labzero.py. Not mirrored; lamps, tank glow, spores, drips and floor mist move.
    labzero: { id: 'labzero', name: 'LABORATORY ZERO', dir: 'assets/arena/labzero/', fluid: [150, 110, 190], tanks: [], steam: [],
      drips: [{ x: 92, y: 62, fall: 92 }, { x: 131, y: 72, fall: 84 }, { x: 384, y: 68, fall: 88 }, { x: 968, y: 66, fall: 88 }, { x: 1083, y: 42, fall: 112 }],
      lights: [{ x: 393, y: 79, col: [255, 170, 70], mode: 'flicker' }, { x: 805, y: 79, col: [255, 170, 70], mode: 'flicker' }, { x: 503, y: 67, col: [255, 150, 60], mode: 'blink2' }, { x: 693, y: 67, col: [255, 150, 60], mode: 'flicker' }],
      // soft additive light: a = strength, amp = how much it breathes, per = breathing period in ticks, flick = an old bulb's stutter
      glows: [{ x: 134, y: 22, rx: 24, ry: 20, col: [255, 160, 60], a: 0.28, flick: 1 }, { x: 454, y: 22, rx: 24, ry: 20, col: [255, 160, 60], a: 0.26, flick: 1 }, { x: 747, y: 22, rx: 24, ry: 20, col: [255, 160, 60], a: 0.26, flick: 1 },
        { x: 557, y: 14, rx: 14, ry: 14, col: [255, 170, 70], a: 0.3, flick: 1 }, { x: 644, y: 14, rx: 14, ry: 14, col: [255, 170, 70], a: 0.3, flick: 1 },
        { x: 601, y: 68, rx: 46, ry: 58, col: [120, 215, 165], a: 0.14, amp: 0.11, per: 230 }, { x: 601, y: 94, rx: 34, ry: 16, col: [170, 255, 190], a: 0.16, amp: 0.12, per: 150 },
        { x: 283, y: 130, rx: 18, ry: 26, col: [180, 140, 230], a: 0.12, amp: 0.1, per: 190 }, { x: 945, y: 115, rx: 16, ry: 22, col: [255, 140, 120], a: 0.14, amp: 0.1, per: 170 }, { x: 974, y: 108, rx: 16, ry: 26, col: [255, 140, 120], a: 0.14, amp: 0.1, per: 210 }, { x: 1004, y: 115, rx: 16, ry: 22, col: [255, 140, 120], a: 0.14, amp: 0.1, per: 185 },
        { x: 1125, y: 61, rx: 8, ry: 20, col: [255, 190, 80], a: 0.2, amp: 0.18, per: 120 }, { x: 1125, y: 137, rx: 8, ry: 20, col: [255, 190, 80], a: 0.2, amp: 0.18, per: 120 }],
      // mushroom clusters shedding spores: [x, y]
      spores: { col: [214, 196, 255], at: [[108, 56], [60, 122], [72, 136], [40, 156], [260, 136], [314, 154], [576, 88], [646, 66], [622, 120], [516, 116], [684, 118], [921, 130], [1062, 44], [1040, 96], [1046, 144], [1170, 130]] },
      mist: { y: 156, col: [150, 125, 185] } },
  };
})();
