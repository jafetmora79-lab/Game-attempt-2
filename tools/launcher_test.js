// Phase D launcher checks: gating, one launch per combo, aerial follow-up, reliable landing, kill switch.
global.window=global;global.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
['data/creatures.js','data/forms.js','data/roster.js','src/combat.js'].forEach(f=>require('../'+f));
const B=BTK,L=B.K.LAUNCH;let failures=0;const ok=(v,s)=>{console.log(v?'ok  ':'FAIL',s);if(!v)failures++};
const mk=(st)=>{const m=new B.Match(B.creatures['stage'+st],B.creatures.leechFirst,{timer:999});m.phase='fight';m.fighters.forEach(f=>f.state='idle');m.cfg.infiniteHp[1]=true;const [a,b]=m.fighters;a.x=550;b.x=585;a.facing=1;b.facing=-1;return m};
const box={x:0,y:0,w:20,h:20};
const hitHigh=(m)=>{const [a,b]=m.fighters;a.state='move';a.moveId='high';a.moveHit=false;m.strike(a,b,a.moveDef,box,box)};
const step=(m,i1)=>m.step(i1||B.emptyInput(),B.emptyInput());
{const m=mk(4),[a,b]=m.fighters;hitHigh(m);ok(b.launched&&b.vy<0&&b.y<b.ground&&m.stats[0].launches===1,'stage IV opening high launches');
 hitHigh(m);ok(m.stats[0].launches===1,'no relaunch while launched');}
{const m=mk(2);hitHigh(m);ok(!m.fighters[1].launched,'stage II cannot launch (gated by stage)');}
{const m=mk(4),[a,b]=m.fighters;b.state='hit';b.combo=1;hitHigh(m);ok(!b.launched,'mid-combo high does not launch');}
{const m=mk(4),[a,b]=m.fighters;a.state='move';a.moveId='attack';m.strike(a,b,a.moveDef,box,box);ok(!b.launched,'light attack does not launch');}
{const m=mk(4),[a,b]=m.fighters;hitHigh(m);let t=0,peak=b.y;while(b.state==='hit'&&t++<200){step(m);peak=Math.min(peak,b.y)}
 ok(b.state==='idle'&&!b.launched&&b.y===b.ground&&t<L.maxAir+10,'launched body lands and recovers in '+t+' ticks, apex '+Math.round(b.ground-peak)+'px');
 ok(b.invuln>0,'landing grants protection so a new combo cannot start instantly');}
{const m=mk(4),[a,b]=m.fighters;hitHigh(m);a.state='idle';a.moveId=null;a.st=a.stats.stamina;
 let hits0=m.cmb[0].hi,aerialHit=false,t=0;const seq={4:'jump',6:'atk'};
 for(;t<80&&b.state==='hit';t++){const i=B.emptyInput();const k=seq[t];if(k){i[k]=true;i.pressed[k]=true}step(m,i);if(m.stats[0].hits.aerial>0)aerialHit=true;
  if(!isFinite(a.x)||!isFinite(b.x)||b.x<B.K.LEFT-1||b.x>B.K.RIGHT+1)ok(false,'stays in arena')}
 console.log('     follow-up aerial hits:',m.stats[0].hits.aerial,'combo',m.cmb[0].hi);
 ok(aerialHit,'jump + attack aerial connects on the launched opponent');
 for(let i=0;i<120;i++)step(m);ok(b.state==='idle'&&a.state==='idle'&&!b.launched,'both fighters return to neutral after the follow-up');}
{L.enabled=false;const m=mk(4);hitHigh(m);ok(!m.fighters[1].launched,'kill switch disables launches');L.enabled=true;}
console.log(failures?failures+' FAILED':'ALL PASSED');if(failures)process.exitCode=1;
