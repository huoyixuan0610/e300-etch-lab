// Each exercise runs its own instances. No coupling to the production demo or its recipes.
const deskViews=['drift','line','qual'];
let bench={};
function resetDesk(){bench={}}
const pickOne=arr=>arr[Math.floor(Math.random()*arr.length)];
const switches21=(label,key,items,value)=>`<label>${label}<select id="sel-${key}">${Object.entries(items).sort(([a],[b])=>Number.isFinite(+a)&&Number.isFinite(+b)?+a-(+b):0).map(([k,s])=>`<option value="${k}" ${String(value)===k?'selected':''}>${s}</option>`).join('')}</select></label>`;
const op=(key,label,enabled=true,primary=false)=>`<button data-task="${key}" ${enabled?'':'disabled'} class="${primary?'primary':''}">${label}</button>`;
const dnum=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—';
function pane21(id,title,tag,main,aside,run){
 return `<div class="work21" id="course21" data-zone="${id}">
 <div class="head21"><strong>${title}</strong><span>${tag}</span></div>
 <div class="split21"><div class="main21">${main}</div><div class="side21">${aside}</div></div>
 <div class="bottom21"><span>独立模拟批次 · 默认配方 · 仅供教学　刷新或重开前请导出</span>${op('save21','导出实验记录',!!run)}</div>
 <div role="status" id="alert21"></div></div>`
}
function field21(title,body,bad=false){return `<div class="info21 ${bad?'warn21':''}"><strong>${title}</strong>${body}</div>`}
function table21(headers,rows){
 return `<div class="grid21"><table><thead><tr>${headers.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
}
function event21(o){
 return '<div class="log21">'+o.log.slice().reverse().map(x=>'<div>'+x+'</div>').join('')+'</div>'
}
function pick21(key,options,title='情景'){
 return switches21(title,key,{blind:'随机盲测',...options},bench[key]?.pick||'blind')
}
function plot21(run){
 const rows=run.rows,lim=rows.at(-1).t-run.start,peak=Math.max(12,...rows.map(a=>a.cf));
 const w=530,h=111,xx=a=>42+(a.t-run.start)*w/lim,yy=y=>h-y*90/peak;
 return `<svg class="plot21" viewBox="0 0 592 141" role="img" aria-label="流量累积和与阈值，横坐标从进气开始">
 <g stroke="#c3d2dd" stroke-width="1"><path d="M42 18V111H572" fill="none"/>
 ${[.25,.5,.75,1].map(t=>`<path d="M${42+t*w} 16v95" stroke-dasharray="3 4"/>`).join('')}</g>
 <path d="M42 ${yy(10)}H572" stroke="#b45115" stroke-width="1.6" stroke-dasharray="6 3"/>
 <polyline fill="none" stroke="#056968" stroke-width="2.4" points="42,111 ${rows.map(a=>xx(a)+','+yy(a.cf)).join(' ')}"/>
 <circle cx="572" cy="${yy(rows.at(-1).cf)}" r="4" fill="#056968"/>
 <g fill="#405970" font-size="13" text-anchor="middle"><text x="19" y="114">0</text><text x="21" y="${yy(10)+4}" fill="#994300">10</text>
 ${[0,.25,.5,.75,1].map(t=>`<text x="${42+t*w}" y="132">${dnum(t*lim)}s</text>`).join('')}</g></svg>`
}
function drift21(o){
 const controls=`<div class="ctrl21">${pick21('drift',driftKinds)}
 ${switches21('幅度','pct',{'0.5':'0.5%','1':'1%','2':'2%','3':'3%','5':'5%'},o?.pct??3)}
 ${switches21('形成时间','secs',{0:'瞬变',30:'30 s',60:'60 s',90:'90 s'},o?.secs??0)}
 ${switches21('噪声','noise',{1:'1×',2:'2×'},o?.noise??2)}
 ${op('newDrift',o?'重新运行':'运行单片',true,true)}</div>`;
 if(!o)return pane21('drift','01　流量看起来正常，真的正常吗？','F-01　/　180 sccm',controls+field21('先做一组对照','选「实际少供」并运行。保留 3% 和瞬变，换成「少供且回读正常」再运行。同一组噪声下，哪一次没有出现 F101？')+field21('再做盲测','抽题后先看趋势，再分别查看无流、低档和高档的回读与独立估算。两档差值接近时考虑零点，差值随流量增加时考虑比例。'),' <h4>本课要看三个数</h4>设定值是希望送多少气。回读值是仪表报出的数。压升估算提供另一份证据，同样会受误差影响。<hr>幅度相对 180 sccm 定义。随机题隐藏原因，可能抽到正常对照。',false);
 const u=o.run,last=o.readings.at(-1),done=!!o.answer;
 const diff=(a,b)=>dnum(a-b,2);
 const main=controls+`<div id="chart21"><div class="legend21"><b>流量累积和　·　从进气开始</b><span>虚线为报警阈值 10</span></div>${plot21(u)}
 <div class="legend21"><span>本轮 ${o.pct}%　${o.secs?'用 '+o.secs+' s 形成':'瞬变'}　${o.noise}×</span><strong>${u.alarm?u.alarm+'　首报 +'+dnum(u.delay)+' s':'全片未报警'}</strong></div></div>`+
 (last?`<h4>隔离量测　·　第 ${o.readings.length} 轮　/　sccm</h4>${table21(['设定','回读','回读 − 设定','压升估算','估算 − 设定'],last.rows.map(x=>[x.q,dnum(x.pv,2),diff(x.pv,x.q),dnum(x.flow,2),diff(x.flow,x.q)]))}<small>温差 ${last.temp} °C　标准源偏差 ${last.ref}%　|　偏差完全形成后的独立量测。零点附近可能略小于零。</small>`:field21('下一步　检查零点和两档','报警只提供线索。看第 0、90 和 180 sccm 三点，比较回读和压升估算。'))+
 (done?field21(o.answer===o.kind?'初判符合工单':'初判需要修正','工单为「'+driftKinds[o.kind]+'」。'+({gain:'差值随流量增大，零点附近正常。',offset:'即使无流仍有正偏移。',normal:'小幅差别可能来自测量噪声。',short:'回读和独立估算都偏低。',masked:'反馈接近指令，独立估算偏低。'})[o.kind],o.kind!==o.answer):'');
 const settings=`<h4>独立压升复核</h4><div class="ctrl21">
 ${switches21('温差 °C','temp',{'-2':'−2',0:'0',2:'+2'},last?.temp??0)}
 ${switches21('标准源偏差','ref',{'-1':'−1%',0:'0%',1:'+1%'},last?.ref??0)}
 ${op('measure',last?'重测三点':'测零点与两档',!done,!last)}</div>`;
 const side=(done?'':settings+'<small>温差相对 25 °C 参照。更改后点重测。多次平均不能消除系统偏差。</small>')+
 (done?`<h4>复测</h4>${op('correct','恢复基准并复测',!o.retest,true)}${o.retest?field21(o.retest.pass?'对照通过':'请复查','高档回读 '+dnum(o.retest.rows[2].pv,2)+'，估算 '+dnum(o.retest.rows[2].flow,2)+'。'+(o.retest.alarm||'新噪声下全片未报警。'),!o.retest.pass):'<p>恢复已知正常状态，重新测量并用新噪声跑一片。</p>'}`:
 `<h4>根据证据下判断</h4><div class="ctrl21">${switches21('初判','guess',{none:'选择一个原因',...driftKinds},'none')}${op('guess','提交初判',!!last,true)}</div>`);
 return pane21('drift','01　微漂移与仪表回读','固定噪声种子 '+o.seed,main,side,true)
}
const lineKinds={up:'公共供气',local:'单腔入口',both:'两处叠加'};
function manifold21(o){
 const q=o?.data;
 return `<svg class="plot21" viewBox="0 0 610 151" role="img" aria-label="公共母管与四条入口，展示同负载复核结果">
 <path d="M305 42V63M80 88V63H530V88M230 63V88M380 63V88" stroke="#55778d" fill="none" stroke-width="4"/>
 <rect x="185" y="5" width="240" height="38" fill="#123550" rx="3"/>
 <text text-anchor="middle" x="305" y="30" fill="white" font-size="16">母管指数　${q?dnum(q.index,2):'待测'}</text>
 ${[0,1,2,3].map(i=>{
  const v=q?.values[i],x=80+150*i,bad=Number.isFinite(v)&&Math.abs(v-180)>=4,c=bad?'#a6490d':'#0e6760';
  return `<rect x="${x-64}" y="88" width="128" height="57" fill="${bad?'#fff0dd':'#e6f2f4'}" rx="3" stroke="${c}"/><text x="${x}" y="109" fill="${c}" text-anchor="middle" font-size="14" font-weight="bold">${pmKey(i)}</text><text x="${x}" y="133" fill="${c}" text-anchor="middle" font-size="16">${q?dnum(v)+' sccm':'待测'}</text>`
 }).join('')}</svg>`
}
function line21(o){
 const controls=`<div class="ctrl21">${pick21('line',lineKinds)}${op('newLine',o?'另开一批':'启动四腔',true,!o)}</div>`;
 const h='02　共用气路与局部异常',tag='四腔　/　同一供气源';
 if(!o)return pane21('line',h,tag,controls+manifold21()+field21('从哪里开始查？','同一配方下，四个腔分时进气。先区分几路出现异常。再停派隔离，用相同负载逐路复核。'),'<h4>三种工单</h4>公共供气偏弱、单腔入口受限、两处同时异常。<hr>可先选「两处叠加」。修一次后再查看四个入口，定位仍未恢复的支路。<hr>此批次与原四腔练习独立。',false);
 const st=o.stage,action=(s,k,t)=>op(k,t,st===s,true);
 const main=controls+`<div id="lineDiagram">${manifold21(o)}<small>上图为逐路复核。下表保留初始快照，各腔进气时刻和共用负载可能不同。</small>
 ${table21(['工艺腔','首报','流量 sccm','腔压 mTorr','APC 开度','验证片'],o.initial.map((a,i)=>{
 let m=o.f.mods[i];return [pmKey(i),a.alarm||'—',dnum(a.flow),dnum(a.pc*mt,2),dnum(a.v)+'%',!a.alarm?'无需':m.epd&&m.windows.length===3?'3/3 回槽':'待复测']
 }))}</div>`+field21('复核规则','各路轮流加载 180 sccm。母管指数须高于 90，四路与目标的差值均须小于 4 sccm。无量纲教学指数。');
 const hint={isolate:'先停派、隔离并等待在途片回槽。',probe:'请在同一负载下，分别复核四路。',service:'先看母管，再看偏低的单路。每次处理后都要复核。',test:'四路已恢复，给原报警腔各跑一片验证片。',release:'三个窗口、终点和回槽均合格，等待人工放行。',done:'已放行。四腔均已复产。',blocked:'仍有异常，禁止放行。'}[st];
 const side=`<h4>当前步骤</h4><strong>${hint}</strong><div class="ops21">
 ${st==='isolate'?action('isolate','isolate','停派与隔离'):''}
 ${st==='probe'?action('probe','probe','逐路复核'):''}
 ${st==='service'?switches21('处理位置','part',{up:'共用调压支路',0:'PM01 入口',1:'PM02 入口',2:'PM03 入口',3:'PM04 入口'},'up')+action('service','repairLine','处理所选位置'):''}
 ${st==='done'?field21('本批结案',lineKinds[o.kind]+'，共处理 '+o.repairs+' 次。'):action('test','validateLine','运行各腔验证片')+action('release','releaseLine','人工放行')}
 </div>${event21(o)}`;
 return pane21('line',h,tag,main,side,true)
}
function wafer21(q){
 const pos=[[109,99],[109,39],[170,99],[109,159],[48,99]];
 return `<svg viewBox="0 0 220 200" aria-label="五点模拟速率" role="img"><circle cx="109" cy="99" r="94" fill="#e7f2f7" stroke="#7399b2"/><circle cx="109" cy="99" r="61" stroke="#7e9eb3" stroke-dasharray="3 5" fill="none"/>
 ${pos.map(([x,y],i)=>{
 const v=q?.rates[i],c=!q?'#5f7687':v<95||v>105?'#a44b17':'#0c756b';
 return `<circle cx="${x}" cy="${y}" r="24" fill="${c}"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="white" font-size="14">${q?dnum(v):['中','北','东','南','西'][i]}</text>`
 }).join('')}<path d="M102 193l7 -6 7 6" stroke="#7399b2" fill="white"/></svg>`
}
function qual21(o){
 const q=o?.sheets.at(-1),st=o?.stage;
 const controls=`<div class="ctrl21">${pick21('qual',{ok:'维护后密封正常',leak:'维护后压升超限'})}${op('newQual',o?'另开一批':'运行至维护到期',true,!o)}</div>`;
 const title='03　预防性维护与放行',tag='PM02　/　模拟控片';
 const head=`<div class="sample21">${wafer21(q)}<div><h4>${q?'最近一张控片　'+q.slot:'五点量测　/　等待控片'}</h4>
 ${table21(['检查项','结果','示例要求'],[['颗粒增量',q?'+'+q.particles:'—','≤ 5 个'],['平均速率',dnum(q?.mean,2),'95–105'],['不均匀度',dnum(q?.nu,2)+(q?'%':''),'≤ 3%'],['信号窗口',q?q.windows+'/3':'—','3/3']])}
 <small>速率单位 nm/min。五点图为合成数据。</small></div></div>`;
 if(!o)return pane21('qual',title,tag,controls+head+field21('先试一次提前验收','第一个批次建议在压升通过后，先不跑陪片，直接测控片。设备信号合格，就能恢复生产吗？'),'<h4>术语</h4>PM 指预防性维护。PM02 指第二个工艺腔。<hr>陪片用于模拟腔壁恢复，控片用于模拟质量检查。<hr>阈值和历史时长均为教学设定。实验没有实体清洗操作。',false);
 const notes={due:'到期片已回槽，PM02 已停止接收生产片。',leak:'待做空腔压升检查。',seal:'压升超限，须复查后重测。',ready:'可跑陪片或测控片。先跑至少一张陪片，再用新控片验收。',release:'最后一次控片合格，等待人工放行。',done:'PM02 已恢复生产并正常回片。',blocked:'设备信号未通过，维持隔离。'};
 const main=controls+`<div id="qualSheet"><div class="legend21"><strong>到期时 RF 累计 ${dnum(o.dueAt/3600,3)} / 10 h</strong><span>陪片 ${o.condition}　控片 ${o.sheets.length}　压升 ${dnum(o.rr,3)} mTorr/min</span></div>
 ${head}${field21(q?(q.ok?'最近一次质量合格':'最近一次质量未通过'):'待验收',notes[st],st==='seal'||st==='blocked'||(q&&!q.ok))}</div>
 <small>示例门槛为压升 0 至 0.30 mTorr/min，至少一张陪片。RF 已预置 9 h 59 min 30 s。其他腔累计生产 ${o.f.finished-o.m.cycles} 片。</small>`;
 const side=`<h4>维护工单</h4><div class="ops21">
 ${st==='due'?op('clean','完成模拟维护',true,true):''}
 ${st==='leak'?op('checkLeak','空腔压升检查',true,true):''}
 ${st==='seal'?op('reseal','复查模拟密封',true,true):''}
 ${st==='done'?'':op('season','跑一张陪片',st==='ready')+op('monitor','测一张控片',st==='ready')+op('releaseQual','人工放行',st==='release',true)}
 </div>${event21(o)}`;
 return pane21('qual',title,tag,main,side,true)
}
function deskHTML(id){return ({drift:drift21,line:line21,qual:qual21})[id](bench[id])}
function deskReport(id,o){
 const lines=['ETCH 300 3.2.0　离线教学实验　'+new Date().toLocaleString(),'所有结果为模拟数据。'];
 if(id==='drift'){
   lines.push('F-01 180 sccm　种子 '+o.seed+'　噪声 '+o.noise+'×　设定幅度 '+o.pct+'%　形成时间 '+o.secs+' s',
   o.run.alarm?o.run.alarm+' 首报 +'+dnum(o.run.delay)+' s':'未报警');
   for(const p of o.readings)lines.push('温差 '+p.temp+' °C　标准源偏差 '+p.ref+'%　设定 / 回读 / 估算 (sccm)',...p.rows.map(x=>[x.q,dnum(x.pv,3),dnum(x.flow,3)].join(' / ')));
   if(o.answer)lines.push('初判 '+driftKinds[o.answer]+'　题目 '+driftKinds[o.kind]);
   if(o.retest)lines.push('恢复基准复测 '+(o.retest.pass?'通过':'未通过'));
   lines.push('进气秒数,设定_sccm,回读_sccm,腔压_Pa,APC_pct,流量CUSUM',...o.run.rows.map(a=>[a.t-o.run.start,a.sp[0],a.flow[0],a.pc,a.v,a.cf].map(v=>dnum(v,4)).join(',')))
 }else{
   lines.push(...o.log);
   if(id==='qual')for(const q of o.sheets)lines.push(q.slot+'　五点 nm/min '+q.rates.map(v=>dnum(v,2)).join(' / '));
   if(id==='line'){
    if(o.stage==='done')lines.push('工单 '+lineKinds[o.kind]);
    o.initial.forEach((a,i)=>lines.push(pmKey(i)+'　'+(a.alarm||'无报警')+'　'+dnum(a.flow,2)+' sccm　'+dnum(a.v,2)+'%'))
   }
 }
 return lines
}
function deskAction(d){
 const id=$('course21').dataset.zone,key=d.task,o=bench[id],val=name=>$('sel-'+name).value;
 try{
   if(key==='save21'){labFile(({drift:'微漂移',line:'共用气路',qual:'维护放行'})[id],deskReport(id,o));return}
   if(key.startsWith('new')){
     const pick=val(id),kind=pick!=='blind'?pick:pickOne(id==='drift'?Object.keys(driftKinds):id==='line'?Object.keys(lineKinds):['leak','ok']);
     const next=id==='drift'?new DriftCase(kind,+val('pct'),+val('secs'),+val('noise')):id==='line'?new HeaderCase(kind):new QualCase(kind==='leak');
     next.pick=pick;bench[id]=next
   }else{
     const handlers={measure:()=>o.measure(+val('temp'),+val('ref')),guess:()=>o.decide(val('guess')),correct:()=>o.verify(),
      isolate:()=>o.isolate(),probe:()=>o.probe(),repairLine:()=>o.repair(val('part')),validateLine:()=>o.validate(),releaseLine:()=>o.release(),
      clean:()=>o.clean(),checkLeak:()=>o.checkLeak(),reseal:()=>o.reseal(),season:()=>o.wafer('season'),monitor:()=>o.wafer('qual'),releaseQual:()=>o.release()};
     handlers[key]()
   }
   const top=$('dialog').scrollTop;labView(id);$('dialog').scrollTop=top
 }catch(e){write('alert21',e.message);$('alert21').scrollIntoView({block:'nearest'})}
}
