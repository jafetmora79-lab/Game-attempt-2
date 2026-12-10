"""Local test fight for the creature voices:  python tools/audio/build_sound_fight.py
Writes sound_fight.html (the game itself plus a fighter picker, with the new voices switched on). Local only: tools/pub.sh does not copy it."""
import os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
bar = r"""
<div id="sf" style="position:fixed;left:0;right:0;top:0;z-index:9999;background:#150b0cee;color:#e8d8c0;font:14px system-ui,sans-serif;padding:7px 10px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:center;border-bottom:1px solid #5a3226">
  <select id="sfa"></select><span>against</span><select id="sfb"></select>
  <button id="sfplay">Fight it myself</button><button id="sfwatch">Watch the computer fight</button>
  <label><input type="checkbox" id="sfnew" checked> new creature voices</label><span id="sfmsg" style="color:#b9a48c">Loading the game...</span>
</div>
<script>
(function () {
  const $ = id => document.getElementById(id), B = window.BTK, R = B.Render;
  const WHO = [['stage3', 'Devourer III'], ['jug6', 'Juggernaut VI'], ['nm6', 'Nightmare VI'], ['leechFirst', 'The Leech']];
  for (const sel of ['sfa', 'sfb']) for (const [id, n] of WHO) { const o = document.createElement('option'); o.value = id; o.textContent = n; $(sel).appendChild(o); }
  $('sfb').value = 'leechFirst';
  for (const e of $('sf').querySelectorAll('button,select,input')) e.addEventListener('keydown', ev => ev.preventDefault());      // game keys never drive the bar
  const buttons = [$('sfplay'), $('sfwatch')]; buttons.forEach(b => b.disabled = true);
  const ready = setInterval(() => { const g = window.game; if (g && g.state !== 'loading') { clearInterval(ready); B.Voices.enable(); buttons.forEach(b => b.disabled = false); $('sfmsg').textContent = 'Pick two fighters'; } }, 200);
  $('sfnew').onchange = () => { B.Voices.on = $('sfnew').checked; };
  async function fight(watch, btn) {
    const g = window.game; btn.blur(); buttons.forEach(b => b.disabled = true); $('sfmsg').textContent = 'Getting ready...';
    B.Audio.init(); B.Voices.on = true; const n = await B.Voices.enable(); B.Voices.on = $('sfnew').checked;
    const defs = [$('sfa').value, $('sfb').value].map(id => B.creatures[id]);
    for (const d of defs) if (!d.sheets || Object.keys(d.anims).some(a => !d.sheets[a])) { await R.loadOpponent(d); R.procWalk([d]); }
    g.player = defs[0]; g.enemy = defs[1]; g.hooks = {}; g.newMatch(); g.back = 'match';
    if (watch) { let bot = null, of = null; g.hooks.input = () => { if (of !== g.match) { of = g.match; bot = new B.AI(of, 0, 'normal'); } return bot.input(); }; }
    buttons.forEach(b => b.disabled = false); $('sfmsg').textContent = n + ' sounds ready. ' + (watch ? 'Watching.' : 'You are the first fighter.');
  }
  $('sfplay').onclick = () => fight(false, $('sfplay')); $('sfwatch').onclick = () => fight(true, $('sfwatch'));
})();
</script>
"""
page = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
assert '</body>' in page
open(os.path.join(root, 'sound_fight.html'), 'w', encoding='utf-8').write(page.replace('</body>', bar + '</body>'))
print('sound_fight.html written')
