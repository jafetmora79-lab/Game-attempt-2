/* Terminal message system: unlocks entries of data/messages.js from real save state, toasts them once, and keeps read/unread flags in save.msgs.
   Save format: d.msgs = { id: { n: unlockSequence, r: 1 when read } }. A save without d.msgs is "legacy": everything that is already true is unlocked silently and marked read. */
(function () {
  const B = window.BTK, M = B.Msgs = {}, L = B.Lab;
  M.list = d => (d.msgs ? B.MESSAGES.filter(m => d.msgs[m.id]).sort((a, b) => d.msgs[b.id].n - d.msgs[a.id].n) : []);
  M.unread = d => d.msgs ? B.MESSAGES.filter(m => d.msgs[m.id] && !d.msgs[m.id].r).length : 0;
  /** the body shown for a letter: a message with an `alt` variant shows it when it arrived after the message named in `alt.after` (decided from the existing unlock order, so nothing extra is saved) */
  M.text = (d, m) => { const e = d.msgs && d.msgs[m.id], o = m.alt && d.msgs && d.msgs[m.alt.after]; return e && o && o.n > 0 && o.n < e.n ? m.alt.text : m.text; };
  M.read = (d, id) => { const e = d.msgs && d.msgs[id]; if (e && !e.r) { e.r = 1; B.Save.save(); } };
  M.check = function () {
    const d = L.d(), legacy = !d.msgs; if (legacy) d.msgs = {}; let n = Object.keys(d.msgs).length, fresh = [];
    B.MESSAGES.forEach(m => {
      if (d.msgs[m.id]) return; let ok = false; try { ok = !!m.when(d, L); } catch (e) {} if (!ok) return;
      if (m.early && !legacy && ((d.extractions || 0) > 0 || (d.stage || 1) > 1)) { d.msgs[m.id] = { n: 0, r: 1 }; B.Save.save(); return; }      // an opening letter added to a campaign already under way files itself at the bottom, read
      d.msgs[m.id] = { n: ++n, r: legacy ? 1 : 0 }; fresh.push(m);
    });
    if (fresh.length) { B.Save.save(); if (!legacy) { const m = fresh[fresh.length - 1]; B.UI.notify(fresh.length > 1 ? fresh.length + ' NEW MAILS' : 'MAIL FROM ' + B.SENDERS[m.from].short + ': ' + m.title, m.col, null); B.sound(fresh.some(x => x.kind === 'INVITATION') ? 'invite' : 'msg'); } }
    return fresh;
  };
})();
