/* On-screen touch controls: only on touch devices. Buttons feed the same Input as the keyboard, so every mode works. */
(function () {
  const B = window.BTK;
  if (!(window.matchMedia && matchMedia('(pointer: coarse)').matches)) return;
  const css = document.createElement('style');
  css.textContent = `body{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  canvas{touch-action:none}#tc{position:fixed;inset:0;pointer-events:none;z-index:5;font:700 13px monospace}
  #tc .b{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%;background:rgba(30,12,10,.38);border:2px solid rgba(245,181,58,.45);color:#f5d58a;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.05;-webkit-tap-highlight-color:transparent}
  #tc .b.on{background:rgba(190,40,24,.75)}
  #tc .sq{border-radius:10px}
  #rot{position:fixed;inset:0;background:#050304;color:#f5b53a;font:700 16px monospace;display:none;align-items:center;justify-content:center;text-align:center;z-index:9;padding:30px}
  @media (orientation:portrait){#rot{display:flex}}`;
  document.head.appendChild(css);
  const rot = document.createElement('div'); rot.id = 'rot'; rot.textContent = 'ROTATE YOUR PHONE TO LANDSCAPE'; document.body.appendChild(rot);
  const root = document.createElement('div'); root.id = 'tc'; document.body.appendChild(root); const In = B.Input;
  const code = a => (In.keys[a] || [])[0];
  function press(c, on) { if (!c) return; if (on) { if (!In.down.has(c)) { In.down.add(c); In.edge.add(c); In.menuQ.push(c); } } else In.down.delete(c); }
  function btn(label, action, pos, size, cls, group) {
    const e = document.createElement('div'); e.className = 'b ' + (cls || ''); e.textContent = label; e.dataset.g = group || 'fight';
    Object.assign(e.style, pos, { width: size + 'px', height: size + 'px' }); let id = null;
    const dn = ev => { ev.preventDefault(); id = ev.pointerId; try { e.setPointerCapture(id); } catch (x) {} e.classList.add('on'); press(typeof action === 'function' ? action() : code(action), true); };
    const up = ev => { if (id !== ev.pointerId) return; id = null; e.classList.remove('on'); press(typeof action === 'function' ? action() : code(action), false); };
    e.addEventListener('pointerdown', dn); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('lostpointercapture', up); e.addEventListener('contextmenu', ev => ev.preventDefault());
    root.appendChild(e); return e;
  }
  const S = 52, G = 6;
  // left cluster: d-pad
  btn('<', 'left', { left: '14px', bottom: (S + G + 10) + 'px' }, S);
  btn('>', 'right', { left: (14 + S * 2 + G * 2) + 'px', bottom: (S + G + 10) + 'px' }, S);
  btn('v', 'crouch', { left: (14 + S + G) + 'px', bottom: '10px' }, S);
  btn('^', 'jump', { left: (14 + S + G) + 'px', bottom: (S * 2 + G * 2 + 10) + 'px' }, S);
  // right cluster: attacks
  const R0 = 14; const row = (i) => (10 + i * (S - 6 + G)) + 'px';
  btn('HIGH', 'high', { right: (R0 + S + G + 10) + 'px', bottom: row(1) }, S - 6);
  btn('ATK', 'atk', { right: R0 + 'px', bottom: row(1) }, S - 6);
  btn('LOW', 'low', { right: (R0 + S + G + 10) + 'px', bottom: row(0) }, S - 6);
  btn('BLOCK', 'block', { right: R0 + 'px', bottom: row(0) }, S - 6);
  btn('SP1', 'sp1', { right: (R0 + S + G + 10) + 'px', bottom: row(2) }, S - 12, 'sq');
  btn('SP2', 'sp2', { right: R0 + 'px', bottom: row(2) }, S - 12, 'sq');
  btn('F', 'feed', { right: (R0 + (S - 6) * 2 + G * 2 + 22) + 'px', bottom: '10px' }, 46, '', 'world');
  btn('E', 'evolve', { right: (R0 + (S - 6) * 2 + G * 2 + 22) + 'px', bottom: '64px' }, 46, '', 'world');
  btn('RUN', 'sprint', { left: '14px', bottom: (S * 2 + G * 2 + 10 + S + G) + 'px' }, 44, 'sq', 'world');
  btn('| |', 'pause', { right: '10px', top: '8px' }, 40, '', 'any');
  const upd = () => {
    const g = window.game; if (!g) return; const st = g.state, fight = ['match', 'training', 'hunt'].includes(st), menu = !fight && st !== 'loading';
    root.querySelectorAll('.b').forEach(e => { const k = e.dataset.g; e.style.display = (k === 'fight' && fight) || (k === 'world' && (st === 'training' || st === 'hunt')) || (k === 'any' && st !== 'title' && st !== 'loading') ? 'flex' : 'none'; });
    document.body.dataset.state = st;
  };
  setInterval(upd, 200);
})();
