/* Touch controls feed the existing Input actions; canvas taps still serve menus and lab. */
(function () {
  const B = window.BTK, In = B.Input;
  if (!(navigator.maxTouchPoints > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches))) return;
  const css = document.createElement('style');
  css.textContent = `html,body{overflow:hidden;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  body{box-sizing:border-box;width:100vw;height:100dvh;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
  canvas{touch-action:none}#tc{position:fixed;inset:0;pointer-events:none;z-index:5;font:700 12px monospace;-webkit-tap-highlight-color:transparent}
  #tc .b,#tc .joy{position:absolute;pointer-events:auto;touch-action:none;background:rgba(18,27,27,.48);border:2px solid rgba(111,224,224,.55);color:#d9f5e9;display:flex;align-items:center;justify-content:center;text-align:center;box-sizing:border-box}
  #tc .b{border-radius:12px}#tc .b.on{background:rgba(35,120,112,.72)}#tc .joy{border-radius:50%;width:104px;height:104px;left:calc(12px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom))}
  #tc .nub{width:34px;height:34px;border-radius:50%;background:rgba(111,224,224,.62);pointer-events:none}#tc .joy.on .nub{background:#8ce9dc}
  #rot{position:fixed;inset:0;background:#050304;color:#f5b53a;font:700 16px monospace;display:none;align-items:center;justify-content:center;text-align:center;z-index:9;padding:30px}
  @media (orientation:portrait){#rot{display:flex}}`;
  document.head.appendChild(css);
  const rot = document.createElement('div'); rot.id = 'rot'; rot.textContent = 'ROTATE YOUR PHONE TO LANDSCAPE'; document.body.appendChild(rot);
  const root = document.createElement('div'); root.id = 'tc'; document.body.appendChild(root);
  const held = new Set(), directions = ['left', 'right', 'jump', 'crouch'];
  const set = (a, on) => { if (on && !held.has(a)) { held.add(a); In.touchDown.add(a); In.touchEdge.add(a); } else if (!on && held.has(a)) { held.delete(a); In.touchDown.delete(a); } };
  let joyId = null;
  const release = () => { for (const a of [...held]) set(a, false); root.querySelectorAll('.b').forEach(e => e.resetTouch && e.resetTouch()); joy.classList.remove('on'); nub.style.transform = ''; joyId = null; };
  const button = (label, action, style, group) => {
    const e = document.createElement('div'); e.className = 'b'; e.textContent = label; e.dataset.group = group; Object.assign(e.style, style); let id = null;
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); if (id !== null) return; id = ev.pointerId; e.setPointerCapture(id); e.classList.add('on');
      const g = window.game; if (action === 'pause' && g && g.state === 'pause') g.menuKey('back'); else set(action, true); });
    const up = ev => { if (id !== ev.pointerId) return; id = null; e.classList.remove('on'); set(action, false); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => e.addEventListener(t, up)); e.resetTouch = () => { id = null; e.classList.remove('on'); }; root.appendChild(e); return e;
  };
  const right = x => `calc(${x}px + env(safe-area-inset-right))`, bottom = x => `calc(${x}px + env(safe-area-inset-bottom))`;
  const joy = document.createElement('div'); joy.className = 'joy'; const nub = document.createElement('div'); nub.className = 'nub'; joy.appendChild(nub); root.appendChild(joy);
  const move = ev => { const r = joy.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (ev.clientX - r.left - r.width / 2) / (r.width * .38))), y = Math.max(-1, Math.min(1, (ev.clientY - r.top - r.height / 2) / (r.height * .38)));
    nub.style.transform = `translate(${Math.round(x * 29)}px,${Math.round(y * 29)}px)`; set('left', x < -.35); set('right', x > .35); set('jump', y < -.35); set('crouch', y > .35); };
  joy.addEventListener('pointerdown', ev => { ev.preventDefault(); if (joyId !== null) return; joyId = ev.pointerId; joy.setPointerCapture(joyId); joy.classList.add('on'); move(ev); });
  joy.addEventListener('pointermove', ev => { if (ev.pointerId === joyId) move(ev); });
  const joyUp = ev => { if (ev.pointerId !== joyId) return; joyId = null; joy.classList.remove('on'); nub.style.transform = ''; directions.forEach(a => set(a, false)); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => joy.addEventListener(t, joyUp));
  button('WORK', 'evolve', { right: right(12), bottom: bottom(13), width: '64px', height: '64px' }, 'exped');
  button('PULSE', 'block', { right: right(84), bottom: bottom(20), width: '57px', height: '57px' }, 'exped');
  button('CARGO', 'sp2', { right: right(15), bottom: bottom(86), width: '56px', height: '42px' }, 'exped');
  [['LOW', 'low', 120, 12], ['BLOCK', 'block', 66, 12, 'hunt'], ['ATK', 'atk', 12, 12], ['SP1', 'sp1', 120, 66], ['HIGH', 'high', 66, 66], ['SP2', 'sp2', 12, 66]].forEach(([label, action, x, y, group]) => button(label, action, { right: right(x), bottom: bottom(y), width: '48px', height: '48px' }, group || 'fight'));      // BLOCK is only for the hunt: fights guard by holding back
  button('FEED', 'feed', { right: right(120), bottom: bottom(122), width: '48px', height: '42px' }, 'world');
  button('USE', 'evolve', { right: right(66), bottom: bottom(122), width: '48px', height: '42px' }, 'world');
  button('RUN', 'sprint', { right: right(12), bottom: bottom(122), width: '48px', height: '42px' }, 'world');
  button('II', 'pause', { right: right(12), top: 'calc(8px + env(safe-area-inset-top))', width: '40px', height: '38px' }, 'pause');
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  document.addEventListener('contextmenu', ev => ev.preventDefault());
  let lastState = null;
  const update = () => { const g = window.game, st = g && g.state, play = ['exped', 'match', 'hunt', 'training'].includes(st), paused = st === 'pause' && ['exped', 'match', 'hunt', 'training'].includes(g.back), active = play || paused;
    if (!active || document.hidden || st !== lastState) release(); lastState = st; root.style.display = active ? 'block' : 'none'; joy.style.display = play ? 'flex' : 'none';
    root.querySelectorAll('.b').forEach(e => { const group = e.dataset.group; e.style.display = (group === 'pause' && active) || (group === 'exped' && st === 'exped') || (group === 'fight' && (st === 'match' || st === 'hunt')) || (group === 'hunt' && st === 'hunt') || (group === 'world' && (st === 'hunt' || st === 'training')) ? 'flex' : 'none'; }); };
  setInterval(update, 100); update();
})();
