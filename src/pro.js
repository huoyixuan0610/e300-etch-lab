let fleet=null,cmp='gas',showTable=false;
const pmKey=i=>'PM0'+(i+1);
function resetPro(){
 pendingDebrief=replayFleet=null;
 shelvedSingle=shelvedFleet=null;
 fleet=null;showTable=false;cmp='gas';prev=prevMode='';prevPass=false;archiveView=archiveSeen=null;probe=null;debt=0;paused=false;
 document.body.classList.remove('fleet');$('fast').disabled=false;
}
function fleetStop(k){
 if(k==='stop'){
  fleet.emergency();paused=false;deadline=0;tab('workorder');cmp='live';showTable=true;
 }else if(fleet.trip)modal('复位前核对',`<p>四个腔已停止，${fleet.slots.filter(x=>x==='hold').length} 个隔离槽位。急停时片位仅按末次传感器信号记录。</p><p>请先导出本批记录。复位将清空单片、四腔和进阶实验的进度，丢弃未处理工单，回到冷机。复位不算维修通过。</p><button data-pro="export">导出批次</button> <button data-ui="confirm" class="primary">确认清场并复位</button>`);
 refresh()
}
function focusPM(i,where){
 const unit=r.unitPa;r=fleet.mods[i];r.unitPa=unit;
 $('diagnosis').value='';$('branch').value=/^F101|^G103/.test(r.alarm)?'0':'-1';
 pinTime=performance.now()+13000;prev=prevMode='';prevPass=false;archiveSeen=archiveView=null;deadline=0;probe=null;
 if(where)tab(where);else tab(r.activeAlarm?'workorder':r.maintenance||r.mode!=='work'||r.pass?'repair':'operate');
 if(!r.activeAlarm)curve('apc',false);
}
// No unprocessed wafer remains. Keep the repair in place until the operator reruns validation.
function requestCheckLot(){
 modal(r.label+' · 验证片待换盒',`<p><b>LP01 当前片盒已无待加工晶圆。</b>本次检修已保留，验证尚未开始。</p>
 <div class="proBox" id="lotAdvice" role="status"></div>
 <div class="acts"><button data-ui="close">返回维修</button><button class="primary" data-pro="swap">换入下一盒</button></div>`)
}
function updateLotDialog(z){
 if(!$('dialog').open)return;
 const swap=$('dialog').querySelector('[data-pro="swap"]');
 if(!swap)return;
 const ready=z.freeToChange;
 swap.disabled=!ready;
 if(!$('lotAdvice'))return;
 const count=z.slots.filter(x=>x==='run').length;
 write('lotAdvice',ready?'现在可点「换入下一盒」。换盒后请再点「运行验证片」。':
  paused?'仿真已暂停。请返回维修，点「继续」，等待在途晶圆回片。':
  count?'还有 '+count+' 片在途。全部回片、各腔空闲后，换盒按钮会自动启用。':'等待其余工艺腔结束当前操作。换盒按钮将在各腔空闲后自动启用。')
}
// Each exercise owns its simulation clock. The inactive one never receives ticks.
let shelvedSingle=null,shelvedFleet=null;
function saveExercise(){
 const draft=els('#form input,#form select').map(e=>[e.id,e.value,e.checked]);
 return {r,fleet,cmp,showTable,paused,debt,page,chart,view,cut,mimic,partKey,archiveView,archiveSeen,
   pace:$('speed').value,branch:$('branch').value,diagnosis:$('diagnosis').value,draft}
}
function resumeExercise(s){
 ({r,fleet,cmp,showTable,paused,debt,cut,mimic,partKey,archiveView,archiveSeen}=s);
 document.body.classList.toggle('fleet',!!fleet);
 $('dialog').close();$('speed').value=s.pace;write('unit',units());fill(r.config);
 for(const [id,value,checked] of s.draft){
   const e=$(id);if(!e)continue;
   if(e.type==='checkbox')e.checked=checked;else e.value=value
 }
 $('branch').value=s.branch;$('diagnosis').value=s.diagnosis;
 prevMode=r.mode;prevPass=r.pass;prev=r.busy;probe=null;deadline=tracePin=0;
 hmi.display=mimic?'pipe':isEng()?'map':'solid';hmi.parts='';view=s.view;model.cut(cut);model.setView(view);showView();tab(s.page);curve(s.chart,false);
 pinTime=fleet?Infinity:performance.now()+10000;last=performance.now()
}
function blockedSwitch(){
 const why=r.trip?'单片练习已急停，请先复位。':r.resumeFault?'急停后仍有未处理的片位记录，请先上电核对。':
   !r.utilitiesOK?'请先在「开机」页恢复公用工程。':'';
 if(!why)return false;
 modal('暂时不能切换到四腔','<p>'+why+'</p><p>原有记录仍在，处理完再点「四腔并行」。</p><button class="primary" data-ui="close">返回单片</button>');
 return true
}
function teamMenu(){
 if(!fleet){
  if(blockedSwitch())return;
  if(shelvedFleet){
    const z=shelvedFleet.fleet;
    modal('四腔并行 · 返回原批次',`<p>第 ${z.lot} 盒已完成 ${z.finished} 片，待加工 ${z.raw} 片。四腔保留切走时的配方和工单。</p>
     <p>切换后单片练习会保留。${shelvedFleet.paused?'四腔原本已暂停，返回后可点「继续」。':''}</p>
     <button data-pro="resumeFleet" class="primary">返回四腔批次</button>`);return
  }
  modal('四腔并行 · 新批次',`<div class="batchPicker">
   <p>${r.on||r.fault||r.t?'切换后保留单片进度。点「并行调度 → 返回单片」可接着练。':'四个腔将从冷机自动启动。'} 共享 25 片晶圆，使用已写入的配方。</p>
   <div class="batchNormal"><div><b>正常生产</b><small>先看四个腔自动运行，不注入故障。</small></div><button class="primary" data-pro="normal">正常批次</button></div>
   <div class="batchFault"><b>故障练习</b><small>默认让 PM02 出现供气不足。只想正常运行请选上方按钮。</small>
   <div class="batchOptions">${picker(1,'supply')}<button data-pro="start">启动所选工单</button></div></div>
   <small>80 L　/　${rnd(r.total)} sccm　/　${rnd(r.config.press*mt,2)} mTorr　/　${r.config.source} + ${r.config.bias} W</small>
   </div>`)
 }else{
  modal('四腔调度',`<p>同一片盒串行传送，腔内独立加工。停止派片后会完成在途生产，验证片仍可运行。</p><div class="proBox">${picker(r.pm,'blind')}<button data-pro="nextFault" class="primary">下一片注入</button></div><p>点腔号切换。只允许隔离未持片、无工单的闲置腔。</p>${fleet.mods.map((m,i)=>`<div class="line"><button data-pick="${i}">${m.label}</button> ${statusPM(m)} · ${m.cycles} 片 <button data-park="${i}" ${m.busy&&m.waitFor!=='lid'||m.reserved||m.fault||m.fixed||m.mode!=='work'||m.nextFault||fleet.trip?'disabled':''}>${m.retired?'恢复派片':'隔离闲置腔'}</button></div>`).join('')}<div class="line"><button data-pro="swap" ${fleet.freeToChange?'':'disabled'}>换入下一盒</button><button data-pro="sheet">查看记录</button><button data-pro="table">四腔对比</button></div>${shelvedSingle&&!fleet.trip?'<div class="swapSession"><span>切换后保留本批进度和工单</span><button data-pro="single">返回单片</button></div>':''}`)
 }
}
function picker(i,sel){
 return `<select id="pchoice" aria-label="工单目标腔">${[0,1,2,3].map(j=>`<option value="${j}" ${j===i?'selected':''}>${pmKey(j)}</option>`).join('')}</select> <select id="fchoice" aria-label="工单类型">${[['blind',['随机盲测']],...Object.entries(defects),...(!fleet?[['pair',['相邻两腔少供']],['all',['四腔同时少供']]]:[])].map(([k,[v]])=>`<option value="${k}" ${k===sel?'selected':''}>${v}</option>`).join('')}</select>`
}
function statusPM(m){
 return m.trip?'急停':m.activeAlarm?m.alarm.slice(0,4)+(m.hold?' 观察':' 锁定'):m.fixed?'待放行':m.mode==='safe'?'隔离退片':m.maintenance?m.busy?'压升测量':'检修隔离':m.mode==='check'?'验证片':m.retired?'已隔离':m.nextFault?'工单待执行':m.busy==='queue'?'排队 '+routing[m.waitFor].split(' · ')[1]:m.busy?phaseNames[m.busy]:'待机'
}
function sheet(){
 modal('整机批次记录',`<div class="line"><b>LP01 · 批 ${fleet.lot}　累计出片 ${fleet.finished}</b><button data-pro="export">导出 CSV</button></div><p>当前盒　未派 ${fleet.raw}　加工完成 ${fleet.slots.filter(x=>x==='done').length}　隔离 ${fleet.slots.filter(x=>x==='hold').length}　验证 ${fleet.slots.filter(x=>x==='check').length}　已派未结 ${fleet.slots.filter(x=>x==='run').length}</p><table><thead><tr><th>批次 / 时刻</th><th>腔号</th><th>槽</th><th>动作</th></tr></thead><tbody>${fleet.log.map(x=>`<tr><td>L${x.lot} / ${timing(x.time)}</td><td>${x.pm}</td><td>${x.slot||'—'}</td><td>${x.msg}</td></tr>`).join('')}</tbody></table>`)
}
function proExport(){
 const h=['类别','取样秒','腔号','槽位','事件或步骤','PC_Pa','F01_sccm','APC_pct','基线_pct','He_Torr','源反射_W','外减中_摄氏度','批次','F01设定_sccm','偏离设定_sccm'];
 const lines=fleet.log.map(x=>['记录',x.time,x.pm,x.slot,x.msg,'','','','','','','',x.lot]);lines.push(...fleet.samples);
 for(const m of fleet.mods){
  for(const [k,x] of Object.entries({实时:point(m),最近稳气:m.match.gas,最近主刻:m.match.main,首报快照:m.caseData,报警稳气:m.captured.gas})){
   if(x)lines.push([k,x.t,m.label,x.slot,x.stage,x.pc,x.flow,x.v,x.base,x.he,x.ref,x.temp,x.lot,x.set,x.flow-x.set])
  }
  if(m.mode==='check')m.windows.forEach((q,i)=>lines.push(['验证中',m.t,m.label,m.slot+1,'窗口 '+(i+1)+(q.ok?' 合格':' 失败'),q.p,q.flow,q.v,'','','','',m.lot]));
 }
 const csv=[h,...lines].map(v=>h.map((_,i)=>'"'+String(v[i]??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='ETCH300_3.4.0_L'+fleet.lot+'_'+Math.floor(fleet.t)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function handlePro(d,btn){
 if(d.lab)return labAction(d);
 if(d.ui==='reference'){modal('ETCH 300 · 参数依据与模型边界',originNotes()+sourceView(r));return true}
 if(d.pro==='launch'){teamMenu();return true}
 if(d.pro==='single'){
  if(!fleet||!shelvedSingle||fleet.trip)return true;
  shelvedFleet=saveExercise();resumeExercise(shelvedSingle);shelvedSingle=null;return true
 }
 if(d.pro==='resumeFleet'){
  if(fleet||!shelvedFleet||blockedSwitch())return true;
  shelvedSingle=saveExercise();resumeExercise(shelvedFleet);shelvedFleet=null;return true
 }
 if(d.pro==='start'||d.pro==='normal'){
  if(fleet||shelvedFleet||blockedSwitch())return true;
  const i=+$('pchoice').value,k=d.pro==='start'?$('fchoice').value:'',q=new Fleet(r.config,r.fastWarm);
  if(!q.begin(i,k)){modal('无法开批','<p>供气类和盲测工单要求 F-01 已开启且至少为 50 sccm。请修改配方。</p>');return true}
  shelvedSingle=saveExercise();fleet=q;last=performance.now();fill(r.config);mimic=false;hmi.parts='';hmi.display=isEng()?'map':'solid';$('dialog').close();document.body.classList.add('fleet');paused=false;debt=0;showTable=true;cmp='gas';
  focusPM(k?i:0,'startup');selectView('all',false);pinTime=Infinity;return true
 }
 if(!fleet)return false;
 const close=()=>{if($('dialog').open)$('dialog').close()};
 if(d.pick!=null||d.bay!=null){close();focusPM(+(d.pick??d.bay));return true}
 if(d.cmp){cmp=d.cmp;return true}
 if(d.park!=null||d.svc!=null){
  const m=fleet.mods[+(d.park??d.svc)];if(!fleet.park(m))result(r.deny('工单须验收放行，在途片应先完成'));close();return true
 }
 if(d.pro==='nextFault'){
  const m=fleet.mods[+$('pchoice').value];if(fleet.queueFault(m,$('fchoice').value)){close();focusPM(m.pm);result(true,m.label+' 已安排下片工单')}
  else modal('无法加入工单','<p>确认目标腔未隔离、没有待处理工单。供气类要求 F-01 不低于 50 sccm。</p>');return true
 }
 if(d.pro==='feed'){fleet.dispatch=!fleet.dispatch;fleet.note(null,fleet.dispatch?'恢复派片':'停止新派片 · 在途继续');return true}
 if(d.pro==='release'){
  const brief=prepareDebrief(fleet,r);
  const ok=fleet.release(r);if(ok){if(brief)pendingDebrief=brief;cmp='gas';showTable=true;tab('operate');result(true,r.label+' 已恢复生产资格')}else result(r.deny('尚未达到放行条件'));return true
 }
 if(d.pro==='sheet'||d.ui==='travelLog'){sheet();return true}
 if(d.pro==='swap'||d.ui==='swap'){if(fleet.change()){close();result(true,r.maintenance&&r.choice?'新片盒已载入，请点「运行验证片」':'新片盒已载入')}else result(r.deny('需等待本批无在途片且无待加工槽'));return true}
 if(d.pro==='export'){proExport();return true}
 if(d.pro==='table'||d.pro==='trace'){close();showTable=d.pro==='table';return true}
 if(d.do==='check'||d.ui==='go'&&r.next==='check'&&!paused){
  if(!fleet.raw){requestCheckLot();return true}
  cmp='main';showTable=true
 }
 if(d.ui==='go'&&!paused&&!r.trip&&r.fixed){return handlePro({pro:'release'},btn)}
 if(d.ui==='go'&&!paused&&!r.trip&&r.mode==='work'){teamMenu();return true}
 if(d.arm){if(!fleet.queueFault(r,d.arm))result(r.deny('暂不能添加。请确认工单和 F-01 设定'));else result(true,'下片注入已安排');return true}
 if(d.util||d.start||d.act||d.ui==='abort'||d.ui==='component'&&partAction!=='stop'){result(r.deny('并行练习由调度器接管，手动练习请重新开始'));return true}
 return false
}
function matchTable(){
 if(!showTable)return;
 els('[data-cmp]').forEach(b=>b.classList.toggle('active',b.dataset.cmp===cmp));
 const a=fleet.mods.map(m=>cmp==='live'?point(m):m.match[cmp]||null);
 const gates={pc:rig300.band,flow:rig300.flowBand[0],v:2.5,he:.5,ref:Math.max(3,r.config.source*.06),temp:5};
 const limits={},summary=compareStage(a);
 for(const key of Object.keys(metrics)){
  const list=a.filter(Boolean).map(x=>x[key]).sort((x,y)=>x-y);
  if(list.length>=3&&cmp!=='live')limits[key]=.5*(list[Math.floor((list.length-1)/2)]+list[Math.floor(list.length/2)]);
 }
 markup('mhead','<tr>'+['工艺腔','当前状态','槽 / 取样','腔压 '+units(),'F-01 sccm','APC %','He Torr','反射 W','ΔT °C'].map(t=>'<th>'+t+'</th>').join('')+'</tr>');
 markup('mrows',a.map((x,i)=>{
  const m=fleet.mods[i],warn=!!m.activeAlarm;
  const cells=Object.keys(metrics).map(k=>{
   if(!x)return '<td>—</td>';
   const center=cmp==='live'?null:k==='flow'?x.set:k==='v'?x.base:limits[k];
   const d=center==null?null:x[k]-center,over=d!==null&&Math.abs(d)>gates[k];
   const prev=m.history[cmp];
   const label=k==='flow'?'配方设定':k==='v'?'模型基线':'中位数';
   const past=prev&&prev.t<x.t?' · 本腔上次完片 '+plain(prev[k]*(k==='pc'?factor():1),2):'';
   const v=k==='pc'?pr(x.pc):plain(x[k],k==='ref'||k==='he'?2:1);
   const val=k==='pc'?factor():1;
   return `<td class="${over?'out':''}" title="${d==null?'暂不比较':label+' '+plain(center*val,2)+past+' · 差 '+plain(d*val,2)+' · 界限 ±'+plain(gates[k]*val,2)}">${over?d>0?'↑ ':'↓ ':''}${v}</td>`
  }).join('');
  return `<tr class="${m===r?'picked':''} ${warn?'isAlarm':''}" data-selectpm="${i}"><td><button data-pick="${i}">${m.label}</button></td><td>${statusPM(m)}</td><td>${x?(x.slot?'W'+String(x.slot).padStart(2,'0'):'—')+' / '+Math.floor(x.t)+'s':'待取样'}</td>${cells}</tr>`
 }).join(''));
 write('matchInfo',cmp==='live'?'实时快照 · 步骤可能不同，不判差。点击腔号进入操作区。':(summary.common?'四腔同向偏离，先核对共用条件':summary.n?'F-01 偏离 '+summary.bad+' / '+summary.n+' 腔':'等待同阶段数据')+' · 流量比设定，阀位比基线，其余 ≥3 腔比中位数。近 5 点，非同步。')
}
function teamUI(){
 $('teamBar').hidden=!fleet;$('matching').hidden=!showTable;$('trace').hidden=showTable;$('reTable').hidden=!fleet;
 $('freePM').hidden=!r.fixed;$('lotPro').hidden=!!fleet;
 write('proLaunch',fleet?'并行调度':'四腔并行');
 if(!fleet){
  for(const b of els('#form input,#form select,#form button'))b.disabled=false;
  $('stopFeed').disabled=false;write('foot','300 mm　/　单片练习　·　教学模型　/　禁止用于真实设备操作');return
 }
 const z=fleet,ms=z.mods;
 updateLotDialog(z);
 if(r.maintenance&&r.next==='check'&&!r.busy&&!z.raw&&!paused){
  write('hint',z.freeToChange?'无待加工晶圆。请先换盒，再运行验证片。':'无待加工晶圆，等待本批回片后换盒。');
  write('go','查看换盒')
 }
 if(r.mode==='work'&&r.retired&&!r.fixed&&!r.trip)write('state','调度隔离');
 if(r.mode==='work'&&!r.trip&&r.fault)write('alarmcard','本腔工单已启用。请观察实时工况，等待异常证据。');
 if(r.mode==='work'&&r.fixed&&!r.trip)write('alarmcard','三窗口及终点通过。请在维修页人工放行。');
 if(!paused&&!r.trip)write('mode',r.maintenance?'检修':r.activeAlarm?'联锁':r.mode==='check'?'验证片':r.fixed?'待放行':r.retired?'隔离':'并行');
 write('stopFeed',z.dispatch?'停止派片':'恢复派片');$('stopFeed').disabled=z.trip;
 write('lotMini',`LP01 · L${z.lot}　未派 ${z.raw} / 25　累计完成 ${z.finished}　有片腔室 ${ms.filter(m=>m.occupied).length}/4`);
 markup('pmNav',ms.map(m=>`<button data-pick="${m.pm}" class="${m===r?'here':''} ${m.activeAlarm?'red':m.retired?'amber':''}"><i></i>${m.label}　${m.cycles} 片　${m.activeAlarm?m.alarm.slice(0,4):m.fixed?'待放行':m.retired?'隔离':m.occupied?(m.rf?'RF ON':'有片'):m.reserved?'在途':'待机'}</button>`).join(''));
 write('foot','共享资源　'+z.locks.map((l,i)=>(i?'LL-B':'LL-A')+' '+(l.owner?.label||'空闲')).join('　')+'　EFEM '+(z.res.efem?.label||'空闲')+'　TM '+(z.res.tm?.label||'空闲')+'　·　仿真值，禁止用于真机');
 $('power').disabled=true;$('auto').disabled=true;$('auto').querySelector('b').textContent=r.label+' 并行';
 for(const b of els('[data-util],[data-start],[data-act],[data-do=pm],[data-do=down],#form input,#form select,#form button:not([data-ui=steps]),[data-ui=abort]'))b.disabled=true;
 $('fast').disabled=true;$('swap').disabled=!z.freeToChange;
 if(r.mode==='work'&&!r.trip&&!paused){
  write('step',r.label+'　'+statusPM(r));write('go',r.fixed?'人工放行':z.freeToChange?'更换片盒':'并行调度');$('go').disabled=false;
  write('hint',r.fixed?'三窗口合格，完成退片。放行后才会接收生产片。':z.freeToChange?'本批已结束，可在并行调度页换盒。':r.nextFault?'下片工单排队中':r.busy?r.io+'　'+Math.floor(r.elapsed)+' s':r.retired?'已从生产调度隔离':z.dispatch?'本片结束后自动派片。':'已停派，在途片继续加工。')
 }
 if(r.activeAlarm&&r.hold&&!paused){write('hint','RF 已关。保留模拟通气观察 '+Math.ceil(r.hold)+' s，结束后可退片。');document.querySelector('[data-do=safe]').disabled=true;if(r.next==='safe'&&r.hyp)$('go').disabled=true}
 if(r.mode==='work'&&!r.trip&&!r.fixed&&!r.fault){
  $('blind').disabled=!!r.nextFault||r.retired;els('#injects button').forEach(b=>b.disabled=$('blind').disabled);
  write('alarmcard',r.nextFault?'下一片工单已排队，等待进片。':'选择工单后，本腔下一片自动注入。');
 }
 if(r.activeAlarm&&/^F101|^G103/.test(r.alarm)&&r.hyp)$('branch').value='0';
 if(r.mode==='check'&&!paused)write('hint','验证片 · '+r.io+'　其余可用腔继续加工。');
 if(r.pass&&r.fixed)write('message','PASS　'+r.label+' 验证完成 · 等待人工放行');
 if(page==='lot'){
   els('[data-bay]').forEach((b,i)=>{b.disabled=false;markup(b.id,ms[i].label+'　'+ms[i].cycles+' 片<br>'+statusPM(ms[i]))});
   els('[data-svc]').forEach((b,i)=>{const m=ms[i];b.disabled=m.reserved||m.mode!=='work'||!!m.fault||!!m.nextFault||m.fixed||m.trip||!!m.busy&&m.waitFor!=='lid';b.textContent=m.retired?'恢复':'隔离'});
   write('routeNote','黄色表示已预订，蓝色表示已取走，绿色表示加工完成。点腔号查看该腔。')
 }
 if(!z.owns(r))write('val1','—');
 if(z.trip)write('hint','本批锁定，点复位核对在途片。');
 matchTable()
}
document.addEventListener('click',ev=>{
 const row=ev.target.closest('[data-selectpm]');
 if(row&&fleet&&!ev.target.closest('button')){focusPM(+row.dataset.selectpm);refresh()}
});
