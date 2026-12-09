/* Laboratory configuration: every price, requirement and bonus lives here (data-driven, no logic). */
window.BTK = window.BTK || {};
BTK.LAB = {
  // EXPEDITION HAULS feed the genetic analyzer: what the drone banks turns into adaptation progress (every `per` units of a material = 1 point, at most `cap` points per run for each adaptation)
  haul: { map: { biomass: 'regen', muscle: 'muscle', bone: 'carapace', neural: 'reflex', rare: 'tendril' }, per: 3, cap: 3 },
  stageCombat: { 4: { tag: 'LAUNCHER', text: 'HIGH launches a grounded foe. Follow with JUMP + ATTACK.' } },      // combat capabilities a form already has (never shown before it is reached)
  combat: { enabled: true, toxin: { id: 'metab', level: 2, hits: 3, interval: 8, damage: 1 }, brace: { id: 'carapace', level: 2, reduction: 0.3 }, precision: { id: 'reflex', level: 2, cancelCost: 14, windowBefore: 1, windowAfter: 2 }, rise: { id: 'regen', level: 2, invuln: 8 }, stagger: { id: 'muscle', level: 2, stun: 3 }, chain: { id: 'tendril', level: 2, discount: 0.25, min: 1 } },
  // three laboratory levels; maxStage = the highest evolutionary form the equipment can support, adaptMax = highest adaptation level it can install
  levels: [null,
    { name: 'BACK-ROOM LAB', maxStage: 3, adaptMax: 1, text: 'BASIC FEEDING AND GENETIC WORK', chamber: 'tank1' },
    { name: 'FIELD LABORATORY', maxStage: 5, adaptMax: 2, text: 'BETTER EQUIPMENT. LEVEL 2 ADAPTATIONS. SUPPORTS STAGES IV-V.', cost: { money: 300, mats: { bone: 6, neural: 4 } }, chamber: 'tank2' },
    { name: 'ADVANCED LABORATORY', maxStage: 6, adaptMax: 3, text: 'ADVANCED EQUIPMENT. SUPPORTS THE FINAL FORM', cost: { money: 900, mats: { neural: 10, rare: 5 } }, chamber: 'tank3' }],
  // PHYSICAL CONTAINMENT CHAMBERS. The specimen is never scaled to fit: a chamber is chosen by laboratory level because the creature outgrows the previous one.
  // interior = free glass space in native px (w x h). art = painted tank asset id; null means 'reuse the current painted tank until new art is approved'.
  // Every module keeps the shared animated parts (liquid, bubbles, glow, lights); only the frame and interior size change.
  // stageInk = measured ink box (w, h) of each form's idle loop over all frames, in native px (Stage VI has no sprite sheet yet, so it is unmeasured). A chamber must leave `clearance` px of liquid around the form.
  stageInk: { 1: [45, 46], 2: [70, 60], 3: [98, 84], 4: [98, 81], 5: [108, 87], 6: null }, clearance: 12,
  chambers: {
    tank1: { name: 'STANDARD TANK', stages: [1, 3], interior: { w: 115, h: 122 }, art: 'tank_painted_v2', status: 'built' },
    tank2: { name: 'LARGE TANK', stages: [4, 5], interior: { w: 202, h: 134 }, scene: 2, art: 'lab_bg2', status: 'built' },      // upgraded laboratory (assets/lab/lab_bg2.png, generated from the user's concept, see tools/build_lab_stage2.py)
    tank3: { name: 'GRAND TANK', stages: [6, 6], interior: { w: 202, h: 134 }, scene: 2, art: 'lab_bg2', status: 'built' } },      // same painted tank: the widest Stage VI wings touch the glass edge
  growth: { biomass: 1, muscle: 3, bone: 2, neural: 4, rare: 8 },            // growth points per unit fed
  // evolution from stage N to N+1: growth consumed, catalyst materials consumed, the unique championship opponent that must have been beaten (rematches never count)
  evolve: {
    1: { growth: 12, mats: { bone: 3 }, invest: 1 },
    2: { growth: 22, mats: { muscle: 4, bone: 3 }, beat: 'leech', invest: 2 },
    3: { growth: 40, mats: { bone: 6, neural: 4 }, beat: 'butcher', invest: 3 },
    4: { growth: 60, mats: { muscle: 5, neural: 7 }, beat: 'vesper', invest: 3 },
    5: { growth: 80, mats: { neural: 5, rare: 4 }, beat: 'ravager', invest: 4 } },
  splice: { unstableMul: 0.7, fixPerLevel: 20, refund: 0.5, baseZone: 0.3, zoneLoss: 0.03, minZone: 0.15, perfect: 0.3, speed: 0.014, speedPerLevel: 0.0015, tries: 3, fixZoneMul: 1.5 },      // the gene splice minigame (src/splice.js)
  adaptCap: [0, 1, 3, 6, 9, 13, 18],                                      // the most upgrade levels (all attributes together) a body of each stage can carry
  evolveTicks: 20,                                                           // per frame of the 13-frame transformation (13 x 20 = ~4.3 s)
  medical: { basicFloor: 0.6, completeCostPerStage: 12 },                    // basic recovery is free and raises health to this share; complete recovery costs this x stage
  // GENETIC ATTRIBUTES (the six permanent upgrades bought at the genetic analysis station with harvested materials and money). Each has three levels; val = effect per level, cost = price of each level.
  // Every purchase counts as one point of GENETIC DEVELOPMENT for the stage the specimen is in (lab.invest[stage]); evolve[stage].invest points of the CURRENT stage are required to evolve, so early purchases never satisfy a later evolution.
  // The three distinct attributes purchased by Stage III choose the lineage (src/lineage.js), regardless of purchase order. id 'tendril' is kept for saves: it is now ENDURANCE. stat/goal/cap are the old telemetry unlock, no longer a gate (kept for old saves).
  adapt: [
    { id: 'regen', name: 'VITALITY', stat: 'survive', goal: 80, cap: 60, hint: 'TAKE DAMAGE AND LIVE (HP)', minStage: 1, fx: 'MAX HEALTH', combatStat: 'HEALTH', combatTip: 'L2 RISE: QUICK', combatDetail: 'Level 2: Landing from a launch or a full combo grants 8 more protected ticks. Not immunity.', val: [0.08, 0.16, 0.24], cost: [{ money: 80, mats: { muscle: 3 } }, { money: 160, mats: { muscle: 5, rare: 1 } }, { money: 280, mats: { muscle: 7, rare: 2 } }] },
    { id: 'muscle', name: 'STRENGTH', stat: 'regular', goal: 25, cap: 15, hint: 'LAND REGULAR ATTACKS', minStage: 1, fx: 'STRIKE DAMAGE', combatStat: 'DAMAGE', combatTip: 'L2 HIGH: STAGGER', combatDetail: 'Level 2: A high attack opening a combo adds 3 ticks of hitstun. First or second hit only.', val: [0.10, 0.20, 0.30], cost: [{ money: 60, mats: { muscle: 2 } }, { money: 140, mats: { muscle: 4, bone: 2 } }, { money: 260, mats: { muscle: 6, bone: 4 } }] },
    { id: 'carapace', name: 'ARMOR', stat: 'block', goal: 12, cap: 8, hint: 'BLOCK ENEMY ATTACKS', minStage: 2, fx: 'DAMAGE REDUCTION', combatStat: 'ARMOR', combatTip: 'L2 HEAVY: BRACE', combatDetail: 'Level 2: One heavy-attack hit is reduced by 30% without interruption. Later hits still interrupt.', val: [0.06, 0.12, 0.18], cost: [{ money: 60, mats: { bone: 3 } }, { money: 140, mats: { bone: 6, neural: 1 } }, { money: 270, mats: { bone: 9, neural: 2 } }] },
    { id: 'reflex', name: 'AGILITY', stat: 'evade', goal: 10, cap: 6, hint: 'DODGE ENEMY ATTACKS', minStage: 1, fx: 'SPEED', combatTip: 'L2 BIO: PRECISION', combatDetail: 'Level 2: A confirmed bio cancel costs 14 bio and has a wider timing window. Once per combo.', val: [0.05, 0.10, 0.15], cost: [{ money: 70, mats: { neural: 2 } }, { money: 150, mats: { neural: 4 } }, { money: 270, mats: { neural: 6, rare: 1 } }] },
    { id: 'tendril', name: 'ENDURANCE', stat: 'special', goal: 8, cap: 6, hint: 'LAND SPECIAL ATTACKS', minStage: 3, fx: 'STAMINA', combatStat: 'STAMINA', combatTip: 'L2 CHAIN: SAVE', combatDetail: 'Level 2: A move you cancel into costs 25% less stamina. Bio cancels still cost bio.', val: [0.10, 0.20, 0.30], cost: [{ money: 90, mats: { neural: 2, muscle: 2 } }, { money: 180, mats: { neural: 4, rare: 1 } }, { money: 300, mats: { neural: 6, rare: 2 } }] },
    { id: 'metab', name: 'METABOLISM', stat: 'hunt', goal: 3, cap: 1, hint: 'EXTRACT THE DRONE SAFELY', minStage: 1, fx: 'GROWTH AND BIO', combatStat: 'GROWTH', combatTip: 'L2 HIGH: TOXIN', combatDetail: 'Growth from feeding and bio from landed hits improve. Level 2: a clean high hit adds 3 toxin damage over time. Toxin cannot stack or knock out.', val: [0.10, 0.20, 0.30], cost: [{ money: 50, mats: { biomass: 6 } }, { money: 120, mats: { biomass: 10, bone: 2 } }, { money: 220, mats: { biomass: 14, bone: 4 } }] }],
  // championship ladder. Evolving from stage N needs the opponent of stage N beaten ONCE (d.beaten). Rematches pay prize[1] and never count again.
  // available:false = content not built yet: the entry stays locked, there is no placeholder fight, and any requirement that depends on it says so.
  champ: [
    { id: 'leech', name: 'THE LEECH', stage: 2, minStage: 2, fee: 0, ratings: { str: 2, def: 1, spd: 4, diff: 1 }, prize: [150, 60], creature: 'leechFirst', available: true, text: 'FAST, HEAVY, HUNGRY',
      intro: { round: 'CHAMPIONSHIP - FIGHT 01', name: 'THE LEECH', sub: 'THE QUALIFIER', stage: true, kind: 'leech', bg: 'assets/ui/intro_bg.png', desc: 'A fast, heavy parasite bred to wear opponents down. Nobody expects the unregistered specimen to last a round.', intel: 'Block its lunge and strike back while it recovers. Keep an eye on your stamina.', abilities: ['Bite', 'Lash', 'Lunge', 'Parasitic Lunge'], style: 'Fast / Heavy' } },
    // FIGHT 02 - THE SPITTER (Stage III, arena: The Corrosion Chamber). Ranged pressure; the Butcher is fight 03 and needs it beaten first (saves that already beat the Butcher keep their access).
    { id: 'spitter', name: 'THE SPITTER', stage: 3, minStage: 3, fee: 0, diff: 2, prize: [210, 75], creature: 'spitter', arena: 'corrosion', available: true, text: 'RANGED, CHEMICAL',
      ratings: { str: 2, def: 2, spd: 2, diff: 2 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 02', name: 'THE SPITTER', sub: 'CHEMICAL BARRAGE', stage: true, bg: 'assets/ui/intro_spitter_bg.png', desc: 'A volatile mutation capable of producing highly corrosive biological fluid. It weakens its prey from a distance before moving in for the kill.', intel: 'Close the distance carefully. Its chemical attacks leave it vulnerable during recovery.', abilities: ['Acid Spit', 'Chemical Barrage', 'Bite'], style: 'Ranged / Zoner' } },
    { id: 'butcher', name: 'THE BUTCHER', stage: 3, minStage: 3, fee: 0, ratings: { str: 5, def: 3, spd: 2, diff: 3 }, diff: 3, prize: [260, 90], creature: 'butcher', arena: 'slaughter', available: true, text: 'HEAVY, AGGRESSIVE',
      intro: { round: 'CHAMPIONSHIP - FIGHT 03', name: 'THE BUTCHER', text: 'Bred for slaughter, not survival. Its massive bone cleavers can tear through even reinforced carapaces. Every devastating strike leaves an opening - if you survive long enough to exploit it.', style: 'Heavy / Aggressive', art: 'assets/ui/butcher_intro.png', bg: 'assets/ui/intro_bg.png' } },
    // FIGHT 04 - VESPER (Stage IV, arena: The Hollow). Fast aerial predator.
    { id: 'vesper', name: 'VESPER', stage: 4, minStage: 4, fee: 0, diff: 4, prize: [420, 140], creature: 'vesper', arena: 'hollow', available: true, text: 'FAST, AERIAL',
      ratings: { str: 3, def: 2, spd: 5, diff: 4 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 04', name: 'VESPER', sub: 'THE BLADE MOTHER', stage: true, kind: 'vesper', bg: 'assets/ui/intro_vesper_bg.png', desc: 'A perfected hunter engineered for speed and precision. Her skeletal blades and powerful wings allow her to strike from above and punish exposed opponents.', intel: 'Anticipate her descent. Her greatest vulnerability comes after a committed aerial attack.', abilities: ['Blade Slash', 'Double Slash', 'Diving Strike', 'Wing Glide'], style: 'Fast / Aerial' } },
    { id: 'bastion', name: 'THE BASTION', stage: 5, minStage: 5, fee: 0, diff: 4, prize: [560, 180], creature: 'bastion', arena: 'foundry', available: true, text: 'ARMOURED, PATIENT',
      ratings: { str: 4, def: 5, spd: 1, diff: 4 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 05', name: 'THE BASTION', sub: 'THE LIVING FORTRESS', stage: true, bg: 'assets/ui/intro_bg.png', desc: 'A walking wall of plate and horn. It waits behind its armour and lets you tire yourself out.', intel: 'Low attacks find the gaps. It is slow: strike, then leave.', abilities: ['Horn Jab', 'Low Horn Sweep', 'Seismic Crush', 'Fortress Charge'], style: 'Defensive / Heavy' } },
    { id: 'ravager', name: 'THE RAVAGER', stage: 5, minStage: 5, fee: 0, diff: 4, prize: [650, 200], creature: 'ravager', arena: 'cage', available: true, text: 'FAST, RELENTLESS',
      ratings: { str: 5, def: 2, spd: 5, diff: 4 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 06', name: 'THE RAVAGER', sub: 'UNCHAINED INSTINCT', stage: true, bg: 'assets/ui/intro_bg.png', desc: 'Nothing in it holds back. It runs you down and does not stop until something breaks.', intel: 'Block the rush. After its frenzy it is exhausted: that is your moment.', abilities: ['Predatory Bite', 'Claw Rake', 'Frenzied Pursuit', 'Hunting Pounce'], style: 'Rushdown' } },
    { id: 'myceliarch', name: 'ROTMAW', stage: 6, minStage: 6, fee: 0, diff: 5, prize: [800, 240], creature: 'myceliarch', arena: 'labzero', available: true, text: 'SPORES, CONTROL',
      ratings: { str: 4, def: 3, spd: 2, diff: 5 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 07', name: 'ROTMAW', sub: 'THE FUNGAL OVERLORD', stage: true, bg: 'assets/ui/intro_bg.png', desc: 'It grows over whatever it kills. It holds the floor and makes you come to it.', intel: 'Jump the discharge. The overload leaves it spent for a long moment.', abilities: ['Maw Bite', 'Root Sweep', 'Spore Overload', 'Toxic Discharge'], style: 'Controller' } },
    { id: 'sovereign', name: 'THE SOVEREIGN', stage: 6, minStage: 6, fee: 0, diff: 5, prize: [1000, 300], creature: 'sovereign', arena: 'ascension', available: true, final: true, text: 'THE CHAMPION',
      ratings: { str: 5, def: 4, spd: 5, diff: 5 },
      intro: { round: 'CHAMPIONSHIP - FIGHT 08', name: 'THE SOVEREIGN', sub: 'THE PERFECT ORGANISM', stage: true, bg: 'assets/ui/intro_bg.png', desc: 'Voss\'s finished work. It watches how you fight, then takes it away from you.', intel: 'Change your habits. The Extinction Protocol can be punished after it ends.', abilities: ['Precision Strike', 'Double Execution', 'Extinction Protocol', 'Core Discharge'], style: 'Adaptive' } }]
};
BTK.LAB.future = [];      // every one of the eight positions is now a real fight
