// Offline workbench. No network, no persistence and no connection to equipment.
const quizItems=[
 ['腔压保持在 20 mTorr，腔里还有气体流动吗？',['肯定没有','进气和排气可同时进行','只有排气'],1,'压力稳定只说明气体收支接近平衡。看教学指导书第 11 页的对照读数。'],
 ['设定 150，回读 150，阀位比原来小。能判定少供吗？',['不能，先看设定有没有改','能，只要阀位下降','能，原来设定是 180'],0,'先对照教学指导书第 11 页的调参练习。应比较当时的设定与反馈。'],
 ['四个腔都显示 126 sccm，设定均为 180。下一步看什么？',['挑一个腔当标准','读数一致就放行','核对设定、历史记录与共用条件'],2,'四个数可以一起偏低。横向对照能漏掉共同偏移。'],
 ['同一高档设定 180，回读 126。校核容积后压升反算 180，优先核对哪里？',['回读通道','过滤支路','直接调高流量'],0,'在单故障假设下，独立压升支持实际流量达标。'],
 ['验证片三个窗口都合格，尚未确认终点。现在能放行吗？',['可以，平均值已达标','等终点和回片，四腔模式再人工放行','清空记录就可以'],1,'本模型还要求有效终点与回片。实片质量不在仿真验收内。']
];
let quizAnswers=[],quizDone=false;
function labView(section){
 const sections={home:'操作路线',power:'射频对照',vol:'压升误差',quiz:'五题自测',drift:'微漂移',line:'共用气路',qual:'维护放行'};
 const menu=Object.entries(sections).map(([id,text])=>`<button data-lab="${id}" class="${id===section?'active':''}">${text}</button>`).join('');
 let body=deskViews.includes(section)?deskHTML(section):'';
 if(section==='home'){
   const cold=!fleet&&!r.on&&!r.trip&&!r.fault&&r.mode==='work'&&r.utilitiesOK&&!r.resumeFault;
   body=`<div class="pathRow"><b>01</b><div><strong>压力正常，进气就正常吗？</strong><p>从四腔并行观察 F-01 和排气阀。可选相邻两腔或四腔一起少供。稳气表和主刻表分开看。</p></div><button data-lab="many">四腔并行</button></div>
   <div class="pathRow"><b>02</b><div><strong>相同报警，四种部件原因</strong><p>单片自动开机。F101 后先在故障页确认并初判，再隔离退片。到维修页校核容积，做两档测试，再选部件。误修会被复测拦住。</p></div><button data-lab="hide" class="primary" ${cold&&r.config.open[0]&&r.config.flows[0]===180?'':'disabled'}>开始部件盲测</button></div>
   <div class="pathRow"><b>03</b><div><strong>把你的证据讲给别人听</strong><p>学完新手教学后做一次自测。五题全部选完再看解析，盲测和自测都可以导出本次记录。</p></div><button data-lab="quiz">开始自测</button></div>
   <div class="labNotice"><b>独立实验</b>　上方选「微漂移」「共用气路」或「维护放行」。三项各用独立模拟批次，切换标签保留进度。<br>${cold?'部件盲测要求第一路启用，设定 180 sccm。可用默认配方。':'部件盲测须从单片冷机开始。保留当前进度请关闭本窗口。另开一个网页可并排实验。'}<br>本页对照实验独立运行。页面刷新会清除当前记录。仅限离线教学。</div>`
 }
 if(section==='power'){
   const points=runPowerSweep();
   body=`<h3>只调源功率，观察主刻到终点的时间</h3><p>三个独立实例运行默认配方。偏置 100 W，目标压力 20 mTorr，主刻参考 45 s。条形长度表示时间，从零起算。</p>
    <div class="bars">${points.map(q=>`<div><strong>${q.source} W</strong><div><i style="width:${100*q.seconds/60}%"></i></div><b>${q.alarm||plain(q.seconds,2)+' s'}</b></div>`).join('')}</div>
    <div class="labNotice">净源功率均值依次为 ${points.map(q=>plain(q.net,1)).join('、')} W。这里以固定 800 W 为参考，扣除反射功率，再累计模拟刻蚀进度。模拟光强进入终点区间并持续约 1.2 s 后切到过刻。</div>
    <p>这是同一模型的灵敏度实验。功率指数由教学模型指定，无法由这里推断实片刻蚀速率、深度或最佳功率。可到配方页只改源功率，完片后在记录页找“主刻”。</p>`
 }
 if(section==='vol'){
   body=`<h3>同样的流量，容积填错会怎样？</h3><p>模型送入 180 sccm。切换测量实际参与的容积，比较按 80 L 估算和用独立标准支路校核的结果。</p>
   <div class="labNav">${[60,80,100].map(n=>`<button data-lab="size" data-n="${n}">${n} L</button>`).join('')}</div><div id="volResult"></div>
   <p>本例固定温度和标态，使用扣背景后的斜率。独立标准支路只在这个仿真实验里使用，假定其流量可信。若温度改变或标准失准，校核仍可能偏离。</p>`
 }
 if(section==='quiz'){
   const count=quizAnswers.filter(Number.isInteger).length,grade=quizItems.filter((a,i)=>a[2]===quizAnswers[i]).length;
   body=`<h3>${quizDone?'答对 '+grade+' / 5　·　请看每题依据':'先做完五题，提交后看解析'}</h3>`+
   quizItems.map(([title,choices,ok,why],i)=>`<fieldset><legend>${i+1}　${title}</legend>${choices.map((op,k)=>`<label><input type="radio" name="q${i}" data-question="${i}" value="${k}" ${quizDone?'disabled':''} ${quizAnswers[i]===k?'checked':''}>${op}</label>`).join('')}${quizDone?`<p class="labNotice">${quizAnswers[i]===ok?'正确':'再想一想'} · ${choices[ok]}。${why}</p>`:''}</fieldset>`).join('')+
   (quizDone?'<button data-lab="saveQuiz">导出答题记录</button> <button data-lab="repeat">重新答题</button>':`<button class="primary" id="gradeBtn" data-lab="grade" ${count<5?'disabled':''}>提交答案　${count} / 5</button>`);
 }
 modal('进阶实验　/　ETCH 300 3.4.0',`<section class="lab"><div class="labNav">${menu}</div>${body}</section>`);
 if(section==='vol')labVolume(100)
}
function labVolume(n){
 els('[data-lab=size]').forEach(b=>b.classList.toggle('active',+b.dataset.n===n));
 const s=180*std/n,cal=100*std/n,corr=100*std/cal;
 markup('volResult',`<div class="bars">
 <div><strong>按 80 L</strong><div><i style="width:${s*80/std/2.5}%;background:#b96024"></i></div><b>${plain(s*80/std,1)}</b></div>
 <div><strong>校核后</strong><div><i style="width:${s*corr/std/2.5}%"></i></div><b>${plain(s*corr/std,1)}</b></div></div>
 <div class="labNotice">净压升率 ${plain(s*mt,2)} mTorr/s。按 80 L 得 ${plain(s*80/std,1)} sccm，偏差 ${plain(100*(80/n-1),1)}%。<br>标准支路 100 sccm 产生 ${plain(cal*mt,2)} mTorr/s。两次净压升率相除再乘 100，得到 ${plain(s/cal*100,1)} sccm。</div>`)
}
document.addEventListener('change',e=>{
 const q=e.target.dataset.question;
 if(q==null||quizDone)return;
 quizAnswers[+q]=+e.target.value;
 const n=quizAnswers.filter(Number.isInteger).length;
 $('gradeBtn').disabled=n!==5;write('gradeBtn','提交答案　'+n+' / 5')
});
function labFile(name,lines){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
 link.download='ETCH300_3.4.0_'+name+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function labAction(d){
 const k=d.lab;
 if(['home','power','vol','quiz',...deskViews].includes(k))labView(k);
 if(k==='size')labVolume(+d.n);
 if(k==='grade'&&quizAnswers.filter(Number.isInteger).length===5){quizDone=true;labView('quiz')}
 if(k==='repeat'){quizAnswers=[];quizDone=false;labView('quiz')}
 if(k==='saveQuiz'&&quizDone)labFile('五题自测',['ETCH 300 3.4.0　离线教学自测　'+new Date().toLocaleString(),...quizItems.map(([q,c,i,why],j)=>[j+1,q,'本次选择 '+c[quizAnswers[j]],'参考 '+c[i],why].join('　'))]);
 if(k==='many')teamMenu();
 if(k==='hide'){
   const pick=a=>a[Math.floor(Math.random()*a.length)];
   $('dialog').close();
   if(result(r.beginInquiry(pick(Object.keys(componentNames)),pick([60,80,100])),'部件盲测已开始')){paused=false;tab('startup')}
 }
 if(k==='pulse'){
   const sp=+d.n;
   if(result(r.test(sp===100?4:0,sp))){paused=false;curve('vac',false);refresh(true)}
 }
 if(k==='final'){paused=false;doAction('check')}
 if(k==='fix')result(r.repairPart(d.key),'已模拟检修，请复测高档');
 if(k==='tips'&&r.inquiry)r.inquiry.help=!r.inquiry.help;
 if(k==='ticket'&&r.inquiry)exportTicket(r.inquiry);
 return true
}
function lineEvidence(q){
 return q?[q.sp,plain(q.pv,2),plain(q.nominal,2),plain(q.flow,2),plain(q.inlet,1),plain(q.loss,1)].join(' / '):'待测'
}
function exportTicket(a){
 const rows=['ETCH 300 3.4.0　模拟工单　'+new Date().toLocaleString(),'初判 '+(defects[a.firstGuess]?.[0]||'未提交'),'设定 / 回读 / 80 L 估算 / 校核后估算（sccm） / 入口指数 / 过滤压差指数'];
 for(const [i,x] of a.history.entries())rows.push('第 '+(i+1)+' 次 · 估容 '+plain(x.volume,2)+' L',lineEvidence(x.low),lineEvidence(x.high),componentNames[x.k],'复测 '+lineEvidence(x.after),x.after?x.ok?'高档通过':'高档未通过':'尚未复测');
 if(!a.complete)rows.push('本轮低档 '+lineEvidence(a.current[90]),'本轮高档 '+lineEvidence(a.current[180]));
 if(a.complete)rows.push('模拟工单对应措施 '+componentNames[a.cause],'练习成绩 '+r.scored.score,'主刻终点 '+r.epdSeconds+' s　已回片');
 r.windows.forEach((w,i)=>rows.push('窗口 '+(i+1)+'　'+(w.ok?'通过':'失败')+'　F01 '+plain(w.flow,2)+' sccm　腔压 '+plain(w.p*mt,2)+' mTorr'));
 rows.push(a.complete?'教学验收通过。无实片质量测量。':'教学验收未完成。');
 labFile('部件盲测',rows)
}
function labPanels(){
 const a=r.inquiry,el=$('labRepair');
 el.hidden=!a||!(r.maintenance||r.pass||r.mode==='check');
 if(el.hidden)return;
 if(a.complete){
   markup('labRepair',`<div class="labNotice">初判${a.initialMiss?'与预设类别不同，扣 10 分':'符合类别'}。${componentNames[a.cause]}后通过，检修 ${a.history.length} 次。每多检修一次扣 20 分。<br>三个窗口、终点与回片仅验证设备信号。未测颗粒、速率或面内均匀性。</div><button data-lab="ticket">导出盲测记录</button>`);
   return
 }
 if(r.mode==='check'){markup('labRepair','正在验证片上检查主刻、终点与回片。');return}
 $('repbody').hidden=true;
 const measuring=!!r.busy,locked=!!a.fix,low=a.current[90],high=a.current[180];
 const pulse=(sp,label,block)=>`<button data-lab="pulse" data-n="${sp}" ${measuring||block?'disabled':''}>${label}</button>`;
 const last=a.history.at(-1);
 const text=measuring?'正在测量 · '+r.io+'　'+Math.floor(r.elapsed)+' s':a.post?'高档恢复。继续验证片。':locked?'已处理，点击修后复测。':last&&!last.ok?'修后未通过。查看修后行，重新选择。':!a.volume?'先用独立标准支路校核参与压升的容积。':!low||!high?'依次测低档、高档。流量单位 sccm。':'比较回读与校核后的流量（sccm），再查入口和压差。';
 // Keep the transient timer out of the button markup.
 if(!paused&&r.maintenance){write('hint',text);write('go',measuring?'测量中':a.post?'运行验证片':'查看取证');$('go').disabled=measuring}
 const row=(title,q)=>`<tr><td>${title}</td>${q?[q.pv,q.nominal,q.flow,q.inlet,q.loss].map(x=>'<td>'+plain(x,1)+'</td>').join(''):'<td colspan="5">待测</td>'}</tr>`;
 markup('labRepair',`<b>F-01　部件盲测</b>　${a.volume?'估容 '+plain(a.volume,1)+' L':'标准 100 sccm'}
 <div class="labOps">${pulse(100,'校核容积',locked||!!a.volume)}${pulse(90,'测 90',!a.volume||locked)}${!locked?pulse(180,'测 180',!a.volume):pulse(180,'修后复测',!!a.post)}</div>
 <table><thead><tr><th>设定</th><th>回读</th><th>按 80 L</th><th>校核后</th><th>入口</th><th>压差</th></tr></thead><tbody>${row('90',low)}${row('180',high)}${last?.after?row('修后',last.after):''}</tbody></table>
 <p id="labReadout" role="status"></p>
 <div class="tip">入口、过滤压差是教学指数。 <button class="link" data-lab="tips">${a.help?'收起提示':'查看判断提示'}</button><div ${a.help?'':'hidden'}>入口低于 80 先查上游，高档压差大于 12 先查过滤。两档都少约三成查供给增益，估算正常而回读低查回读。仅本练习适用。</div></div>
 ${locked?'':'<div class="partGrid">'+Object.entries(componentNames).map(([k,title])=>`<button data-lab="fix" data-key="${k}" ${!low||!high||measuring?'disabled':''}>${title}</button>`).join('')+'</div>'}
 <div class="labOps"><button data-lab="ticket">导出盲测记录</button><button data-ui="reports" ${r.reports.length?'':'disabled'}>曲线</button><button class="primary" data-lab="final" ${a.post&&!measuring?'':'disabled'}>运行验证片</button></div>`);
 write('labReadout',text)
}
