/* Terminal message system: unlocks entries of data/messages.js from real save state, toasts them once, and keeps read/unread flags in save.msgs.
   Save format: d.msgs = { id: { n: unlockSequence, r: 1 when read } }. A save without d.msgs is "legacy": everything that is already true is unlocked silently and marked read. */
(function () {
  const B = window.BTK, M = B.Msgs = {}, L = B.Lab;
  M.list = d => (d.msgs ? B.MESSAGES.filter(m => d.msgs[m.id]).sort((a, b) => d.msgs[b.id].n - d.msgs[a.id].n) : []);
  M.unread = d => d.msgs ? B.MESSAGES.filter(m => d.msgs[m.id] && !d.msgs[m.id].r).length : 0;
  M.read = (d, id) => { const e = d.msgs && d.msgs[id]; if (e && !e.r) { e.r = 1; B.Save.save(); if (id === 'invitePit' && B.Tutorial) B.Tutorial.mark(d, 'invited'); } };
  M.check = function () {
    const d = L.d(), legacy = !d.msgs; if (legacy) d.msgs = {}; let n = Object.keys(d.msgs).length, fresh = [];
    B.MESSAGES.forEach(m => { if (d.msgs[m.id]) return; let ok = false; try { ok = !!m.when(d, L); } catch (e) {} if (ok) { d.msgs[m.id] = { n: ++n, r: legacy ? 1 : 0 }; fresh.push(m); } });
    if (fresh.length) { B.Save.save(); if (!legacy) fresh.forEach(m => { B.UI.notify('NEW MESSAGE: ' + m.title, m.col, null); B.sound(m.kind === 'INVITATION' ? 'invite' : 'msg'); }); }
    return fresh;
  };
})();
