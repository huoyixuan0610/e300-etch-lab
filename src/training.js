// Offline, isolated exercises. All targets, disturbances and release limits below are illustrative.
const driftKinds={normal:'正常对照',short:'实际少供',masked:'少供且回读正常',offset:'回读零点偏高',gain:'回读比例偏高'};
const requireStep=(ok,msg)=>{if(!ok)throw Error(msg)};
function untilLab(unit,end){
 for(let n=0;n<48000;n++){
   if(end())return;
   if(unit.trip)throw Error('批次已停止');
   unit.tick()
 }
 throw Error('本次模拟超时，请重新开批')
}
function signalModel(kind,pct,secs){
 requireStep(Object.hasOwn(driftKinds,kind)&&pct>=.5&&pct<=5&&[0,30,60,90].includes(secs),'请检查偏差幅度和形成时间');
 const fraction=t=>pct*.01*(secs?clamp(t/secs):1);
 return {
   actual(q,t){return kind==='short'||kind==='masked'?q*(1-fraction(t)):q},
   read(x,t){
     const f=fraction(t);
     return kind==='masked'?x/(1-f):kind==='offset'?x+180*f:kind==='gain'?x*(1+f):x
   }
 }
}
function replayDrift(kind,pct,secs,noise,seed){
 const s=new Station(seed);
 requireStep(s.set({noise}),s.lastBlock);
 s.profile=signalModel(kind,pct,secs);
 requireStep(s.action('auto'),s.lastBlock);
 untilLab(s,()=>s.justDone||!!s.activeAlarm);
 const rows=s.rows.filter(a=>a.t>=s.feedStart&&a.sp[0]>0);
 requireStep(rows.length>0,'没有进气数据');
 const delay=s.activeAlarm?rnd(s.t-s.feedStart,2):null;
 return {rows,delay,alarm:s.alarm.slice(0,4),start:s.feedStart}
}
class DriftCase{
 constructor(kind,pct=3,secs=0,noise=2,seed=61001){
  this.kind=kind;this.pct=pct;this.secs=secs;this.noise=noise;this.seed=seed;
  this.signal=signalModel(kind,pct,secs);
  this.run=replayDrift(kind,pct,secs,noise,seed);
  this.gauge=new Station(seed+711);
  this.readings=[];this.answer='';this.hint='';this.retest=null;
 }
 // Separate diagnostic fixture after the prescribed drift has fully developed.
 // Temperature difference is between reference and sample. Bias persists across repeats.
 take(temp=0,ref=0,after=false){
   requireStep(Number.isFinite(temp)&&Math.abs(temp)<=3&&Number.isFinite(ref)&&Math.abs(ref)<=1,'校核条件越界');
   const sensor=after?signalModel('normal',this.pct,0):this.signal;
   const z=()=>this.gauge.gaussian()*this.noise;
   const refSlope=100*(1+ref/100)*std/80*(1+.001*z());
   const rows=[0,90,180].map(q=>{
    const actual=sensor.actual(q,120),pv=sensor.read(actual,120)+.08*z();
    // Blank-subtracted slope, small additive and multiplicative uncertainty.
    const net=actual*std/80*(1+temp/298.15)*(1+.001*z())+.0015*z();
    return {q,pv,flow:100*net/refSlope,net}
   });
   return {temp,ref,rows}
 }
 measure(temp,ref){
   requireStep(!this.answer,'已提交，重开实验才可重新测量');
   const p=this.take(temp,ref);this.readings.push(p);this.hint='';return p
 }
 decide(choice){
   requireStep(!this.answer&&this.readings.length&&Object.hasOwn(driftKinds,choice),'请先测量再判断');
   this.answer=choice;return this.kind===choice
 }
 verify(){
   requireStep(this.answer&&!this.retest,'先完成初判');
   const p=this.take(0,0,true);
   const run=replayDrift('normal',this.pct,this.secs,this.noise,this.seed+1);
   const pass=!run.alarm&&p.rows.every(x=>Math.abs(x.pv-x.q)<.8&&Math.abs(x.flow-x.q)<2);
   this.retest={...p,pass,alarm:run.alarm};return pass
 }
}
// One pressure source and a load-dependent loss common to all four F-01 branches.
// Non-dimensional. The limit represents available flow, not an MFC specification.
class Header{
 constructor(kind){
  requireStep(['up','local','both'].includes(kind),'工单类型无效');
  this.supply=kind==='local'?100:70;
  this.loss=[0,kind==='up'?0:30,0,0];this.index=100;this.demand=0;
 }
 update(mods){
  this.demand=mods.reduce((sum,m)=>sum+(m.gas?m.target[0]:0),0);
  this.index=this.supply-1.25*(this.demand/180)**2
 }
 feed(i,q){return Math.min(q,this.feedAt(i,this.index))}
 probe(){
  const index=this.supply-1.25;
  return {index,values:this.loss.map((v,i)=>this.feedAt(i,index))}
 }
 feedAt(i,index){return Math.min(180,180*Math.sqrt(Math.max(0,index-64-this.loss[i])/12))}
 service(key){
   requireStep(['up','0','1','2','3'].includes(key),'请选择支路');
   if(key==='up')this.supply=100;else this.loss[+key]=0
 }
}
class HeaderCase{
 constructor(kind){
   this.kind=kind;this.f=new Fleet();this.f.header=new Header(kind);
   this.f.begin(0,'');this.stage='run';this.log=[];this.data=null;this.repairs=0;
   this.start()
 }
 note(text){this.log.push(text)}
 start(){
  const f=this.f;
  untilLab(f,()=>f.mods.every(m=>m.activeAlarm&&!m.hold||m.cycles>=1));
  f.dispatch=false;
  this.alerts=f.mods.filter(m=>m.activeAlarm);
  requireStep(this.alerts.length>0&&this.alerts.every(m=>/^F101/.test(m.alarm)),'请检查本次工单的报警状态');
  this.initial=f.mods.map(m=>({...m.match.gas,alarm:m.alarm.slice(0,4),at:m.capture?.t??0}));
  this.note('首报 '+this.alerts.map(m=>m.label+' '+m.alarm.slice(0,4)).join(' / '));
  this.stage='isolate'
 }
 isolate(){
   requireStep(this.stage==='isolate','先读取报警');
   const f=this.f;
   for(const m of this.alerts){
     requireStep(m.action('ack')&&m.propose('supply')&&m.action('safe'),m.lastBlock);
     m.manifoldLock=true
   }
   untilLab(f,()=>f.mods.every(m=>!m.busy&&!m.reserved&&m.wafer==='empty'&&!m.gas));
   requireStep(this.alerts.every(m=>m.maintenance),'隔离未完成');
   this.stage='probe';this.note('停派，所有在途片回槽。异常腔进入模拟检修。')
 }
 probe(){
   requireStep(this.stage==='probe','请先隔离或选择一项处理');
   const f=this.f,p=f.header.probe();
   this.data=p;
   const ok=p.index>90&&p.values.every(x=>Math.abs(x-180)<4);
   this.note('单路负载复核　母管 '+p.index.toFixed(2)+'　'+p.values.map(v=>v.toFixed(1)).join(' / ')+' sccm　'+(ok?'通过':'不通过'));
   this.stage=ok?'test':'service';return ok
 }
 repair(key){
   requireStep(this.stage==='service','先复核分支');
   this.f.header.service(key);this.repairs++;this.data=null;
   this.note('处理 '+(key==='up'?'共用调压支路':this.f.mods[+key].label+' 入口'));this.stage='probe'
 }
 validate(){
   requireStep(this.stage==='test','四路复核须全部达标');
   for(const m of this.alerts){
    m.manifoldLock=false;m.choice='header';m.attempts=this.repairs;m.next='check';
    requireStep(m.action('check'),m.lastBlock)
   }
   untilLab(this.f,()=>this.alerts.every(m=>m.fixed||m.activeAlarm));
   const good=this.alerts.every(m=>m.fixed&&m.pass&&m.epd&&m.windows.length===3&&m.windows.every(w=>w.ok));
   this.stage=good?'release':'blocked';this.note(good?'所有报警腔均通过验证片，待人工放行':'验证失败，禁止放行。');return good
 }
 release(){
   requireStep(this.stage==='release','未完成逐腔验证');
   const f=this.f;for(const m of this.alerts)requireStep(f.release(m),'放行条件不足');
   const before=f.mods.map(m=>m.cycles);f.dispatch=true;
   untilLab(f,()=>f.mods.every((m,i)=>m.cycles>before[i]||m.activeAlarm));
   requireStep(f.mods.every((m,i)=>m.cycles>before[i]),'复产后异常');
   this.stage='done';this.note('恢复派片，四个腔各新增至少一片正常回槽。')
 }
}

// Virtual qualification exercise. The sheet is generated from a synthetic wall recovery index.
// A successful equipment check alone cannot release an overdue chamber.
function qualitySheet(wall,epd){
 requireStep(Number.isFinite(wall)&&Number.isFinite(epd)&&epd>0,'缺少终点记录');
 const particles=Math.round(2+18*wall);
 const meanBase=100*(45.85/epd)*(1-.12*wall);
 const rates=[0,-1,1,-.5,.5].map(x=>meanBase*(1+x*(.01+.08*wall)));
 const mean=avg(rates,x=>x),nu=50*(Math.max(...rates)-Math.min(...rates))/mean;
 const ok=particles<=5&&mean>=95&&mean<=105&&nu<=3;
 return {particles,rates,mean,nu,ok}
}
class QualCase{
 constructor(leak=false){
   const f=this.f=new Fleet(),m=this.m=f.mods[1];
   m.pmLimit=36000;m.rfSeconds=m.pmLimit-30;
   this.log=[];this.stage='run';this.seal=leak;this.sheets=[];this.proofs=[];this.condition=0;this.wall=1;
   f.begin(0,'');untilLab(f,()=>m.awaitQual);
   this.dueAt=m.rfSeconds;
   this.stage='due';this.note('达到教学阈值 10 RF 小时，PM02 回片后停派。')
 }
 note(t){this.log.push('+'+Math.floor(this.f.t)+' s　'+t)}
 clean(){
  const m=this.m;
  requireStep(this.stage==='due'&&m.awaitQual&&m.retired&&!m.busy&&!m.reserved&&m.wafer==='empty','需到期且空腔');
  m.serviceReady();m.desTime=0;m.fault=this.seal?'leak':'';
  this.stage='leak';this.note('模拟维护完成，等待空腔压升复核。')
 }
 checkLeak(){
  const m=this.m;requireStep(this.stage==='leak','先完成维护或密封复查');
  requireStep(m.test(-1),m.lastBlock);untilLab(this.f,()=>!m.busy);
  const p=m.reports[0];requireStep(p&&p.ch===-1,'压升测试未完成');
  this.rr=p.rr;const ok=this.rr>=0&&this.rr<=.3;
  this.note('空腔压升 '+this.rr.toFixed(3)+' mTorr/min　'+(ok?'通过':'超限，需复查密封后重测'));
  this.stage=ok?'ready':'seal';if(ok)m.rfSeconds=0;
  return ok
 }
 reseal(){
  requireStep(this.stage==='seal','仅超限后可复查');
  this.m.fault='';this.stage='leak';this.note('模拟复查密封完成，上次读数作废。');this.rr=null
 }
 wafer(type){
   const f=this.f,m=this.m;
   requireStep(this.stage==='ready'&&['season','qual'].includes(type)&&this.rr!=null&&this.rr<=.3,'先通过空腔检查');
   if(f.raw<10)f.dispatch=false;
   if(f.raw===0){
     untilLab(f,()=>f.freeToChange);requireStep(f.change(),'需更换片盒')
   }
   if(!m.maintenance){m.fixed=false;m.pass=false;m.serviceReady()}
   const before=m.rfSeconds,wall=this.wall;
   m.choice=type;m.attempts=1;m.next='check';
   requireStep(m.action('check'),m.lastBlock);
   untilLab(f,()=>m.fixed||m.activeAlarm);
   if(!m.fixed||!m.pass||m.windows.length!==3||!m.windows.every(x=>x.ok)||!m.epd||m.wafer!=='empty'){
     this.stage='blocked';this.note('验证片信号未达标，保留隔离。请重新建批。');return false
   }
   const dose=m.rfSeconds-before,slot='L'+f.lot+' / W'+String(m.slot+1).padStart(2,'0');
   const proof={type,slot,dose,wall,epd:m.epdSeconds,windows:m.windows.length};
   this.proofs.push(proof);
   // Both wafer types expose surfaces; the monitor characterizes the entry condition.
   this.wall*=Math.exp(-dose/72);
   if(type==='season'){
     this.condition++;this.note(slot+'　陪片回槽，累计 '+this.condition+' 片，仍须重测控片。')
   }else{
     const q={...qualitySheet(wall,m.epdSeconds),...proof};
     this.sheets.push(q);this.note(slot+'　信号 3/3　颗粒 +'+q.particles+'　均速 '+q.mean.toFixed(2)+'　不均匀度 '+q.nu.toFixed(2)+'%　'+(q.ok?'合格':'拒绝放行'));
     if(q.ok&&this.condition>0)this.stage='release';
     else if(q.ok)this.note('质量达到示例值，但本练习还要求一次陪片和新的控片记录。')
   }
   if(this.stage!=='release'){m.fixed=m.pass=false;m.serviceReady()}
   return this.stage==='release'
 }
 release(){
   const f=this.f,m=this.m,q=this.sheets.at(-1);
   requireStep(this.stage==='release'&&q?.ok&&q.slot===this.proofs.at(-1)?.slot&&this.condition>0&&this.rr!=null&&this.rr<=.3,'须通过全部验收');
   const n=m.cycles;m.awaitQual=false;
   if(!f.release(m)){m.awaitQual=true;throw Error('未完成设备验证')}
   m.pmLimit=36000;f.dispatch=true;
   if(!f.raw){f.dispatch=false;untilLab(f,()=>f.freeToChange);f.change();f.dispatch=true}
   untilLab(f,()=>m.cycles>n||m.activeAlarm||(!f.raw&&f.freeToChange));
   if(m.cycles===n&&!m.activeAlarm&&f.freeToChange){f.change();untilLab(f,()=>m.cycles>n||m.activeAlarm)}
   requireStep(m.cycles>n,'未恢复出片');this.stage='done';this.note('人工放行，PM02 已新增一片正常回槽。')
 }
}
