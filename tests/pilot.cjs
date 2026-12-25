// Exercise only the real engine; if available also require the freshly packed code.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname, f.startsWith('../') ? f : '../src/'+f),'utf8').replace(/\r\n/g,'\n').trim();
const src=['engine.js','fleet.js'].map(read).join('\n');
if(!process.argv.includes('--dev')){
 const html=read('../docs/etch.html');
 for(const k of ['engine.js','fleet.js','pro.js','sources.js'])assert(html.includes(read(k)),k);
}
const {Fleet,defects,defaults,V,mt,std,sEff,positionFor}=vm.runInNewContext(src+';({Fleet,defects,defaults,V,mt,std,sEff,positionFor})');
function run(t,done,secs=800){
 for(let i=0;i<secs*20;i++){
  if(done())return;t.tick();
  const a=t.mods;
  assert(new Set(a.filter(m=>m.reserved).map(m=>m.slot)).size===a.filter(m=>m.reserved).length);
  for(const m of a){
   assert(!(m.gate&&m.lid));if(m.rf)assert(m.occupied&&m.gas&&!m.gate&&m.escV>750&&m.heP>9);
   if(m.gate)assert(t.res.tm===m&&t.owns(m));
   if(m.lid)assert(t.res.efem===m&&t.owns(m));
   if(m.maintenance)assert(!m.reserved&&!m.rf&&!m.gate&&m.wafer==='empty');
   if(m.retired&&m.mode==='work')assert(!m.reserved);
   assert(Number.isFinite(m.pc)&&m.pc>=0);
  }
 }
 throw Error(JSON.stringify([t.t,t.raw,t.res.tm?.pm,t.res.efem?.pm,t.mods.map(m=>[m.status,m.wafer,m.alarm,m.mode,m.busy,m.next,m.lastBlock,m.slot,m.reserved])]))
}
const N=t=>t.slots.filter(x=>x==='done').length;
function isolated(t,m,guess){
 run(t,()=>m.activeAlarm&&!m.hold);assert(m.retired);assert(!t.release(m)&&!t.park(m)&&!m.action('safe'));
 assert(m.action('ack'));if(!/^[EU]/.test(m.alarm))assert(m.propose(guess));
 assert(m.action('safe'));run(t,()=>m.maintenance);
 assert(!m.action('check'));
 if(/^F101|^G103|^P203/.test(m.alarm)){
  assert(!m.repair(guess));assert(m.test(m.alarm[0]==='P'?-1:0));run(t,()=>!m.busy)
 }
}
const t=new Fleet();assert(t.begin());
let maxRF=0,maxActive=0;
run(t,()=>{maxRF=Math.max(maxRF,t.mods.filter(m=>m.rf).length);maxActive=Math.max(maxActive,t.mods.filter(m=>m.reserved).length);return t.freeToChange},3200);
assert.equal(t.finished,25);assert.equal(N(t),25);assert.equal(maxActive,4);assert(maxRF>=2);assert.equal(new Set(t.routes.map(s=>s.wafer)).size,25);
assert(t.mods.every(m=>m.cycles>0&&m.match.gas&&m.match.main));assert(t.change());assert.equal(t.raw,25);
console.log('PASS 25 unique returns, max active / RF',maxActive,maxRF);
for(const k of Object.keys(defects)){
 const t=new Fleet();assert(t.begin(1,k));const m=t.mods[1];isolated(t,m,k);
 if(['supply','zero'].includes(k)){
   const q=m.reports[0];
   console.log(k,m.captured.gas?.v,m.captured.gas?.flow,q.flow);
   assert(Math.abs(m.captured.gas.v-(k==='supply'?40.64:48.75))<.2);assert(Math.abs(q.flow-(k==='supply'?126:180))<.04);
   assert(m.captured.gas&&Math.abs(m.captured.gas.flow-126)<.1);
   const before=t.mods.map(v=>v.cycles);
   run(t,()=>t.mods.every((v,i)=>i===1?v.cycles===before[i]:v.cycles>before[i]),740);
 }
 if(k==='supply'){
   assert(m.repair('zero'));assert(m.action('check'));isolated(t,m,k);assert(m.alarm.startsWith('F101'));
 }
 assert(m.repair(k));assert(m.action('check'));run(t,()=>m.fixed||m.activeAlarm);assert(m.fixed&&!m.activeAlarm);
 assert(!t.park(m));assert(t.release(m));run(t,()=>m.reserved||!t.raw);assert(m.reserved);
 console.log('PASS',k,'remaining',t.raw,'production',N(t))
}
for(const at of [1,65,119,192,279,344]){
 const t=new Fleet();t.begin(1,'supply');run(t,()=>t.t>=at);t.emergency();const n=t.n;
 t.tick();assert(t.n===n&&t.mods.every(m=>m.trip&&!m.on&&!m.gas&&!m.rf&&!m.auto));
 assert(!t.slots.includes('run'))
}
const x=new Fleet();x.begin();run(x,()=>x.mods.some(m=>m.reserved));x.dispatch=false;run(x,()=>x.mods.every(m=>!m.reserved&&!m.busy));
assert(x.park(x.mods[0]));x.dispatch=true;run(x,()=>N(x)>1);assert(!x.mods[0].reserved);assert(x.park(x.mods[0]));
console.log('PASS emergency / drain / bypass');
const q=(310+5)*std+.008,s=q/defaults.press,open=positionFor(1000,s);
assert(Math.abs(sEff(open,1000)-s)<.001);
console.log('Q / S / valve / tau / ROR',q,s,100*open,V/s,180*std/V*mt)
// Reopen a held module after exhausting the current FOUP. A second defect
// is queued mid-cycle on a different chamber, without sharing its alarm.
const pair=new Fleet();assert(pair.begin(1,'zero'));const right=pair.mods[1],left=pair.mods[0];
run(pair,()=>left.reserved);assert(pair.queueFault(left,'supply'));assert(!pair.queueFault(left,'supply'));
isolated(pair,right,'zero');assert(right.repair('zero'));isolated(pair,left,'supply');assert(left.repair('supply'));
run(pair,()=>pair.freeToChange,6400);
assert.equal(pair.finished,23);assert(!right.action('check'));assert(pair.change());
pair.dispatch=false;
assert(right.action('check'));assert(left.action('check'));
run(pair,()=>right.fixed&&left.fixed,1800);
assert(pair.release(right)&&pair.release(left));assert.equal(pair.raw,23);
assert(pair.samples.filter(x=>x[0]==='压升').length===2);
assert(pair.samples.filter(x=>x[0]==='验证回片').length===6);
assert(pair.samples.filter(x=>x[0]==='验证回片'&&x[12]===2).length===6);
console.log('PASS two isolated modules, verifying on a fresh FOUP with feed stopped');
