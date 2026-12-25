// Offline teaching model. Pressure Pa, volume L, flow sccm, simulated time s.
// No instrument drivers. Configuration chosen for comparison experiments, not a factory recipe.
const atm=101325, dt=.05, mt=1000/133.322368, V=80, std=101325*.001/60*298.15/273.15;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),lag=(a,b,t)=>b+(a-b)*Math.exp(-dt/t);
const timing=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(x=>String(x).padStart(2,'0')).join(':');
const avg=(a,fn)=>a.reduce((s,x)=>s+fn(x),0)/Math.max(1,a.length);
const rnd=(x,d=2)=>Number(x.toFixed(d));
// 300 mm teaching configuration. No OEM control parameters.
const waferMM=300;
// 300 mm teaching envelope. Component specifications are comparison points,
// not a claim about the pumps or hardware used in the published experiment.
const gasNames=['SF₆','O₂','Ar','CHF₃'];
const rig300=Object.freeze({
  rpm:33700,pump:1000,conductance:700,shape:.36,foreSpeed:65,
  maxQ:1700,roughSlow:10,roughFast:30,limitS:280,
  cmMT:1000,purge:100,btTime:30,
  testFlow:[180,120,10,40],mfcMax:[250,200,100,100],
  minF01:50,he:5,bg:.008,noise:[1,.8,.25,.4],
  minP:15/mt,maxP:40/mt,band:.08,flowBand:[4,3,1.4,2]
});
const valveWindowLimit=(n,len=10)=>Math.max(2.5,3.5*2.5*n/Math.sqrt(len));
function demand(flow,press){return ((flow+rig300.he)*std+rig300.bg)/press}
const defects={
 supply:['F-01 供气衰减','恢复供气支路','GAS'],
 zero:['F-01 回读偏低','检修回读通道','MFC'],
 valve:['节流阀黏滞','清理并校正摆阀','APC'],
 leak:['恒定微漏','复核腔体密封','PC'],
 wet:['腔壁放气','干燥与抽空复核','DES'],
 he:['背氦泄漏','检查 ESC 与背氦','HE'],
 edge:['ESC 外圈冷却不足','恢复外圈冷却','TC'],
 turbo:['前级真空异常','检修前级泵组','TMP'],
 match:['RIE 匹配失调','检修匹配网络','RF'],
 oes:['终点光信号丢失','恢复光学通道','OES']
};
const utilities={air:'CDA 压缩空气',water:'冷却水',exhaust:'工艺排风',nitrogen:'N₂ 气源'};
const startup=['power','utils','vac','gauges','llinit','home','base','approve','lid'];
const defaults={flows:[180,120,10,0],open:[true,true,true,false],press:20/mt,source:800,bias:100,main:45,over:8,duty:100,center:25,edge:25,k:.5,noise:1};
const phaseNames={
 power:'控制上电',utils:'核验公用工程',vac:'启动泵组',gauges:'检查真空规',llinit:'初始化装载锁',home:'传片归零',base:'确认本底',approve:'确认配方',lid:'对接与开外门',load:'取片对准送入',close:'关闭外门',ll:'锁室抽气',
 gate:'开 LL 内阀',send:'真空传入 PM',isolate:'关闭 PM 阀',chuck:'落片与夹持',gas:'进气稳压',strike:'启动射频',
 bt:'表面预处理',main:'主刻蚀',over:'过刻',purge:'停气吹扫',release:'ESC 解吸',backgate:'打开 PM 阀',back:'真空回传 LL',
 seal:'关闭 LL 内阀',vent:'锁室回压',open:'开 LL 外门',take:'放回原槽',shut:'外门关闭',
 ack:'确认报警',safe:'安全退片',service:'进入维修',check:'启动验证',reset:'急停复位',down:'停机',test:'压升测量'
};
const recipeKeys=['gas','strike','bt','main','over','purge'];
const sequence=[...startup,'load','close','ll','gate','send','isolate','chuck','gas','strike','bt','main','over','purge','release','backgate','back','seal','vent','open','take','shut'];
const motion={lid:['lid',4],close:['lid',4],open:['lid',4],shut:['lid',4],load:['load',14],take:['load',9],gate:['gate',3],isolate:['gate',3],backgate:['gate',3],seal:['gate',3],send:['move',14],back:['move',14]};
const instructions={
 utils:'确认气源、冷却、排风和氮气均正常。',gauges:'等待 CM 稳定，核实高真空规许可。',llinit:'检查外门、隔离阀和锁室压力。',home:'确认托架在原点，升降机构已复位。',base:'用 Penning 读数检查工艺腔本底。',approve:'在配方页核对流量、功率和压力，再确认放行。',
 power:'首次使用可按蓝色「自动单片」。手动操作从上电开始。',vac:'建立前级真空，等待分子泵升速和工艺腔就绪。',lid:'装载锁已回常压，可以上片。',load:'EFEM 从 FOUP 取出 300 mm 晶圆，经对准器送入装载锁。',close:'关闭 LL 大气侧外门，确认晶圆在位。',ll:'先慢抽后快抽，等待锁室与工艺腔满足传片条件。',gate:'LL 与真空传送腔压力匹配后开内阀。',send:'TM 机械臂取片，关内阀后转向目标工艺腔。',isolate:'传片完成，隔离两腔。',chuck:'顶针下降，模拟夹片并检查背氦密封。',gas:'四路气体按配方供给，APC 调节压力。',strike:'检查稳态条件后启动配方，自动执行至吹扫结束。',release:'确认射频关闭、背氦释放，再释放静电吸附并顶片。',backgate:'确认压力和顶针位置，准备回片。',back:'通过 TM 机械臂从工艺腔返回装载锁。',seal:'关阀后才能单独给装载锁回压。',vent:'分段回压至常压。',open:'装载锁已到常压。',take:'EFEM 送回同一 FOUP 槽位。',shut:'关闭外门，核对槽位。'};
const stateLabels={PRD:'生产',SBY:'待机',ENG:'工程验证',SDT:'计划维护',UDT:'故障停机',NST:'非计划生产时间'};
const sEff=(v,speed)=>{const a=rig300.conductance*v*v/(rig300.shape+v*v);return a*speed/(a+speed||1)};
function positionFor(speed,need){
 let a=0,b=1;
 for(let i=0;i<18;i++){const c=(a+b)/2;if(sEff(c,speed)<need)a=c;else b=c}
 return (a+b)/2;
}
// A dimensionless head margin is consumed by the filter. Under the chosen
// coefficients both low supply and high resistance cap delivery at ~126.
// These indices are training assumptions, not gauge units or OEM limits.
function supplyHead(condition){
 const inlet=condition==='inlet'?70:100;
 const resistance=condition==='filter'?65.2:4;
 const margin=Math.max(0,inlet-68.04);
 return {inlet,resistance,capacity:180*Math.sqrt(margin/resistance)}
}
// The calibration reference is separate from the four process-gas channels.
const branchLabel=ch=>ch===4?'独立标准':ch<0?'空腔检漏':'F-0'+(ch+1);
const componentNames={inlet:'恢复入口供给',filter:'处理过滤支路',gain:'校核 MFC 供给',readout:'校核回读通道'};
// This classifier receives only observations, not a process object or its fault tag.
function interpretPair(low,high){
 const ok=(q,sp)=>q&&q.sp===sp&&[q.flow,q.pv,q.inlet,q.loss].every(Number.isFinite)&&!q.full;
 if(!ok(low,90)||!ok(high,180))return 'review';
 const near=(x,y)=>Math.abs(x-y)<4;
 const normalHead=high.inlet>90&&high.loss<8;
 if(near(low.flow,90)&&near(high.flow,180)&&normalHead){
   if(near(low.pv,63)&&near(high.pv,126))return 'readout';
   if(near(low.pv,90)&&near(high.pv,180))return 'normal';
 }
 if(!near(high.flow,126)||!near(high.pv,high.flow)||!near(low.pv,low.flow))return 'review';
 if(near(low.flow,63)&&normalHead)return 'gain';
 if(near(low.flow,90)){
   if(high.inlet<80&&high.loss<8)return 'inlet';
   if(high.inlet>90&&high.loss>12)return 'filter';
 }
 return 'review'
}
function compareStage(points){
 const live=points.filter(Boolean),bad=live.filter(x=>Math.abs(x.flow-x.set)>rig300.flowBand[0]);
 const low=bad.filter(x=>x.flow<x.set).length;
 return {n:live.length,bad:bad.length,common:live.length===4&&(low===4||bad.length-low===4)}
}
function runPowerSweep(powers=[600,800,1000]){
 return powers.map(source=>{
   const s=new Station(8101);
   if(!s.set({source})||!s.action('auto'))throw Error(s.lastBlock);
   let net=0,n=0;
   for(let j=0;j<18000&&!s.epd&&!s.activeAlarm;j++){
     s.tick();if(s.busy==='main'){net+=s.net;n++}
   }
   return {source,net:n?net/n:0,seconds:s.epdSeconds,alarm:s.alarm}
 })
}

class ProcessModule{
 constructor(seed=4101){
   this.config={...defaults,flows:[...defaults.flows],open:[...defaults.open]};this.seed=seed>>>0;this.rfSeconds=0;this.profile=null;
   this.util=Object.fromEntries(Object.keys(utilities).map(k=>[k,true]));
   this.started=0;this.warm=0;this.fastWarm=true;this.penPermit=true;this.bypass=false;this.hv=false;this.backing=false;this.backLoad=0;
   this.liftReady=false;this.approved=false;this.vacOK=false;this.desTime=0;this.qWall=0;this.qLeak=0;this.heLoss=0;
   this.b1=38;this.b2=64;this.net=0;this.bnet=0;this.gam=0;this.bgam=0;this.film=100;this.rate=0;
   this.inquiry=null;this.epdSeconds=null;this.severity='';this.hold=0;this.settled=null;this.hyp='';this.evidence=0;this.runId=0;this.startTime=0;this.n=0;this.t=0;this.on=false;this.trip=false;this.auto=false;this.busy='';this.next='power';this.elapsed=0;
   this.wafer='empty';this.lid=false;this.gate=false;this.llPump=false;this.pc=atm;this.ll=atm;this.fore=atm;this.pump=false;this.turbo=false;this.rpm=0;this.high=false;
   this.v=1;this.cmd=1;this.baseV=0;this.iv=0;this.ev=1;
   this.pins=0;this.clampV=0;this.heP=0;this.heFlow=0;this.heOn=false;
   this.feeds=Array(4).fill(0);this.target=[...this.feeds];this.pv=[...this.feeds];this.valves=this.feeds.map(()=>false);this.n2=0;this.expected=0;this.gas=false;this.steady=0;
   this.rf=false;this.lit=false;this.forward=0;this.reflected=0;this.bforward=0;this.breflected=0;this.c1=36;this.c2=65;this.vbias=0;this.oes=0;this.epd=false;this.dose=0;
   this.fault='';this.blind=false;this.alarm='';this.ack=false;this.capture=null;this.frozen=[];this.mode='work';this.attempts=0;this.choice='';this.inTest=null;this.reports=[];this.scored=null;
   this.lastBlock='';this.archive=null;this.runStart=0;this.events=[];this.rows=[];this.windows=[];this.block=[];this.cycles=0;this.pass=false;this.justDone=false;this.stats=Object.fromEntries(Object.keys(stateLabels).map(k=>[k,0]));
   this.zeroWatch();this.io='控制电源关闭';this.record('离线仿真就绪，未连接真实设备');
 }
 get utilitiesOK(){return Object.values(this.util).every(Boolean)}
 get switchOK(){return this.ready&&this.pc<60000&&this.utilitiesOK}
 get gauges(){
   const pir=x=>this.ready&&x>=.1?x:null;
   return {ll:pir(this.ll),fore:pir(this.fore),cm:this.ready&&this.pc*mt<=rig300.cmMT?this.pc:null,
    pen:this.ready&&this.penPermit&&this.pc*mt<=10?this.pc:null}
 }
 get armTravel(){
   if(!['send','back'].includes(this.busy))return 0;
   return clamp(Math.min(this.elapsed,8-this.elapsed)/3.2)
 }
 get pinsLift(){
   const handover=clamp((this.elapsed-3.2)/1.6);
   return this.busy==='send'?handover:this.busy==='back'?1-handover:this.pins
 }
 get stage(){return this.busy||this.next}
 utility(k,val){
   if(!Object.hasOwn(this.util,k)||this.trip)return this.deny('先复位或选择有效公用工程');
   this.util[k]=!!val;this.record(utilities[k]+(val?'恢复':'失效'),val?'SYS':'WARN');
   if(!val&&this.on&&this.pump){
     this.fail('U001 · 公用工程丢失，停泵隔离');this.auto=false;this.high=this.hv=this.backing=this.pump=this.turbo=this.llPump=false;
     this.cutGas();this.cmd=this.v=0;this.hold=0;this.inTest=null;this.severity='SHUTDOWN';
   }
   return true
 }
 propose(k){
   if(!this.activeAlarm||!this.ack||!Object.hasOwn(defects,k))return this.deny('确认报警后提交假设');
   if(this.inquiry&&!this.inquiry.firstGuess){this.inquiry.firstGuess=k;this.inquiry.initialMiss=k!==this.fault}this.hyp=k;this.record('初判 · '+defects[k][0],'FDC');return true
 }
 get ready(){return this.on&&!this.trip&&!this.boot}
 get boot(){return this.busy==='power'?Math.max(.1,6-this.elapsed):0}
 get maintenance(){return this.mode==='service'}
 get activeAlarm(){return this.ready&&this.mode==='alarm'?this.alarm:''}
 get task(){const m=motion[this.busy];return m?{key:m[0],elapsed:this.elapsed,total:m[1]}:null}
 get occupied(){return this.wafer==='pc'}
 get clampDrive(){
   if(!this.ready)return 0;
   return this.clampV
 }
 get equal(){return this.high&&this.tm<.2&&this.pc<.4&&this.ll<.4&&Math.abs(this.pc-this.tm)<.22&&Math.abs(this.ll-this.tm)<.22}
 get stableTime(){return this.team?5:3}
 get total(){return this.config.flows.reduce((a,b,i)=>a+(this.config.open[i]?b:0),0)}
 get state(){return this.trip||['alarm','safe'].includes(this.mode)||this.maintenance&&this.alarm?'UDT':!this.on?'NST':this.maintenance?'SDT':this.mode==='check'?'ENG':this.wafer!=='empty'||this.busy==='take'?'PRD':'SBY'}
 get status(){
   if(this.trip)return '急停锁定';if(!this.on)return '未上电';if(this.boot)return '上电自检';
   if(this.mode==='alarm'&&!this.utilitiesOK)return '公用工程异常';
   if(this.mode==='alarm'&&this.ack&&!this.hyp&&!/^[EU]/.test(this.alarm))return '等待初判';
   if(this.mode==='alarm')return this.ack?'报警已确认':'报警停机';
   if(this.busy)return this.io;
   if(this.maintenance)return '维修隔离';
   if(this.pass)return '验证通过';
   if(this.justDone)return '本片完成';
   return this.gas?'稳压待机':this.high?'真空待机':'控制就绪';
 }
 get hint(){
   if(this.trip)return '执行复位后重新上电，片位和未排除的故障保留。';
   if(this.busy)return this.io;
   if(this.mode==='alarm'&&!this.utilitiesOK)return '在开机页恢复失效的公用工程。';
   if(this.mode==='alarm'&&this.ack&&!this.hyp&&!/^[EU]/.test(this.alarm))return '核对冻结趋势，在故障页提交假设，再隔离退片。';
   if(this.mode==='alarm')return this.ack?'保持故障记录，自动完成隔离、退片和维修准备。':'先确认报警，再查看快照、曲线和各部件反馈。';
   if(this.maintenance&&this.inquiry&&!this.inquiry.complete)return this.inquiry.post?'高档复测通过，运行验证片':this.choice?'在维修页点击修后复测':'在维修页完成校核、两档测量与检修';
   if(this.maintenance)return this.choice?'已完成一项检修。用验证片重新运行完整流程。':'检查记录或测量压升，在维修页选择一项处理。';
   if(this.pass)return '验证片已取出，三段均达标。等待人工开始下一片。';
   if(this.justDone)return '晶圆已取出。可开始下一片或停机。';
   return instructions[this.next]||'等待指令';
 }
 record(msg,type='SYS'){this.events.unshift({t:rnd(this.t,2),msg,type});if(this.events.length>600)this.events.pop()}
 deny(s){this.lastBlock=s;this.record(s,'INT');return false}
 gaussian(){const u=()=>((this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0)+1)/4294967297;return Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}
 zeroWatch(){this.sum=[0,0,0,0,0,0];this.cb=0;this.signal=null;this.cf=0;this.cv=0;this.steady=0;this.trouble={};this.baselineCount=0;this.count=0}
 held(tag,flag,seconds){this.trouble[tag]=flag?(this.trouble[tag]||0)+1:0;return this.trouble[tag]>=Math.round(seconds/dt)}
 set(c){
   if(this.busy||this.gas||this.rf||this.mode!=='work'||this.trip)return this.deny('请在工艺启动前、动作停止时写入参数');
   const a={...this.config,...c};
   if(!Array.isArray(a.flows)||a.flows.length!==4||!a.flows.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=rig300.mfcMax[i])||
     !Array.isArray(a.open)||a.open.length!==4||!a.open.every(x=>typeof x==='boolean')||
     ![a.press,a.source,a.bias,a.main,a.over].every(Number.isFinite)||a.press<rig300.minP||a.press>rig300.maxP||
     a.source<500||a.source>1200||a.bias<50||a.bias>150||a.main<36||a.main>70||a.over<3||a.over>25||![.3,.5].includes(a.k)||![1,2].includes(a.noise))
     return this.deny('核对设定。压力 15–40 mTorr，源 500–1200 W，偏置 50–150 W，主刻 36–70 s，过刻 3–25 s。');
   // Reserve three full ten-sample windows even at the upper power settings.
   const upperRate=(a.source/defaults.source)**.45*(a.bias*a.duty/(defaults.bias*100))**.35*1.03*1.04*1.01;
   if(a.main/upperRate<30)return this.deny('功率较高，主刻段可能不足三个 10 s 验收窗口。主刻参考请至少设 '+Math.ceil(30*upperRate)+' s');
   const total=a.flows.reduce((s,x,i)=>s+(a.open[i]?x:0),0);
   if(![a.duty,a.center,a.edge].every(Number.isFinite)||a.duty<50||a.duty>100||Math.min(a.center,a.edge)<10||Math.max(a.center,a.edge)>35||Math.abs(a.edge-a.center)>8)return this.deny('偏置占空比须为 50–100%，温区设定 10–35 °C，温差不大于 8 °C');
   if(total<150||total>400)return this.deny('已启用的工艺气总量限 150–400 sccm');
   if(demand(total,a.press)>rig300.limitS)return this.deny('本设定需要 '+rnd(demand(total,a.press),1)+' L/s，超过 280 L/s 稳压余量限制。教学配方可降低流量或提高目标压力。');
   if(this.wafer!=='empty'||this.lid)return this.deny('请先完成本片');
   if(this.fault)return this.deny('已有故障工单，完成验收后再改配方');
   if(this.ready&&this.next==='lid')this.next='approve';this.approved=false;this.config={...a,flows:a.flows.slice(),open:a.open.slice()};this.pass=false;
   this.record('配方已写入 · '+total+' sccm / '+rnd(a.press*mt,1)+' mTorr / '+a.source+' W','SET');return true
 }
 arm(k,hidden=false){
   if(this.mode!=='work'||this.trip||this.fault||this.inTest)return this.deny('请先完成当前工单');
   // A component inquiry has already selected its fault. Only the generic blind order draws one here.
   const randomOrder=k==='blind',blind=randomOrder||hidden;
   if(randomOrder)k=Object.keys(defects)[Math.floor(Math.random()*Object.keys(defects).length)];
   if(!Object.hasOwn(defects,k))return this.deny('未知故障');
   if((this.busy||this.wafer!=='empty'||!startup.includes(this.next)))return this.deny('请在下一片上片前建立此工单');
   if((randomOrder||['supply','zero'].includes(k))&&(!this.config.open[0]||this.config.flows[0]<rig300.minF01))return this.deny('本练习需要 F-01 已启用且 ≥ 50 sccm');
   if((this.wafer!=='empty'||this.busy)&&(this.epd&&this.wafer!=='empty'||['purge','release','backgate','back','seal','vent','open','take','shut'].includes(this.busy||this.next)||this.busy==='main'&&this.elapsed>this.config.main-10))return this.deny('本片剩余观测时间不足，请下片再试');
   if(this.justDone||this.pass)this.runStart=this.t;
   this.inquiry=null;this.fault=k;this.blind=blind;this.attempts=0;this.choice='';this.scored=null;this.pass=false;this.justDone=false;this.reports=[];
   this.desTime=0;this.hyp='';this.settled=null;this.windows=[];this.signal=null;
   if(this.pump&&['leak','wet','turbo'].includes(k))this.next='vac';
   this.record(blind?'未知故障工单已建立':'故障练习 · '+defects[k][0],'SIM');return true
 }
 cutRF(){this.rf=false;this.lit=false;this.net=this.bnet=this.rate=this.gam=this.bgam=this.forward=this.reflected=this.bforward=this.breflected=this.vbias=0}
 cutGas(){this.cutRF();this.oes=0;this.gas=false;this.target.fill(0);this.valves.fill(false);this.n2=0;this.cmd=1;this.iv=0;this.heOn=false}
 fail(message){
   if(this.mode==='alarm')return;
   this.inTest=null;this.justDone=this.pass=false;
   this.capture=this.read();this.capture.alarm=message;
   this.frozen=this.rows.slice(-30).concat(this.capture);
   if(this.inquiry&&(this.inquiry.complete||!this.fault||!/^F101|^G103/.test(message)))this.inquiry=null;
   this.hyp='';this.evidence=0;this.settled=null;this.severity=/^F101|^G103/.test(message)?'HOLD':/^U001|^T401/.test(message)?'SHUTDOWN':'ABORT';
   this.alarm=message;this.ack=false;this.runStart=this.t;this.mode='alarm';this.auto=false;this.busy='';this.next='ack';this.cutRF();this.oes=0;
   if(this.severity==='HOLD'&&this.gas){this.hold=48;this.record(message+' · 射频断开，限时保留模拟流量','HOLD')}
   else{this.hold=0;this.cutGas();if(this.severity==='SHUTDOWN'){this.hv=this.turbo=this.high=false;this.cmd=0}this.record(message+' · 射频关闭，气路隔离',this.severity)}
 }
 action(k){
   this.lastBlock='';
   if(k==='stop'){
     this.resumeFault=!!(this.wafer!=='empty'||this.mode!=='work'||this.lid||this.gate||this.ll<atm-1);
     this.hold=0;this.warm=0;this.backLoad=0;this.started=0;this.approved=this.hv=this.backing=this.bypass=false;this.trip=true;this.on=false;this.mode='work';this.ack=false;this.llPump=false;this.pass=false;this.justDone=false;this.pump=false;this.high=false;this.turbo=false;this.auto=false;this.busy='';this.next='reset';this.cutGas();this.inTest=null;this.cmd=this.v=0;this.rpm=0;this.heP=0;this.heFlow=0;this.oes=0;
     this.heLoss=0;this.feeds.fill(0);this.pv.fill(0);
     this.record('EMO 急停锁定，保留上次到位信号','ALM');return true
   }
   if(k==='reset'&&this.trip){this.trip=false;this.mode='work';this.next='power';this.severity='';this.record('急停复位，等待重新上电');return true}
   if(this.trip)return this.deny('先复位急停');
   if(k==='auto'){
     if(this.busy==='down')return this.deny('等待停机完成');
     if(this.auto&&this.mode==='work'){this.auto=false;this.record('已转手动，当前动作或配方段继续');return true}
     if(this.mode!=='work')return this.deny('先处理报警或等待验证结束');
     this.auto=true;if(!this.busy)return this.start(this.next);return true
   }
   if(this.busy)return this.deny('请等待当前动作完成');
   if(k==='pm'&&this.ready&&this.mode==='work'&&this.next==='lid'&&!this.lid&&this.wafer==='empty'&&!this.fault&&this.high){
     this.inquiry=null;this.reports=[];this.windows=[];this.pass=false;this.attempts=0;this.scored=null;this.justDone=false;this.frozen=[];this.capture=null;this.alarm='';this.serviceReady();return true
   }
   if(k==='exit'&&this.maintenance&&!this.choice&&!this.alarm){
     this.mode='work';this.next='vac';this.approved=false;this.record('结束例行检查');return true
   }
   if(k==='down'&&this.ready&&this.mode==='work'&&this.wafer==='empty'&&!this.lid&&!this.gate&&this.ll>=atm-1){
     this.auto=false;this.start('down');this.turbo=false;this.high=false;return true
   }
   if(k!==this.next)return this.deny('联锁拒绝 · '+(phaseNames[k]||k)+'，当前应先'+(phaseNames[this.next]||'完成检修'));
   if(k==='ack'){this.ack=true;this.next='safe';this.record('已确认报警，保留故障和快照');return true}
   if(k==='safe'){
     if(!this.utilitiesOK)return this.deny('请先在开机页恢复公用工程');
     if(!this.hyp&&!/^[EU]/.test(this.alarm))return this.deny('请先在故障页选择并提交假设');
     if(this.hold)this.settled=this.read();this.hold=0;this.cutGas();this.mode='safe';this.auto=true;this.pump=true;this.record('开始模拟隔离及退片');return this.start('safe')
   }
   if(k==='service')return this.deny('请先在维修页选一项检修动作');
   if(k==='check'){
     if(!this.utilitiesOK)return this.deny('公用工程未就绪');
     if(this.inquiry&&!this.inquiry.complete&&!this.inquiry.post)return this.deny('先做修后复测');
     if(!this.maintenance||!this.choice||this.wafer!=='empty')return this.deny('需先退片并检修');
     this.mode='check';this.severity='';this.alarm='';this.justDone=false;this.ack=false;this.block=[];this.windows=[];this.zeroWatch();this.epd=false;
     this.desTime=0; // Each validation starts with the same assumed wall-loading history.
     this.auto=true;this.record('进入验证片循环 · 三个连续 10 s 窗口','ENG');return this.start('utils')
   }
   return this.start(k)
 }
 start(k){
   const refuse=s=>{this.auto=false;return this.deny(s)};
   if(!['power','down'].includes(k)&&!this.utilitiesOK)return refuse('公用工程未就绪 · '+Object.keys(utilities).filter(i=>!this.util[i]).map(i=>utilities[i]).join('、'));
   if(k==='lid'&&(!this.approved||!this.high||!this.liftReady))return refuse('未完成开机许可');
   if(k!=='power'&&!this.ready)return refuse('控制器尚未就绪');
   if(['lid','open','close','shut','load','take'].includes(k)&&(this.ll<atm-1||this.gate||this.llPump))return refuse('外门联锁 · 需要常压并关闭传片阀');
   if(['gate','backgate','send','back'].includes(k)&&(!this.equal||this.lid||this.gas||this.clampV>.01||this.escV>10||this.heP>.1||this.rf))return refuse('传片联锁 · 两腔压力、隔离或松夹条件不符');
   if(['gas','strike'].includes(k)&&(!this.switchOK||this.warm<900||!this.high||this.gate||!this.occupied||this.clampV<.96||this.escV<760||this.heP<9.5||this.heFlow>9))return refuse('片位、背冷、夹片或真空条件不满足');
   if(k==='strike'&&this.steady<this.stableTime)return refuse('尚未连续稳压 '+this.stableTime+' 秒');
   if(k==='power'){this.started=0;this.ack=false;this.runStart=this.t;this.on=true;this.justDone=false;this.pass=false}
   if(k==='utils'){this.started=1;this.liftReady=false;this.approved=false}
   if(k==='vac'){this.started=2;this.vacOK=false;this.approved=false;if(this.t-this.runStart>7)this.runStart=this.t;this.pump=true;this.justDone=false;this.pass=false;this.zeroWatch();this.baseOK=0}
   if(k==='lid'){if(this.inquiry?.complete)this.inquiry=null;this.started=9;this.epdSeconds=null;this.film=100;this.rate=0;this.startTime=this.t;this.runId++;if(this.justDone||this.pass||this.t-this.runStart>130)this.runStart=this.t;this.justDone=false;this.pass=false;this.epd=false;this.dose=0;this.oes=0;if(this.mode==='work'){this.zeroWatch();this.windows=[];this.block=[];this.capture=null;this.frozen=[];this.baseV=0}}
   if(k==='ll')this.llPump=true;
   if(k==='vent')this.llPump=false;
   if(k==='gas'){this.feedStart=this.t;this.gas=true;this.iv=0;this.zeroWatch();this.ev=this.v;this.expected=0}
   if(k==='strike'){this.rf=true;this.epd=false;this.dose=0}
   if(k==='purge')this.cutGas();
   this.busy=k;this.next=k;this.elapsed=0;this.io=phaseNames[k]||'隔离退片';this.record(this.io,'RUN');return true
 }

 finish(to){
   const k=this.busy;
   if(startup.includes(k))this.started=startup.indexOf(k)+1;
   if(motion[k]){
     const key=motion[k][0];
     if(key==='lid')this.lid=!this.lid;
     if(key==='gate')this.gate=!this.gate;
     if(key==='load')this.wafer=k==='take'?'empty':'ll';
     if(key==='move'){this.wafer=k==='send'?'pc':'ll';this.pins=k==='send'?1:0}
   }
   this.busy='';this.elapsed=0;
   if(k==='power'&&this.resumeFault){this.resumeFault=false;this.fail('E010 · 急停后片位与真空待复核');return}
   if(k==='shut'){
     this.auto=false;this.next='lid';
     if(this.mode==='safe'){this.serviceReady();return}
     if(this.mode==='check'){
       if(this.windows.length!==3||this.windows.some(b=>!b.ok)||!this.epd){this.fail('Q701 · 验收条件未达到');return}
       this.saveRun();this.pass=true;this.mode='work';this.scored={attempts:this.attempts,first:this.attempts===1,score:Math.max(0,100-20*(this.attempts-1)-(this.inquiry?.initialMiss?10:0))};if(this.inquiry)this.inquiry.complete=true;
       this.record('三段通过，验证片已取出 · '+this.attempts+' 次检修'+(this.team?' · 等待人工放行':''),'PASS');this.blind=false;this.choice='';this.severity='';return
     }
     this.saveRun();this.cycles++;this.justDone=true;this.record('本片完成，工艺腔真空待机','PASS');return
   }
   this.next=to||sequence[sequence.indexOf(k)+1];
   if(this.auto||['strike','bt','main','over'].includes(k))this.start(this.next)
 }
 saveRun(){
   this.archive=this.rows.filter(x=>x.t>this.runStart).slice(-7200);this.runStart=this.t
 }
 serviceReady(){
   this.busy='';this.mode='service';this.pins=0;this.clampV=0;if(this.inquiry&&!this.inquiry.complete){this.inquiry.current={};this.inquiry.post=null;this.inquiry.fix='';this.inquiry.volume=null;this.reports=[]}
   this.next='service';this.auto=false;this.epd=false;this.choice='';this.llPump=false;this.ll=atm;this.lid=false;this.gate=false;
   this.record('退片完成 · 模拟维修模式，生产指令锁定','MNT')
 }
 beginInquiry(cause,fixture){
   if(this.team||this.on||this.mode!=='work'||!Object.hasOwn(componentNames,cause)||![60,80,100].includes(fixture)||this.config.flows[0]!==180||!this.config.open[0])return this.deny('从冷机开始，F-01 设为 180 sccm');
   if(!this.arm(cause==='readout'?'zero':'supply',true))return false;
   this.inquiry={cause,fixture,help:false,current:{},volume:null,history:[],complete:false,fix:'',post:null};
   return this.action('auto')
 }
 collectReading(res,net){
   const a=this.inquiry;
   res.net=net;res.nominal=res.flow;
   if(res.ch===4){
     const vol=100*std/net;
     a.current={};a.post=null;
     a.volume=!res.full&&vol>=55&&vol<=105?vol:null;
     res.volume=a.volume;res.flow=a.volume?net*a.volume/std:NaN;
     this.record('标准支路估容 '+(a.volume?rnd(a.volume)+' L':'无效，需复测'),'MNT');
     return
   }
   if(res.ch!==0||!a.volume)return;
   res.volume=a.volume;res.flow=net*res.volume/std;
   const head=supplyHead(this.fault?a.cause:'');
   // Dimensionless pressure indices for a synthetic restriction exercise.
   res.inlet=head.inlet+.4*this.gaussian();
   res.loss=head.resistance*(this.inTest.indexFlow/180)**2+.15*this.gaussian();
   res.pv+=.25*this.config.noise*this.gaussian();
   if(!this.choice){a.current[res.sp]=res;return}
   const pass=!res.full&&Math.abs(res.flow-180)<4&&Math.abs(res.pv-180)<4&&res.inlet>90&&res.loss<8;
   a.history.at(-1).after=res;a.history.at(-1).ok=pass;
   a.post=pass?res:null;
   if(!pass){
     this.choice='';this.next='service';a.fix='';
     this.record('修后高档复测未通过，保留原测量，重新检修','ALM')
   }else this.record('修后高档通过，待验证片','MNT')
 }
 repairPart(k){
   const a=this.inquiry;
   if(!a||a.complete||!this.ready||!this.maintenance||!this.utilitiesOK||this.choice||this.busy||!Object.hasOwn(componentNames,k))return this.deny('等待维修条件就绪');
   const low=a.current[90],high=a.current[180];
   if(!a.volume||!low||!high||low.full||high.full)return this.deny('先校核容积，再完成两档压升测量');
   if(interpretPair(low,high)==='review')return this.deny('证据冲突，请重测后再判断');
   a.history.push({k,low,high,volume:a.volume,after:null});a.fix=k;this.attempts++;this.choice='part';
   if(k===a.cause)this.fault='';
   this.record('模拟检修 · '+componentNames[k]+'，待高档复测','MNT');return true
 }
 repair(k){
   if(this.inquiry&&!this.inquiry.complete)return this.deny('请在进阶工单中选择部件');
   if(!this.maintenance||!this.ready||this.busy||this.choice||!(Object.hasOwn(defects,k)||k==='review'&&/^[EU]/.test(this.alarm)))return this.deny('仅限维修状态，每次仅能检修一个部件');
   if(/^F101|^G103/.test(this.alarm)&&this.evidence!==1)return this.deny('本次请先用 F-01 压升复核取证');
   if(this.alarm.startsWith('P203')&&this.evidence!==2)return this.deny('本次请先做空腔保压取证');
   this.attempts++;this.choice=k;if(this.fault===k)this.fault='';
   this.next='check';this.record('检修 · '+(k==='review'?'复核片位与联锁':defects[k][1])+'，结果待验证','MNT');return true
 }
 test(ch,setting){
   const branch=this.inquiry&&!this.inquiry.complete;
   if(branch){
     if(!/^F101|^G103/.test(this.alarm))return this.deny('当前报警不适用支路试验');
     if(this.choice&&(ch!==0||setting!==180||this.inquiry.post))return this.deny('检修后只需高档复测');
     if(!this.choice&&!(ch===4&&setting===100||ch===0&&[90,180].includes(setting)&&this.inquiry.volume))return this.deny('请先校核容积，再测两档');
   }else if(ch===4||setting!==undefined)return this.deny('仅进阶工单允许单独设定');
   if(!this.maintenance||!this.ready||!this.utilitiesOK||this.busy||this.wafer!=='empty'||this.rf||this.gate||!Number.isInteger(ch)||ch< -1||ch>(branch?4:3))return this.deny('压升测量要求空腔维修状态');
   if(!this.high||this.fore*mt>300||this.warm<900)return this.deny('请先确认前级、分子泵和 CM 预热状态');
   this.inTest={ch,base:[],flow:[],sp:setting??(ch<0?0:rig300.testFlow[ch]),rest:0,full:false};this.start('test');
   this.record(ch===4?'独立标准流量模拟 · 100 sccm':ch<0?'空腔压升测试':branchLabel(ch)+' 压升法流量复核','MNT');return true
 }
 slope(pts){
   const mid=avg(pts,p=>p.t);
   return pts.reduce((a,p)=>a+(p.t-mid)*p.p,0)/pts.reduce((a,p)=>a+(p.t-mid)**2,0)
 }
 ror(){
   const u=this.inTest,t=this.elapsed;if(!u)return;
   const withFlow=u.ch>=0;
   this.io=u.rest?'恢复抽气':t<6?'准备抽空':t<36?'隔离 · 空白压升':t<48?'再抽空与流量稳定':'隔离 · 单路压升';
   if(!u.rest&&this.n%5===0){
      if(t>=6.25&&t<36)u.base.push({t:t-6,p:this.pc+.000075*this.config.noise*this.gaussian()});
      if(withFlow&&t>=48.25&&t<68&&this.pc*mt<rig300.cmMT){
        if(u.ch===0&&this.inquiry)u.indexFlow=this.feeds[0];
        u.flow.push({t:t-48,p:this.pc+.001*this.config.noise*this.gaussian(),pv:u.ch===4?100:this.pv[u.ch]})
      }
   }
   if(!u.rest){
     if(t>=(withFlow?68:36)||withFlow&&t>=48&&this.pc*mt>=rig300.cmMT){u.rest=t;u.full=t<68&&withFlow}
     return
   }
   if(t-u.rest<7||this.pc>.06){
      if(t-u.rest>30){this.inTest=null;this.fail('M703 · 测量后抽空超时')}
      return
   }
   if(u.base.length<8||withFlow&&u.flow.length<8){this.inTest=null;this.fail('M702 · 有效测点不足');return}
   const a=this.slope(u.base),b=withFlow?this.slope(u.flow):null;
   const res={t:this.t,ch:u.ch,rr:a*mt*60,first:this.slope(u.base.filter(x=>x.t<=15))*mt*60,last:this.slope(u.base.filter(x=>x.t>15))*mt*60,
     points:withFlow?u.flow:u.base,full:u.full,sp:u.sp,pv:withFlow?avg(u.flow,x=>x.pv):null,flow:withFlow?(b-a)*V/std:null};
   if(this.inquiry&&!this.inquiry.complete&&withFlow)this.collectReading(res,b-a);
   this.reports.unshift(res);if(this.reports.length>6)this.reports.pop();
   if(u.ch===0&&/^F101|^G103/.test(this.alarm))this.evidence=1;
   if(u.ch===-1&&this.alarm.startsWith('P203'))this.evidence=2;
   this.record('背景压升 '+rnd(res.rr,3)+' mTorr/min'+(withFlow?' · '+branchLabel(u.ch)+' 估算 '+rnd(res.flow)+' sccm':'')+(res.full?' · CM 满量程停止':''),'MNT');
   this.inTest=null;this.busy='';this.next=this.choice?'check':'service';this.record('压升测量结束，恢复抽气')
 }
 vacuum(){
   const k=this.busy,hadHigh=this.high;
   // 6 L foreline. Roughing bypass and backing valve are mutually exclusive.
   const pump=this.pump&&this.utilitiesOK&&(this.severity!=='SHUTDOWN'||this.mode!=='alarm');
   this.bypass=pump&&!this.turbo&&this.pc>100/mt&&k!=='down';
   this.backing=pump&&!this.bypass;
   const bad=this.fault==='turbo'&&pump&&this.wafer==='empty'&&k!=='down';
   const sf=bad?.32:rig300.foreSpeed;
   const load=37.8+(pump?Math.max(0,this.backLoad):0);
   this.fore=pump?lag(this.fore,load/sf,6/sf):lag(this.fore,atm,25);
   if(this.backing&&this.fore*mt<240&&k!=='down'&&this.pc<=100/mt)this.turbo=true;
   if(!this.backing||this.fore*mt>300||k==='down')this.turbo=false;
   this.rpm=lag(this.rpm,this.turbo?rig300.rpm:0,this.turbo?6.1:3.5);
   this.high=this.turbo&&this.rpm>=.95*rig300.rpm&&this.fore*mt<=300;
   if(this.llPump&&!this.lid){
     const speed=this.ll>25000?1.25:4.8;
     this.ll=.108+(this.ll-.108)*Math.exp(-speed*dt/8)
   }
   if(k==='vent')this.ll=Math.min(atm,this.ll+dt*(this.ll<12000?1900:12400));
   if(this.high&&this.pc<10/mt)this.warm=Math.min(900,this.warm+dt*(this.fastWarm?100:1));
   if(k==='vac'){
     this.io=this.bypass?'PC 粗抽 · '+(this.pc>25000?'慢抽':'快抽'):this.fore*mt>240?'建立前级真空':!this.high?'TMP 升速':'高阀打开';
     if(this.elapsed>18&&!this.bypass&&this.fore*mt>300)return this.fail('T401 · 前级压力未达标');
     if(this.elapsed>135)this.fail('P201 · 抽气超时')
   }
   // A ready TMP can also lose backing between wafers or during gauge checks.
   if((hadHigh||this.gas)&&pump&&this.fore*mt>300&&k!=='down'&&['work','check'].includes(this.mode))return this.fail('T401 · 前级压力超限');
 }
 gasLoop(){
   const a=this.config,k=this.busy,u=this.inTest,t=this.elapsed;
   const testing=!!u&&!u.rest&&u.ch>=0&&t>=36&&t<68;
   const iso=!!u&&!u.rest&&((t>=6&&t<36)||(testing&&t>=48));
   const scale=k==='over'?.88:k==='bt'?.95:1;
   let sum=0;
   for(let i=0;i<4;i++){
     const sp=testing?(i===u.ch?u.sp:0):this.gas&&a.open[i]?a.flows[i]*scale:0;
     this.target[i]=sp;this.valves[i]=sp>0;
     const short=i===0&&this.fault==='supply';
     const limited=short&&this.inquiry&&this.inquiry.cause!=='gain';
     let delivered=limited?Math.min(sp,supplyHead(this.inquiry.cause).capacity):sp*(short?.7:1);
     if(!i && this.team?.header)delivered=this.team.header.feed(this.pm,delivered);
     const profile=!i&&this.profile;
     if(profile)delivered=profile.actual(sp,this.t-(this.feedStart??this.t));
     this.feeds[i]=lag(this.feeds[i],delivered,sp>0?1.8:.18);
     this.pv[i]=profile?profile.read(this.feeds[i],this.t-(this.feedStart??this.t)):this.feeds[i]*(i===0&&this.fault==='zero'?.7:1);sum+=this.feeds[i]
   }
   if(testing&&u.ch===4)sum+=u.sp; // Independent synthetic reference, never a parallel online sensor.
   this.expected=lag(this.expected,this.target[0],1.8);
   this.n2=k==='purge'&&t<5?rig300.purge:0;
   if(this.occupied&&this.clampV>.9&&['chuck','gas','strike','bt','main','over'].includes(k||this.next)&&this.mode!=='alarm')this.heOn=true;
   const heLeak=this.fault==='he'&&this.gas&&this.count>=32;
   this.heP=lag(this.heP,this.heOn?(heLeak?9.45:10):0,.8);
   this.heLoss=(heLeak?12:rig300.he)*this.heP/10;
   this.heFlow=this.heOn?this.heLoss+Math.max(0,10-this.heP)*.9:0;
   this.hv=this.high&&!iso;
   if(iso)this.desTime+=dt;
   this.qWall=(this.fault==='wet'?.37:.0008)*Math.exp(-this.desTime/27);
   this.qLeak=this.fault==='leak'?.21:.0072;
   const Q=this.qWall+this.qLeak+(sum+this.n2+this.heLoss)*std;
   const Smax=rig300.pump*this.rpm/rig300.rpm*clamp((300-this.fore*mt)/160,.01,1);
   if(this.gas){
      this.baseV=positionFor(rig300.pump,demand(this.total*scale,a.press));
      const e=(this.gauges.cm??this.pc)-a.press,raw=this.baseV+.065*e+this.iv;
      this.cmd=clamp(raw,.025,1);
      if((raw>=.025&&raw<=1)||(raw<.025&&e>0)||(raw>1&&e<0))this.iv=clamp(this.iv+.055*dt*e,-.43,.42);
   }else this.cmd=this.hv?1:0;
   const move=(x,tau)=>x+clamp(lag(x,this.cmd,tau)-x,-dt*.64,dt*.64);
   this.ev=move(this.ev,.44);
   if(this.fault==='valve'&&this.gas&&this.count>=9){
     this.v=lag(this.v,.11,1.2);
   }else this.v=move(this.v,.44);
   // Even at full open, the PC sees a finite valve conductance. Limit
   // gas throughput when reopening the high-vacuum path after isolation.
   let speed=this.bypass?(this.pc>25000?rig300.roughSlow:rig300.roughFast):this.hv?
      Math.min(sEff(this.v,Smax),rig300.maxQ/Math.max(this.pc,1e-9)):0;
   if(!this.pump)speed=0;
   this.speed=speed;
   const before=this.pc;
   // The exercise varies the participating test volume only in the isolated fixture.
   const activeVolume=iso&&this.inquiry&&!this.inquiry.complete?this.inquiry.fixture:V;
   this.pc=speed>1e-7?Q/speed+(this.pc-Q/speed)*Math.exp(-speed*dt/activeVolume):Math.min(atm,this.pc+Q*dt/activeVolume);
   this.backLoad=speed?Math.max(0,(before-this.pc)*V/dt+Q):0;
   if(this.llGate){const common=(this.tm*28+this.ll*8)/36;this.tm=this.ll=common}
   if(this.pmGate){const common=(this.tm*28+this.pc*V)/(V+28);this.tm=this.pc=common}
   if(this.held('back',this.heOn&&this.heFlow>9,2.5))return this.fail('H301 · 背氦补气量过高');
   if(this.hold>0){
     this.hold=Math.max(0,this.hold-dt);
     if(this.hold<1e-6){this.settled=this.read();this.cutGas();this.hold=0;this.record('观察结束，截取末值并隔离气路','HOLD')}
   }
   if(this.gas){
     const good=this.gauges.cm!==null&&Math.abs(this.pc-a.press)<rig300.band&&Math.abs(this.v-this.cmd)<.04&&this.heP>9.5;
     this.steady=good?this.steady+dt:0;
     if(this.held('unstable',this.lit&&Math.abs(this.pc-a.press)>.95,2.4))this.fail('P204 · 工艺腔压力越限')
   }
 }
 get rfCommand(){
   if(!this.rf)return {src:0,bias:0};
   const k=this.busy,c=this.config;
   return {src:c.source*(k==='strike'?.62:k==='over'?.84:1),
     bias:k==='strike'?0:c.bias*(k==='bt'?1.15:k==='over'?.7:1)};
 }
 rfLoop(){
   if(!this.rf)return;
   const k=this.busy,c=this.config,{src,bias}=this.rfCommand;
   this.forward=lag(this.forward,src,.16);this.bforward=lag(this.bforward,bias,.18);
   const ratio=this.feeds[0]/Math.max(1,this.feeds.reduce((a,b)=>a+b,0));
   const pressure=this.pc/defaults.press,drive=this.forward/defaults.source;
   // Equivalent complex input impedances in ohms. Positions are percentages of travel.
   const match=(biasMode,u,v)=>{
     let x=43+9*pressure+6*(ratio-180/310)+5*(drive-1),y=46+7*ratio-4*(pressure-1);
     if(biasMode){x=44+10*ratio+this.bforward/18;y=41+6*pressure+4*drive}
     const stuck=biasMode&&this.fault==='match'&&bias>0;
     const track=(a,b)=>clamp(a+clamp((b-a)*dt/.38,-dt*28,dt*28),0,100);
     if(!stuck){u=track(u,x);v=track(v,y)}
     const R=Math.max(1,50+1.2*(x-u)),X=1.7*(y-v)+(stuck?90:0)+4;
     const g=Math.sqrt(((R-50)**2+X*X)/((R+50)**2+X*X));
     return [u,v,g]
   };
   [this.c1,this.c2,this.gam]=match(false,this.c1,this.c2);
   [this.b1,this.b2,this.bgam]=match(true,this.b1,this.b2);
   this.reflected=this.forward*this.gam**2;this.breflected=this.bforward*this.bgam**2;
   this.net=this.forward-this.reflected;this.bnet=this.bforward-this.breflected;
   if(this.held('rf',(this.gam**2>.10&&this.forward>100)||(this.bgam**2>.10&&this.bforward>10),3))return this.fail('R501 · 反射功率持续超限');
   if(this.net>112&&this.heP>9.5&&this.gam**2<.09)this.lit=true;
   this.vbias=this.lit?-13*Math.sqrt(this.bnet*c.duty/100)/Math.sqrt(.55+.3*this.net/defaults.source+.15*pressure):0;
   if(k==='main'){
     this.rate=100/c.main*(this.net/defaults.source)**.45*(this.bnet*c.duty/(defaults.bias*defaults.duty))**.35*(1+.06*(ratio-180/310))*clamp(1-.018*(pressure-1),.97,1.03)*clamp(1+.0015*((this.tc+this.te)/2-25),.96,1.04);
     this.film=Math.max(0,this.film-dt*this.rate);
   }else this.rate=0;
   const intensity=100*(this.net/c.source)*(.73+.27*ratio);
   this.oes=this.fault==='oes'&&k==='main'?0:this.lit?intensity*(1-.68/(1+Math.exp(this.film-1.2))):0;
   if(this.held('signal',k==='main'&&this.oes<6,1))return this.fail('O601 · 发光信号丢失');
   if(k==='main'&&this.held('endpoint',this.oes>6&&this.oes<49,1.2)){
     this.epdSeconds=this.elapsed;this.epd=true;this.record('主刻 '+this.elapsed.toFixed(2)+' s · 模拟光强越线，切换过刻','EPD');this.finish()
   }
 }
 read(){
   const a=this.config;
   return {t:rnd(this.t,2),step:this.busy||this.next,mode:this.state,pc:this.pc,ll:this.ll,fore:this.fore,rpm:this.rpm,ps:a.press,pm:this.pm+1,lock:this.lock?'B':'A',slot:this.slot+1,tm_Pa:this.tm,
    llValve:+this.llGate,pmValve:+this.pmGate,zoneC:this.tc,zoneE:this.te,duty_pct:a.duty,esc_V:this.escV,avgBias_W:this.bnet*a.duty/100,
    effective_Lps:this.speed??0,flow:[...this.pv],sp:[...this.target],v:this.v*100,cmd:this.cmd*100,baseline:this.baseV*100,cf:this.cf,cv:this.cv,cb:this.cb,
    cm_Pa:this.gauges.cm,pen_Pa:this.gauges.pen,heToPC:this.heLoss,
    wafer_mm:waferMM,arm:this.armTravel,b1:this.b1,b2:this.b2,srcNet:this.net,biasNet:this.bnet,gamma:this.gam,bgamma:this.bgam,filmIndex:this.film,rate:this.rate,
    backing:+this.backing,bypass:+this.bypass,hv:+this.hv,
    clamp_pct:this.clampV*100,clampDrive_pct:this.clampDrive*100,he:this.heP,heFlow:this.heFlow,rf:this.forward,ref:this.reflected,bias:this.bforward,bref:this.breflected,c1:this.c1,c2:this.c2,
    epdElapsed_s:this.epdSeconds??'',dc:this.vbias,oes:this.oes,epd:+this.epd,n2:this.n2,pins:this.pinsLift,alarm:this.activeAlarm}
 }
 sample(){
   const a=this.config,r=this.read(),n=a.noise;
   const noise=s=>s*n*this.gaussian();
   r.flow=r.flow.map((x,i)=>x+noise(rig300.noise[i]));r.pc+=noise(Math.min(.04,this.pc*.01));r.v+=noise(2.5);
   for(const [key,sigma] of Object.entries({ll:.002,fore:.006,rpm:.0006,he:.001,heFlow:.006,rf:.002,ref:.01,bias:.003,bref:.01,c1:.001,c2:.001,b1:.001,b2:.001,dc:.003,oes:.01,pen_Pa:.006,cm_Pa:.005})){
      if(r[key])r[key]+=noise(Math.abs(r[key])*sigma)
   }
   if(this.gas&&++this.count>3){
     const channels=[[0,(this.expected-r.flow[0])/(2*rig300.noise[0]),a.k],[2,(100*this.ev-r.v)/5,.5]];
     if(this.steady>=2&&this.count>10)channels.push([4,(r.v-r.baseline)/5,.5]);
     else this.sum[4]=this.sum[5]=0;
     for(const [m,x,k] of channels){
       this.sum[m]=Math.max(0,this.sum[m]+x-k);this.sum[m+1]=Math.min(0,this.sum[m+1]+x+k)
     }
     r.cf=this.cf=Math.max(this.sum[0],-this.sum[1]);r.cv=this.cv=Math.max(this.sum[2],-this.sum[3]);r.cb=this.cb=Math.max(this.sum[4],-this.sum[5]);
     if(this.mode==='alarm'){if(this.hold&&this.frozen.length<81)this.frozen.push(r)}
     else if(this.cv>10)this.fail('V102 · 阀位跟踪偏差');
     else if(this.cf>10)this.fail('F101 · 流量跟踪偏差');
     else if(this.cb>10)this.fail('G103 · 稳态开度偏离基线')
   }
   if(this.mode==='check'&&this.busy==='main'&&this.windows.length<3){
     this.block.push(r);
     if(this.block.length===10){
       const b=this.block;const item={flow:avg(b,r=>r.flow[0]),p:avg(b,r=>r.pc),v:avg(b,r=>r.v),
          ref:avg(b,r=>r.ref/r.rf),he:avg(b,r=>r.heFlow),oes:avg(b,r=>r.oes),edgeError:avg(b,r=>Math.abs(r.zoneE-a.edge)),centerError:avg(b,r=>Math.abs(r.zoneC-a.center))};
       // Two-sided acceptance for the mean of ten synthetic noisy samples.
       // The engineering floor remains 2.5 pp. The raw comparison table
       // has no injected observation noise, so it retains the fixed band.
       item.valveLimit=valveWindowLimit(n,b.length);
       item.ok=item.edgeError<5&&item.centerError<5&&Math.abs(item.p-a.press)<rig300.band&&Math.abs(item.v-r.baseline)<item.valveLimit&&item.ref<.07&&item.he<=9&&item.oes>6&&a.flows.every((x,i)=>Math.abs(avg(b,r=>r.flow[i]-r.sp[i]))<rig300.flowBand[i]);
       this.windows.push(item);this.block=[];this.record('验收窗口 '+this.windows.length+' / 3 · '+(item.ok?'达标':'超差'),'ENG')
     }
   }
   r.alarm=this.activeAlarm;this.rows.push(r);if(this.rows.length>7200)this.rows.shift()
 }
 advance(){
   const k=this.busy,t=this.elapsed;
   if(!k)return;
   if(motion[k]){if(t>=motion[k][1])this.finish();return}
   switch(k){
    case 'power':
      this.io='控制器自检';if(t>=6)this.finish();break;
    case 'utils':this.io='检查公用工程';if(t>=2)this.finish();break;
    case 'vac':if(this.high&&this.pc<.2)this.finish();break;
    case 'gauges':
      this.io='CM 稳定 '+Math.floor(this.warm)+'/900 s'+(this.fastWarm?' · 教学加速':'');
      if(t>2&&this.warm>=900&&this.gauges.pen!==null&&this.gauges.cm!==null&&this.gauges.fore!==null)this.finish();
      else if(t>940)this.fail('P201 · 真空规检查超时');break;
    case 'llinit':
      this.io='FOUP 映射 · LL 外门与压力互锁';
      if(t>=2&&!this.gate&&!this.lid&&this.ll>=atm-1&&this.gauges.ll!==null)this.finish();
      else if(t>6)this.fail('E010 · 装载锁初态异常');break;
    case 'home':
      this.io='EFEM 与 TM 归零 · 顶针下位';
      if(t>=3&&this.wafer==='empty'&&this.pins===0){this.liftReady=true;this.finish()}
      else if(t>6)this.fail('E010 · 片位异常');break;
    case 'base':
      this.io='Penning 本底确认';
      this.baseOK=this.gauges.pen!==null&&this.pc<.00045?this.baseOK+dt:0;
      if(this.baseOK>=2){this.vacOK=true;this.finish()}
      else if(t>=10)this.fail('P203 · 本底压力持续偏高');break;
    case 'approve':
      this.io='核对配方与工艺许可';
      if(t>1&&this.vacOK&&this.switchOK&&this.liftReady){this.approved=true;this.finish()}
      else if(t>5)this.fail('E010 · 许可未建立');break;
    case 'll':
      this.io=this.ll>25000?'LL 慢抽':'LL 快抽';if(this.equal)this.finish();break;
    case 'chuck':
      this.io=t<2?'顶针下降':t<4?'ESC 升压':'背氦稳压';
      this.pins=clamp(1-t/2);this.clampV=clamp((t-2)/2);
      if(t>=8&&this.heP>9.5&&this.heFlow<9&&this.escV>760)this.finish();
      else if(t>=15)this.fail('H302 · 背氦未稳定');break;
    case 'gas':
      this.io='稳气稳压 · '+Math.min(this.stableTime,Math.floor(this.steady))+'/'+this.stableTime+' s';
      if(this.steady>=this.stableTime&&t>=10)this.finish();
      else if(t>62)this.fail('P202 · 稳压超时');break;
    case 'strike':
      this.io=this.lit?'起辉成功 · 匹配中':'源射频起辉';
      if(t>=4&&this.lit)this.finish();else if(t>=7)this.fail('R502 · 未检测到起辉');break;
    case 'bt':if(t>=rig300.btTime)this.finish();break;
    case 'main':if(t>this.config.main*2.35+5)this.fail('O602 · 终点超时');break;
    case 'over':if(t>=this.config.over)this.finish();break;
    case 'purge':
      this.io=t<5?'N₂ 吹扫':'排空与释放背氦';
      if(t>=8&&this.heP<.1&&this.pc<.06)this.finish();break;
    case 'release':
      this.io=t<1.6?'ESC 降压':t<3?'残余电荷释放':'顶针升起';this.clampV=clamp(1-t/1.6);this.pins=clamp((t-3)/2);
      if(t>=5&&this.escV<10&&this.equal)this.finish();break;
    case 'vent':
      this.io=this.ll<12000?'LL 慢回压':'LL 快回压';
      if(this.ll>=atm)this.finish();break;
    case 'safe':
      if(this.occupied){
        if(this.lid){this.lid=false;this.record('模拟关闭外门')}
        this.llPump=true;this.io='隔离排气 · 等待松夹';
        if(this.heP>.1||this.pc>.25||!this.equal)return;
        this.clampV=clamp(this.clampV-dt/3);if(this.clampV>0||this.escV>10)return;
        this.pins=clamp(this.pins+dt/2);if(this.pins<1)return;
        this.finish(this.gate?'back':'backgate')
      }else if(this.gate)this.finish('seal');
      else if(this.wafer==='ll'){
        if(this.lid)this.finish('take');else if(this.ll>=atm)this.finish('open');else this.finish('vent')
      }else if(t>=2){
        if(this.ll<atm){this.llPump=false;this.ll=Math.min(atm,this.ll+dt*10000)}
        else this.serviceReady()
      }
      break;
    case 'test':this.ror();break;
    case 'down':
      this.io='分子泵降速';
      if(this.rpm<50){this.on=false;this.pump=false;this.rpm=0;this.warm=0;this.backing=false;this.started=0;this.approved=false;this.pass=this.justDone=false;this.auto=false;this.next='power';this.busy='';this.record('控制电源关闭')}
      break
   }
 }
 tick(){
   if(!this.on)return;
   this.n++;this.t=this.n/20;this.stats[this.state]+=dt;
   if(this.busy)this.elapsed=rnd(this.elapsed+dt,2);
   if(this.boot){this.advance();return}
   this.clusterTick();this.vacuum();this.gasLoop();this.rfLoop();if(this.rf)this.rfSeconds+=dt;
   if(this.n%20===0)this.sample();
   this.advance()
 }
}

// Only one wafer owns the transport resource. The remaining modules pump in standby.
class Station extends ProcessModule{
 constructor(seed){
  super(seed);this.tm=atm;this.tc=defaults.center;this.te=defaults.edge;this.escV=0;this.pm=0;this.lock=0;
  this.ports=[atm,atm];this.bays=Array.from({length:4},()=>({pc:atm,tc:defaults.center,te:defaults.edge,done:0,enabled:true}));
  this.slot=0;this.slots=Array(25).fill('raw');this.lot=1;this.mapped=false;this.batch=0;this.dispatched=0;
  this.routeLog=[];this.processStart=0;this.quarantined=false
 }
 get label(){return 'PM0'+(this.pm+1)}
 get lockId(){return this.lock?'LL-B':'LL-A'}
 get wid(){return 'L'+String(this.lot).padStart(2,'0')+' · W'+String(this.slot+1).padStart(2,'0')}
 // Reserving a slot doesn't move its wafer. Share the fork handoff between both views.
 get atPort(){
  if(this.busy==='load'||this.busy==='take')return (this.busy==='load'?this.travel:1-this.travel)<=.175;
  return this.wafer==='empty'
 }
 get carrierSlots(){
  const state=this.slots.slice();
  for(const m of this.team?.mods||[this]){
   if(m.busy==='lid'||m.busy==='load')state[m.slot]=m.atPort?'pending':'run';
   if(m.busy==='take'&&m.atPort)state[m.slot]='returning'
  }
  return state
 }
 get moving(){return this.busy==='send'||this.busy==='back'}
 get travel(){return clamp(this.elapsed/(motion[this.busy]?.[1]||1))}
 get llGate(){return this.gate&&(this.moving?(this.busy==='send'?this.travel<.42:this.travel>.58):['send','seal','isolateLL'].includes(this.next)||this.busy==='seal')}
 get pmGate(){return this.gate&&!this.llGate&&(!this.moving||(this.busy==='send'?this.travel>.58:this.travel<.42))}
 get armTravel(){return this.moving?Math.abs(Math.sin(Math.PI*2*this.travel)):0}
 get pinsLift(){return !this.moving?this.pins:clamp(((this.busy==='send'?this.travel:1-this.travel)-.75)/.08)}
 get place(){
  const t=this.travel;
  if(this.busy==='load')return t<.31?'EFEM 取片':t<.46?'移向对准器':t<.61?'Aligner 对准':t<.85?'送入 '+this.lockId:this.lockId+' 已收片';
  if(this.busy==='take')return 'EFEM 回原槽';
  if(this.moving)return this.travel<.42?(this.busy==='send'?'LL 取片':'PM 取片'):t<.58?'TM 旋转':this.busy==='send'?'PM 放片':'LL 放片';
  return this.occupied?this.label:this.wafer==='ll'?this.lockId:'FOUP'
 }
 get idle(){return this.mode==='work'&&!this.trip&&!this.busy&&!this.lid&&!this.gate&&!this.fault&&!this.batch&&this.wafer==='empty'&&startup.includes(this.next)}
 select(pm,ll,slot){
  if(!this.idle||![pm,ll,slot].every(Number.isInteger)||!this.bays[pm]?.enabled||ll<0||ll>1||this.slots[slot]!=='raw')return this.deny('空闲时选择可用腔和未加工槽位');
  this.bays[this.pm].pc=this.pc;this.ports[this.lock]=this.ll;
  const changed=pm!==this.pm;this.pm=pm;this.lock=ll;this.slot=slot;
  this.ll=this.ports[ll];const m=this.bays[pm];this.pc=m.pc;this.tc=m.tc;this.te=m.te;
  if(changed&&this.pump){this.next='vac';this.started=2;this.approved=false;this.vacOK=false;this.warm=0}
  this.record('路径 '+this.wid+' / '+this.lockId+' / '+this.label,'LOT');return true
 }
 servicePM(i){
  if(!this.idle||i===this.pm||!this.bays[i])return this.deny('只可隔离当前路径以外的闲置腔');
  const m=this.bays[i];m.enabled=!m.enabled;this.record('PM0'+(i+1)+(m.enabled?' 恢复待机':' 已从调度隔离'),'LOT');return true
 }
 nextLot(){
  if(!this.idle)return this.deny('需无在途晶圆且工单已完成');
  this.slots.fill('raw');this.lot++;this.slot=0;this.mapped=false;if(this.pump){this.next='llinit';this.started=4;this.approved=false}
  this.pass=this.justDone=false;this.record('更换教学 FOUP · 批次 '+this.lot,'LOT');return true
 }
 clusterTick(){
  const powered=this.pump&&this.utilitiesOK;
  this.tm=powered?lag(this.tm,.0012,3.2):lag(this.tm,atm,60);
  for(const [i,b] of this.bays.entries()){
   if(i===this.pm)continue;
   if(powered&&b.enabled)b.pc=lag(b.pc,rig300.bg/sEff(1,rig300.pump),3.4);
   b.tc=lag(b.tc,this.config.center,25);b.te=lag(b.te,this.config.edge,25)
  }
  const active=this.rf&&this.lit,a=this.config;
  this.escV=lag(this.escV,this.clampV*800,this.clampV>.95?.23:.35);
  const load=active?(this.net+.85*this.bnet*a.duty/100)/(defaults.source+.85*defaults.bias):0;
  this.tc=lag(this.tc,a.center+load*1.7,7);
  this.te=lag(this.te,a.edge+load*(this.fault==='edge'?24:2.2),8);
  if(this.held('hot',active&&this.te-a.edge>7,2))this.fail('C310 · ESC 外圈温差过大');
  this.ports[this.lock]=this.ll;Object.assign(this.bays[this.pm],{pc:this.pc,tc:this.tc,te:this.te})
 }
 action(k){
  if(k==='batch'){
   if(!this.idle||this.slots.filter(s=>s==='raw').length<3)return this.deny('三片轮转需要空闲设备和至少三个待加工槽位');
   this.batch=3;this.record('三片串行 · 双锁交替，可用腔轮转','LOT');const ok=super.action('auto');if(!ok)this.batch=0;return ok
  }
  if(k==='auto'&&this.auto)this.batch=0;
  if(k==='stop'){this.batch=0;this.escV=0;this.mapped=false;if(this.wafer!=='empty')this.quarantined=true}
  if(k==='check'&&!this.team&&!this.slots.includes('raw')){
   this.slots.fill('raw');this.lot++;this.slot=0;this.record('原盒已满，换用验证片盒','LOT')
  }
  return super.action(k)
 }
 start(k){
  if(k==='lid'&&(!this.team&&!this.slots.includes('raw')||!this.mapped||!this.bays[this.pm].enabled)){
   this.auto=false;this.batch=0;return this.deny('请在片盒页更换片盒并确认映射')
  }
  if(k==='lid'&&!this.team&&this.slots[this.slot]!=='raw')this.slot=this.slots.indexOf('raw');
  const ok=super.start(k);
  if(!ok)this.batch=0;
  if(ok&&k==='lid'){this.processStart=this.t;this.record(this.wid+' → '+this.lockId+' → '+this.label,'LOT')}
  if(ok&&k==='load'){this.quarantined=false;this.dispatched++}
  return ok
 }
 fail(msg){if(this.wafer!=='empty')this.quarantined=true;this.batch=0;super.fail(msg)}
 finish(to){
  const k=this.busy,mode=this.mode;
  if(k==='llinit')this.mapped=true;
  if(k==='load')this.slots[this.slot]='run';
  if(k==='take'){
   const kind=mode==='safe'||this.quarantined?'hold':mode==='check'?'check':'done';
   this.slots[this.slot]=kind;
   if(kind==='done')this.bays[this.pm].done++;
   const entry={wafer:this.wid,lock:this.lockId,pm:this.label,kind,time:rnd(this.t-this.processStart,1)};
   this.routeLog.unshift(entry);this.routeLog.length=Math.min(50,this.routeLog.length);
   this.record(entry.wafer+' → 原槽 · '+({hold:'隔离待判',check:'验证片',done:'已加工'})[kind],'LOT')
  }
  if(k==='shut'&&!this.team){const i=this.slots.indexOf('raw');if(i>=0)this.slot=i}
  super.finish(to);
  if(k==='shut'&&mode==='work'&&this.batch>0){
   const left=--this.batch;
   if(!left){this.record('三片轮转完成 · 等待下一批','PASS');return}
   let p=this.pm;do{p=(p+1)%4}while(!this.bays[p].enabled);
   this.batch=0;this.select(p,1-this.lock,this.slot);this.batch=left;this.justDone=false;this.action('auto')
  }
 }
}
