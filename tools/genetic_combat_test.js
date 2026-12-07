// Deterministic Phase C checks. The old save shape has no new persistent fields.
global.window=global;global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js','data/lab.js','data/contracts.js','src/save.js','src/lab.js'].forEach(f=>require('../'+f));
const B=BTK,C=B.LAB.combat;let failures=0;const ok=(v,s)=>{console.log(v?'ok  ':'FAIL',s);if(!v)failures++};
const base=()=>{B.Save.reset();return B.Save.data};
const fight=(left,right)=>{const m=new B.Match(left,right,{timer:999});m.phase='fight';m.fighters.forEach(f=>f.state='idle');return m};
const box={x:0,y:0,w:20,h:20};
{
 const d=base();d.lab.adapt.metab=2;const hero=B.Lab.bred(B.creatures.stage2);const m=fight(hero,B.creatures.leechFirst),[a,b]=m.fighters;
 a.state='move';a.moveId='high';m.strike(a,b,a.moveDef,box,box);ok(!!b.toxin&&m.stats[0].toxinApplications===1,'metabolism level 2 applies toxin on a clean high');
 const hp=b.hp;m.strike(a,b,a.moveDef,box,box);ok(m.stats[0].toxinApplications===1,'toxin cannot stack');
 a.state='idle';for(let i=0;i<40;i++)m.step(B.emptyInput(),B.emptyInput());ok(m.stats[0].toxinDamage===3&&b.hp<=hp-3&&!b.toxin,'toxin deals three bounded ticks and expires');
}
{
 const d=base();d.lab.adapt.carapace=2;const defender=B.Lab.bred(B.creatures.stage2),m=fight(B.creatures.leechFirst,defender),[a,b]=m.fighters;
 a.state='move';a.moveId='attack';b.state='move';b.moveId='high';b.seq=b.moveDef.active[0];const hp=b.hp;m.strike(a,b,a.moveDef,box,box);
 ok(b.state==='move'&&b.braceUsed&&b.hp<hp&&m.stats[1].braces===1,'armor braces once during committed high, taking damage');
 ok(m.stats[0].hits.atk===1&&m.stats[0].dealt>0&&m.stats[1].taken===m.stats[0].dealt,'brace counts a landed hit and damage for progression telemetry');
 m.strike(a,b,a.moveDef,box,box);ok(b.state==='hit'&&m.stats[1].braces===1,'second hit interrupts; brace does not stack');
}
{
 const d=base();d.lab.adapt.reflex=2;const hero=B.Lab.bred(B.creatures.stage2),m=fight(hero,B.creatures.leechFirst),[a,b]=m.fighters;
 a.state='move';a.moveId='attack';a.moveHit=true;a.seq=a.moveDef.active[1]-1;a.bio=19;a.buffer=[{a:'high',t:6,f:1}];b.state='hit';b.combo=3;
 ok(a.cancelInto(a.moveDef)==='high'&&a.bio===5&&m.stats[0].precisionCancels===1,'agility widens cancel window and charges 14 bio once');
}
{
 const d=base();d.lab.adapt.reflex=2;const m=fight(B.Lab.bred(B.creatures.stage2),B.creatures.leechFirst),[a,b]=m.fighters;
 m.cfg.infiniteHp[1]=true;a.x=550;b.x=580;a.bio=14;const sequence={0:'atk',7:'low',18:'atk',31:'low',42:'atk',56:'low'};
 for(let t=0;t<110;t++){const input=B.emptyInput(),key=sequence[t];if(key){input[key]=true;input.pressed[key]=true;}m.step(input,B.emptyInput());}
 ok(m.cmb[0].hi===6&&m.stats[0].precisionCancels===1,'agility supports a real six-hit chain from 14 starting bio');
}
{
 const old=base();old.lab.adapt={metab:1,carapace:1,reflex:1};const hero=B.Lab.bred(B.creatures.stage2);
 ok(!Object.keys(hero.combatGenes).length&&old.stage===1,'older saves retain progress and receive no unearned combat effects');
 const was=C.enabled;C.enabled=false;old.lab.adapt={metab:3,carapace:3,reflex:3};ok(!Object.keys(B.Lab.bred(B.creatures.stage2).combatGenes).length,'genetic combat effects can be disabled');C.enabled=was;
 const polish= B.K.POLISH.enabled; B.K.POLISH.enabled=false; const muted=fight(B.Lab.bred(B.creatures.stage2),B.creatures.leechFirst),[a,b]=muted.fighters;a.state='move';a.moveId='high';muted.strike(a,b,a.moveDef,box,box);ok(!b.toxin,'legacy combat toggle suppresses genetic effects');B.K.POLISH.enabled=polish;
}
console.log(failures?failures+' FAILED':'ALL PASSED');if(failures)process.exitCode=1;
