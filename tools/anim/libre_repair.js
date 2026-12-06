// LibreSprite script: repaint hairline cracks between rig parts and delete stray specks, on the active (single-frame) sheet.
// run through tools/anim/polish.py, which prepends `const SRC = "<png>", DST = "<png>"` (batch mode cannot pass arguments)
app.open(SRC)
const col = app.pixelColor, sprite = app.activeSprite, img = sprite.layer(0).cel(0).image, W = img.width, H = img.height, MAXW = 3, MINPX = 36
const A = new Array(W * H)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) A[y * W + x] = img.getPixel(x, y)
const al = c => col.rgbaA(c), lum = c => col.rgbaR(c) + col.rgbaG(c) + col.rgbaB(c)
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H
// 1. hairline cracks: transparent pixel with ink on both sides within MAXW px (horizontal or vertical) takes the darker neighbour
for (let pass = 0; pass < 2; pass++) {
  const fills = []
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (al(A[y * W + x]) > 0) continue
    let best = null
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      for (let w = 1; w <= MAXW && !best; w++) {
        let ca = null, cb = null
        for (let i = 1; i <= MAXW - w + 1 && !ca; i++) { const px = x - dx * i, py = y - dy * i; if (inside(px, py) && al(A[py * W + px]) > 0) ca = A[py * W + px] }
        for (let i = 1; i <= w && !cb; i++) { const px = x + dx * i, py = y + dy * i; if (inside(px, py) && al(A[py * W + px]) > 0) cb = A[py * W + px] }
        if (ca !== null && cb !== null) best = lum(ca) <= lum(cb) ? ca : cb
      }
      if (best) break
    }
    if (best) fills.push([x, y, best])
  }
  for (const [x, y, c] of fills) A[y * W + x] = col.rgba(col.rgbaR(c), col.rgbaG(c), col.rgbaB(c), 255)
}
// 2. stray specks: 8-connected ink components smaller than MINPX that are not the largest piece
const seen = new Uint8Array(W * H); let comps = [], big = 0
for (let s = 0; s < W * H; s++) {
  if (seen[s] || al(A[s]) === 0) continue
  const st = [s], cells = []; seen[s] = 1
  while (st.length) { const p = st.pop(); cells.push(p); const px = p % W, py = (p / W) | 0
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = px + ox, ny = py + oy; if (!inside(nx, ny)) continue; const q = ny * W + nx; if (!seen[q] && al(A[q]) > 0) { seen[q] = 1; st.push(q) } } }
  comps.push(cells); if (cells.length > big) big = cells.length
}
for (const cells of comps) if (cells.length < MINPX && cells.length < big) for (const p of cells) A[p] = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img.putPixel(x, y, A[y * W + x])

sprite.saveAs(DST)
