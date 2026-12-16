/* Laboratory rules: feeding, adaptations (unlocked by combat telemetry), medical, evolution, market, contracts, lab levels. All numbers come from data/lab.js. No drawing here (see labui.js). */
(function () {
  const B = window.BTK, C = B.LAB;
  const L = B.Lab = {
    d() { return B.Save.data; },
    lab() { const d = B.Save.data; return d.lab || (d.lab = { level: 1, growth: 0, hp: 1, adapt: {}, prog: {}, seenEvo: {}, spent: 0, invest: {} }); },
    stage() { return Math.max(1, this.d().stage || 1); },
    inv() { const d = this.d(); return d.inv || (d.inv = {}); },
    level() { return this.lab().level || 1; },
    lvlData() { return C.levels[this.level()]; },
    save() { B.Save.save(); },
    // ------------------------------------------------------------ adaptations -> the creature actually used in hunts and fights
    lvl(id) { return this.lab().adapt[id] || 0; },
    fx(id) { const a = C.adapt.find(x => x.id === id), l = this.lvl(id); return l ? a.val[l - 1] * (this.unstable(id) ? C.splice.unstableMul : 1) : 0; },
    unstable(id) { const u = this.lab().unstable; return !!(u && u[id]); },
    stabilizeCost(id) { return { money: C.splice.fixPerLevel * Math.max(1, this.lvl(id)) }; },
    stabilize(id) { if (!this.unstable(id)) return false; const c = this.stabilizeCost(id); if (this.d().money < c.money) return false; this.d().money -= c.money; delete this.lab().unstable[id]; this.save(); return true; },
    /** the gene splice (src/splice.js): the same purchase as before, graded by the minigame. perfect refunds part of the money; a miss leaves the gene unstable until it is fixed */
    spliceCommit(id, grade) { const a = C.adapt.find(x => x.id === id); if (!a) return null; const s = this.adaptState(a); if (s.s !== 'buy' || this.unstable(id)) return null; const cost = s.cost; if (!this.buyAdapt(id)) return null; let back = 0; const lab = this.lab(); if (grade === 'perfect') { back = Math.floor((cost.money || 0) * C.splice.refund); this.d().money += back; } else if (grade === 'miss') { lab.unstable = lab.unstable || {}; lab.unstable[id] = 1; const inv = this.inv(); Object.keys(cost.mats || {}).forEach(m => { inv[m] = (inv[m] || 0) + cost.mats[m]; }); } this.save(); return { back, cost }; },      // a miss gives the tissue back: only the money is lost
    /** re-splice an unstable gene: the fee is paid per attempt; a hit stabilizes it (perfect returns part of the fee), a miss leaves it unstable so it can be tried again */
    spliceFix(id, grade) { if (!this.unstable(id)) return null; const fee = this.stabilizeCost(id).money; if (this.d().money < fee) return null; this.d().money -= fee; let back = 0, fixed = false; if (grade === 'perfect' || grade === 'good') { delete this.lab().unstable[id]; fixed = true; if (grade === 'perfect') { back = Math.floor(fee * C.splice.refund); this.d().money += back; } } this.save(); return { back, fee, fixed }; },
    bred(def) {
      const st = Object.assign({}, def.stats); st.hp = Math.round(st.hp * (1 + this.fx('regen'))); st.speed *= 1 + this.fx('reflex'); st.backSpeed *= 1 + this.fx('reflex'); st.armor = Math.min(0.5, (def.stats.armor || 0) + this.fx('carapace'));
      st.stamina = Math.round(st.stamina * (1 + this.fx('tendril'))); st.staminaRegen = Math.round(st.staminaRegen * (1 + this.fx('tendril')) * 1000) / 1000;      // ENDURANCE: a bigger stamina pool that refills faster
      st.bioGain = Math.round((1 + this.fx('metab')) * 100) / 100;      // METABOLISM: landed hits charge bio-energy faster (growth from feeding: growthMul)
      const moves = {}; Object.keys(def.moves).forEach(k => { const m = Object.assign({}, def.moves[k]); const fx = (k === 'attack' || k === 'high' || k === 'low' || k === 'special1' || k === 'special2') ? this.fx('muscle') : 0; if (fx > 0) m.dmg += Math.max(1, Math.round(m.dmg * fx)); moves[k] = m; });
      const combatGenes = {};
      if (C.combat && C.combat.enabled) for (const [kind, rule] of Object.entries(C.combat)) if (kind !== 'enabled' && this.lvl(rule.id) >= rule.level) combatGenes[kind] = rule;
      return Object.assign({}, def, { stats: st, moves, combatGenes });
    },
    growthMul() { return 1 + this.fx('metab'); },
    // numbers shown on the inspection panel
    statLines(def) {
      const b = this.bred(def), s = b.stats, m = b.moves.attack;
      return { health: s.hp, strength: m ? m.dmg : 0, armor: Math.round((s.armor || 0) * 100), agility: Math.round(s.speed * 100) / 100 };
    },
    // ------------------------------------------------------------ telemetry (hunts and championship fights only; every counter is capped per session)
    newTele() { return { block: 0, regular: 0, special: 0, evade: 0, taken: 0 }; },
    commit(T, o) {
      o = o || {}; const lab = this.lab(), st = this.stage(), out = []; if (B.Lineage) B.Lineage.record(T, o);
      C.adapt.forEach(a => {
        if (st < a.minStage) return; let n = a.stat === 'hunt' ? (o.extracted ? 1 : 0) : a.stat === 'survive' ? (o.alive ? T.taken : 0) : (T[a.stat] || 0);
        n = Math.min(n, a.cap); if (n <= 0) return; const before = lab.prog[a.id] || 0, after = Math.min(a.goal, before + n); lab.prog[a.id] = after; if (before < a.goal && after >= a.goal) out.push(a.name);
      });
      this.save(); return out;
    },
    /** a banked expedition haul advances the adaptation that matches each material (rows = [{lab, n}] from Expedition.settle); returns [{name, gain, ready}] */
    commitHaul(rows) {
      const H = C.haul, lab = this.lab(), st = this.stage(), out = []; if (!H) return out; const got = {};
      (rows || []).forEach(r => { const id = H.map[r.lab]; if (id) got[id] = (got[id] || 0) + r.n; });
      Object.keys(got).forEach(id => { const a = C.adapt.find(x => x.id === id); if (!a || st < a.minStage) return; const before = lab.prog[id] || 0, gain = Math.min(H.cap, Math.floor(got[id] / H.per), Math.max(0, a.goal - before)); if (gain <= 0) return; lab.prog[id] = before + gain; out.push({ name: a.name, gain, ready: before < a.goal && before + gain >= a.goal }); });
      if (out.length) this.save(); return out;
    },
    unlocked(a) { return this.stage() >= a.minStage; },
    // ------------------------------------------------------------ money and materials
    afford(cost) { const d = this.d(), inv = this.inv(); return d.money >= (cost.money || 0) && Object.keys(cost.mats || {}).every(k => (inv[k] || 0) >= cost.mats[k]); },
    pay(cost) { const d = this.d(), inv = this.inv(); d.money -= cost.money || 0; Object.keys(cost.mats || {}).forEach(k => { inv[k] -= cost.mats[k]; }); },
    sell(m, n) { const inv = this.inv(), q = Math.min(n, inv[m] || 0); if (q <= 0) return 0; inv[m] -= q; const v = q * B.MATERIALS[m].price; this.d().money += v; this.save(); return v; },
    sellAll() { let v = 0; B.MAT_ORDER.forEach(m => { v += this.sell(m, 99999); }); return v; },
    // ------------------------------------------------------------ the drone: tier and bone saw, paid in money and scrap (the market sells nothing: materials only come from the floors)
    scrap() { return this.d().scrap || 0; },
    drone() { const d = this.d(); if (!d.drone) { const done = (d.expedition || {}).cleared || {}; d.drone = { tier: done[2] ? 3 : done[1] ? 2 : 1, saw: !!done[1] }; } return d.drone; },
    canPay(c) { return this.d().money >= c.money && this.scrap() >= c.scrap; },
    spend(c) { const d = this.d(); d.money -= c.money; d.scrap = this.scrap() - c.scrap; this.save(); },
    /** the next drone and why it cannot be bought yet (null = it can) */
    nextDrone() { const X = B.EXPEDITION, t = this.drone().tier, next = X.drones[t + 1]; if (!next) return null; const done = (this.d().expedition || {}).cleared || {}; return { def: next, tier: t + 1, why: !done[t] ? 'Needs the keycard from level ' + t + '.' : !this.canPay(next.cost) ? 'Needs $' + next.cost.money + ' and ' + next.cost.scrap + ' scrap.' : null }; },
    buyDrone() { const n = this.nextDrone(); if (!n || n.why) return false; this.spend(n.def.cost); this.drone().tier = n.tier; this.save(); return true; },
    /** drone modules: levels live in drone().mods (absent = 0); level N needs the MK N drone */
    modLevel(id) { const r = this.drone(); return (r.mods && r.mods[id]) || 0; },
    nextMod(id) { const X = B.EXPEDITION, def = X.modules.find(m => m.id === id), l = this.modLevel(id); if (!def || l >= def.cost.length) return null; const cost = def.cost[l]; return { def, level: l + 1, cost, why: this.drone().tier < l + 1 ? 'Needs the ' + X.drones[l + 1].name + ' drone.' : !this.canPay(cost) ? 'Needs $' + cost.money + ' and ' + cost.scrap + ' scrap.' : null }; },
    buyMod(id) { const n = this.nextMod(id); if (!n || n.why) return false; this.spend(n.cost); const r = this.drone(); r.mods = r.mods || {}; r.mods[id] = n.level; this.save(); return true; },
    /** the drone's run stats: its MK tier plus every installed module */
    droneStats() { const X = B.EXPEDITION, dr = this.drone(), t = X.drones[dr.tier], o = { hull: t.hull, battery: t.battery, cargo: t.cargo, harvestSpeed: X.robot.harvestSpeed, pulseCooldown: X.robot.pulseCooldown, vision: X.vision.radius, lures: 0 };
      X.modules.forEach(m => { const l = this.modLevel(m.id); if (!l) return; if (m.add) o[m.key] += m.add[l - 1]; else o[m.key] = Math.round(o[m.key] * (m.mul[l - 1]) * 100) / 100; }); return o; },
    buyExtractor() { const c = B.EXPEDITION.extractor.cost, r = this.drone(); if (r.tissue || !this.canPay(c)) return false; this.spend(c); r.tissue = true; this.save(); return true; },
    buySaw() { const c = B.EXPEDITION.saw.cost, r = this.drone(); if (r.saw || !this.canPay(c)) return false; this.spend(c); r.saw = true; this.save(); return true; },
    /** may the drone go down to this level? (null = yes) */
    levelWhy(LV) { const done = (this.d().expedition || {}).cleared || {}; if (LV.needs && !done[LV.needs]) return 'Needs the keycard from level ' + LV.needs + '.'; if (this.drone().tier < LV.id) return 'Needs the ' + B.EXPEDITION.drones[LV.id].name + ' drone.'; return null; },
    /** a slain boss is only back after another win in The Pit */
    bossHome(level) { const s = ((this.d().expedition || {}).slain || {})[level]; return s == null || (this.d().wins || 0) > s; },
    // ------------------------------------------------------------ chamber: feeding
    /** the most of one material this laboratory can store */
    storeCap(m) { const c = C.storage && C.storage[this.level()]; return c && c[m] != null ? c[m] : Infinity; },
    /** sell whatever is over the storage limit (call after anything is banked); returns { money, units } */
    stash() { const inv = this.inv(), out = { money: 0, units: 0 }; B.MAT_ORDER.forEach(m => { const over = (inv[m] || 0) - this.storeCap(m); if (over > 0) { out.units += over; out.money += over * B.MATERIALS[m].price; inv[m] -= over; this.d().money += over * B.MATERIALS[m].price; } }); if (out.units) this.save(); return out; },
    /** what a win over this opponent pays in tissue (null before the third evolution) */
    spoils(e) { const s = C.spoils; return s && this.stage() >= s.stage ? s.by[e.id] || null : null; },
    /** bank it; anything over the storage limit is sold. Returns { mats, money } or null */
    paySpoils(e) { const mats = this.spoils(e); if (!mats) return null; const inv = this.inv(); Object.keys(mats).forEach(k => { inv[k] = (inv[k] || 0) + mats[k]; }); const sold = this.stash(); this.save(); return { mats, money: sold.money }; },
    /** the specimen only takes in as much growth as its next evolution asks for */
    growthFull() { const s = this.evoStatus(); return !s.final && this.lab().growth >= s.req.growth; },
    feed(m) { const inv = this.inv(); if ((inv[m] || 0) < 1 || this.growthFull()) return 0; inv[m]--; const g = Math.round(C.growth[m] * this.growthMul() * 10) / 10; this.lab().growth = Math.round((this.lab().growth + g) * 10) / 10; if (B.Lineage) B.Lineage.fed(); this.save(); return g; },
    // ------------------------------------------------------------ evolution
    /** the requirements of stage st -> st+1 for a lineage (default: the specimen's own): the Devourer table, with the lineage's overrides laid over it */
    evoReq(st, lin) {
      const base = C.evolve[st], d = this.d(); lin = lin || d.lineage || (st >= 3 ? 'devourer' : null); const o = lin && C.evolveBy && C.evolveBy[lin] && C.evolveBy[lin][st]; return base && o ? Object.assign({}, base, o) : base;
    },
    evoStatus() {
      const st = this.stage(), d = this.d(), lab = this.lab(), req = this.evoReq(st); if (!req || !B.STAGES[st + 1]) return { final: true, ok: false, items: [], later: !!req };
      const inv = this.inv(), items = [];
      items.push({ label: 'GROWTH', have: Math.floor(lab.growth), need: req.growth, ok: lab.growth >= req.growth });
      if (req.invest) { const have = this.stageInvest(st); items.push({ label: 'GENETIC DEVELOPMENT', gene: true, have: Math.min(have, req.invest), need: req.invest, ok: have >= req.invest }); }
      Object.keys(req.mats).forEach(k => items.push({ label: B.MATERIALS[k].short, mat: k, have: inv[k] || 0, need: req.mats[k], ok: (inv[k] || 0) >= req.mats[k] }));
      if (req.beat) { const e = this.champ(req.beat); items.push({ label: 'DEFEAT ' + e.name, beat: e.id, have: this.beaten(e.id) ? 1 : 0, need: 1, ok: this.beaten(e.id), unavailable: !e.available }); }
      const sup = C.levels[this.level()].maxStage >= st + 1; items.push({ label: 'LAB SUPPORTS STAGE ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][st + 1], have: sup ? 1 : 0, need: 1, ok: sup, lab: true });
      return { final: false, next: st + 1, req, items, ok: items.every(i => i.ok) };
    },
    evolve() { const s = this.evoStatus(); if (!s.ok) return false; const lab = this.lab(), inv = this.inv(); Object.keys(s.req.mats).forEach(k => { inv[k] -= s.req.mats[k]; }); lab.growth = Math.max(0, Math.round((lab.growth - s.req.growth) * 10) / 10); return true; },
    applyEvolution(to) { const d = this.d(); d.stage = to; d.evolved = true; if (to >= 3 && !d.lineage) d.lineage = 'devourer'; if (!d.unlocked.stages.includes(to)) d.unlocked.stages.push(to); this.lab().hp = 1; this.lab().injury = 0; this.save(); },
    // ------------------------------------------------------------ adaptations: purchase
    nextCost(a) { const l = this.lvl(a.id); return l >= a.val.length ? null : a.cost[l]; },
    /** points of genetic development bought while the specimen was in this stage (the only thing that counts toward that stage's evolution) */
    stageInvest(st) { const v = this.lab().invest; return (v && v[st == null ? this.stage() : st]) || 0; },
    /** true while this stage's evolution still asks for upgrades: the body limit never blocks those (a body filled in the last stage could otherwise never evolve again) */
    owesInvest() { const st = this.stage(), req = this.evoReq(st); return !!(req && req.invest && B.STAGES[st + 1] && this.stageInvest(st) < req.invest); },
    /** every purchased level, all stages */
    totalInvest() { return C.adapt.reduce((s, a) => s + this.lvl(a.id), 0); },
    /** the highest level of an attribute this specimen can reach: all three before it has a lineage, then three for the lineage's two specialties and `offLevel` for the rest */
    maxLvl(a) { const lin = this.d().lineage, sp = C.specialty && C.specialty[lin]; return !lin || !sp || sp.includes(a.id) ? a.val.length : Math.min(a.val.length, C.offLevel || a.val.length); },
    adaptState(a) {
      const l = this.lvl(a.id), st = this.stage();
      if (st < a.minStage) return { s: 'form', text: 'NEEDS STAGE ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][a.minStage] };
      if (l >= a.val.length) return { s: 'max', text: 'FULLY DEVELOPED' };
      if (l >= this.maxLvl(a)) return { s: 'cap', text: 'LINEAGE MAX' };
      if (l >= C.levels[this.level()].adaptMax) return { s: 'lab', text: 'NEEDS LAB LEVEL ' + (this.level() + 1) };
      if (this.totalInvest() >= C.adaptCap[st] && !this.owesInvest()) return { s: 'form', text: 'BODY AT ITS LIMIT. EVOLVE.' };
      return { s: 'buy', cost: a.cost[l] };
    },
    /** the nearest genetic upgrade from where the player stands: 'buy' it now, 'sell' spare tissue for the missing money, or 'gather' more.
        Spare = not needed by that upgrade and not needed as catalyst for the next evolution */
    genePlan() {
      const d = this.d(), inv = this.inv(), req = this.evoReq(this.stage()), keep = (req && req.mats) || {}, price = m => B.MATERIALS[m].price; let best = null;
      C.adapt.forEach(a => {
        const s = this.adaptState(a); if (s.s !== 'buy') return;
        const mats = s.cost.mats, lack = {}, spare = {}; let lackValue = 0, spareValue = 0;
        Object.keys(mats).forEach(m => { const n = mats[m] - (inv[m] || 0); if (n > 0) { lack[m] = n; lackValue += n * price(m); } });
        B.MAT_ORDER.forEach(m => { const n = (inv[m] || 0) - (mats[m] || 0) - (keep[m] || 0); if (n > 0) { spare[m] = n; spareValue += n * price(m); } });
        const money = Math.max(0, s.cost.money - d.money), far = lackValue + Math.max(0, money - spareValue);
        if (best && (far > best.far || (far === best.far && money >= best.money))) return;
        best = { a, cost: s.cost, lack, money, far, kind: this.afford(s.cost) ? 'buy' : !lackValue && money <= spareValue ? 'sell' : 'gather', sell: Object.keys(spare).sort((x, y) => price(y) - price(x))[0] || null };
      });
      return best;
    },
    /** one sentence for the objective box: what the upgrade costs and how to get there */
    geneText(p) {
      const name = p.a.name.charAt(0) + p.a.name.slice(1).toLowerCase(), tissue = Object.keys(p.cost.mats).map(m => p.cost.mats[m] + ' ' + B.MATERIALS[m].short.toLowerCase()).join(' and ');
      if (p.kind === 'buy') return 'Buy ' + name + ' at the genetic analyzer.';
      const price = name + ' costs $' + p.cost.money + ' and ' + tissue + '. ';
      if (p.kind === 'sell') return price + 'For the money, sell spare tissue or fill a contract at the terminal.';
      return price + (p.money ? 'Money: fill a contract or sell spare tissue at the terminal.' : 'The drone brings the tissue.');
    },
    buyAdapt(id) { const a = C.adapt.find(x => x.id === id); if (!a) return false; const s = this.adaptState(a); if (s.s !== 'buy' || this.unstable(id) || !this.afford(s.cost)) return false; this.pay(s.cost); const lab = this.lab(), st = this.stage(); lab.adapt[id] = this.lvl(id) + 1; lab.invest = lab.invest || {}; lab.invest[st] = (lab.invest[st] || 0) + 1; this.save(); return true; },
    // ------------------------------------------------------------ laboratory levels
    upgradeLab() { const n = C.levels[this.level() + 1]; if (!n || !this.afford(n.cost)) return false; this.pay(n.cost); this.lab().level++; this.save(); return true; },
    // ------------------------------------------------------------ medical: health persists between hunts and fights
    hp() { return Math.max(0.05, Math.min(1, this.lab().hp)); },
    /** the pulse line shown at the medical station, from the specimen's health fraction: healthier = slow, strong and regular; hurt = fast, shallow and ragged */
    vitals(f) { f = Math.max(0.05, Math.min(1, f)); return { bpm: Math.round(58 + (1 - f) * 72), amp: Math.round((2 + 4 * f) * 10) / 10, ragged: f < 0.4 ? Math.round((0.4 - f) / 0.35 * 100) / 100 : 0, skip: f < 0.25 ? 0.18 : 0, tier: f > 0.6 ? 'good' : f > 0.3 ? 'warn' : 'crit' }; },
    setHp(f) { this.lab().hp = Math.max(0.05, Math.min(1, f)); },
    /** INJURY, on top of health: 0 fit, 1 wounded (lost a fight), 2 critical (lost again while wounded: no Pit fight until treated). A win or complete recovery clears it; basic recovery turns critical back into wounded. */
    injury() { return this.lab().injury || 0; },
    canFight() { return this.injury() < 2; },
    /** should the player be asked before going in? */
    atRisk() { return this.injury() === 1 || this.hp() < C.medical.warnBelow; },
    recordDefeat() { const lab = this.lab(); lab.injury = Math.min(2, this.injury() + 1); this.setHp(lab.injury === 2 ? C.medical.criticalHp : C.medical.defeatHp); this.save(); return lab.injury; },
    basicHeal() { const lab = this.lab(); if (lab.hp >= C.medical.basicFloor && this.injury() < 2) return false; lab.hp = Math.max(lab.hp, C.medical.basicFloor); lab.injury = Math.min(1, this.injury()); this.save(); return true; },
    completeCost() { return C.medical.completeCostPerStage * this.stage(); },
    completeHeal() { const lab = this.lab(), d = this.d(), c = this.completeCost(); if ((lab.hp >= 0.999 && !this.injury()) || d.money < c) return false; d.money -= c; lab.hp = 1; lab.injury = 0; this.save(); return true; },
    // ------------------------------------------------------------ research contracts (the existing B.CONTRACTS list)
    claimable() { return (this.d().claim || []).filter(id => B.CONTRACTS.some(c => c.id === id)); },      // saves can still hold orders from the old hunt
    /** may this order be offered to the specimen and drone as they are now? (data/contracts.js gates) */
    canOffer(c) { const st = this.stage(), X = B.EXPEDITION; if (st < c.minStage || st > (c.maxStage || 99)) return false; if (c.saw && !this.drone().saw) return false; return !c.level || (X ? !this.levelWhy(X.levels[c.level]) : c.level === 1); },
    /** the order board. A login (a freshly loaded save) takes the claimed orders down, drops open ones the specimen has outgrown and fills the gaps with others; during a session the board holds still and a claimed order stays on it as DONE. */
    contractList() {
      const d = this.d(), find = id => B.CONTRACTS.find(c => c.id === id);
      if (this.boardFor !== d || !d.board) {
        this.boardFor = d; const b = d.board = d.board || { ids: [], claimed: {}, seen: {}, turn: 0 }, mine = (d.claim || []).concat(d.contract || []).filter(find), gone = {};
        b.ids = b.ids.filter(id => { const c = find(id), keep = c && (mine.includes(id) || (!b.claimed[id] && this.canOffer(c))); if (!keep) gone[id] = 1; return keep; }); b.claimed = {};
        mine.forEach(id => { if (!b.ids.includes(id)) b.ids.unshift(id); });
        // the orders that have waited longest come first, so a login brings different ones than the ones just taken down
        const pool = B.CONTRACTS.filter(c => !b.ids.includes(c.id) && this.canOffer(c)).sort((p, q) => (gone[p.id] ? 1 : 0) - (gone[q.id] ? 1 : 0) || (b.seen[p.id] || 0) - (b.seen[q.id] || 0));
        while (b.ids.length < B.BOARD_SIZE && pool.length) { const c = pool.shift(); b.ids.push(c.id); b.seen[c.id] = ++b.turn; }
        this.save();
      }
      return d.board.ids.map(find).filter(Boolean);
    },
    contractState(c) { const d = this.d(); return (d.claim || []).includes(c.id) ? 'ready' : d.contract === c.id ? 'active' : d.board && d.board.claimed[c.id] ? 'done' : 'open'; },
    accept(id) { const d = this.d(); const c = B.CONTRACTS.find(x => x.id === id); if (!c || this.activeContract() || this.contractState(c) !== 'open') return false; d.contract = id; this.save(); return true; },
    claim(id) { const d = this.d(), c = B.CONTRACTS.find(x => x.id === id); if (!c || !(d.claim || []).includes(id)) return 0; d.claim = d.claim.filter(x => x !== id); d.money += c.bonus; this.contractList(); d.board.claimed[id] = 1; this.save(); return c.bonus; },
    activeContract() { const id = this.d().contract; return id ? B.CONTRACTS.find(c => c.id === id) || null : null; },
    // ------------------------------------------------------------ championship
    champEntries() { return C.champ; },
    champ(id) { return C.champ.find(e => e.id === id); },
    beaten(id) { return (this.d().beaten || []).includes(id); },
    /** a fight can start only when the opponent is built, the form is high enough and the previous opponent is down (so the ladder can never be skipped) */
    canEnter(e) { if (!e.available || this.stage() < e.minStage) return false; const i = C.champ.indexOf(e); return i === 0 || this.beaten(C.champ[i - 1].id) || this.beaten(e.id); },       // a fight already won stays open (saves from before a new opponent was added to the ladder)
    /** why a fight is closed, in the player's words (null when open) */
    why(e) { if (!e.available) return 'Opponent not built yet'; if (this.stage() < e.minStage) return 'Needs Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][e.minStage]; const i = C.champ.indexOf(e); if (i > 0 && !this.beaten(C.champ[i - 1].id) && !this.beaten(e.id)) return 'Defeat ' + C.champ[i - 1].name.toLowerCase().replace(/^the /, 'the ').replace(/(^| )./g, c => c.toUpperCase()) + ' first'; return null; },
    prize(e) { return this.beaten(e.id) ? e.prize[1] : e.prize[0]; },
    /** record a fight result. Only the first victory over an opponent is a milestone; rematches pay money and change nothing else. Returns { prize, first } */
    recordWin(e) { const d = this.d(), first = !this.beaten(e.id), prize = this.prize(e); if (first) { d.beaten = (d.beaten || []).concat(e.id); } if (e.id === 'leech') d.firstFight = 'won'; d.wins = (d.wins || 0) + 1; d.money += prize; this.save(); return { prize, first }; },
    /** the first evolution requirement that cannot be met because its content is unbuilt (null if none). Used to explain a stalled campaign instead of leaving a dead end. */
    blockedBy() { const s = this.evoStatus(); return s.final ? null : (s.items.find(i => i.unavailable && !i.ok) || null); },
    /** chamber module for the current laboratory level (data/lab.js chambers) */
    chamber(level) { const lv = C.levels[level == null ? this.level() : level]; return Object.assign({ id: lv.chamber }, C.chambers[lv.chamber]); }
  };
  B.FORM_ABILITIES[6] = B.FORM_ABILITIES[5];
})();
