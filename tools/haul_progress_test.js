// Step 3: expedition hauls advance matching adaptations.
global.window=global;global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js','data/lab.js','data/contracts.js','data/expedition.js','src/save.js','src/lab.js'].forEach(f=>require('../'+f));
const B=BTK,L=B.Lab,C=B.LAB;let failures=0;const ok=(v,s)=>{console.log(v?'ok  ':'FAIL',s);if(!v)failures++};
const fresh=(stage)=>{B.Save.reset();const d=B.Save.data;d.stage=stage;return d};
{const d=fresh(3);const out=L.commitHaul([{lab:'muscle',n:7},{lab:'bone',n:2},{lab:'scrap',n:30},{lab:'biomass',n:3}]);
 const by=Object.fromEntries(out.map(o=>[o.name,o.gain]));console.log('    ',JSON.stringify(by));
 ok(by.STRENGTH===2&&!by.ARMOR&&by.VITALITY===1&&!('SCRAP' in by),'1 point per 3 units of the matching material; scrap and small hauls give nothing');
 ok(L.lab().prog.muscle===2&&L.lab().prog.regen===1,'progress is stored in the existing prog counters');}
{fresh(3);const out=L.commitHaul([{lab:'muscle',n:90}]);ok(out[0].gain===C.haul.cap&&L.lab().prog.muscle===C.haul.cap,'one run grants at most '+C.haul.cap+' points per adaptation');}
{const d=fresh(3);L.lab().prog.muscle=C.adapt.find(a=>a.id==='muscle').goal-1;const out=L.commitHaul([{lab:'muscle',n:30}]);
 ok(out[0].gain===1&&out[0].ready&&L.lab().prog.muscle===C.adapt.find(a=>a.id==='muscle').goal,'progress stops at the goal and reports READY');
 ok(L.commitHaul([{lab:'muscle',n:30}]).length===0,'a completed adaptation gains nothing more');}
{fresh(2);const out=L.commitHaul([{lab:'rare',n:9}]);ok(out.length===0&&!(L.lab().prog.tendril>0),'adaptations locked by stage gain nothing (ENDURANCE needs stage III)');}
{fresh(3);ok(L.commitHaul([]).length===0&&L.commitHaul(null).length===0,'an empty haul is harmless');}
console.log(failures?failures+' FAILED':'ALL PASSED');if(failures)process.exitCode=1;
