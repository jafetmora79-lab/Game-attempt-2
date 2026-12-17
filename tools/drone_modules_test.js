// Drone modules: purchase rules, stacking on MK tiers, save compatibility.
global.window=global;global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js','data/lab.js','data/contracts.js','data/expedition.js','src/save.js','src/lab.js'].forEach(f=>require('../'+f));
const B=BTK,L=B.Lab,X=B.EXPEDITION;let failures=0;const ok=(v,s)=>{console.log(v?'ok  ':'FAIL',s);if(!v)failures++};
const fresh=(m,s)=>{B.Save.reset();const d=B.Save.data;d.money=m;d.scrap=s;return d};
{const d=fresh(0,0);const s=L.droneStats();ok(s.cargo===10&&s.battery===100&&s.harvestSpeed===1&&s.pulseCooldown===360&&s.vision===X.vision.radius,'no modules: stats equal the MK I drone and base robot');
 ok(!L.buyMod('arm')&&L.modLevel('arm')===0,'cannot buy without money and scrap');ok(d.money===0,'a refused purchase spends nothing');}
{const d=fresh(2000,100);const m0=d.money,s0=d.scrap;ok(L.buyMod('arm')&&L.modLevel('arm')===1&&d.money===m0-120&&d.scrap===s0-6,'level 1 costs exactly its price once');
 ok(!L.buyMod('arm')&&L.nextMod('arm').why==='Needs the MK II drone.','level 2 needs the MK II drone');
 L.buyMod('rack');L.buyMod('cap');L.buyMod('coil');const s=L.droneStats();
 ok(s.harvestSpeed===1.25&&s.cargo===13&&s.battery===120&&s.pulseCooldown===288,'level 1 effects: harvest x1.25, cargo +3, battery +20, pulse recharge -20%');
 L.drone().tier=2;ok(['arm','rack','cap','coil'].every(i=>L.buyMod(i)),'level 2 unlocks with MK II');
 const t=X.drones[2],u=L.droneStats();ok(u.harvestSpeed===1.5&&u.cargo===t.cargo+6&&u.battery===t.battery+40&&u.pulseCooldown===234,'level 2 effects stack on the MK II tier');
 ok(!L.buyMod('arm')&&L.nextMod('arm').why==='Needs the MK III drone.','level 3 needs the MK III drone');
 L.drone().tier=3;d.money=9999;d.scrap=999;ok(X.modules.every(m=>L.buyMod(m.id)||L.modLevel(m.id)===3),'level 3 unlocks with MK III');while(X.modules.some(m=>L.buyMod(m.id)));
 const u3=L.droneStats(),t3=X.drones[3];ok(u3.harvestSpeed===1.75&&u3.cargo===t3.cargo+10&&u3.battery===t3.battery+60&&u3.pulseCooldown===180&&u3.vision===X.vision.radius+3&&u3.hull===t3.hull+50,'level 3 effects stack on the MK III tier (scanner +3 view, plating +50 hull)');
 ok(X.modules.every(m=>!L.buyMod(m.id)&&L.nextMod(m.id)===null),'cannot exceed level 3');}
{const d=fresh(500,50);d.drone={tier:2,saw:true};ok(L.droneStats().cargo===X.drones[2].cargo&&L.modLevel('arm')===0,'an older save with a drone but no modules works unchanged');}
ok(X.modules.length===7&&X.modules.every(m=>m.cost.length===3&&(m.add||m.mul).length===3),'seven modules (saw added v240), each with three levels');
console.log(failures?failures+' FAILED':'ALL PASSED');if(failures)process.exitCode=1;
