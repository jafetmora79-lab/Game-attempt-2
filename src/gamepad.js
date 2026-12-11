/* Game controller (Gamepad API, standard layout). Like touch.js it only feeds the existing Input actions and menu keys, so no rule or screen knows a controller exists.
   FIGHT: stick / d-pad move (up jumps, down crouches), X regular, Y high, A low, RB or RT block, B special 1, LB special 2, LT sprint, START pause.
   DRONE: stick / d-pad move, A work / extract, X pulse, Y lure, B cargo, START pause.
   MENUS: stick / d-pad select, A confirm, B back, Y rematch. */
(function () {
  const B = window.BTK, In = B.Input;
  if (!(window.navigator && navigator.getGamepads)) return;
  const FIGHT = { 2: 'atk', 3: 'high', 0: 'low', 1: 'sp1', 4: 'sp2', 5: 'block', 7: 'block', 6: 'sprint', 8: 'evolve', 9: 'pause' };
  const DRONE = { 0: 'evolve', 2: 'block', 3: 'feed', 1: 'sp2', 8: 'sp2', 9: 'pause' };
  const MENU = { 0: 'Enter', 1: 'Escape', 3: 'KeyR', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
  const PLAY = ['match', 'exped', 'hunt', 'training'];
  const mine = new Set();        // actions this controller is holding
  let was = {};                  // buttons and directions that were down last frame
  const release = () => { mine.forEach(a => In.touchDown.delete(a)); mine.clear(); };
  const Pad = B.Pad = {
    connected: false,
    /** one reading per animation frame */
    poll() {
      const list = navigator.getGamepads() || [], gp = Array.prototype.find.call(list, p => p && p.connected && p.mapping === 'standard') || Array.prototype.find.call(list, p => p && p.connected);
      Pad.connected = !!gp;
      if (!gp) { release(); was = {}; return; }
      const now = {}; gp.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) now[i] = true; });
      const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
      if (now[14] || x < -0.4) now.left = true; if (now[15] || x > 0.4) now.right = true;
      if (now[12] || y < -0.6) now.up = true; if (now[13] || y > 0.55) now.down = true;
      const g = window.game, st = g && g.state, fresh = k => now[k] && !was[k];
      if (PLAY.includes(st)) {
        const map = st === 'exped' ? DRONE : FIGHT, want = new Set();
        const take = (key, a) => { if (now[key]) { want.add(a); if (fresh(key)) In.touchEdge.add(a); } };
        take('left', 'left'); take('right', 'right'); take('up', 'jump'); take('down', 'crouch');
        Object.keys(map).forEach(i => take(i, map[i]));
        mine.forEach(a => { if (!want.has(a)) { mine.delete(a); In.touchDown.delete(a); } });
        want.forEach(a => { mine.add(a); In.touchDown.add(a); });
        if (st === 'exped') { if (fresh('up')) In.edge.add('ArrowUp'); if (fresh('down')) In.edge.add('ArrowDown'); }      // the extraction lift reads the arrow keys
      } else {
        release();
        Object.keys(MENU).forEach(k => { if (fresh(k)) In.menuQ.push(MENU[k]); });
        if (fresh(9)) In.menuQ.push(st === 'pause' ? 'Escape' : 'Enter');
      }
      was = now;
    }
  };
  if (window.requestAnimationFrame) { const loop = () => { Pad.poll(); window.requestAnimationFrame(loop); }; window.requestAnimationFrame(loop); }
})();
