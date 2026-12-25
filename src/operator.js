// View state only. Station and Fleet remain the sole owners of process state.
const hmi={display:'solid', follow:true, parts:'', log:'all', section:'', page:'', oldView:'all'};
const isEng=()=>document.body.classList.contains('engineer');
const off3D=()=>!!$('backup');
function originNotes(){
 return '<div class="originNote"><b>ETCH 300　/　3.4.0　独立教学仿真</b><p>封闭机柜、四个装载位置和侧护板参考北方华创 ACE E300 的公开产品图。可操作片盒只有 LP01。屏幕分区参考公开 Oxford RIE 教学操作资料。四腔调度、时序、告警、配方和维修判据均沿用本项目的教学内核。没有原厂软件或实体设备连接。</p><a href="https://www.naura.com/product/details_15_2469.html" target="_blank" rel="noopener">北方华创产品图 ↗</a>　<a href="https://bpb-us-w1.wpmucdn.com/sites.usc.edu/dist/a/194/files/2023/08/Oxford_RIE_SOP.pdf#page=7" target="_blank" rel="noopener">南加大 Oxford RIE 资料 ↗</a></div>';
}
function setDisplay(v){
 hmi.display=v==='solid'&&off3D()?'map':v;
 hmi.parts='';mimic=hmi.display==='pipe';showView();
}
function setMode(engineer){
 if(isEng()===engineer)return;
 document.body.classList.toggle('engineer',engineer);
 document.body.classList.toggle('teach',!engineer);
 hmi.follow=!engineer;
 setDisplay(engineer?'map':'solid');
 if(!engineer&&!off3D())selectView('all',false);
}
function eventVisible(e){
 return hmi.log==='all'||(hmi.log==='alarms'?['ALM','INT','HOLD','SHUTDOWN'].includes(e.type)||/报警|联锁|急停|超限/.test(e.msg):
  ['ENG','PM','MNT'].includes(e.type)||/验收|检修|压升|放行|验证|维修|复测|测量/.test(e.msg));
}
function conditions(m){
 const values=[
  ['控制电源','PWR',m.on&&!m.trip,'已上电且急停已释放'],
  ['自检完成','POST',m.ready,'启动自检结束'],
  ['公用工程','FAC',m.utilitiesOK,'各路公用工程信号均正常'],
  ['工艺供电','24V',m.switchOK,'低压控制线反馈有效'],
  ['高真空','VAC',m.high,'高真空系统运行反馈'],
  ['电容规预热','CM',m.warm>=900,'累计预热达到模型设定时间'],
  ['机械手回零','HOME',m.liftReady,'初始化时的归零反馈'],
  ['配方确认','RCP',m.approved,'当前循环已确认配方'],
  ['传片等压','ΔP',m.equal,'检查 LL、TM 和 PM 间的传片压力条件'],
  ['传片阀关闭','GV',!m.gate,'传片通道隔离'],
  ['晶圆到位','WFR',m.occupied,'晶圆位于当前工艺腔'],
  ['静电夹持','ESC',m.escV>=760&&m.clampV>=.96,'夹持状态与电压均满足模型条件'],
  ['背面氦气','HE',m.heP>=9.5&&m.heFlow<=9,'背冷压力与流量同时达标']
 ];
 return values.map(([label,tag,on,why])=>({label,tag,why,ok:m.on?!!on:null}))
}
function showPermits(){
 if(!$('dialog').open){
  modal('联锁状态　/　'+r.label,'<div id="permitRows"></div><p>按当前工步读取。传片、进气和射频的条件不同，未满足不一定表示报警。这里只读，实际操作仍由仿真联锁判定。</p>');
 }
 paintPermits()
}
function paintPermits(){
 if(!$('dialog').open||!$('permitRows'))return;
 markup('permitRows','<div class="ioTitle">'+timing(r.t)+'　'+r.status+'　'+(paused?'时钟暂停':'')+'</div>'+conditions(r).map(x=>`<div class="ioRow"><b>${x.tag}</b><strong>${x.label}</strong><em class="${x.ok?'ok':''}">${x.ok===null?'离线':x.ok?'满足':'未满足'}</em><span>${x.why}</span></div>`).join(''))
}
// Trace a room-temperature carrier through the two vacuum boundaries.
// The schematic reads the same motion phases as the robot model.
function waferArea(m){
 if(!m||m.trip)return '';
 if(['load','take'].includes(m.busy)){
  const t=m.busy==='load'?m.travel:1-m.travel;
  return m.atPort?'LP':t>.85?'LL':'EFEM'
 }
 if(m.moving){
   const t=m.busy==='send'?m.travel:1-m.travel;
   return t<.225?'LL':t>.779?'PM':'TM'
 }
 return m.occupied?'PM':m.wafer==='ll'?'LL':''
}
function drawPlant(){
 const ms=fleet?fleet.mods:[0,1,2,3].map(i=>i===r.pm?r:null);
 if(!$('stationMap')){
  const chambers=ms.map((m,i)=>`<button class="pmTile p${i}" data-monitor="${i}" id="panel${i}"></button>`).join('');
  markup('plant',`<div class="plantTitle"><b>TRANSFER　/　晶圆传送</b><span id="mapLot"></span></div>
  <div id="stationMap">${chambers}
   <button class="transit" data-hmi="tm"><strong>TM</strong><span id="mapTM"></span>
   <svg viewBox="0 0 150 98" aria-hidden="true"><g fill="none" stroke="#547080" stroke-width="2">
   <path d="M2 8h26L53 36M148 8h-26L97 36M2 89h26L53 62M148 89h-26L97 62"/>
   <circle cx="75" cy="49" r="36"/><circle cx="75" cy="49" r="31" stroke-dasharray="3 4"/>
   <g id="waferHand"><path d="M75 49L96 32L47 49" stroke="#98aebb" stroke-width="9" stroke-linecap="round"/><path d="M46 49H26l-5-8m5 8-5 8" stroke="#cfe4eb" stroke-width="4"/><circle cx="75" cy="49" r="10" fill="#567080"/></g>
   <circle id="tmDisc" cx="75" cy="49" r="16" fill="#fab845" stroke="#ffdf95"/></g></svg>
   <em id="mapBot"></em></button>
   <div class="locks"><button id="mapLL0" data-hmi="locks"></button><button id="mapLL1" data-hmi="locks"></button></div>
   <button data-hmi="carrier" id="mapEFEM"></button>
   <button data-hmi="carrier" id="mapLP"></button>
  </div>`);
 }
 write('mapLot',(off3D()?'无 WebGL · 2D　':'')+(fleet?'并行':'单片')+'　L'+r.lot+' / '+r.label+'　'+(r.on?units():'OFFLINE'));
 ms.forEach((m,i)=>{
    const on=m?.on,held=m&&(m.activeAlarm||m.trip),wafer=waferArea(m)==='PM',selected=i===r.pm;
    const stat=m?(m.trip?'EMO':!on?'OFF':m.activeAlarm?m.alarm.slice(0,4):fleet?statusPM(m):m.status):r.bays[i].enabled?'未调度':'隔离';
    const el=$('panel'+i);
    el.classList.toggle('selected',selected);
    el.classList.toggle('alarming',!!held);
    el.classList.toggle('running',!!(on&&!held&&(wafer||m.busy)));
    el.setAttribute('aria-pressed',String(selected));
    markup(el.id,`<div><b>PM0${i+1}</b><em>${stat}</em></div><div><span>${wafer?'<i class="waferDot"></i>'+m.wid.split('·').pop():m?.retired?'隔离':m?.trip?'待核':on?'空腔':'—'}</span><strong>${on?pr(m.pc):'—'}</strong></div><div><small>APC ${on?plain(m.v*100)+'%':'—'}</small><small>RF ${on?plain(m.forward,0)+' W':'—'}</small></div>`)
 });
 const vac=ms.find(m=>m?.moving),air=ms.find(m=>m&&['load','take'].includes(m.busy));
 const inArm=waferArea(vac)==='TM';
 write('mapTM',r.on?pr(r.tm):'—');
 write('mapBot',vac?(inArm?vac.wid:vac.label):r.trip?'EMO':r.on&&r.liftReady?'READY':'—');
 $('tmDisc').style.visibility=inArm?'visible':'hidden';
 const a=vac?(vac.busy==='send'?vac.travel:1-vac.travel):0;
 const angle=vac?(a<.42?-90:a>.58?[ -34,214,34,146 ][vac.pm]:-90+(a-.42)/.16*([56,-56,124,-124][vac.pm])):0;
 $('waferHand').setAttribute('transform','rotate('+angle+' 75 49)');
 for(let l=0;l<2;l++){
    const m=fleet?fleet.locks[l].owner:r.lock===l?r:null,id='mapLL'+l;
    $(id).classList.toggle('valveOn',!!m&&!!(m.llGate||m.lid));
    const stored=fleet&&r.on&&!m?fleet.locks[l].p:null;
    markup(id,'<b>LL-'+(l?'B':'A')+'</b><strong>'+(m?.on?pr(m.ll):stored!=null?pr(stored):'—')+'</strong><em>'+(waferArea(m)==='LL'?'● '+m.wid:m?.lid?'外门开':m?.llGate?'内阀开':m?.llPump?'抽气':m?'关闭':stored==null?'空闲':stored<.4?'真空待用':stored>=atm-1?'常压待用':'空闲')+'</em>')
 }
 markup('mapEFEM','<b>EFEM</b><span>'+(air?air.place+'　'+air.wid:r.on?(r.mapped?'片盒已映射':'等待映射'):'OFF')+'</span><i>'+(air?'BUSY':'')+'</i>');
 const slots=r.carrierSlots;
 markup('mapLP','<b>LP01</b><div class="miniSlots">'+slots.map((x,j)=>'<i class="'+x+'" title="'+String(j+1)+' · '+slotLabels[x]+'"></i>').join('')+'</div><span>在盒 '+slots.filter(x=>x!=='run').length+'/25</span>')
}
const partsBook={
 all:['all','01','整机与前端','正面的片盒装着晶圆。四个装载位只启用最左侧的 LP01。机柜背后有两道装载锁和四个并行工艺腔。','点击「剖视」看机柜内部，或点下一站。',()=> 'LP01　·　'+r.carrierSlots.filter(s=>s!=='run').length+' 片在盒'],
 face:['face','02','片盒 FOUP','片盒放在装载台上。设备先确认哪些槽有片，再让常压机械手取出一片。','片盒是一只容器，后面的工艺腔才负责刻蚀。',()=>r.mapped?'槽位已映射':'未完成映射'],
 ll:['ll','03','常压机械手与装载锁','机械手取片、对准，把晶圆送进 LL。装载锁像一道气闸，隔开外面的空气和内侧的真空。','每道锁一次接一片。外门关上后抽气，压力匹配才能开内阀。四腔并行时，优先用压力已合适的锁。',()=>r.lockId+'　'+(r.on?pr(r.ll)+' '+units():'未上电')],
 transfer:['transfer','04','真空传送 TM','真空机械手在锁室和工艺腔之间传片。单片只需进入选定的一间工艺腔。','四腔并行时，四个工艺腔共用一台真空机械手。',()=>r.lockId+'　→　'+r.label],
 pc:['pc','05','工艺腔 PM','静电吸盘固定晶圆，背氦帮助传热。工艺气体进入后，射频激发等离子体，仿真以光强变化表示刻蚀终点。','留意 RF 前向功率与反射功率。辉光和终点都是教学示意。',()=>r.label+'　'+(r.on?pr(r.pc)+' '+units():'未上电')],
 bay:['bay','06','气柜与质量流量控制器','每个 MFC 控制一条进气支路。点气柜中的 F-01 至 F-04，可以看该路的设定与回读。','稳压时，即使主气少供，压力也可能接近设定。对比流量和 APC 阀位。',()=>r.on?'F-01　'+plain(r.pv[0])+' sccm':'F-01　SF₆'],
 pump:['pump','07','泵组与节流阀','真空泵抽走气体，APC 通过改变节流阀开度调节腔压。进气减少时，控制器可以关小阀门来维持压力。','把阀位与同一配方、同一工步的健康腔比较。',()=>r.on?'APC　'+plain(r.v*100)+' %':'APC　待机'],
 panel:['panel','08','本机操作面板','面板显示当前腔的状态。上电、自动循环与急停和右侧按钮接到相同的模拟联锁。','回到整机，点「自动单片」。如果想自己控制各步，先点「上电」。',()=>r.status],
 guard:['face','02','侧面防护板','透明侧板围出片盒装载区域。它的位置参考公开产品图。','防护结构用于外观识别，在这套模型里不模拟开门。',()=> '装载区　/　示意'],
 spare:['face','02','备用装载口','当前单盒配方使用 LP01 的 25 个槽位。LP02、LP03、LP04 作为备用位置展示。','从「片盒」页可以查看 LP01 的槽位和目的腔。',()=> 'LP02 – LP04　OFFLINE']
};
function learn(k){
 if(isEng())return;
 const ch=k.startsWith('mfc')?Number(k.slice(3)):-1;
 const data=ch>=0?['bay','06','F-0'+(ch+1)+'　'+gasNames[ch]+' / MFC',
  '上游气源 → 质量流量控制器 → 工艺腔。设定是配方要求，回读是仪表反馈。误差可能来自供气，也可能来自仪表。',
  '稳态下结合压力和 APC 看偏差。关断的支路没有进气需求。',
  ()=> '配方 '+(r.config.open[ch]?r.config.flows[ch]:'关')+'　回读 '+(r.on?plain(r.pv[ch]):'—')+' sccm']:partsBook[k];
 if(!data)return;
 if($('dialog').open)$('dialog').close();
 if(!off3D()){setDisplay('solid');selectView(data[0]);}else setDisplay('map');
 hmi.parts=k;$('parts').scrollTop=0;hmi.live=data[5];
 const stage=+data[1];
 markup('parts',`<div class="coachHead"><span>部件导览　${data[1]} / 08</span><button data-hmi="exitLearn" aria-label="结束导览">×</button></div>
  <strong>${data[2]}</strong><p>${data[3]}</p><p>${off3D()&&stage===1?'当前浏览器未启用 WebGL，已切到二维总览。点击下一站继续。':data[4]}</p>
  <div id="partSignal"></div>
  ${data[0]==='bay'?'<div id="branchKeys">'+[0,1,2,3].map(j=>'<button data-learn="mfc'+j+'" class="'+(ch===j?'chosen':'')+'">F-0'+(j+1)+'</button>').join('')+'</div>':''}
  <div class="coachKeys"><button data-learn="${Object.keys(partsBook)[Math.max(0,stage-2)]}" ${stage===1?'disabled':''}>上一站</button>
  <button class="primary" ${stage===8?'data-hmi="finishLearn"':'data-learn="'+Object.keys(partsBook)[stage]+'"'}>${stage===8?'回到整机':'下一站 →'}</button></div>`);
 paintHMI()
}
function hmiHandle(d,btn){
 if(d.logmode){hmi.log=d.logmode;return true}
 if(d.learn){learn(d.learn);return true}
 if(d.trend){
   if(fleet)showTable=false;
   document.body.classList.remove('expanded');curve(d.trend);return true
 }
 if(d.monitor!=null){
   const i=Number(d.monitor);
   if(fleet)focusPM(i);
   else if(i===r.pm)tab(r.activeAlarm?'workorder':r.maintenance?'repair':'operate');
   else{tab('lot');result(r.deny('单片模式只有 '+r.label+' 在用。空闲时可在片盒页选择目的腔。'))}
   return true
 }
 if(!d.hmi)return false;
 switch(d.hmi){
  case 'eng':case 'teach':setMode(d.hmi==='eng');break;
  case 'process':case 'map':case 'solid':setDisplay(d.hmi);break;
  case 'locks':curve('vac');tab('lot');break;
  case 'carrier':tab('lot');break;
  case 'tm':setDisplay('pipe');partKey='gate';diagram();break;
  case 'follow':
   hmi.follow=!hmi.follow;pinTime=0;hmi.parts='';
   if(hmi.follow)followStep(false);
   break;
  case 'parts':if(hmi.parts)hmi.parts='';else learn('all');break;
  case 'finishLearn':if(!off3D())selectView('all');hmi.follow=true;pinTime=0;hmi.parts='';break;
  case 'exitLearn':hmi.parts='';break;
  case 'permits':showPermits();break;
  case 'intervene':if(r.trip)doAction('reset');else if(r.activeAlarm)tab('workorder');else if(r.fixed)tab('repair');else showPermits();break;
  case 'expand':document.body.classList.toggle('expanded');break;
 }
 return true
}
function paintHMI(){
 const eng=isEng(),two=off3D(),wide=document.body.classList.contains('expanded');
 if(two&&hmi.display==='solid')hmi.display='map';
 if(mimic)hmi.display='pipe';else if(hmi.display==='pipe')hmi.display=two||eng?'map':'solid';
 const map=hmi.display==='map',solid=hmi.display==='solid'&&!mimic&&!two;
 $('world').style.visibility=solid?'visible':'hidden';
 $('plant').hidden=!map;$('vishead').hidden=!solid;
 $('inspect').hidden=$('diagram').hidden=!mimic;
 $('zoom').hidden=$('viewTag').hidden=!solid;
 $('cap').hidden=!solid||!!hmi.parts;
 $('parts').hidden=eng||!hmi.parts;
 $('stage').classList.toggle('reading',!$('parts').hidden);
 $('learnParts').hidden=eng;$('permits').hidden=!eng;
 $('guide').hidden=eng;$('signalStrip').hidden=$('engLine').hidden=!eng;
 $('teachMode').setAttribute('aria-pressed',String(!eng));$('engMode').setAttribute('aria-pressed',String(eng));
 $('follow').setAttribute('aria-pressed',String(hmi.follow));write('follow',hmi.follow?'自动跟随':'自由观察');
 $('follow').title=hmi.follow?'下一步会自动切到动作部位。点击可固定当前视角':'视角已固定。点击恢复自动跟随';
 $('follow').hidden=eng;$('expand').setAttribute('aria-pressed',String(wide));write('expand',wide?'还原视图':'放大视图');
 write('learnParts',hmi.parts?'收起导览':'部件导览');
 $('cut').disabled=['ll','transfer','bay','pump','panel'].includes(view);
 $('cut').title=$('cut').disabled?'请在整机、正面或工艺腔视角切换剖视':'切换外罩或内部结构示意';
 write('cut',cut?'合盖':'剖视');
 els('.displaytabs button').forEach(b=>{
  const on=(b.dataset.hmi||'pipe')===hmi.display;
  b.setAttribute('aria-pressed',String(on));b.disabled=two&&b.dataset.hmi==='solid';
  if(b.disabled)b.title='此浏览器未启用 WebGL，已切换到可交互的二维总览'
 });
 if(solid)markup('viewTag','<small>CAM 0'+(Object.keys(camera).indexOf(view)+1)+'</small><b>'+({all:cut?'内部结构':'整机外观',face:cut?'前端剖视':'正面装载区',ll:'常压传片',transfer:'真空传送',pc:r.label+' · 工艺腔',bay:r.label+' · 气柜',pump:r.label+' · 泵组',panel:'本机操作屏'})[view]+'</b>');
 if(map)drawPlant();
 $('pvpanel').hidden=hmi.display!=='process';
 if(!$('pvpanel').hidden)drawProcess();
 if(hmi.parts&&$('partSignal'))write('partSignal',hmi.live());
 if(eng){
   const io=conditions(r);
   markup('qual',[0,2,4,9,11,12].map(i=>'<span title="'+io[i].label+'" class="'+(io[i].ok?'ready':'')+'">'+io[i].tag+'</span>').join(''));
   write('intervene',r.trip?'急停复位':r.activeAlarm?'报警详情':r.fixed?'放行记录':'I/O 详情');
   $('intervene').classList.toggle('alert',!!(r.trip||r.activeAlarm));
   markup('engLine','<span>'+r.label+'　P300 · Si</span><span>'+(r.busy?(phaseNames[r.busy]||r.status)+'　'+Math.floor(r.elapsed)+' s':r.status)+'</span><span>'+(!r.on?'OFFLINE':r.activeAlarm?'HOLD':r.maintenance?'SERVICE':r.auto?'AUTO':'MANUAL')+'</span>');
 }
 if(page==='log'){
   els('[data-logmode]').forEach(b=>b.classList.toggle('chosen',b.dataset.logmode===hmi.log));
   if(!r.events.some(eventVisible))markup('events','<p class="noevents">暂无对应事件</p>')
 }
 if(page==='workorder'){
   $('alarmHead').hidden=!r.activeAlarm;
   if(r.activeAlarm)write('alarmHead',r.label+'　'+r.alarm+'　/　'+(r.ack?'ACK 已确认':'待确认'))
 }
 if(hmi.section!==page||hmi.english!==eng){
   const idents=['INIT','LOT','PROC','RCP','ALM','MAINT','LOG'];
   els('#sections button').forEach((b,i)=>{const v=pages[b.dataset.tab],abbr=eng?'<small>'+idents[i]+'</small>':'';if(b.dataset.was!==String(eng)){b.innerHTML=abbr+v;b.dataset.was=String(eng)}});
   hmi.section=page;hmi.english=eng
 }
 paintPermits()
}
document.addEventListener('keydown',ev=>{
 if(ev.key!=='Escape'||$('novice').open||$('dialog').open)return;
 if(hmi.parts)hmi.parts='';else document.body.classList.remove('expanded');
 paintHMI()
});

// Channel values are read from current setpoints and readbacks, never from a fault key.
function drawProcess(){
 const gasRows=gasNames.map((name,i)=>['F-0'+(i+1)+'　'+name,'gas','sccm',r.target[i],r.pv[i],r.valves[i]?'OPEN':'CLOSE']);
 const heNote=r.heOn?'ON':'OFF';
 gasRows.push(['He · 背压','he','Torr',r.heOn?10:0,r.heP,heNote],['He · 补气','he','sccm','—',r.heFlow,heNote]);
 const cmd=r.rfCommand,meas=(v,d=1)=>!r.on||v==null?'—':plain(v,d);
 const current=[
  ['CHAMBER','pressure',units(),r.gas?pr(r.config.press):'—',pr(r.pc),r.gas?'AUTO':'—'],
  ['THROTTLE','apc','%',100*r.cmd,100*r.v,r.gas?'AUTO':r.hv?'OPEN':'—'],
  ['ICP / FWD','rf','W',cmd.src,r.forward,r.rf?'ON':'OFF'],
  ['BIAS / FWD','rf','W',cmd.bias,r.bforward,r.rf?'ON':'OFF'],
  ['ESC · 中心','temp','°C',r.config.center,r.tc,'T1'],
  ['ESC · 外圈','temp','°C',r.config.edge,r.te,'T2'],
 ];
 if(!$('ioFlow')){
  const table=(id,title,data)=>'<div class="ioPanel"><div class="ioCaption">'+title+'</div><div class="spRow"><b>信号 / 单位</b><span>SP</span><span>PV</span><em>状态</em></div>'+data.map(([name,trend,unit],i)=>'<button class="spRow" data-trend="'+trend+'" id="'+id+i+'"></button>').join('')+'</div>';
  markup('pvpanel','<div class="plantTitle" id="pProc"></div><div id="ioFlow">'+table('gasRow','01　GAS DELIVERY　/　进气',gasRows)+table('loopRow','02　PROCESS　/　腔体',current)+'</div><div id="auxPV"></div><div class="ioLegend">SP 设定　·　PV 回读　·　点击通道查看趋势　<span id="simClock"></span></div>');
 }
 markup('pProc','<b>'+r.label+'　/　P300 · Si</b><span>'+r.status+'　'+(r.trip?'EMO':!r.on?'OFFLINE':paused?'PAUSED':'LIVE')+'</span>');
 function renderRows(id,rows){
  rows.forEach(([name,trend,unit,sp,pv,note],i)=>{
   const show=x=>r.on?typeof x==='number'?plain(x):x:'—';
   const key=id+i;
   markup(key,'<b>'+name+'<small>'+unit+'</small></b><span>'+show(sp)+'</span><span>'+show(pv)+'</span><em>'+(r.on?note:'—')+'</em>');
   $(key).classList.toggle('monitoring',chart===trend&&!showTable&&!document.body.classList.contains('expanded'))
  })
 }
 renderRows('gasRow',gasRows);renderRows('loopRow',current);
 markup('auxPV',[['RF 反射',meas(r.reflected)+' W'],['BIAS 反射',meas(r.breflected)+' W'],['ESC',meas(r.escV,0)+' V'],['N₂ 吹扫',meas(r.n2)+' sccm'],['OES',meas(r.oes)+' a.u.']].map(([l,v])=>'<span>'+l+'<strong>'+v+'</strong></span>').join(''));
 write('simClock',timing(r.t))
}
