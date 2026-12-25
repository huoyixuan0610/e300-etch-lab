// Four separate process modules; one shared FOUP, two circulating load locks
// and one owner at a time per robot. No equipment connection.
phaseNames.queue='等待传送资源';
const routing={lid:'进片 · EFEM',gate:'进片 · TM',backgate:'出片 · TM',open:'出片 · EFEM',safe:'隔离 · 退片'};
const metrics={pc:'腔压',flow:'F-01',v:'APC',he:'背氦',ref:'反射',temp:'温差'};
function point(pm){
 const a=pm.read();
 return {t:a.t,lot:pm.lot,slot:pm.reserved?pm.slot+1:null,pc:a.pc,flow:a.flow[0],v:a.v,he:a.he,ref:a.ref,temp:a.zoneE-a.zoneC,base:a.baseline,
  set:a.sp[0],ps:a.ps,stage:pm.hold?'稳气观察':pm.stage,heFlow:a.heFlow}
}
function tailMean(a){
 const x={...a.at(-1)};for(const k of Object.keys(metrics))x[k]=avg(a,v=>v[k]);return x
}
class ProPM extends Station{
 constructor(team,i,config){
  super(4101+i*97);this.team=team;this.pm=i;this.lock=i%2;this.config=JSON.parse(JSON.stringify(config));this.slots=team.slots;this.routeLog=team.routes;
  this.retired=false;this.reserved=false;this.nextFault='';this.waitFor='';this.staged=false;this.fixed=false;
  this.buff={gas:[],main:[]};this.match={};this.captured={};this.history={};this.caseData=null;
 }
 get idle(){return false}
 get equal(){
  if(this.busy==='release'&&!this.team.owns(this))return this.high&&this.pc<.4&&this.tm<.2&&Math.abs(this.pc-this.tm)<.22;
  return super.equal
 }
 get wid(){return this.reserved||this.wafer!=='empty'?super.wid:this.label+' · 无在途片'}
 get place(){return this.reserved?super.place:this.maintenance?'检修隔离':'空腔'}
 get lockId(){return this.team.owns(this)?super.lockId:'LL —'}
 clusterTick(){
  super.clusterTick();this.tm=this.team.tmPressure;
 }
 start(k){
  if(this.team&&!this.launchGranted&&(k in routing)&&!this.team.readyFor(this,k)){
   this.waitFor=k;this.busy='queue';this.next=k;this.elapsed=0;this.io='排队 · '+routing[k];return true
  }
  this.waitFor='';
  if(k==='lid'){
   this.buff={gas:[],main:[]};this.quarantined=false;
   if(this.mode==='check')this.match={}
  }
  const ok=super.start(k);
  if(!ok&&this.team&&this.mode!=='alarm')this.fail('E015 · '+this.lastBlock);
  return ok
 }
 advance(){
  if(this.busy==='queue'){
   const k=this.waitFor;
   if(this.team.readyFor(this,k)){
    this.busy='';this.waitFor='';this.launchGranted=true;this.start(k);this.launchGranted=false
   }
   return
  }
  super.advance()
 }
 sample(){
  const s=this.busy;
  if(s==='gas'||this.hold||s==='main'){
   const k=s==='main'?'main':'gas',a=this.buff[k];
   a.push(point(this));if(a.length>5)a.shift();
   if(a.length===5&&(k==='main'?this.elapsed>=8:this.gas&&this.steady>=4)){
    this.match[k]=tailMean(a);
    if(this.hold)this.captured.gas=this.match.gas
   }
  }
  super.sample()
 }
 fail(msg){
  if(this.mode!=='alarm'){
   this.fixed=false;this.retired=true;this.caseData=point(this);
   this.captured=Object.fromEntries(Object.entries(this.match).filter(([k,x])=>this.reserved&&x.slot===this.slot+1&&x.lot===this.lot));
   this.match={...this.captured};
   this.team.note(this,msg+' · 停止派片');this.waitFor='';
  }
  super.fail(msg)
 }
 serviceReady(){
  super.serviceReady();this.team.free(this);this.team.note(this,'已隔离，可独立测量')
 }
 finish(to){
  const k=this.busy,mode=this.mode;
  super.finish(to);
  if(k==='take'){
   const keep=(kind,x)=>{if(x&&x.lot===this.lot&&x.slot===this.slot+1)this.team.samples.push([kind,x.t,this.label,x.slot,x.stage,x.pc,x.flow,x.v,x.base,x.he,x.ref,x.temp,this.lot,x.set,x.flow-x.set])};
   keep('稳气',this.match.gas);keep('主刻',this.match.main);keep('报警',this.caseData);
   if(mode==='check')this.windows.forEach((q,i)=>this.team.samples.push(['验证回片',this.t,this.label,this.slot+1,'窗口 '+(i+1)+(q.ok?' 合格':' 失败'),q.p,q.flow,q.v,'','','','',this.lot]));
  }
  if(k==='take')this.team.note(this,this.slots[this.slot]==='done'?'原槽出片':this.slots[this.slot]==='check'?'验证片回槽':'异常片回槽');
  if(k==='close'||k==='shut')this.team.unlock(this,'efem');
  if(k==='seal'||k==='isolate')this.team.unlock(this,'tm');
  if(k==='isolate')this.team.detach(this);
  if(k==='shut'){
   if((mode==='work'&&this.justDone||mode==='check'&&this.pass)&&this.match.main?.slot===this.slot+1&&this.match.main?.lot===this.lot)this.history={...this.match};
   this.team.free(this);
   if(mode==='work'&&this.justDone&&this.rfSeconds>=this.pmLimit&&!this.awaitQual){
     this.retired=true;this.awaitQual=true;this.team.note(this,'RF 累时到期 · 回槽后停派');
   }
   if(this.pass){this.fixed=true;this.retired=true;this.team.note(this,'验证合格 · 待人工放行')}
  }
 }
 ror(){
  const previous=this.reports[0];super.ror();const q=this.reports[0];
  if(q&&q!==previous){
    const label=q.ch<0?'空白 '+q.rr+' mTorr/min':branchLabel(q.ch)+' 反算 '+q.flow+' sccm';
    this.team.samples.push(['压升',q.t,this.label,'',label,'','','','','','','',this.lot]);
    this.team.note(this,'测量 '+label)
  }
 }
 propose(k){
   const ok=super.propose(k);
   if(ok)this.team.note(this,'初判 · '+defects[k][0]);
   return ok
 }
 repair(k){const ok=super.repair(k);if(ok)this.team.note(this,'检修 '+(defects[k]?.[1]||'联锁复核'));return ok}
 action(k){
  if(['ack','safe','check'].includes(k)){
   if(k==='safe'&&this.hold>0)return this.deny('请等流量观察窗口结束再退片，可先比较四腔数据');
   if(k==='check'&&this.manifoldLock)return this.deny('先复核公共供气与各支路');
   if(k==='check'&&this.team.raw<=this.team.waitingChecks)return this.deny('无剩余验证槽。请等在途片回槽后更换片盒');
   const ok=super.action(k);
   if(ok)this.team.note(this,{ack:'确认报警',safe:'执行隔离与退片',check:'启动验证片'}[k]);
   return ok;
  }
  return this.deny('并行中由调度器接管。请从四腔页操作，或重新开始进入单片练习。')
 }
}
class Fleet{
 constructor(cfg=defaults,fast=true){
  this.slots=Array(25).fill('raw');this.routes=[];this.log=[];this.samples=[];this.locks=[0,1].map(()=>({owner:null,p:atm,entry:null}));this.res={efem:null,tm:null};this.tmPressure=atm;
  this.n=0;this.lot=1;this.dispatch=true;this.trip=false;this.rot=0;
  this.mods=[0,1,2,3].map(i=>new ProPM(this,i,cfg));this.mods.forEach(m=>m.fastWarm=fast);
 }
 get t(){return this.n/20}
 get finished(){return this.mods.reduce((s,m)=>s+m.cycles,0)}
 get raw(){return this.slots.filter(s=>s==='raw').length}
 get waitingChecks(){return this.mods.filter(m=>m.mode==='check'&&!m.reserved).length}
 get freeToChange(){return !this.trip&&!this.raw&&this.mods.every(m=>!m.reserved&&!m.busy&&m.wafer==='empty'&&m.mode!=='check')}
 change(){
  if(!this.freeToChange)return false;
  this.slots.fill('raw');this.lot++;for(const m of this.mods){m.lot=this.lot;m.slot=0;m.match={}}
  this.note(null,'换入 LP01 · 新批 '+this.lot);return true
 }
 note(m,s){this.log.unshift({lot:this.lot,time:this.t,pm:m?.label||'整机',slot:m?.reserved?m.slot+1:'',msg:s});if(this.log.length>600)this.log.pop()}
 begin(target=1,key=''){
  if(this.mods.some(m=>m.on)||this.trip||!this.mods[target])return false;
  if(key==='pair'||key==='all'){
   const count=key==='pair'?2:4;
   for(let n=0;n<count;n++)if(!this.mods[(target+n)%4].arm('supply'))return false
  }else if(key&&!this.mods[target].arm(key))return false;
  for(const m of this.mods){if(!ProcessModule.prototype.action.call(m,'auto'))throw Error(m.lastBlock)}
  this.note(null,'四腔启动 · 共享片盒和传送机构');return true
 }
 owns(m){return this.locks[m.lock].owner===m}
 unlock(m,k){if(this.res[k]===m)this.res[k]=null}
 detach(m){
  if(this.owns(m)){
    const lock=this.locks[m.lock];lock.p=m.ll;lock.owner=null;lock.entry=null;
    m.llPump=false;m.ll=atm
  }
 }
 free(m){
  this.detach(m);this.unlock(m,'efem');this.unlock(m,'tm');
  if(m.reserved&&this.slots[m.slot]==='run')this.slots[m.slot]='hold';
  m.reserved=false;m.lid=m.gate=false
 }
 attach(m,entry){
  if(this.owns(m))return true;
  let i=this.locks.findIndex(o=>!o.owner&&(entry?o.p>=atm-1:o.p<.4));
  if(i<0){
   i=this.locks.findIndex(o=>!o.owner);
   if(i<0)return false;
   // Inbound ends under vacuum, outbound ends vented. Wait without taking
   // either robot or a lock when the peer will supply the requested pressure.
   // Recovery can use any free lock. Never rely on an alarmed PM.
   if(m.mode!=='safe'&&this.locks.some(o=>o.owner&&!o.owner.activeAlarm&&o.entry!==entry))return false
  }
  const o=this.locks[i];m.lock=i;m.ll=o.p;o.owner=m;o.entry=entry;
  m.llPump=!entry;return true
 }
 use(m,k){if(this.res[k]&&this.res[k]!==m)return false;this.res[k]=m;return true}
 readyFor(m,k){
  if(k==='lid'){
   if(!this.raw||m.mode==='work'&&(!this.dispatch||m.retired))return false;
   if(m.mode==='work'&&this.raw<=this.waitingChecks){this.detach(m);return false}
   if(!this.attach(m,true))return false;
   if(m.ll<atm-1){m.ll=Math.min(atm,m.ll+dt*(m.ll<12000?1900:12400));return false}
   if(!this.use(m,'efem'))return false;
   const s=this.slots.indexOf('raw');m.slot=s;m.reserved=true;this.slots[s]='run';
   this.note(m,m.lockId+' 进片 · '+(m.mode==='check'?'验证':'生产'));return true
  }
  if(k==='safe'){
   if(!m.reserved&&m.wafer==='empty')return true;
   if(!this.attach(m,false))return false;
   if(m.lid||m.wafer==='ll'&&m.ll>=atm-1)return this.use(m,'efem');
   return true
  }
  if(k==='open')return this.use(m,'efem');
  if(k==='backgate'&&!this.attach(m,false))return false;
  if(k==='backgate')m.llPump=true;
  if(!m.equal)return false;
  return this.use(m,'tm')
 }
 park(m){
   if(m.awaitQual||m.manifoldLock||m.mode!=='work'||m.reserved||m.trip||m.fault||m.fixed||m.nextFault||m.busy&&m.busy!=='queue')return false;
   if(m.busy==='queue'&&m.waitFor!=='lid')return false;
   this.free(m);m.busy=m.waitFor='';m.auto=false;m.next='lid';m.retired=!m.retired;this.note(m,m.retired?'手动隔离':'恢复派片');return true
 }
 release(m){
  if(m.awaitQual||m.manifoldLock||this.trip||!m.fixed||!m.pass||m.mode!=='work'||m.fault||m.busy||m.windows.length!==3||!m.windows.every(x=>x.ok)||!m.epd)return false;
  // Keep the pre-isolation reading after release clears the active alarm.
  const g=m.captured.gas;
  if(g)this.samples.push(['报警稳气',g.t,m.label,g.slot,g.stage,g.pc,g.flow,g.v,g.base,g.he,g.ref,g.temp,g.lot,g.set,g.flow-g.set]);
  m.retired=m.fixed=m.pass=false;m.captured={};m.alarm='';m.caseData=null;
  this.note(m,'人工放行 · 恢复派片');return true
 }
 queueFault(m,key){
  if((!Object.hasOwn(defects,key)&&key!=='blind')||this.trip||m.retired||m.nextFault||m.fault||m.mode!=='work')return false;
  if((key==='blind'||key==='zero'||key==='supply')&&(!m.config.open[0]||m.config.flows[0]<rig300.minF01))return false;
  m.nextFault=key;this.note(m,'下一片安排工单');return true
 }
 emergency(){
  if(this.trip)return;
  this.trip=true;this.dispatch=false;
  for(const m of this.mods){
   Station.prototype.action.call(m,'stop');
   if(m.reserved&&this.slots[m.slot]==='run')this.slots[m.slot]='hold';
   m.retired=true;m.fixed=false
  }
  this.note(null,'EMO · 四腔停止，在途片待核对')
 }
 tick(){
  if(this.trip)return;
  this.header?.update(this.mods);
  this.n++;
  if(this.mods.some(m=>m.pump))this.tmPressure=lag(this.tmPressure,.0012,3.2);
  for(let j=0;j<4;j++){
   const m=this.mods[(this.rot+j)%4];
   if(m.mode==='work'&&!m.busy&&!m.reserved&&!m.retired&&m.ready&&m.next==='lid'&&this.raw&&this.dispatch){
     if(m.nextFault){m.arm(m.nextFault);m.nextFault=''}
     ProcessModule.prototype.action.call(m,'auto')
   }
   if(m.busy==='queue'&&m.waitFor==='lid'&&(!this.raw||!this.dispatch)&&m.mode==='work'){
    this.detach(m);m.busy=m.waitFor='';m.auto=false;m.next='lid';
   }
   m.tick();
   if(this.owns(m))this.locks[m.lock].p=m.ll;
   if(this.res.tm===m)this.tmPressure=m.tm;
  }
  // Round-robin tie breaks apply to queued chambers only.
  if(this.n%110===0)this.rot=(this.rot+1)%4;
 }
}
