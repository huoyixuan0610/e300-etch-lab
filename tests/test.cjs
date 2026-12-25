// Run against the actual standalone HTML, not a copy of the model.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,file.startsWith('../') ? file : '../src/'+file),'utf8').replace(/\r\n/g,'\n').trim();
const html=read('../docs/etch.html');
for(const k of ['engine.js','machine.js','ui.js','style.css'])assert(html.includes(read(k)),k+' 需要重建');
const start=html.indexOf('// Offline teaching model.'),end=html.indexOf('// VC-ICP.',start);
assert(start>0&&end>start);
const {Station,defects}=vm.runInNewContext(html.slice(start,end)+'\n;({Station,defects})');
const drive=(r,k)=>assert(r.action(k),[k,r.lastBlock,r.t].join(' '));
function run(r,until,limit=420){
 for(let i=0;i<limit*20;i++){
    if(until(r))return;
    r.tick();
    assert(r.gauges.pen===null||r.pc*1000/133.322368<=10);
    assert(r.gauges.cm===null||r.pc*1000/133.322368<=1000);
    assert(!(r.pmGate&&r.llGate));if(r.lid)assert(!r.llGate);if(r.rf)assert(r.escV>750&&r.utilitiesOK&&r.warm>=900&&r.heP>9);
    if(r.rf)assert(r.high&&!r.gate&&r.gas&&r.occupied&&r.clampV>.95);
    if(r.gate)assert(!r.gas&&!r.rf&&!r.lid);
    if(r.lid)assert(r.ll>=101324);
    assert.equal(typeof r.status,'string');
    if(r.lit){
      assert(Math.abs(r.forward*r.gam**2-r.reflected)<1e-8);
      assert(Math.abs(r.bforward*r.bgam**2-r.breflected)<1e-8);
      assert(Math.abs(r.net+r.reflected-r.forward)<1e-8);
    }
    assert(Number.isFinite(r.pc)&&r.pc>=0&&Number.isFinite(r.ll)&&r.ll>=0)
 }
 assert.fail([r.t,r.status,r.mode,r.next,r.lastBlock,r.alarm].join(' '))
}
function cycle(r){drive(r,'auto');run(r,x=>x.justDone||!!x.activeAlarm)}
function isolate(r){
 assert(r.activeAlarm&&!r.gas&&!r.rf);assert(!r.repair('he'));assert(!r.action('safe'));
 drive(r,'ack');assert(r.alarm&&r.ack);
 if(!/^[EU]/.test(r.alarm)){assert(!r.action('safe'));assert(r.propose(r.fault))}
 drive(r,'safe');run(r,x=>x.maintenance);
 assert(!r.gate&&!r.lid&&r.wafer==='empty'&&!r.gas&&!r.rf);assert(!r.action('gas'))
}
function verify(r,k){
 assert(r.repair(k));assert(!r.action('exit'));drive(r,'check');run(r,x=>x.pass||!!x.activeAlarm)
}
function passed(r){
 assert(r.pass&&r.epd&&!r.auto&&r.next==='lid'&&!r.busy);
 assert(r.windows.length===3&&r.windows.every(x=>x.ok));assert.equal(r.wafer,'empty');
 for(let i=0;i<600;i++)r.tick();assert(r.pass&&!r.rf&&!r.auto)
}
function measure(r,ch){assert(r.test(ch),r.lastBlock);run(r,x=>!x.inTest);return r.reports[0]}
let r=new Station();
assert(!r.action('strike'));drive(r,'power');assert(!r.action('pm'));assert(!r.action('gate'));run(r,x=>x.ready);assert(!r.action('lid'));assert(!r.action('vac'));drive(r,'utils');run(r,x=>!x.busy);drive(r,'vac');run(r,x=>!x.busy);
while(r.next!=='lid'){drive(r,r.next);run(r,x=>!x.busy)}
assert(r.switchOK&&r.liftReady&&r.warm===900&&r.vacOK&&r.approved);
assert(r.high&&r.pc<.00045&&r.fore<8);drive(r,'pm');assert(!r.action('auto'));
const bg=measure(r,-1);assert(bg.rr>0&&bg.rr<.2);
for(let i=0;i<4;i++){const a=measure(r,i);assert(a.sp===[180,120,10,40][i]);assert(Math.abs(a.flow-a.sp)<.04&&!a.full);assert(a.points.every(x=>x.p<133.323));if(i===0)assert(a.points.at(-1).p>80)}
// Synthetic overrange event while isolated checks the full-scale cutoff
// independently of the default in-range 20 s test.
assert(r.test(0));run(r,x=>x.elapsed>53);r.pc=134;assert.equal(r.gauges.cm,null);
run(r,x=>!x.inTest);assert(r.reports[0].full&&r.reports[0].points.length<79&&r.pc<.06);
drive(r,'exit');drive(r,'vac');run(r,x=>!x.busy);
for(let i=0;i<36&&!r.justDone;i++){drive(r,r.next);run(r,x=>!x.busy)}
assert.equal(r.cycles,1);assert(r.justDone);drive(r,'down');assert(!r.action('auto'));run(r,x=>!x.on);cycle(r);assert.equal(r.cycles,2);
console.log('PASS 手动、例检、四路压升、停机重启、自动单片');
const codes={edge:'C310',supply:'F101',zero:'F101',wet:'P203',valve:'V102',leak:'P203',he:'H301',turbo:'T401',match:'R501',oes:'O601'};
for(const k of Object.keys(defects)){
 r=new Station();assert(r.arm(k));cycle(r);assert.equal(r.activeAlarm.slice(0,4),codes[k]);
 run(r,x=>!x.hold);
 if(k==='supply'||k==='zero'){
  const f=r.settled;assert(Math.abs(f.flow[0]-126)<.01);assert(Math.abs(f.ps-f.pc)<.1);
  assert(k==='supply'?Math.abs(f.v-40.64)<.1&&f.baseline-f.v>8:Math.abs(f.baseline-f.v)<2);
  assert(!('qLeak' in f)&&!('qWall' in f))
 }
 const freeze=JSON.stringify(r.frozen);for(let i=0;i<1000;i++)r.tick();assert.equal(JSON.stringify(r.frozen),freeze);
 assert(r.capture.alarm&&r.frozen.length);isolate(r);
 if(k==='supply'||k==='zero'){assert(!r.repair(k));const res=measure(r,0);assert(Math.abs(res.flow-(k==='supply'?126:180))<.05);assert(Math.abs(res.pv-126)<.05)}
 if(k==='leak'||k==='wet'){assert(!r.repair(k));const a=measure(r,-1);assert(a.rr>1&&a.rr<1.45);assert(k==='wet'?a.first-a.last>.5:Math.abs(a.first-a.last)<.05)}
 if(k==='valve'){verify(r,'he');assert(r.alarm.startsWith('V102'));isolate(r)}
 verify(r,k);passed(r);assert.equal(r.scored.score,k==='valve'?80:100);
 console.log('PASS',k,codes[k],r.windows.length+' 段验证',r.scored.score)
}
r=new Station();assert(r.arm('blind'));const hidden=r.fault;assert(r.blind&&!r.events[0].msg.includes(defects[hidden][0]));cycle(r);run(r,x=>!x.hold);isolate(r);if(r.alarm.startsWith('F101'))measure(r,0);if(r.alarm.startsWith('P203'))measure(r,-1);verify(r,hidden);passed(r);
for(const phase of ['power','vac','load','ll','gate','send','chuck','gas','strike','main','purge','back','vent','take','shut','alarm']){
 r=new Station();if(phase==='alarm')r.arm('valve');drive(r,'auto');run(r,x=>phase==='alarm'?!!x.activeAlarm:x.busy===phase&&x.elapsed>=1);
 drive(r,'stop');assert(!r.rf&&!r.on&&r.trip);drive(r,'reset');assert.equal(r.activeAlarm,'');assert.equal(r.status,'未上电');drive(r,'power');run(r,x=>x.ready);
 if(r.activeAlarm){isolate(r);verify(r,phase==='alarm'?'valve':'review');passed(r)}else{cycle(r);assert.equal(r.cycles,1)}
}
console.log('PASS 盲测与 16 个急停位置');
for(const k of Object.keys(defects)){
 r=new Station();cycle(r);assert(r.arm(k));cycle(r);assert.equal(r.activeAlarm.slice(0,4),codes[k]);
 run(r,x=>!x.hold);isolate(r);if(r.alarm.startsWith('F101'))measure(r,0);if(r.alarm.startsWith('P203'))measure(r,-1);
 verify(r,k==='he'?'oes':'he');assert(!r.pass);assert.equal(r.activeAlarm.slice(0,4),codes[k])
}
console.log('PASS 完成首片后再注入 10 类故障，逐一误修均再报警');
r=new Station();assert(!r.set({flows:[18,18,18,18]}));assert(!r.set({press:NaN}));assert(!r.set({main:2}));assert(!r.set({open:[false,false,false,false]}));
assert(!r.set({press:15/(1000/133.322368)}));assert(r.lastBlock.includes('280 L/s'));
assert(!r.set({source:450}));assert(!r.set({bias:151}));assert(!r.set({flows:[251,45,10,0]}));
let count=0;
for(const k of ['','zero'])for(const flows of [[100,40,10,0],[135,85,20,0],[167,133,10,0],[180,120,10,0],[210,140,40,10]])for(const press of [15,20,25,40].map(x=>x/(1000/133.322368))){
 r=new Station();if(!r.set({flows,press,noise:2,open:[true,true,true,flows[3]>0]}))continue;if(k)assert(r.arm(k));cycle(r);
 assert(k?r.alarm.startsWith('F101'):r.justDone,JSON.stringify([k,press,flows,r.status,r.alarm]));count++
}
assert.equal(count,34);
console.log('PASS 2× 噪声，'+count/2+' 种配方各测正常与流量回读偏差');
r=new Station();r.fastWarm=false;drive(r,'auto');run(r,x=>x.busy==='llinit',1200);assert(r.warm===900&&r.t>900);
console.log('PASS 关闭教学加速，真空规预热 900 秒');
for(const key of ['air','water','exhaust','nitrogen']){
 r=new Station();assert(r.utility(key,false));drive(r,'auto');run(r,x=>x.ready&&!x.busy);assert(!r.pump&&!r.auto);assert(r.utility(key,true));
 drive(r,'auto');run(r,x=>x.busy==='main');assert(r.utility(key,false));assert(r.activeAlarm.startsWith('U001')&&!r.high&&!r.gas&&!r.rf&&!r.pump);
 drive(r,'ack');assert(!r.action('safe'));assert(r.utility(key,true));drive(r,'safe');run(r,x=>x.maintenance);verify(r,'review');passed(r)
}
console.log('PASS 4 类公用工程开机禁止与运行异常恢复');
r=new Station();assert(!r.set({duty:20}));assert(!r.set({edge:34}));assert(r.set({duty:65,center:19,edge:23}));
assert(r.servicePM(1));assert(!r.select(1,0,7));assert(r.select(0,1,7));drive(r,'batch');assert(!r.select(2,1,6));run(r,x=>x.cycles===3,1400);
assert.equal(r.routeLog.map(x=>x.pm).join(','),'PM04,PM03,PM01');
assert.equal(r.routeLog.map(x=>x.lock).join(','),'LL-B,LL-A,LL-B');
assert.equal(r.slots[7],'done');assert.equal(r.slots.filter(x=>x==='done').length,3);
assert(!r.select(0,0,7));assert(r.nextLot());assert(r.slots.every(x=>x==='raw'));cycle(r);assert.equal(r.cycles,4);
console.log('PASS 300 mm 选槽、双锁轮换、隔离腔绕行、原槽回片、双区温控、65% 偏置占空比、换盒');
