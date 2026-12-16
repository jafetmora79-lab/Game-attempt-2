/* The mail client inside the computer terminal: an inbox (sender, subject, unread dot) and an open letter (from, address, subject, body, signature).
   Draws into the rectangle labui.js gives it; ui.mailOpen = id of the open letter (null = inbox), ui.mailTop = first row shown. */
(function () {
  const B = window.BTK, R = B.Render, U = B.UI, M = B.MailUI = {};
  const T = (ctx, s, x, y, col, o) => R.text(ctx, s, x, y, col, Object.assign({ shadow: false }, o));
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const fit = (s, w) => { if (R.textW(s) <= w) return s; while (s.length > 1 && R.textW(s + '..') > w) s = s.slice(0, -1); return s + '..'; };
  // sender pictures (tools/build_mail_faces.py, painted with PixelLab): one sheet, a column per sender, 32 px across the top and 18 px below
  const WHO = ['voss', 'mara', 'pit', 'lab', 'drone'];
  let FACES = null;
  M.SHEET = 'assets/ui/mail_faces.png';
  M.face = function (ctx, who, x, y, size) {
    size = size === 32 ? 32 : 18;
    if (!FACES && typeof Image !== 'undefined') { FACES = new Image(); FACES.src = M.SHEET + '?v=' + (B.VERSION || 1); }
    rect(ctx, '#0a0608', x - 1, y - 1, size + 2, size + 2); rect(ctx, '#241a18', x, y, size, size);
    const i = Math.max(0, WHO.indexOf(who));
    if (FACES && FACES.complete && FACES.width) ctx.drawImage(FACES, i * 32, size === 32 ? 0 : 32, size, size, x, y, size, size);
  };
  const ROWS = 6;
  function inbox(ctx, d, ui, x, y, w) {
    const list = B.Msgs.list(d), unread = B.Msgs.unread(d);
    T(ctx, 'INBOX', x, y + 1, '#f5b53a'); T(ctx, unread ? unread + ' unread' : 'all read', x + 40, y + 1, unread ? '#ff8a6a' : '#7a6a58'); T(ctx, B.MAILBOX, x + w, y + 1, '#7a6a58', { align: 'right' });
    if (!list.length) { T(ctx, 'No mail yet.', x, y + 20, '#9a8a70'); return; }
    const max = Math.max(0, list.length - ROWS); ui.mailTop = Math.max(0, Math.min(max, ui.mailTop || 0));
    list.slice(ui.mailTop, ui.mailTop + ROWS).forEach((m, i) => {
      const S = B.SENDERS[m.from], un = !d.msgs[m.id].r, yy = y + 13 + i * 22, hov = U.hover(x, yy, w, 21);
      U.inset(ctx, x, yy, w, 21, hov ? '#3a2a1c' : un ? '#2a1e18' : '#181012');
      M.face(ctx, m.from, x + 3, yy + 2, 18);
      T(ctx, S.short, x + 26, yy + 3, un ? '#ffe9b8' : '#8a7a68'); T(ctx, fit(m.title, w - 52), x + 26, yy + 12, un ? m.col : '#9a8a78');
      T(ctx, m.kind, x + w - (un ? 16 : 6), yy + 3, '#6a5a4c', { align: 'right' });
      if (un) { rect(ctx, '#0a0608', x + w - 11, yy + 3, 6, 6); rect(ctx, '#ff5a40', x + w - 10, yy + 4, 4, 4); }
      ui.btns.push({ x, y: yy, w, h: 21, on: true, id: 'mail:' + m.id, fn: () => { ui.mailOpen = m.id; B.sound('ui'); } });
    });
    if (max) {
      const yy = y + 13 + ROWS * 22 + 2;
      U.btn(ctx, x, yy, 64, 13, '< NEWER', () => { ui.mailTop -= ROWS; B.sound('ui'); }, { on: ui.mailTop > 0 });
      U.btn(ctx, x + w - 64, yy, 64, 13, 'OLDER >', () => { ui.mailTop += ROWS; B.sound('ui'); }, { on: ui.mailTop < max });
      T(ctx, (ui.mailTop + 1) + '-' + Math.min(list.length, ui.mailTop + ROWS) + ' of ' + list.length, x + w / 2, yy + 3, '#6a5a4c', { align: 'center' });
    }
  }
  function letter(ctx, d, ui, x, y, w, h, go) {
    const list = B.Msgs.list(d), i = list.findIndex(m => m.id === ui.mailOpen), m = list[i], S = B.SENDERS[m.from];
    B.Msgs.read(d, m.id);
    U.btn(ctx, x, y - 1, 60, 13, '< INBOX', () => { ui.mailOpen = null; B.sound('ui'); }, { id: 'mailback' });
    T(ctx, (i + 1) + ' of ' + list.length, x + w - 40, y + 2, '#6a5a4c', { align: 'right' });
    U.btn(ctx, x + w - 34, y - 1, 16, 13, '<', () => { ui.mailOpen = list[i - 1].id; B.sound('ui'); }, { on: i > 0 });
    U.btn(ctx, x + w - 16, y - 1, 16, 13, '>', () => { ui.mailOpen = list[i + 1].id; B.sound('ui'); }, { on: i < list.length - 1 });
    U.inset(ctx, x, y + 14, w, 36, '#201614'); M.face(ctx, m.from, x + 4, y + 16, 32);
    T(ctx, S.name, x + 43, y + 17, '#ffe9b8'); T(ctx, '<' + S.email + '>', x + 49 + R.textW(S.name), y + 17, '#8a7a68'); T(ctx, 'to ' + B.MAILBOX, x + 43, y + 27, '#6a5a4c');
    T(ctx, m.title, x + 43, y + 39, m.col);
    // the letter itself: dark ink on a stained sheet
    const py = y + 53, ph = y + h - py; rect(ctx, '#0a0608', x, py, w, ph); rect(ctx, '#d6caac', x + 1, py + 1, w - 2, ph - 2); rect(ctx, '#c2b494', x + 1, py + ph - 4, w - 2, 3);
    // the body scrolls (the approved letters are longer than the sheet): wrapped lines + the signature are laid out once, then clipped to the view
    const TU = B.Tutorial, gate = TU && TU.active(d) && TU.cur(d) === 'invited' && m.id === 'invitePit', btn = gate || m.go;      // the tutorial makes you actually read the invitation
    const top = py + 5, vh = ph - 8 - (btn ? 19 : 0), sig = m.sig || S.sig, paras = B.Msgs.text(d, m).split('\n');
    const lay = ww => { const L = []; paras.forEach(par => { if (!par) { L.push(['', 0, 4]); return; } U.wrapLines(par, ww).forEach(ln => L.push([ln, ln[0] === '[' ? 1 : 0, 9])); L[L.length - 1][2] = 11; }); L.push(['', 2, 5]); sig.forEach(t => L.push([t, 3, 9])); return L; };
    let lines = lay(w - 16), total = lines.reduce((a, l) => a + l[2], 0); const over = total > vh; if (over) { lines = lay(w - 34); total = lines.reduce((a, l) => a + l[2], 0); }
    const max = Math.max(0, total - vh); if (ui.mailLast !== m.id) { ui.mailLast = m.id; ui.mailScroll = 0; } ui.mailScroll = Math.max(0, Math.min(max, ui.mailScroll || 0));
    ctx.save(); ctx.beginPath(); ctx.rect(x + 2, top - 1, w - 4, vh + 2); ctx.clip();
    let ty = top - ui.mailScroll; lines.forEach(([t, k, h]) => { if (ty > top - 10 && ty < top + vh) { if (k === 2) rect(ctx, '#8a7a5c', x + 8, ty + 1, 60, 1); else if (t) T(ctx, t, x + 8, ty, k === 1 ? '#2c4a6a' : k === 3 ? '#6a5a40' : '#241a14'); } ty += h; });
    ctx.restore();
    if (over) {
      const bx = x + w - 17; rect(ctx, '#b4a584', bx + 5, top + 14, 4, vh - 28); const th = Math.max(8, Math.round((vh - 28) * vh / total)); rect(ctx, '#6a5a40', bx + 5, top + 14 + Math.round((vh - 28 - th) * ui.mailScroll / max), 4, th);
      U.btn(ctx, bx, top - 1, 14, 13, '^', () => { ui.mailScroll -= 27; B.sound('ui'); }, { on: ui.mailScroll > 0, id: 'mailup' }); U.btn(ctx, bx, top + vh - 12, 14, 13, 'v', () => { ui.mailScroll += 27; B.sound('ui'); }, { on: ui.mailScroll < max, id: 'maildown' });
    }
    if (gate) { ui.mailT = (ui.mailT || 0) + 1; const ready = ui.mailT >= TU.READ && ui.mailScroll >= max - 1; U.btn(ctx, x + w - 92, py + ph - 20, 86, 16, ready ? 'CONTINUE' : 'READING...', () => { TU.mark(d, 'invited'); ui.mailOpen = null; ui.mailT = 0; B.sound('ok'); }, { kind: 'primary', on: ready, id: 'mailcontinue' }); }
    else ui.mailT = 0;
    if (m.go && !gate) U.btn(ctx, x + w - 92, py + ph - 20, 86, 16, m.go[2], () => { ui.mailOpen = null; go(m.go[0], m.go[1]); }, { kind: 'primary' });
  }
  /* the mouse wheel: scrolls the open letter, or steps through the inbox. Only while the mail is the screen being drawn. */
  let seen = null, seenAt = 0, acc = 0;
  M.wheel = function (ui, dy) {
    if (ui.mailOpen) { acc += dy * 0.27; const n = Math.trunc(acc); acc -= n; ui.mailScroll = Math.max(0, (ui.mailScroll || 0) + n); }      // one notch (100) = the arrow button's step; draw() clamps the end
    else { acc += dy; const n = Math.trunc(acc / 100); acc -= n * 100; ui.mailTop = Math.max(0, (ui.mailTop || 0) + n); }
  };
  if (typeof window.addEventListener === 'function') window.addEventListener('wheel', e => {
    if (!seen || Date.now() - seenAt > 250 || seen.open !== 'terminal' || seen.tab.terminal !== 'msgs' || seen.confirm) return;
    e.preventDefault(); M.wheel(seen, e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1));
  }, { passive: false });
  /** go(station, tab): labui.js opens it */
  M.draw = function (ctx, d, ui, x, y, w, h, go) {
    seen = ui; seenAt = Date.now();
    if (ui.mailOpen && d.msgs && d.msgs[ui.mailOpen]) letter(ctx, d, ui, x, y, w, h, go); else { ui.mailOpen = null; inbox(ctx, d, ui, x, y, w); }
  };
})();
