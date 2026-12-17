/* Rendering: native 480x270 canvas, integer positions, nearest-neighbour only. Sprites/arena/UI come from PNGs;
   the engine adds shadows, hit flashes, particles, lamp flicker and screen shake. */
(function () {
  const B = window.BTK, K = B.K;
  const R = B.Render = { img: {}, tints: {}, fx: null };
  // the world art is 1200 px wide (2.5 screens): layers 1 and 3 scroll slower than the camera (depth), the rest move 1:1 with the fighters
  const LAYERS = ['1', '2', '3', '4', '5', '6', '7'], PARALLAX = [1, 1, 1, 1, 1, 1, 1];      // the PixelLab arena is one 1:1 layer, so floor, pillar and fighters never drift apart
  const UI = ['hud_l', 'hud_r', 'hud_timer', 'hud_fill_hp', 'hud_fill_st', 'hud_fill_bio', 'hud_pip_on', 'hud_pip_off', 'bar_hp', 'bar_small', 'timer', 'portrait_frame', 'icon_frame', 'panel', 'button', 'button_sel', 'button_dn', 'button_dis', 'button_pri', 'button_prihov', 'button_pridn', 'button_pridis', 'tb_l', 'tb_m', 'tb_r', 'term_handheld', 'term_lab', 'title_ws', 'btn_buy', 'btn_buy_hov', 'btn_buy_dn', 'btn_buy_dis', 'tab', 'tab_hov', 'tab_on', 'bar_frame', 'btn_close', 'icon_bite', 'icon_lash', 'icon_lunge', 'abilities', 'font_small', 'font_big', 'portrait_specimen007', 'portrait_leech'];
  const load = src => new Promise((res, rej) => {
    let attempt = 0, timer;
    const fetchImage = () => {
      const i = new Image(), retry = () => { clearTimeout(timer); i.onload = i.onerror = null; if (++attempt < 2) fetchImage(); else rej(new Error('Could not load ' + src)); };
      i.onload = () => { clearTimeout(timer); res(i); }; i.onerror = retry;
      timer = setTimeout(retry, 30000);
      i.src = src + '?v=' + (B.VERSION || 1) + (attempt ? '&retry=1' : '');
    };
    fetchImage();
  });
  /** forms the player reaches later: fetched one at a time after the title, so they never compete with the first fight */
  R.loadLate = async function (defs) {
    for (const d of defs) { try { await R.loadAll([d], null, true); R.lift([d]); R.procWalk([d]); } catch (e) { console.error(e); } }
  };
  R.loadAll = async function (defs, onProgress, spritesOnly) {
    const jobs = [];
    if (!spritesOnly) { LAYERS.forEach(n => jobs.push(['L' + n, `assets/arena/world/${n}.png`])); for (let i = 1; i <= 5; i++) jobs.push(['evolve' + i, `assets/sprites/evolve${i}_${i + 1}.png`]); UI.forEach(n => jobs.push([n, `assets/ui/${n}.png`])); jobs.push(['labbg', 'assets/lab/lab_bg.png'], ['labbg2', 'assets/lab/lab_bg2.png'], ['labbg3', 'assets/lab/lab_bg3.png']); }
    defs.forEach(d => { d.sheets = {}; Object.keys(d.anims).forEach(a => jobs.push([d, `${d.dir}${a}.png`, a])); });
    R.defs = spritesOnly ? (R.defs || []).concat(defs) : defs;
    let done = 0;
    await Promise.all(jobs.map(async j => { const im = await load(j[1]); if (typeof j[0] === 'string') R.img[j[0]] = im; else j[0].sheets[j[2]] = im; onProgress && onProgress(++done / jobs.length); }));
  };
  /** The painted walk sheets of the Stage I-V line redraw the limbs differently every frame (lengths change, the body looks like it climbs a wall). The walk is built here from the IDLE body instead, so every limb keeps its exact shape:
      two footfalls per cycle lift the body a few pixels, and it leans side to side hinged on the feet (a per-row shear, whole pixels, no resampling). Runs once at load. */
  R.RIGGED = [1, 2, 3, 4, 5];       // stages whose walk is a real rig animation (tools/anim); the procedural walk below is only for the rest
  R.procWalk = function (defs) {
    defs.forEach(d => {
      if (!(d.stageNo >= 1 && d.stageNo <= 5) || R.RIGGED.includes(d.stageNo) || !d.sheets || !d.sheets.idle || !d.anims.walk) return;
      const [cw, ch] = d.cell, ay = d.anchor[1], N = d.anims.walk.frames, M = d.anims.idle.frames, idle = d.sheets.idle, c = document.createElement('canvas'); c.width = cw * N; c.height = ch;
      const g = c.getContext('2d'), bob = Math.max(2, Math.round(ay * 0.075)), lean = Math.max(4, ay * 0.1);
      for (let i = 0; i < N; i++) {
        const ph = Math.PI * 2 * i / N, k = Math.floor(i * M / N) % M, dy = -Math.round(bob * Math.abs(Math.sin(ph))), L = lean * Math.sin(ph);
        for (let y = 0; y < ch; y++) { const dx = Math.round(L * Math.max(0, Math.min(1, (ay - y) / ay))); g.drawImage(idle, k * cw, y, cw, 1, i * cw + dx, y + dy, cw, 1); }
      }
      d.sheets.walk = c;
    });
  };
  R.lift = function (defs) {       // one-time lift of the creature sheets so thin dark tendrils read against the dark arena (pixels are not resampled)
    defs.forEach(d => { if (!d.bright && !d.grade) return; Object.keys(d.sheets).forEach(a => { const s = d.sheets[a], c = document.createElement('canvas'); c.width = s.width; c.height = s.height;
      const g = c.getContext('2d'); g.filter = d.grade || `brightness(${d.bright}) saturate(1.12)`; g.drawImage(s, 0, 0); d.sheets[a] = c; }); });
  };
  const FONT = n => B.fontMeta[n];
  R.tinted = function (font, color) {
    const k = font + color; if (R.tints[k]) return R.tints[k];
    const src = R.img[font], c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
    g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return (R.tints[k] = c);
  };
  R.textW = function (s, font) { const m = FONT(font || 'font_small'); let w = 0; for (const ch of s) { const g = m.glyphs[ch.charCodeAt(0) - 32]; w += g ? g[1] + 1 : 0; } return w; };
  R.text = function (ctx, s, x, y, color, o) {
    if (B.nameSub && s.indexOf('007') >= 0) s = B.nameSub(s);
    o = o || {}; const font = o.font || 'font_small', m = FONT(font), w = R.textW(s, font);
    x = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x); y = Math.round(y);
    const draw = (col, dx, dy) => { const t = R.tinted(font, col); let cx = x + dx; for (const ch of s) { const g = m.glyphs[ch.charCodeAt(0) - 32]; if (!g) continue; ctx.drawImage(t, g[0], 0, g[1] + 1, m.h, cx, y + dy, g[1] + 1, m.h); cx += g[1] + 1; } };
    if (o.shadow !== false) { draw('#0a0608', 1, 1); if (o.outline) { draw('#0a0608', -1, 0); draw('#0a0608', 0, -1); draw('#0a0608', 1, 0); draw('#0a0608', 0, 1); } }
    draw(color, 0, 0); return w;
  };
  R.slice = function (ctx, im, x, y, w, h, b) {
    b = b || 6; const W = im.width, H = im.height, S = (sx, sy, sw, sh, dx, dy, dw, dh) => { if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); };
    S(0, 0, b, b, x, y, b, b); S(W - b, 0, b, b, x + w - b, y, b, b); S(0, H - b, b, b, x, y + h - b, b, b); S(W - b, H - b, b, b, x + w - b, y + h - b, b, b);
    S(b, 0, W - 2 * b, b, x + b, y, w - 2 * b, b); S(b, H - b, W - 2 * b, b, x + b, y + h - b, w - 2 * b, b); S(0, b, b, H - 2 * b, x, y + b, b, h - 2 * b); S(W - b, b, b, H - 2 * b, x + w - b, y + b, b, h - 2 * b);
    S(b, b, W - 2 * b, H - 2 * b, x + b, y + b, w - 2 * b, h - 2 * b);
  };
  R.panel = (ctx, x, y, w, h, sel) => R.slice(ctx, R.img[sel === 'sel' ? 'button_sel' : sel === 'btn' ? 'button' : sel && R.img[sel] ? sel : 'panel'] || R.img[sel && R.img[sel] ? sel : 'panel'] || R.img.panel, x, y, w, h);      // sel may also name any loaded 9-slice (button_pri, button_dis, ...)

  // ------------------------------------------------------------------ scene
  // Cheering crowd: the silhouettes in the arena image are cut into 5 px slices (only slices that really contain crowd, found once from the pixels);
  // each slice stretches up by 0-2 px on its own phase, with a wave of raised arms rolling across now and then. Pure redraw of the same pixels, no extra art.
  const CROWD = { y0: 74, y1: 108, w: 5, slices: null };
  function crowdInit(img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = CROWD.y1 - CROWD.y0; const g = c.getContext('2d'); g.drawImage(img, 0, -CROWD.y0); const d = g.getImageData(0, 0, c.width, c.height).data, out = [];
    for (let x = 0; x + CROWD.w <= c.width; x += CROWD.w) { let dark = 0, n = 0; for (let y = c.height - 20; y < c.height; y++) for (let i = 0; i < CROWD.w; i++) { const k = (y * c.width + x + i) * 4, lum = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; n++; if (lum < 40) dark++; } if (dark / n > 0.3) out.push(x); }
    for (let k = 0; k < d.length; k += 4) { const lum = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; if (lum >= 48) d[k + 3] = 0; }      // keep only the dark silhouette pixels, so rising figures never drag the lit wall with them
    g.putImageData(new ImageData(d, c.width, c.height), 0, 0); CROWD.sil = c; CROWD.slices = out;
  }
  R.crowd = function (ctx, camX, t) {
    const img = R.img.L1; if (!CROWD.slices) crowdInit(img); const h = CROWD.y1 - CROWD.y0, cx = Math.round(camX), wave = t % 420 < 150 ? 1 : 0;
    CROWD.slices.forEach(x => {
      if (x + CROWD.w < cx || x > cx + 480) return; const s = x / CROWD.w;
      let up = Math.sin(t * 0.07 + s * 1.9) > 0.35 ? 1 : 0; if (wave && Math.sin(t * 0.16 - s * 0.22) > 0.55) up += 1; if (!up) return;
      ctx.drawImage(CROWD.sil, x, 0, CROWD.w, h, x - cx, CROWD.y0 - up, CROWD.w, h);
    });
  };
  /** load one opponent on demand (its animation strips, portrait and intro art); nothing of a future opponent is fetched at startup */
  R.loadOpponent = async function (def, entry) {
    if (!def._loaded) {
      def.sheets = {}; const jobs = Object.keys(def.anims).map(a => load(`${def.dir}${a}.png`).then(im => { def.sheets[a] = im; }));
      if (def.portrait) { const k = def.portrait.split('/').pop().replace('.png', ''); jobs.push(load(def.portrait).then(im => { R.img[k] = im; })); }
      await Promise.all(jobs); R.lift([def]); def._loaded = true; R.defs = (R.defs || []).concat([def]);
    }
    const it = entry && entry.intro; if (it) { if (it.art && !R.img[it.art]) R.img[it.art] = await load(it.art); if (it.bg && !R.img[it.bg]) R.img[it.bg] = await load(it.bg); }
  };
  R.loadIntroArt = async function (entry) { const it = entry && entry.intro; if (it) { if (it.art && !R.img[it.art]) R.img[it.art] = await load(it.art); if (it.bg && !R.img[it.bg]) R.img[it.bg] = await load(it.bg); } };
  R.arena = function (ctx, camX, from, to) {
    if (B.Arena && B.Arena.ready && B.Arena.def) { if (!from) B.Arena.draw(ctx, camX); return; }      // a championship arena (data/arenas.js) is one living world image: no separate foreground layers
    for (let i = from || 0; i < (to == null ? 5 : to); i++) { ctx.drawImage(R.img['L' + LAYERS[i]], -Math.round(camX * PARALLAX[i]), 0); if (i === 0) R.crowd(ctx, camX * PARALLAX[0], Math.floor(performance.now() / 16.667)); }
  };
  /** the square portrait of a creature (assets/ui/portrait_<sprite folder>.png, made by tools/build_portraits.py), fetched the first time it is asked for. big = the 64 px one. null until it has arrived */
  R.face = function (name, big) {
    const k = 'portrait_' + name + (big ? '_big' : '');
    if (!R.img[k] && !R.img['_ld' + k]) { R.img['_ld' + k] = 1; const im = new Image(); im.onload = () => { R.img[k] = im; }; im.src = 'assets/ui/' + k + '.png?v=' + B.VERSION; }
    return R.img[k] || null;
  };
  R.portrait = function (ctx, d, px, py, face) {      // face = +1 / -1: the way the picture should look (flipped when the creature was drawn the other way); also cuts the square corners      // 32x32; until the picture has loaded, a window on the creature's idle frame
    const im = d.dir && R.face(d.dir.split('/').filter(Boolean).pop());
    if (im) {
      if (!face) { ctx.drawImage(im, px, py); return; }
      ctx.save(); ctx.beginPath(); [3, 1, 1].forEach((c, r) => { ctx.rect(px + c, py + r, 32 - 2 * c, 1); ctx.rect(px + c, py + 31 - r, 32 - 2 * c, 1); }); ctx.rect(px, py + 3, 32, 26); ctx.clip();
      if (face !== d.nativeFacing) { ctx.translate(px * 2 + 32, 0); ctx.scale(-1, 1); }
      ctx.drawImage(im, px, py); ctx.restore(); return;
    }
    const sh = d.sheets.idle, [cw, ch] = d.cell, [ax, ay] = d.anchor; ctx.save(); ctx.beginPath(); ctx.rect(px, py, 32, 32); ctx.clip(); ctx.fillStyle = '#1b0e10'; ctx.fillRect(px, py, 32, 32);
    const cx = ax + (d.nativeFacing === -1 ? -4 : 4), cy = ay - Math.min(26, ay * 0.55);
    ctx.drawImage(sh, 0, 0, cw, ch, px + 16 - cx, py + 16 - cy, cw, ch); ctx.restore();
  };
  R.flash = document.createElement('canvas');
  R.fighter = function (ctx, f) {
    const d = f.def, sheet = d.sheets[f.anim] || d.sheets.idle, an = (d.sheets[f.anim] && d.anims[f.anim]) || {}, [cw, ch] = an.cell || d.cell, [ax, ay] = an.anchor || d.anchor, G = d.grow || 1;
    const fi = f.frame(), x = Math.round(f.x), y = Math.round(f.y - f.lift), flip = f.facing !== d.nativeFacing;
    // contact shadow: stepped, solid, shrinks with height
    const gy = f.ground, h = Math.max(0, gy - f.y), sc = 1 - Math.min(0.55, h / 150), rx = Math.round(d.shadow * sc);
    ctx.fillStyle = 'rgba(8,4,6,0.42)'; [[0.7, -2], [0.92, -1], [1, 0], [0.92, 1], [0.7, 2], [0.4, 3]].forEach(([k, r]) => ctx.fillRect(x - Math.round(rx * k), gy + 1 + r, Math.round(rx * k) * 2, 1));      // a soft stepped ellipse under every fighter, on every arena
    ctx.fillStyle = 'rgba(8,4,6,0.45)'; ctx.fillRect(x - Math.round(rx * 0.55), gy + 1, Math.round(rx * 1.1), 1);
    const draw = (c, ox, oy) => {
      c.save(); c.translate(ox, oy); if (G !== 1) c.scale(G, G);
      if (flip) { c.scale(-1, 1); c.drawImage(sheet, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); } else c.drawImage(sheet, fi * cw, 0, cw, ch, -ax, -ay, cw, ch);
      c.restore();
    };
    if (d.blend) {      // the Sovereign's levitation: idle -> entry (strip frames 1-4) -> held pose (frame 4) -> exit (frames 5-7) -> idle, a visual state machine; movement itself never waits for it
      const SD = (d._bl = d._bl || {}), st = SD[f.side] = SD[f.side] || { mode: 'idle', dir: 0, fi: 0, q: 0, tt: 0, stop: 0, h: 0 };
      const intent = f.anim === 'walk' || f.anim === 'run' ? 1 : f.anim === 'retreat' ? -1 : f.anim === 'idle' ? 0 : null, ENTRY = [2, 3, 4], EXIT = [2, 4, 4];
      st.h++;
      if (intent === null) { st.mode = 'idle'; st.dir = 0; st.fi = 0; st.stop = 0; draw(ctx, x, y); }
      else {
        st.stop = intent === 0 ? st.stop + 1 : 0;
        const tdir = intent !== 0 ? intent : (st.stop < 3 && st.mode !== 'idle' ? st.dir : 0);      // a stop must last 3 ticks before the exit starts: AI flicker does not restart anything
        if (st.mode === 'idle' && tdir !== 0) { st.mode = 'in'; st.dir = tdir; st.fi = 0; st.tt = 0; }
        else if (st.mode === 'in') { if (tdir !== st.dir) { st.mode = st.fi >= 3 ? 'ex' : 'rev'; st.q = 0; st.tt = 0; } else if (st.fi >= 3) st.mode = 'hold'; }
        else if (st.mode === 'hold' && tdir !== st.dir) { st.mode = 'ex'; st.q = 0; st.tt = 0; }
        else if (st.mode === 'ex' && tdir === st.dir) { st.mode = 'in'; st.fi = 3 - st.q; st.tt = 0; }      // moving again mid-exit: go back up from the pose reached
        else if (st.mode === 'rev' && tdir === st.dir) { st.mode = 'in'; st.tt = 0; }
        if (st.mode === 'idle') draw(ctx, x, y);
        else {
          const nm = st.dir > 0 ? ['start', 'stop'] : ['rstart', 'rstop'], strip = d.sheets[st.mode === 'ex' ? nm[1] : nm[0]], sa = d.anims[nm[0]], scw = sa.cell[0], sch = sa.cell[1], sax = sa.anchor[0], say = sa.anchor[1];
          const fr = st.mode === 'ex' ? st.q : st.fi, amp = st.mode === 'hold' ? 1.5 : st.mode === 'ex' ? 1.5 * (1 - st.q / 3) : 1.5 * st.fi / 3, hy = Math.round(amp * Math.sin(st.h * 0.1));      // a 1-2 px hover whose phase never resets
          if (strip) { ctx.save(); ctx.translate(x, y + hy); if (G !== 1) ctx.scale(G, G); if (flip) ctx.scale(-1, 1); ctx.drawImage(strip, fr * scw, 0, scw, sch, -sax, -say, scw, sch); ctx.restore(); }
          if (st.mode === 'in') { if (st.fi < 3 && ++st.tt >= ENTRY[st.fi]) { st.fi++; st.tt = 0; } }
          else if (st.mode === 'rev') { if (st.fi <= 0) st.mode = 'idle'; else if (++st.tt >= ENTRY[st.fi - 1]) { st.fi--; st.tt = 0; } }
          else if (st.mode === 'ex') { if (++st.tt >= EXIT[st.q]) { st.q++; st.tt = 0; if (st.q >= 3) st.mode = 'idle'; } }
        }
      }
    } else {
      if (B.LineageCues && B.LineageCues.armored(f)) {      // JUGGERNAUT after a soak: an armoured rim round the body until its counter lands or ends
        const fc = R.flash; if (fc.width !== Math.ceil(cw * G) + 4) { fc.width = Math.ceil(cw * G) + 4; fc.height = Math.ceil(ch * G) + 4; } const g = fc.getContext('2d'); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, fc.width, fc.height); draw(g, Math.round(ax * G) + 2, Math.round(ay * G) + 2);
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = Math.floor(f.animT / 4) % 2 ? '#ffe6a0' : '#ffb840'; g.fillRect(0, 0, fc.width, fc.height);
        const ox = x - Math.round(ax * G) - 2, oy = y - Math.round(ay * G) - 2; [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => ctx.drawImage(fc, ox + dx, oy + dy));
      }
      draw(ctx, x, y);
    }
    if (f.flash > 0) {      // hit flash: white silhouette of the current frame
      const fc = R.flash; if (fc.width !== Math.ceil(cw * G) + 4) { fc.width = Math.ceil(cw * G) + 4; fc.height = Math.ceil(ch * G) + 4; } const g = fc.getContext('2d'); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, fc.width, fc.height); draw(g, Math.round(ax * G) + 2, Math.round(ay * G) + 2);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff'; g.fillRect(0, 0, fc.width, fc.height);
      ctx.globalAlpha = 0.75; ctx.drawImage(fc, x - Math.round(ax * G) - 2, y - Math.round(ay * G) - 2); ctx.globalAlpha = 1;
    }
    const m = f.moveDef;
    if (m && m.trail && f.activeNow) {      // lash streak: a pixel arc along the strike
      ctx.fillStyle = 'rgba(216,208,192,0.85)';
      const bx = m.box; for (let i = 0; i <= 40; i++) { const t = i / 40, px = x + f.facing * (bx.x + t * bx.w), py = y + bx.y + bx.h * 0.5 + Math.sin(t * Math.PI) * -10 + t * 8; ctx.fillRect(Math.round(px), Math.round(py), 2, 1); }      // the streak is exactly the lash's hitbox span
    }
  };
  R.stains = function (ctx, m) {      // droplets that landed (blood, spit, slime, acid): a small flat mark each, a bright wet top over a dark rim. They stay for the round
    ctx.globalAlpha = 0.8;
    (m.stains || []).forEach(t => { const [lit, dark] = t.wet || ['#b01c24', '#4a0a10']; ctx.fillStyle = dark; ctx.fillRect(t.x, t.y + 1, t.w, 1); ctx.fillStyle = lit; ctx.fillRect(t.x, t.y, t.w, 1); if (t.w > 2) { ctx.fillStyle = dark; ctx.fillRect(t.x - 1, t.y, 1, 1); ctx.fillRect(t.x + t.w, t.y, 1, 1); } });
    ctx.globalAlpha = 1;
  };
  R.fx = function (ctx, m) {
    m.particles.forEach(p => { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); });
    (m.projectiles || []).forEach(p => { if (B.SpecialFX && B.SpecialFX.hides && B.SpecialFX.hides(p)) return; const k = Math.max(0, 1 - p.age / 14); R.projectile(ctx, k && (p.ox || p.oy) ? Object.assign({}, p, { x: p.x + p.ox * k, y: p.y + p.oy * k }) : p); });
  };
  /** an acid glob: a pixel blob (outline, body, highlight) with a slow wobble; its box is exactly the hitbox the engine uses */
  R.projectile = function (ctx, p) {
    const x = Math.round(p.x), y = Math.round(p.y), w = p.w, h = p.h, hw = w >> 1, hh = h >> 1, wob = (p.age >> 2) & 1;
    const C = p.kind === 'void' ? ['#1a0828', '#6a1ea8', '#14061e', '#e46cff'] : ['#3c3a06', '#a88a0c', '#d8b414', '#ffe85a'];      // 'void' = the Sovereign's core discharge (violet orb with a dark core)
    ctx.fillStyle = C[0]; ctx.fillRect(x - hw + 2, y - hh - 1, w - 4, h + 2); ctx.fillRect(x - hw - 1, y - hh + 2, w + 2, h - 4);
    ctx.fillStyle = C[1]; ctx.fillRect(x - hw + 2, y - hh, w - 4, h); ctx.fillRect(x - hw, y - hh + 2, w, h - 4);
    ctx.fillStyle = C[2]; ctx.fillRect(x - hw + 2, y - hh + 1, w - 5, h - 4 + wob);
    ctx.fillStyle = C[3]; ctx.fillRect(x - hw + 3, y - hh + 1, 3, 2); ctx.fillRect(x - hw + 3, y - hh + 3, 1, 1);
    if (p.vx) { ctx.fillStyle = C[1]; ctx.fillRect(x - Math.sign(p.vx) * (hw + 2) - 1, y - 1 + wob, 2, 2); if (p.kind === 'void') { ctx.fillRect(x - Math.sign(p.vx) * (hw + 6) - 1, y - 2 - wob, 3, 3); ctx.fillRect(x - Math.sign(p.vx) * (hw + 11) - 1, y - 1, 2, 2); } }
  };
  R.pops = function (ctx, m) { m.pops.forEach(p => { if (p.life < 6 && p.life % 2) return; R.text(ctx, p.text, Math.round(p.x), Math.round(p.y), p.col, { align: 'center', outline: true, font: p.num ? 'font_big' : undefined }); }); };
  R.lamps = function () {};      // the PixelLab arena has its own baked lamps

  // ------------------------------------------------------------------ HUD
  const ramp = (c, lo, mid, hi) => ({ lo, mid, hi });
  const hpShown = f => Math.min(f.stats.hp, f.hp + (f.fxHeld || 0));      // a special's damage drains hit by hit (src/specialfx.js)
  const COL = { hp: ['#6a1d1f', '#b8402e', '#e0643c'], st: ['#8f6a10', '#f0c030', '#ffe08a'], bio: ['#1f6a46', '#3fbf80', '#9cf0c4'], drain: '#ffe08a' };
  function bar(ctx, x, y, w, h, frac, cols, rtl, ghost) {
    frac = Math.max(0, Math.min(1, frac)); const fw = Math.round(w * frac), gw = Math.round(w * Math.max(frac, ghost == null ? frac : ghost));
    const rect = (px, py, pw, ph, c) => { ctx.fillStyle = c; ctx.fillRect(rtl ? x + w - px - pw : x + px, y + py, pw, ph); };
    rect(0, 0, w, h, '#1b0e10');
    if (gw > fw) rect(fw, 0, gw - fw, h, '#e8d8b0');
    if (fw > 0) { rect(0, 0, fw, h, cols[1]); rect(0, 0, fw, 1, cols[2]); rect(0, h - 2, fw, 2, cols[0]); }
  }
  /** COMBO COUNTERS (left = player, right = opponent) under the HUD, and the single prioritised callout under the timer. Pure presentation of m.cmb / m.call. */
  const MILE = [[8, 'SAVAGE'], [6, 'BRUTAL'], [4, 'VICIOUS'], [3, 'TRIPLE HIT'], [2, 'DOUBLE HIT']];
  R.comboHud = function (ctx, m, t) {
    if (!m.cmb || m.phase === 'intro' || m.phase === 'count') return;
    for (let s = 0; s < 2; s++) { const c = m.cmb[s]; if (c.n < 2) continue; const left = s === 0, x = left ? 10 : 470, al = left ? 'left' : 'right', fade = c.hold > 0 && c.hold < 14 && c.hold % 2 ? 0 : 1; if (!fade) continue;
      const y = left ? 84 : 84, mile = (MILE.find(e => c.n >= e[0]) || [0, ''])[1], hot = c.bump > 0, done = c.hold > 0;
      ctx.save(); ctx.scale(2, 2); R.text(ctx, String(c.n), x / 2, (y - (hot ? 2 : 0)) / 2, hot ? '#fff0b0' : done ? '#c8b088' : '#f5b53a', { font: 'font_big', align: al, outline: true }); ctx.restore();      // 2x integer scale: prominent, pixel-safe
      const nw = R.textW(String(c.n), 'font_big') * 2 + 4; R.text(ctx, 'HIT COMBO', left ? x + nw : x - nw, y + 8, '#e8dcc0', { align: al, outline: true });
      R.text(ctx, Math.round(c.dmg) + ' DAMAGE', x, y + 30, '#d8b414', { align: al, outline: true });
      if (mile) R.text(ctx, mile, x, y + 40, done ? '#a08868' : '#ff9a5a', { align: al, outline: true }); }
    const k = m.call; if (k && !(k.life < 8 && k.life % 2)) R.text(ctx, k.text, 240, 62, k.col, { font: 'font_big', align: 'center', outline: true });
  };
  R.hud = function (ctx, g) {
    const m = g.match, F = m.fighters, t = g.t;
    g.ghost = g.ghost || [1, 1]; F.forEach((f, i) => { const fr = hpShown(f) / f.stats.hp; g.ghost[i] = fr < g.ghost[i] ? Math.max(fr, g.ghost[i] - 0.004) : fr; });
    [0, 1].forEach(i => {      // the generated fighter plate (assets/ui/hud_l / hud_r, 188 x 72): portrait socket, a name channel, the long health channel and two short ones (STA, BIO) with their labels baked in
      const f = F[i], d = f.def, left = i === 0, X0 = left ? 2 : 290, im = R.img[left ? 'hud_l' : 'hud_r'];
      if (!im) return;
      const px = X0 + (left ? 17 : 139);
      ctx.drawImage(im, X0, 0); R.portrait(ctx, d, px, 26, left ? 1 : -1);
      if (f.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px, 26, 32, 32); }
      const fill = (img, lx, y, frac, ghost) => {      // fills never leave their channel: the width is the strip's own width, a fraction crops it (left plate from the left, right plate from the right)
        const w = img.width, h = img.height, x = X0 + lx, n = Math.round(w * Math.max(0, Math.min(1, frac || 0)));
        if (ghost > frac) { const gn = Math.round(w * Math.min(1, ghost)); ctx.fillStyle = 'rgba(255,255,255,0.9)'; if (left) ctx.fillRect(x + n, y, gn - n, h); else ctx.fillRect(x + w - gn, y, gn - n, h); }
        if (n > 0) { if (left) ctx.drawImage(img, 0, 0, n, h, x, y, n, h); else ctx.drawImage(img, w - n, 0, n, h, x + w - n, y, n, h); }
      };
      fill(R.img.hud_fill_hp, left ? 66 : 15, 34, hpShown(f) / f.stats.hp, g.ghost[i]); fill(R.img.hud_fill_st, left ? 84 : 61, 50, f.st / f.stats.stamina); fill(R.img.hud_fill_bio, left ? 84 : 61, 60, f.bio / f.stats.bio);
      { const im = R.img.hud_fill_bio; ctx.fillStyle = '#0b0807'; for (let i = 1; i < 10; i++) ctx.fillRect(X0 + (left ? 84 : 61) + Math.round(im.width * i / 10), 60, 1, im.height); }      // the BIO bar is ten gauges; a move's card shows how many it spends
      const nm = left && B.specName && /^STAGE |^SPECIMEN 007$/.test(d.name) ? B.specName() : d.name, short = nm.split(' - ')[0].replace(/\s+\(.*$/, ''), noThe = short.replace(/^THE /, ''), MAXW = 60;      // name channel: local x 67..129 (left plate) / 58..120 (right plate), text centred with a few px each side
      const FITW = 52, label = [nm, short, noThe].find(s => R.textW(s) <= FITW) || noThe, tight = R.textW(label) > FITW;      // every name is white; a name that would touch the channel's corners loses its letter gap (still crisp), then is cut
      const col = '#e8e0d0', cx = X0 + (left ? 98 : 89);
      if (!tight) R.text(ctx, label, cx, 19, col, { align: 'center', shadow: false });
      else { const s = [...label].reduce((a, ch) => a + R.textW(ch) - 1, 0); let x = Math.round(cx - s / 2); [...label].forEach(ch => { R.text(ctx, ch, x, 19, col, { shadow: false }); x += R.textW(ch) - 1; }); }
    });
    // round lights either side of the timer: dark copper = round not won, lit amber = won (first to win more than half of the rounds takes the match)
    if (m.cfg.rounds > 1 && m.rwin && R.img.hud_pip_on) {
      const need = Math.floor(m.cfg.rounds / 2) + 1; m._rwSeen = m._rwSeen || [0, 0]; m._rwPulse = m._rwPulse || [0, 0];
      [0, 1].forEach(i => { if (m.rwin[i] > m._rwSeen[i]) m._rwPulse[i] = 26; m._rwSeen[i] = m.rwin[i]; if (m._rwPulse[i] > 0) m._rwPulse[i]--; });
      [0, 1].forEach(i => { for (let k = 0; k < need; k++) {
        const x = i ? 267 + k * 12 : 203 - k * 12, on = m.rwin[i] > k; ctx.drawImage(R.img[on ? 'hud_pip_on' : 'hud_pip_off'], x, 10);
        if (on && m.rwin[i] === k + 1 && m._rwPulse[i] > 0 && (m._rwPulse[i] >> 2) % 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(R.img.hud_pip_on, x, 10); ctx.restore(); }
      } });
    }
    // low-health pulse around the portrait (restrained: only the frame, never the screen)
    [0, 1].forEach(i => { const f = F[i], fr = f.hp / f.stats.hp; if (fr > 0.25 || f.hp <= 0 || m.phase === 'ko') return; const a = 0.18 + 0.18 * Math.sin(t * 0.18), px = i ? 429 : 19; ctx.fillStyle = `rgba(220,40,30,${a.toFixed(3)})`; ctx.fillRect(px, 24, 36, 1); ctx.fillRect(px, 59, 36, 1); ctx.fillRect(px, 24, 1, 36); ctx.fillRect(px + 35, 24, 1, 36); });
    R.comboHud(ctx, m, t);
    ctx.drawImage(R.img.hud_timer || R.img.timer, 215, R.img.hud_timer ? 0 : 4);
    const secs = String(m.timeLeft).padStart(2, '0'); R.text(ctx, secs, 240, 6, m.timeLeft <= 10 ? '#ff3a2a' : '#f5b53a', { font: 'font_big', align: 'center', outline: true });
    // the player's two abilities (drawn by src/ui_screens.js)
    if (g.match && !g.noHud && R.abilityHud) R.abilityHud(ctx, g, F[0], t);
  };
  const Input_label = a => B.Input.label(a);
  B.Render.bar = bar;
  /** the small training organism: drawn in code (temporary art - a final sprite is on the remaining-artwork list) */
  R.organism = function (ctx, o, t) {
    const x = Math.round(o.x), y = Math.round(o.y), dir = o.dir || -1, w = Math.round(Math.sin(o.wig * 0.3) * 1.2), fl = o.flash > 0;
    const body = fl ? '#ffffff' : '#4ed08a', dark = fl ? '#ffffff' : '#1f6a46', lite = fl ? '#ffffff' : '#9cf0c4';
    ctx.fillStyle = 'rgba(8,4,6,0.45)'; ctx.fillRect(x - 9, K.GROUND, 18, 1);
    if (o.state === 'dead') { ctx.fillStyle = '#4a0c10'; ctx.fillRect(x - 12, y - 3, 24, 3); ctx.fillStyle = dark; ctx.fillRect(x - 9, y - 6, 18, 3); ctx.fillStyle = '#7a1416'; ctx.fillRect(x - 4, y - 5, 5, 2);
      if (o.carcass > 0) { ctx.fillStyle = '#1b0e10'; ctx.fillRect(x - 11, y - 12, 22, 3); ctx.fillStyle = '#3fbf80'; ctx.fillRect(x - 11, y - 12, Math.round(22 * o.carcass / B.TRAIN.perKill), 3); } return; }
    ctx.fillStyle = dark; ctx.fillRect(x - 9, y - 6 + w, 6, 6); ctx.fillRect(x - 3, y - 8 - w, 7, 8); ctx.fillRect(x + 4, y - 6 + w, 5, 6);
    ctx.fillStyle = body; ctx.fillRect(x - 8, y - 6 + w, 5, 5); ctx.fillRect(x - 3, y - 9 - w, 7, 8); ctx.fillRect(x + 4, y - 7 + w, 4, 5);
    ctx.fillStyle = lite; ctx.fillRect(x - 2, y - 9 - w, 5, 1);
    const hx = dir < 0 ? x - 13 : x + 8; ctx.fillStyle = body; ctx.fillRect(hx, y - 8, 5, 6); ctx.fillStyle = '#ff3a2a'; ctx.fillRect(hx + (dir < 0 ? 1 : 3), y - 7, 1, 1);
    if (o.state === 'fight') { ctx.fillStyle = '#d8d0c0'; ctx.fillRect(hx + (dir < 0 ? -1 : 4), y - 4, 2, 1); }
  };
  R.huntHud = function (ctx, g) {
    const h = g.hunt, f = h.f, d = f.def; R.portrait(ctx, d, 8, 8); ctx.drawImage(R.img.portrait_frame, 4, 4);
    R.text(ctx, d.name, 46, 3, '#f5b53a'); bar(ctx, 50, 18, 142, 6, hpShown(f) / f.stats.hp, COL.hp); ctx.drawImage(R.img.bar_hp, 46, 14);
    const canBlock = (B.FORM_ABILITIES[h.stage] || []).includes('block'); bar(ctx, 49, 33, 104, 4, f.st / f.stats.stamina, COL.st); ctx.drawImage(R.img.bar_small, 46, 30); R.text(ctx, canBlock ? 'STA' : 'STA', 160, 29, '#a8905a', { shadow: false });
    R.text(ctx, h.zoneName, 474, 3, '#a8905a', { align: 'right' });
    // carried materials (lost partly on a knockout until banked)
    let x = 474; ctx.fillStyle = 'rgba(10,6,8,0.55)'; ctx.fillRect(344, 12, 134, 13); R.text(ctx, h.heldValue ? '$' + h.heldValue : 'HELD', 347, 15, h.heldValue ? '#f5d060' : '#a8905a', { shadow: false });
    B.MAT_ORDER.forEach((k, i) => { const px = 378 + i * 20; ctx.drawImage(R.icons[k], px, 14); R.text(ctx, String(h.held[k] || 0), px + 10, 15, h.held[k] ? '#f0e8d0' : '#6a5a4a', { shadow: false }); });
    if (h.contract) { const c = h.contract; ctx.fillStyle = 'rgba(10,6,8,0.55)'; ctx.fillRect(344, 27, 134, 12); R.text(ctx, h.contractDone ? 'CONTRACT DONE +$' + c.bonus : c.text + ' ' + h.cprog + '/' + c.n, 348, 30, h.contractDone ? '#9cf0c4' : '#e8d8b0', { shadow: false }); }
    const nx = h.lv.extract.map(e => e.x).filter(x => x > f.x - 20 && (x < 1900 || h.gateOpen)).sort((a, b) => a - b)[0];
    const ready = h.waveState.some(w => w.cleared); R.text(ctx, h.extractNear ? 'EXTRACTION: HERE' : nx ? 'EXTRACTION: ' + (nx > f.x ? '>>' : '<<') + (ready ? ' READY' : '') : 'EXTRACTION: -', 474, 41, h.extractNear || ready ? '#9cf0c4' : '#a8905a', { align: 'right' });
    if (h.harvest) { const w = 40; ctx.fillStyle = '#1b0e10'; ctx.fillRect(240 - w / 2, 60, w, 4); ctx.fillStyle = '#9cf0c4'; ctx.fillRect(240 - w / 2, 60, Math.round(w * h.harvest.t / 70), 4); }
    if (h.prompt) { const w = R.textW(h.prompt); ctx.fillStyle = 'rgba(10,6,8,0.6)'; ctx.fillRect(240 - w / 2 - 4, 44, w + 8, 12); R.text(ctx, h.prompt, 240, 46, '#9cf0c4', { align: 'center' }); }
    if (h.notice.t > 0) { const w = R.textW(h.notice.text); ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(240 - w / 2 - 5, 78, w + 10, 13); R.text(ctx, h.notice.text, 240, 81, '#f5b53a', { align: 'center' }); }
    if (h.ko) { ctx.fillStyle = `rgba(10,4,6,${Math.min(0.75, h.ko.t / 80)})`; ctx.fillRect(0, 0, K.W, K.H); R.text(ctx, 'KNOCKED OUT', 240, 120, '#ff3a2a', { align: 'center', outline: true }); }
    if (h.frame < 600 && !h.ko) R.text(ctx, `${B.Input.label('left')}/${B.Input.label('right')} MOVE  ${B.Input.label('jump')} JUMP  ${B.Input.label('crouch')}+${B.Input.label('jump')} DROP  ${B.Input.label('atk')} BITE  ${B.Input.label('feed')} HARVEST`, 240, 256, '#a8905a', { align: 'center' });
  };
  /** laboratory exchange: sell surplus or keep materials for development */
  R.lab = function (ctx, g) {
    const d = g.S(), inv = d.inv || {}, lab = g.lab, req = B.EVO_REQ[d.stage] || null;
    ctx.fillStyle = '#0c1612'; ctx.fillRect(0, 0, K.W, K.H); ctx.fillStyle = '#12261c'; for (let y = 0; y < K.H; y += 4) ctx.fillRect(0, y, K.W, 1);
    R.panel(ctx, 14, 10, 452, 250); R.text(ctx, 'LABORATORY - BIOMATERIAL EXCHANGE', 240, 18, '#f5b53a', { align: 'center' });
    R.text(ctx, 'MONEY $' + d.money, 454, 18, '#9cf0c4', { align: 'right' });
    R.text(ctx, 'MATERIAL', 54, 36, '#a8905a', { shadow: false }); R.text(ctx, 'STORED', 200, 36, '#a8905a', { shadow: false }); R.text(ctx, 'PRICE', 250, 36, '#a8905a', { shadow: false }); R.text(ctx, 'SELL', 305, 36, '#a8905a', { shadow: false }); R.text(ctx, req ? 'EVOLVE NEEDS' : '', 410, 36, '#a8905a', { align: 'center', shadow: false });
    B.MAT_ORDER.forEach((k, i) => { const y = 48 + i * 22, sel = lab.sel === i, n = inv[k] || 0, need = req ? (req[k] || 0) : 0, m = B.MATERIALS[k];
      if (sel) { ctx.fillStyle = 'rgba(245,181,58,0.14)'; ctx.fillRect(20, y - 4, 440, 20); R.text(ctx, '>', 24, y + 2, '#f5b53a'); }
      ctx.drawImage(R.icons[k], 36, y); R.text(ctx, m.name, 54, y + 2, sel ? '#f0e8d0' : '#c8b898'); R.text(ctx, String(n), 214, y + 2, n ? '#f0e8d0' : '#6a5a4a', { align: 'right' }); R.text(ctx, '$' + m.price, 262, y + 2, '#d8c070', { align: 'center' });
      if (n) R.text(ctx, '< ' + Math.min(lab.qty[k] || 1, n) + ' >', 322, y + 2, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); else R.text(ctx, '-', 322, y + 2, '#6a5a4a', { align: 'center' });
      if (req) R.text(ctx, need ? Math.min(n, need) + '/' + need : '-', 410, y + 2, need ? (n >= need ? '#9cf0c4' : '#ff8a5a') : '#6a5a4a', { align: 'center' }); });
    const acts = g.labActions(); acts.forEach((a, j) => { const y = 168 + j * 17, sel = lab.sel === 5 + j; R.panel(ctx, 60, y, 360, 14, sel ? 'sel' : 'btn'); R.text(ctx, a.label, 240, y + 4, a.on ? (sel ? '#ffe08a' : '#e8d8b0') : '#6a5a4a', { align: 'center' }); });
    R.text(ctx, lab.msg || '', 240, 238, '#f5b53a', { align: 'center' });
    R.text(ctx, 'W/S SELECT   A/D QUANTITY   ENTER CONFIRM   [' + B.Input.label('evolve') + '] EVOLVE', 240, 248, '#a8905a', { align: 'center' });
  };
  R.trainHud = function (ctx, g) {
    const tr = g.train, f = tr.f, d = f.def, T = B.TRAIN; R.portrait(ctx, d, 8, 8); ctx.drawImage(R.img.portrait_frame, 4, 4);
    R.text(ctx, d.name, 46, 3, '#f5b53a'); bar(ctx, 50, 18, 142, 6, hpShown(f) / f.stats.hp, COL.hp); ctx.drawImage(R.img.bar_hp, 46, 14);
    bar(ctx, 49, 33, 104, 4, f.st / f.stats.stamina, COL.st); ctx.drawImage(R.img.bar_small, 46, 30); R.text(ctx, 'STA', 160, 29, '#a8905a', { shadow: false });
    const frac = tr.biomass / T.goal; R.text(ctx, 'BIOMASS  ' + Math.floor(tr.biomass) + ' / ' + T.goal, 330, 3, tr.ready ? '#9cf0c4' : '#3fbf80', { align: 'center' });
    ctx.fillStyle = '#0a0608'; ctx.fillRect(238, 13, 184, 12); bar(ctx, 241, 16, 178, 6, frac, COL.bio); ctx.strokeStyle = '#524034'; ctx.strokeRect(238.5, 13.5, 183, 11);
    if (tr.ready && Math.floor(g.t / 20) % 2) { ctx.fillStyle = '#9cf0c4'; ctx.fillRect(238, 26, 184, 1); }
    R.text(ctx, 'KILLS ' + tr.kills, 330, 30, '#a8905a', { align: 'center', shadow: false });
    if (tr.msgT > 0) { const a = Math.min(1, tr.msgT / 20); ctx.fillStyle = `rgba(10,6,8,${0.6 * a})`; ctx.fillRect(0, 232, 480, 16); ctx.globalAlpha = a; R.text(ctx, tr.msg, 240, 236, '#f5b53a', { align: 'center' }); ctx.globalAlpha = 1; }
    if (tr.ready) { ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(120, 90, 240, 26); R.text(ctx, '[' + B.Input.label('evolve') + ']  EVOLVE TO STAGE II', 240, 99, Math.floor(g.t / 24) % 2 ? '#9cf0c4' : '#f5b53a', { align: 'center', outline: true }); }
    if (tr.faint > 0) { ctx.fillStyle = 'rgba(10,6,8,0.6)'; ctx.fillRect(0, 0, 480, 270); R.text(ctx, 'EXHAUSTED', 240, 120, '#ff3a2a', { font: 'font_big', align: 'center', outline: true }); }
    if (tr.frame < 700 && !tr.ready) R.text(ctx, `${B.Input.label('left')}/${B.Input.label('right')} MOVE   ${B.Input.label('atk')} BITE   ${B.Input.label('block')} BLOCK   ${B.Input.label('feed')} FEED`, 240, 256, '#a8905a', { align: 'center' });
  };
})();
