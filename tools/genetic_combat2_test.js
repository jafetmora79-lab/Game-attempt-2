// Phase C (remaining adaptations): rise (VITALITY), stagger (STRENGTH), chain (ENDURANCE). Derived from adaptation levels; no save fields.
global.window=global;global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js','data/lab.js','data/contracts.js','src/save.js','src/lab.js'].forEach(f=>require('../'+f));
const B=BTK;let failures=0;const ok=(v,s)=>{console.log(v?'ok  ':'FAIL',s);if(!v)failures++};
const bred=(stage,adapt)=>{B.Save.reset();B.Save.data.lab.adapt=adapt;return B.Lab.bred(B.creatures['stage'+stage])};
const fight=(l,r)=>{const m=new B.Match(l,r,{timer:999});m.phase='fight';m.fighters.forEach(f=>f.state='idle');m.cfg.infiniteHp[0]=m.cfg.infiniteHp[1]=true;return m};
const box={x:0,y:0,w:20,h:20},hit=(m,id)=>{const [a,b]=m.fighters;a.state='move';a.moveId=id;a.moveHit=false;m.strike(a,b,a.moveDef,box,box)};
{const g=bred(2,{regen:2,muscle:2,tendril:2}).combatGenes;ok(g.rise&&g.stagger&&g.chain,'level 2 grants all three');
 const g1=bred(2,{regen:1,muscle:1,tendril:1}).combatGenes;ok(!g1.rise&&!g1.stagger&&!g1.chain,'level 1 grants none (stat bonus only)');}
{const lv=B.LAB.adapt;ok(['regen','muscle','tendril'].every(i=>{const a=lv.find(x=>x.id===i);return a.combatTip&&a.combatDetail}),'adaptation menu text explains each new property');}
{ // stagger: more hitstun on an opening high, none on lights, none on 3rd hit, base stats unchanged
 const base=fight(bred(4,{}),B.creatures.leechFirst);hit(base,'high');const s0=base.fighters[1].stun;
 const m=fight(bred(4,{muscle:2}),B.creatures.leechFirst);hit(m,'high');const b=m.fighters[1];
 ok(b.stun>s0||b.launched,'strength level 2 lengthens hitstun on opening high ('+s0+' -> '+b.stun+')');
 const m2=fight(bred(4,{muscle:2}),B.creatures.leechFirst);hit(m2,'attack');ok((m2.stats[0].staggers||0)===0,'no stagger on a light');
 const m3=fight(bred(4,{muscle:2}),B.creatures.leechFirst);m3.fighters[1].state='hit';m3.fighters[1].combo=3;hit(m3,'high');ok((m3.stats[0].staggers||0)===0,'no stagger deep in a combo');}
{ // chain: discounted stamina on a cancelled move, floor of 1, none without the gene
 const run=(adapt)=>{const m=fight(bred(2,adapt),B.creatures.leechFirst),[a,b]=m.fighters;a.state='move';a.moveId='attack';a.moveHit=true;a.seq=a.moveDef.active[1];b.state='hit';b.combo=1;
  a.buffer=[{a:'low',t:6,f:1}];a.st=a.stats.stamina;a.stRest=0;const before=a.st;const nx=a.cancelInto(a.moveDef);if(!nx)return null;a.chained=true;a.startMove(nx);return before-a.st};
 const full=run({}),disc=run({tendril:2});console.log('     cancel stamina cost',full,'->',disc);
 ok(full!==null&&disc!==null&&disc<full&&disc>=1*B.K.ST.cost*0.99,'endurance level 2 discounts a chained move but keeps a minimum');
 const m=fight(bred(2,{tendril:2}),B.creatures.leechFirst),a=m.fighters[0];a.st=a.stats.stamina;a.startMove('attack');ok(a.st===a.stats.stamina-a.cost(a.def.moves.attack.stamina),'a normal (unchained) move pays full price');}
{ // rise: extra protection only after launch/full combo, finite
 const m=fight(B.creatures.stage4,bred(2,{regen:2})),[a,b]=m.fighters;hit(m,'high');let t=0;while(b.state==='hit'&&t++<200)m.step(B.emptyInput(),B.emptyInput());
 const m0=fight(B.creatures.stage4,bred(2,{})),[a0,b0]=m0.fighters;hit(m0,'high');t=0;while(b0.state==='hit'&&t++<200)m0.step(B.emptyInput(),B.emptyInput());
 console.log('     wake protection',b0.invuln,'->',b.invuln);ok(b.invuln===b0.invuln+8&&b.invuln<=40,'vitality level 2 adds 8 protected ticks after a launch, not unlimited');}
{ // METABOLISM: bio from landed hits scales with level, is capped by the bio pool, and gives nothing on a bio-cancelled chain
 const gain=(adapt,cancelled)=>{const m=fight(bred(2,adapt),B.creatures.leechFirst),[a,b]=m.fighters;a.bio=0;a.bioCancelUsed=!!cancelled;const mv=a.def.moves.attack;hit(m,'attack');return a.bio};
 const g0=gain({}),g3=gain({metab:3});console.log('     bio per hit',g0,'->',g3);
 ok(g3>g0&&Math.abs(g3-g0*1.3)<0.01,'metabolism level 3 raises bio per landed hit by 30%');
 ok(gain({metab:3},true)===0,'no bio gain during an extended (bio-cancelled) combo');
 const m=fight(bred(2,{metab:3}),B.creatures.leechFirst),a=m.fighters[0];a.bio=a.stats.bio;hit(m,'attack');ok(a.bio<=a.stats.bio,'bio never exceeds the pool');
 ok(B.Lab.lootBonus===undefined,'loot bonus retired (drone modules will carry it)');}
{const P=B.K.POLISH.enabled;B.K.POLISH.enabled=false;const m=fight(bred(4,{muscle:2}),B.creatures.leechFirst);hit(m,'high');ok((m.stats[0].staggers||0)===0,'polish kill switch disables the new genes');B.K.POLISH.enabled=P;}
console.log(failures?failures+' FAILED':'ALL PASSED');if(failures)process.exitCode=1;
