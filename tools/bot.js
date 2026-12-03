/* Demo/test helper (not loaded by the game): drives the training chamber like a player would. Paste into the console or eval after load. */
(function () {
  const B = BTK; window.botOn = true; window._poll = window._poll || B.Input.poll.bind(B.Input); let n = 0;
  B.Input.poll = function () {
    const i = B.emptyInput(); if (!window.botOn || game.state !== 'training') return window._poll(); n++; const tr = game.train, f = tr.f, o = tr.org, dx = o.x - f.x;
    if (o.state === 'dead' && o.carcass > 0) { if (Math.abs(dx) > 14) { if (dx > 0) i.right = true; else i.left = true; } else i.feed = true; }
    else if (o.state !== 'gone') { if (Math.abs(dx) > 34) { if (dx > 0) i.right = true; else i.left = true; } else if (f.state === 'idle' || f.state === 'walk') { i.atk = true; i.pressed.atk = n % 18 === 0; } if (i.pressed.atk) i.atk = true; }
    if (tr.ready) i.pressed.evolve = true; return i;
  };
})();
