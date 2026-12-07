// Focused deterministic checks for combat polish; no AI balance simulation.
global.window = global;
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js'].forEach(f => require('../' + f));
const B = BTK, K = B.K;
let failures = 0;
function check(value, label) { if (!value) { failures++; console.log('FAIL', label); } else console.log('ok  ', label); }
function match() { const m = new B.Match(B.creatures.stage2, B.creatures.leechFirst, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => f.state = 'idle'); return m; }
function setupCancel() { const m = match(), [a,d] = m.fighters; a.state='move'; a.moveId='attack'; a.seq=a.moveDef.active[1]; a.moveHit=true; a.bio=50; a.st=a.stats.stamina; d.state='hit'; d.combo=3; a.buffer=[{a:'high',t:6,f:1}]; return {m,a,d}; }
{
 const {a,d}=setupCancel(), before=a.bio;
 check(a.cancelInto(a.moveDef)==='high' && a.bio===before-K.POLISH.bioCancelCost && a.bioCancelUsed, 'valid confirmed bio cancel pays once');
 a.buffer=[{a:'high',t:6,f:1}]; check(a.cancelInto(a.moveDef)===null && a.bio===before-K.POLISH.bioCancelCost, 'second bio cancel in one combo rejected');
 d.state='idle'; a.bioCancelUsed=false; check(a.cancelInto(a.moveDef)==='high' && a.bio===before-K.POLISH.bioCancelCost, 'ordinary cancel costs no bio');
}
{ const {a}=setupCancel(); a.moveHit=false; const before=a.bio; a.runMove({state:'idle'}); check(a.bio===before && !a.bioCancelUsed, 'miss cannot trigger bio cancel'); }
{ const {a}=setupCancel(); a.seq=0; check(a.cancelInto(a.moveDef)===null, 'bio cancel outside active window rejected'); }
{ const {a}=setupCancel(); a.bio=19; check(a.cancelInto(a.moveDef)===null && a.bio===19, 'insufficient bio cannot cancel'); }
{
 const m=match(), [a,d]=m.fighters, mv=a.def.moves.attack, box={x:0,y:0,w:20,h:20};
 d.state='block'; d.guardWindow=4; d.guardRearm=18; d.st=20; a.state='move'; a.moveId='attack';
 const hp=d.hp; m.strike(a,d,mv,box,box);
 check(d.hp===hp && m.stats[1].perfectBlocks===1 && a.state==='hit', 'perfect block negates chip and staggers attacker');
 check(d.st>20 && d.st<=d.stats.stamina && d.guardWindow===0, 'perfect block refunds bounded stamina once');
 d.state='block'; d.guardWindow=0; a.state='move'; a.moveId='attack'; m.strike(a,d,mv,box,box);
 check(m.stats[1].perfectBlocks===1 && d.hp<hp, 'held guard uses ordinary block after window');
}
{
 const m=match(), [a,d]=m.fighters, empty=B.emptyInput(), press=B.emptyInput(); press.block=true; press.pressed.block=true;
 m.step(empty,press); check(d.guardWindow>0 && d.guardRearm>0, 'new block press opens the timed window');
 m.step(empty,{...empty,block:true}); check(d.guardWindow<K.POLISH.perfectBlockWindow, 'holding block does not refresh the window');
 m.step(empty,empty); const remaining=d.guardWindow; m.step(empty,press); check(d.guardWindow<remaining, 'rapid re-press cannot refresh the window');
}
{
 const m=match(), [a,d]=m.fighters, mv=a.def.moves.attack, box={x:0,y:0,w:20,h:20};
 a.state='move'; a.moveId='attack'; d.state='hit'; d.combo=3; const hp=d.hp;
 m.strike(a,d,mv,box,box); check(d.hp===hp, 'normal combo stops at three hits');
 a.bioCancelUsed=true; m.strike(a,d,mv,box,box); check(d.hp<hp && d.combo===4, 'paid chain can pass three hits');
 d.combo=5; d.invuln=0; m.strike(a,d,mv,box,box); check(d.combo===6 && d.invuln>0, 'sixth hit ends extended combo with protection');
}
if(failures) { console.log(failures+' FAILED'); process.exitCode=1; } else console.log('ALL PASSED');
