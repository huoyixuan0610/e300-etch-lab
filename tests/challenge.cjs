// Read the same core as the standalone HTML. No label enters the decision function.
const fs=require('fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('path');
const text=fs.readFileSync(path.join(__dirname,'../docs/etch.html'),'utf8');
const {Station,interpretPair,componentNames,runPowerSweep,Fleet,compareStage}=vm.runInNewContext(text.slice(text.indexOf('// Offline teaching model.'),text.indexOf('// VC-ICP.'))+';({Station,interpretPair,componentNames,runPowerSweep,Fleet,compareStage})');
function advance(m,fn){
 for(let i=0;i<24000;i++){if(fn())return;m.tick()}
 throw Error([m.status,m.lastBlock,m.next,m.alarm])
}
function observe(m,x){
 assert(m.test(x===100?4:0,x),m.lastBlock);
 advance(m,()=>!m.busy);assert(!m.activeAlarm);
 const {sp,pv,flow,loss,inlet,full}=m.reports[0];return {sp,pv,flow,loss,inlet,full}
}
// A named exercise stays visible. A blind exercise may not reroll its preselected cause.
const named=new Station();assert(named.arm('zero')&&!named.blind);
assert(named.events.some(e=>e.msg.includes('F-01 回读偏低')));
const out=[];
const sweep=runPowerSweep();
console.log('Sweep',sweep);assert(sweep.every((r,i)=>r.seconds>30&&!r.alarm&&(!i||r.seconds<sweep[i-1].seconds)));
for(const [idx,mode] of ['supply','pair','all'].entries()){
 const f=new Fleet();assert(f.begin(1,mode));advance(f,()=>f.t>=372);
 const points=f.mods.map(m=>m.match.gas),report=compareStage(points);
 assert.equal(report.bad,[1,2,4][idx]);assert.equal(report.common,idx===2);
 assert.equal(f.mods.filter(m=>m.activeAlarm).length,report.bad);
 console.log('Matched',mode,report);
}
{
const f=new Fleet();f.begin(1,'all');const go=fn=>{for(let i=0;i<24000;i++){if(fn())return;f.tick()}throw Error(JSON.stringify(f.mods.map(m=>[m.status,m.busy,m.next,m.lastBlock,m.slot,m.reserved,m.waitFor])))};
go(()=>f.mods.every(m=>m.activeAlarm&&!m.hold));f.dispatch=false;
for(const m of f.mods){assert(m.action('ack')&&m.propose("supply")&&m.action("safe"))}
go(()=>f.mods.every(m=>m.maintenance));
for(const m of f.mods){assert(m.test(0))}go(()=>f.mods.every(m=>!m.busy));
for(const m of f.mods)assert(m.repair('supply')&&m.action('check'));
go(()=>f.mods.every(m=>m.fixed));
for(const m of f.mods)assert(f.release(m));
f.dispatch=true;go(()=>f.mods.every(m=>m.cycles>0));
console.log('PASS concurrent recovery', f.finished,f.t)
}
const normal=(sp)=>({sp,pv:sp,flow:sp,inlet:100,loss:3,full:false});
assert.equal(interpretPair(normal(90),normal(180)),'normal');
for(const bad of [null,{...normal(180),full:true},{...normal(180),flow:NaN},{...normal(180),pv:160},{...normal(180),inlet:70,loss:25}]){
 assert.equal(interpretPair(normal(90),bad),'review')
}
const x=new Station();assert(!x.set({source:1200,bias:150,main:36}));assert(x.set({source:1200,bias:150,main:45}));
const kinds=Object.keys(componentNames);
for(const volume of [60,80,100])for(const noise of [1,2])for(const kind of kinds)for(let i=0;i<3;i++){
 const seed=22001+out.length;const m=new Station(seed);assert(m.set({noise}));assert(m.beginInquiry(kind,volume));
 assert.equal(m.blind,true);assert.equal(m.fault,kind==='readout'?'zero':'supply');
 assert(m.events.some(e=>e.type==='SIM'&&e.msg==='未知故障工单已建立'));
 assert(!m.events.some(e=>/故障练习 · |F-01 (供气衰减|回读偏低)/.test(e.msg)));
 advance(m,()=>m.activeAlarm&&!m.hold);assert(m.alarm.startsWith('F101'));assert(m.action('ack'));
 const guess=m.settled.v<m.settled.baseline-3?'supply':'zero';
 assert(m.propose(guess)&&m.action('safe'));advance(m,()=>m.maintenance);
 assert(!m.repair('supply')&&!m.test(0,90)&&!m.repairPart('inlet'));
 observe(m,100);assert(m.events.some(e=>e.msg.includes('独立标准 估算 100 sccm')));
 assert(!m.events.some(e=>e.msg.includes('F-05')));assert(Math.abs(m.inquiry.volume-volume)<.15);
 const lo=observe(m,90);assert(!m.repairPart('filter'));const hi=observe(m,180);
 const diagnosis=interpretPair(lo,hi);assert.notEqual(diagnosis,'review');
 if(i===0){
   assert(m.repairPart(kinds[(kinds.indexOf(diagnosis)+1)%4]));assert(!m.action('check'));
   observe(m,180);assert(!m.inquiry.post&&!m.action('check')&&!m.choice)
 }
 assert(m.repairPart(diagnosis));assert(!m.action('check'));observe(m,180);
 assert(m.inquiry.post&&m.action('check'));advance(m,()=>m.pass||m.activeAlarm);
 assert(m.pass&&m.epd&&m.windows.length===3&&m.wafer==='empty'&&m.inquiry.complete);
 assert.equal(m.blind,false);assert.equal(m.scored.score,i===0?80:100);
 out.push([seed,noise,volume,m.inquiry.volume,lo.pv,lo.flow,hi.pv,hi.flow,hi.inlet,hi.loss,diagnosis,kind,Number(kind===diagnosis),m.attempts,m.scored.score,m.epdSeconds,m.windows.length,m.pass])
}
console.log('Synthetic blind',out.length,'matched',out.filter(v=>v[12]).length,'wrong attempt intercepted',out.filter(v=>v[13]===2).length);
assert.equal(out.length,72);assert(out.every(row=>row[12]));
