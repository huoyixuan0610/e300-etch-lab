const $=id=>document.getElementById(id),els=sel=>[...document.querySelectorAll(sel)];
const write=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
const markup=(id,s)=>{if($(id)._sent!==s){$(id).innerHTML=s;$(id)._sent=s}};
const plain=(v,d=1)=>Number(v).toFixed(d), units=()=>r.unitPa?'Pa':'mTorr',factor=()=>r.unitPa?1:mt;
function nice(x){return x>9999?Math.round(x).toString():x>=100?plain(x,1):x>=1?plain(x,2):x<.001&&x>0?x.toExponential(1):plain(x,4)}
const pr=x=>nice(x*factor());
let r=new Station(),speed=1,paused=false,cut=false,mimic=false,view='all',page='startup',chart='vac',pinTime=0,tracePin=0;
const camera={all:'整机',face:'正面',ll:'EFEM',transfer:'真空传送',pc:'工艺腔',bay:'气柜',pump:'泵组',panel:'机台屏'};
const pages={startup:'开机',lot:'片盒',operate:'工艺',set:'配方',workorder:'故障',repair:'维修',log:'记录'};
const charts={vac:'真空',gas:'流量',pressure:'腔压',apc:'阀位',rf:'射频',match:'匹配',oes:'终点',he:'背氦',temp:'温区',cusum:'CUSUM'};
const commands={vac:'启动泵组',lid:'打开外门',load:'取片对准',close:'关闭外门',ll:'锁室抽气',gate:'开传片阀',send:'送片',isolate:'关传片阀',chuck:'ESC / He',gas:'进气稳压',strike:'启动配方',release:'ESC 解吸',back:'回片',vent:'回压',take:'取片'};
const alias={open:'lid',shut:'close',backgate:'gate',seal:'isolate'};
const buttons=(id,list,att)=>markup(id,Object.entries(list).map(([k,v])=>`<button data-${att}="${k}">${v}</button>`).join(''));
buttons('views',camera,'view');buttons('sections',pages,'tab');buttons('charts',charts,'chart');buttons('keys',commands,'act');
for(const [id,ix,attr] of [['injects',0,'arm'],['fixes',1,'fix']])buttons(id,Object.fromEntries(Object.entries(defects).map(([k,v])=>[k,v[ix]])),attr);
$('fixes').insertAdjacentHTML('beforeend','<button data-fix="review" hidden>复核片位与联锁</button>');
buttons('starts',Object.fromEntries(startup.map(k=>[k,phaseNames[k]])),'start');buttons('supplies',utilities,'util');
markup('diagnosis','<option value="">选择故障假设</option>'+Object.entries(defects).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join(''));
$('fast').onchange=()=>{if(!r.on)r.fastWarm=$('fast').checked};
const rail=['上电抽气','装片传送','夹片稳压','起辉预刻','主刻蚀','过刻吹扫','解吸回片','卸片'];
const ri=[0,8,15,17,19,20,22,26];
markup('rails',rail.map(x=>`<span>${x}</span>`).join(''));
markup('meters',Array.from({length:8},(_,i)=>`<div><small id="label${i}"></small><b id="val${i}">—</b></div>`).join(''));
const fields={press:'腔压',source:'源功率 W',bias:'偏置 W',main:'主刻参考 s',over:'过刻 s',duty:'偏置占空比 %',center:'中心 °C',edge:'外圈 °C'};
markup('gasform',gasNames.map((g,i)=>`<label><input type="checkbox" id="en${i}">F-0${i+1} ${g}<input type="number" min="0" max="${rig300.mfcMax[i]}" required step="any" id="f${i}"></label>`).join(''));
markup('cfg',Object.entries(fields).map(([k,v])=>`<label><span id="lab${k}">${v}</span><input type="number" required step="any" id="x${k}"></label>`).join('')+'<button type="button" data-ui="default">默认值</button>');
function fill(a){
 gasNames.forEach((g,i)=>{$('en'+i).checked=a.open[i];$('f'+i).value=a.flows[i]});
 for(const k in fields)$('x'+k).value=k==='press'?rnd(a.press*factor(),6):a[k];
 $('noise').value=a.noise;$('k').value=String(a.k).slice(1);write('labpress','腔压 '+units())
}
fill(r.config);
$('form').onsubmit=e=>{
 e.preventDefault();if(fleet){result(r.deny('并行批次期间配方已锁定'));return}const a={flows:gasNames.map((_,i)=>+$('f'+i).value),open:gasNames.map((_,i)=>$('en'+i).checked),noise:+$('noise').value,k:+$('k').value};
 for(const k in fields)a[k]=+$('x'+k).value;
 a.press/=factor();if(Math.abs(a.press-rig300.minP)<1e-6)a.press=rig300.minP;if(Math.abs(a.press-rig300.maxP)<1e-6)a.press=rig300.maxP;
 result(r.set(a),'已写入配方，下一次稳压时生效');refresh()
};
const model=makeMachine($('world'),area=>{
 if(/^pm[0-3]$/.test(area)){
   const i=Number(area.slice(2));
   if(i!==r.pm&&!fleet){
     tab('lot');result(r.deny('PM0'+(i+1)+' 未参与当前单片练习。当前目的腔为 '+r.label+'，可在空闲时从片盒页选择。'));
     refresh();return
   }
   if(fleet&&i!==r.pm)focusPM(i);
   selectView('pc');refresh();return
 }
 if(area==='spare'||area==='guard'){if(isEng())return tab('lot');learn(area);return}
 if(area.startsWith('mfc')){if(isEng()){tab('set');curve('gas');refresh()}else learn(area);return}
 if(['power','auto','stop'].includes(area)){const b=$(area);if(!b.disabled)b.click()}
 else selectView(({lid:'ll',load:'ll',gate:'transfer',screen:'panel',pump:'pump',bay:'bay',chamber:'pc'})[area]||'all')
});
function selectView(k,manual=true,instant=false){
 if(manual){pinTime=0;mimic=false;hmi.display='solid';hmi.parts=''}
 if(k==='all'||k==='face'||k==='panel'){cut=false;model.cut(false)}
 if(k==='pc'||view==='pc'){cut=k==='pc';model.cut(cut)}
 view=k;model.setView(k,instant,!manual&&instant&&hmi.follow&&!isEng()&&!fleet?r.busy:'');showView()
}
function showView(){
 const two=$('views').hidden;$('world').style.visibility=mimic?'hidden':'visible';$('inspect').hidden=$('diagram').hidden=!mimic;$('zoom').hidden=two||mimic;
 $('schematic').classList.toggle('on',mimic);write('schematic','管路图 P&ID');
 els('[data-view]').forEach(x=>x.classList.toggle('chosen',!mimic&&x.dataset.view===view));
 $('cut').classList.toggle('on',cut);if(mimic)diagram()
}
function tab(k){
 page=k;for(const key in pages)$(key).hidden=k!==key;
 els('#sections button').forEach(x=>x.classList.toggle('chosen',x.dataset.tab===k));$('pages').scrollTop=0
}
function curve(k,manual=true){
 if(manual)tracePin=performance.now()+18000;
 chart=k;els('[data-chart]').forEach(x=>x.classList.toggle('chosen',x.dataset.chart===k))
}
let partKey='pc',partAction='';
const gv=x=>x==null?'—':pr(x);
function diagram(){
 const on='#047859',off='#657e91',navy='#143753',g=r.gauges,U=units();
 const pipe=(d,b)=>`<path d="${d}" stroke="${b?on:'#8497a6'}" fill="none" stroke-width="3.2"/>`;
 const obj=(id,body)=>`<g data-part="${id}" style="cursor:pointer">${body}</g>`;
 const txt=(x,y,s,size=15,fill=navy)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle">${s}</text>`;
 const valve=(id,x,y,b,name,vert=0)=>obj(id,`<g transform="translate(${x},${y}) rotate(${vert})"><path d="M-11 -8L11 8V-8L-11 8Z" fill="${b?on:off}" stroke="#fff"/><rect x="-15" y="-13" width="30" height="26" fill="transparent"/></g>`+txt(x+(vert?37:0),y+(vert?5:-14),name,13,b?on:off));
 const node=(id,x,y,w,h,l,a,b,active)=>obj(id,`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${active?'#e0f5ec':'#fff'}" stroke="${partKey===id?'#1669c5':active?on:'#91a6b6'}" stroke-width="${partKey===id?3:1.5}"/>`+txt(x+w/2,y+19,l,15)+txt(x+w/2,y+39,a,15,active?on:navy)+(b?txt(x+w/2,y+59,b,13):''));
 const live=r.on,pc=r.pc,load=r.ll,raw=r.bypass,slow=pc>25000,vent=r.busy==='vent',lf=r.llPump;
 let s=pipe('M115 169 H402 M486 169 H767',r.gate)+pipe('M542 169H781',r.hv)+pipe('M819 197V306',r.backing)+pipe('M510 218 V271 H756 V241 H819',raw);
 s+=pipe('M118 229 V305',lf)+pipe('M21 42H74V114',vent)+pipe('M441 83V115',r.valves.some(Boolean)||r.n2)+pipe('M437 218V318',r.heOn);
 s+=node('ll',24,111,188,116,r.lockId+'　装载锁',gv(g.ll)+' '+U,'Pirani · '+(r.lid?'门开':'门关'),lf)+txt(118,201,r.wafer==='ll'?'● '+waferMM+' mm 晶圆':'空载',15);
 s+=node('pc',345,109,210,118,r.label+'　工艺腔',pr(pc)+' '+U,'CM '+gv(g.cm)+'  /  PEN '+(g.pen===null?'保护':gv(g.pen)),r.gas||r.lit)+txt(450,192,(r.lit?'● 起辉':'○ 未起辉')+' · '+(r.occupied?waferMM+' mm':'空载'))+txt(450,214,'OES '+plain(r.oes)+' · 余量 '+plain(r.film,0)+'%',13);
 s+=valve('gate',233,169,r.llGate,'LL')+valve('gate',323,169,r.pmGate,'PM')+txt(277,155,'TM',12)+txt(278,193,pr(r.tm),13)+txt(278,212,r.moving?'传送中':'HOME',12);
 s+=valve('ll',118,266,lf,lf?(load>25000?'慢抽':'快抽'):'隔离',90)+node('ll',35,306,170,50,'LL PUMP',lf?'RUN':'STOP','',lf);
 s+=txt(36,24,'N₂',14)+valve('vent',74,73,vent,vent?(load<12000?'慢充':'快充'):'VENT',90);
 s+=pipe('M211 83H353',r.valves[0])+pipe('M353 83H441',r.valves[0]||r.valves[1])+pipe('M441 83H495',r.valves[2]||r.valves[3]||r.n2)+pipe('M495 83H637',r.valves[3]||r.n2)+pipe('M637 83H804',r.n2);
 for(let i=0;i<4;i++){
    const x=148+i*142;
    s+=pipe(`M${x+63} 58V83`,r.valves[i])+node('m'+i,x,8,126,52,'F-0'+(i+1)+'  '+gasNames[i],plain(r.target[i])+' / '+plain(r.pv[i]),'',r.valves[i])+valve('m'+i,x+63,73,r.valves[i],'',90)
 }
 s+=pipe('M804 60V83',r.n2)+valve('n2',804,73,!!r.n2,'',90)+node('n2',735,8,161,52,'N₂ PURGE',plain(r.n2)+' sccm','',!!r.n2);
 s+=valve('apc',606,169,r.hv,'HV')+valve('apc',692,169,r.hv&&r.v>.02,'APC')+txt(660,198,'实开 '+plain(r.v*100)+'%',14);
 s+=node('tmp',760,123,158,78,'TMP',Math.round(r.rpm)+' rpm',r.high?'AT SPEED':'未就绪',r.high);
 s+=valve('fore',819,232,r.backing,'BV',90)+valve('rough',624,271,raw,raw?(slow?'慢粗抽':'快粗抽'):'粗抽旁路');
 s+=node('fore',722,303,202,68,'前级 · '+(r.pump?'RUN':'STOP'),gv(g.fore)+' '+U,'Pirani · 等效泵',r.pump);
 s+=node('he',240,297,229,74,'背氦 / ESC',plain(r.heP)+' Torr · '+plain(r.heFlow)+' sccm','顶针 '+plain(100*r.pinsLift,0)+'% · '+plain(r.escV,0)+' V',r.heOn);
 s+=node('rf',503,303,198,68,'RF  前向 / 反射 W','ICP '+plain(r.forward)+' / '+plain(r.reflected),'RIE '+plain(r.bforward)+' / '+plain(r.breflected),r.rf);
 s+=txt(141,390,'阀位　绿色开启　灰色关闭',13,off)+txt(561,390,'F-01 至 F-04　设定 / 回读 (sccm)　 ·　点击图中部件查看状态',13,off);
 if(!diagram.drag)markup('diagram',`<svg viewBox="0 0 944 402" role="img" aria-label="交互式真空管路监控"><g font-weight="600">${s}</g></svg>`);
 const details={
   pc:['工艺腔',`本底规 ${g.pen===null?'保护':gv(g.pen)}　CM ${!r.ready?'—':g.cm===null?'超量程':gv(g.cm)} ${U}　24 V ${r.switchOK?'许可':'锁定'}`,r.next==='base'?'base':'vac'],
   ll:['装载锁',`盖${r.lid?'开':'关'}　Pirani ${gv(g.ll)} ${U}　${lf?'抽气中':'隔离'}`,['lid','load','close','ll','open','take','shut'].includes(r.next)?r.next:'ll'],
   gate:['传片阀',`两腔压力${r.equal?'匹配':'未匹配'}　托架行程 ${plain(r.armTravel*100)} %`,['gate','send','isolate','backgate','back','seal'].includes(r.next)?r.next:'gate'],
   vent:['锁室回压','须关传片阀，先慢后快','vent'],
   apc:['节流控制',`指令 ${plain(r.cmd*100)}%　实开 ${plain(r.v*100)}%　有效抽速 ${plain(r.speed||0)} L/s　基线 ${plain(r.baseV*100)}%`,'gas'],
   tmp:['分子泵',`额定转速比 ${plain(100*r.rpm/rig300.rpm)}%　当前有效抽速 ${plain(r.speed||0)} L/s`,'vac'],
   fore:['前级',`管路容积 6 L　压力 ${gv(g.fore)} ${U}　背压阀${r.backing?'开':'关'}`,'vac'],
   rough:['粗抽旁路','教学扩展 · 与高真空通路互斥','vac'],
   he:['背氦',`背压 ${plain(r.heP)} Torr　进入腔体 ${plain(r.heLoss)} sccm`,r.next==='release'?'release':'chuck'],
   rf:['匹配器',`ICP C1/C2 ${plain(r.c1)}/${plain(r.c2)}%　RIE ${plain(r.b1)}/${plain(r.b2)}%　偏置 ${plain(r.vbias)} V`,'strike'],
   n2:['氮气','自动吹扫 · '+r.n2+' sccm','set']
 };
 gasNames.forEach((n,i)=>details['m'+i]=['F-0'+(i+1)+' '+n,`设定 ${plain(r.target[i])}　回读 ${plain(r.pv[i])} sccm　隔离阀${r.valves[i]?'开':'关'}`,'set']);
 const [title,desc,cmd]=details[partKey];partAction=cmd;
 markup('signal',`<b>${title}</b>　${desc}`);write('detailAction',cmd==='set'?'查看配方':phaseNames[cmd]);$('detailAction').disabled=cmd!=='set'&&(!r.ready||!!r.busy||r.mode!=='work'||cmd!==r.next)
}
$('diagram').onpointerdown=e=>{diagram.drag=true;const key=e.target.closest('[data-part]')?.dataset.part;if(key){partKey=key;diagram()}};
window.addEventListener('pointerup',()=>{if(diagram.drag){diagram.drag=false;diagram()}});
function startUI(){
 const n=r.next,b=r.busy,g=r.gauges;
 els('[data-start]').forEach((x,i)=>{
    const ok=i<r.started;
    x.disabled=r.trip||!!b||r.mode!=='work'||(r.on&&i===0)||(!r.on&&i>0);
    x.className=ok?'done':x.dataset.start===n?'primary':'';
    x.textContent=(ok?'✓ ':String(i+1)+' ')+(i===8?'放行上片':phaseNames[x.dataset.start])
 });
 els('[data-util]').forEach(x=>{const k=x.dataset.util;x.disabled=r.trip;x.textContent=(r.util[k]?'● ':'× ')+utilities[k];x.className=r.util[k]?'ok':'bad'});
 $('fast').disabled=r.on;$('fast').checked=r.fastWarm;
 markup('gaugeInfo',`Pirani　LL ${gv(g.ll)}　前级 ${gv(g.fore)} ${units()}<br>CM (1 Torr)　${g.cm===null?'—':gv(g.cm)}　稳定 ${Math.floor(r.warm)}/900 s　PEN ${g.pen===null?'保护':gv(g.pen)}<br>24 V 工艺线 ${r.switchOK?'许可':'锁定'}　·　托架 ${r.armTravel?'移动':r.liftReady?'原点':'待核'}　·　TMP ${plain(100*r.rpm/rig300.rpm,0)}%`);
}
function reportBox(){
 const q=r.reports[0];$('repTools').hidden=!q;
 if(r.inTest)return '采样中 · '+r.io+'　'+plain(r.elapsed,0)+' s';
 if(!q&&isEng())return '暂无测量结果。选择测试支路后开始测量。';
 if(!q)return /^F101|^G103/.test(r.alarm)?'选 F-01 测量，比较回读与压升估算后再检修。':r.alarm.startsWith('P203')?'先选空腔检漏，比较前后 15 s 的斜率。':'空腔测背景压升，单路测试自动扣除背景。';
 return q.ch<0?`前 15 s　${plain(q.first,3)}　后 15 s　${plain(q.last,3)} mTorr/min<br>${q.rr<.3?'低压升':q.last<q.first*.8?'斜率减小，考虑放气或虚漏':'斜率近恒定，复查持续气载'} · 仅为线索`:
 `${branchLabel(q.ch)}　设定 ${q.sp}　回读 ${plain(q.pv,2)}　估算 ${plain(q.flow,2)} sccm<br>背景 ${plain(q.rr,3)} mTorr/min　${q.full?'CM 满量程截止':'完成定时采样'}`
}
function reportDialog(){
 const lines=r.reports.map(q=>{
 const p=q.points,end=p.at(-1).t,lo=p[0].p,hi=Math.max(lo+.0001,...p.map(x=>x.p));
 const xy=p.map(x=>plain(38+419*x.t/end)+','+plain(96-81*(x.p-lo)/(hi-lo))).join(' ');
 return `<p><b>${branchLabel(q.ch)+(q.ch<0?'':q.ch===4?' 100 sccm':' 复核')}　${timing(q.t)}</b>　${q.ch<0?plain(q.first,3)+' → '+plain(q.last,3)+' mTorr/min':'读数 '+plain(q.pv,2)+' / 估算 '+plain(q.flow,2)+' sccm'}<br>${pr(lo)} → ${pr(hi)} ${units()}　${q.full?'CM 满量程截止':''}</p><svg viewBox="0 0 480 120" width="100%"><path stroke="#718797" fill="none" d="M38 10V96H457M247 96V15" stroke-dasharray="3 3"/><polyline points="${xy}" stroke="${q.ch<0?'#b43c2a':'#1861a3'}" stroke-width="2" fill="none"/><text x="38" y="115" font-size="13">0 s</text><text x="247" y="115" text-anchor="middle" font-size="13">${plain(end/2,2)} s</text><text x="457" y="115" text-anchor="end" font-size="13">${plain(end,2)} s</text></svg>`
 }).join('');
 modal('压升记录 · 最近六次','<p>各图纵轴按本次压力范围缩放，横轴为隔离后时间。</p>'+lines)
}
let archiveView=null,archiveSeen=null,probe=null;
$('plot').addEventListener('pointermove',e=>{probe=e.clientX;plot()});
$('plot').addEventListener('pointerleave',()=>{probe=null;plot()});
function plot(){
 const snap=r.frozen.length>0&&['alarm','service','safe'].includes(r.mode)&&!r.inTest&&(chart!=='vac'||r.mode==='alarm');
 if(archiveSeen!==r.archive){archiveView=archiveSeen=r.archive}
 if(!r.justDone&&!r.pass)archiveView=null;
 $('live').hidden=!r.archive||!(r.justDone||r.pass);
 write('live',archiveView?'看实时':'本片回看');
 const rows=snap?r.frozen:archiveView||r.rows.slice(-165),a=r.config,F=factor(),title=units();
 const lines={
 vac:[['PC',x=>x.pc*F],['LL',x=>x.ll*F],['前级',x=>x.fore*F]],
 gas:gasNames.map((s,i)=>[s,x=>x.flow[i]]).concat([['F-01 SP',x=>x.sp[0],true]]),
 pressure:[['PC',x=>x.pc*F],['SP',x=>x.ps*F,true]],
 apc:[['实开',x=>x.v],['指令',x=>x.cmd,true],['基线',x=>x.baseline,true]],
 rf:[['源',x=>x.rf],['源反射',x=>x.ref],['偏置',x=>x.bias],['偏置反射',x=>x.bref]],
 match:[['ICP C1',x=>x.c1],['ICP C2',x=>x.c2],['RIE C1',x=>x.b1],['RIE C2',x=>x.b2]],
 oes:[['光强',x=>x.oes],['余量 %',x=>x.filmIndex],['EPD',()=>49,true]],
 temp:[['中心',x=>x.zoneC],['外圈',x=>x.zoneE],['外圈设定',()=>a.edge,true]],
 he:[['背压 Torr',x=>x.he],['补气 sccm',x=>x.heFlow]],
 cusum:[['流量',x=>x.cf],['阀位',x=>x.cv],['基线',x=>x.cb],['阈值',()=>10,true]]
 }[chart];
 const key={vac:'对数 '+title,gas:'sccm',pressure:title,apc:'%',match:'%',rf:'W',oes:'相对光强',he:'',temp:'°C',cusum:'h = 10'}[chart];
 const pen=['#61f795','#ffce59','#58dcff','#ffa4e7','#f1f5ff'],lastRow=rows.at(-1);
 const yval=(fn,x)=>chart==='vac'?Math.log10(Math.max(1e-5,fn(x))):fn(x);
 const vals=lines.flatMap(([s,fn])=>rows.map(x=>yval(fn,x)));
 let low=chart==='vac'?-5:chart==='gas'?-1:0,high=chart==='vac'?6:chart==='cusum'?Math.min(30,Math.max(15,...vals)+1):chart==='pressure'?a.press*F*1.8:chart==='apc'?102:Math.max(1,...vals,({rf:a.source,match:100,oes:100,he:10,gas:Math.max(...a.flows)})[chart]||0)*1.1;
 const exceed=chart!=='vac'&&vals.some(y=>y>high||y<low);
 markup('legend',`<span>${snap?'首报快照 · ':archiveView?'本片回看 · ':''}${key}${exceed?' · 超界截显':''}</span>`+lines.map(([s,f],i)=>`<span style="color:${pen[i]}">${s} ${lastRow?chart==='vac'?nice(f(lastRow)):plain(f(lastRow),chart==='cusum'?2:1):'—'}</span>`).join(''));
 $('probe').hidden=true;
 const cv=$('plot'),w=cv.clientWidth,h=cv.clientHeight,ratio=Math.min(2,devicePixelRatio);
 if(w<60||h<20)return;
 if(cv.width!==Math.round(w*ratio)||cv.height!==Math.round(h*ratio)){cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio)}
 const ctx=cv.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.font='12px Consolas, sans-serif';
 const l=50,b=h-21,top=8,wd=w-l-20;
 const start=rows[0]?.t||0,end=Math.max(start+(snap?1:60),lastRow?.t||0);
 const xx=x=>l+(x-start)/(end-start)*wd,yy=y=>b-clamp((y-low)/(high-low))*(b-top);
 ctx.textAlign='right';ctx.fillStyle='#c5d3e1';
 const ticks=chart==='vac'?[-5,-3,-1,1,3,5]:Array.from({length:5},(_,i)=>low+(high-low)*i/4);
 for(const y of ticks){const a=yy(y);ctx.fillText(chart==='vac'?'1e'+y:rnd(y,1),l-7,a+4);ctx.fillStyle='#35485d';ctx.fillRect(l,a,wd,1);ctx.fillStyle='#c5d3e1'}
 ctx.textAlign='center';const steps=w<420?4:8;
 for(let i=0;i<=steps;i++){const t=start+(end-start)*i/steps;ctx.fillText(Math.round(t)+(i===steps?'s':''),xx(t),h-4);ctx.fillStyle='#29394d';ctx.fillRect(xx(t),top,1,b-top);ctx.fillStyle='#c5d3e1'}
 if(!rows.length){ctx.fillText('上电后开始记录 · 每秒采样',w/2,b/2);return}
 for(let i=lines.length-1;i>=0;i--){
 const [,fn,dash]=lines[i];ctx.setLineDash(dash?[5,4]:[]);ctx.strokeStyle=pen[i];ctx.lineWidth=dash?1.6:2;ctx.beginPath();
 rows.forEach((z,j)=>ctx[j?'lineTo':'moveTo'](xx(z.t),yy(yval(fn,z))));ctx.stroke()
 }
 const mark=snap?r.capture:chart==='oes'?rows.find(z=>z.epd):null;
 if(mark){ctx.strokeStyle='#b3211e';ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(xx(mark.t),top);ctx.lineTo(xx(mark.t),b);ctx.stroke()}
 if(probe!==null){
    const t=start+clamp((probe-cv.getBoundingClientRect().left-l)/wd)*(end-start);
    const p=rows.reduce((z,x)=>Math.abs(x.t-t)<Math.abs(z.t-t)?x:z,rows[0]);
    const x=xx(p.t);ctx.strokeStyle='#ffffff';ctx.setLineDash([2,2]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,b);ctx.stroke();
    write('probe',plain(p.t,1)+' s · '+(phaseNames[p.step]||p.step)+'　'+lines.map(([s,f])=>s+' '+(chart==='vac'?nice(f(p)):plain(f(p),2))).join('　'));
    $('probe').hidden=false;$('probe').style.left=(cv.offsetLeft+clamp(x+9,0,w-$('probe').offsetWidth))+'px';$('probe').style.top=(cv.offsetTop+5)+'px'
 }
}

let toast='',deadline=0,negative=false,prev='',prevMode='',prevPass=false;
function result(ok,text=''){
 toast=ok?text:r.lastBlock;negative=!ok;deadline=performance.now()+4200;
 if(ok&&paused&&r.busy)paused=false;
 return ok
}
// Follow accepted actions, never a button that was rejected by the interlocks.
// A manual camera choice lasts until the next action. Only the follow toggle pins it.
let showingStart=false;
function followStep(direct){
 const dest=actionCamera[r.busy];
 if(!dest||!hmi.follow||isEng())return;
 if(!direct&&(mimic||hmi.display!=='solid'||hmi.parts||performance.now()<pinTime))return;
 if(direct){
   pinTime=0;
   setDisplay('solid'); // selects the 2D overview on machines without WebGL
   showingStart=true;
 }
 if(!off3D())selectView(dest,false,true)
}
function revealStep(){
 // The scene stacks above the controls on narrow displays. Only scroll on a
 // user command, never on each refresh or the next automatic recipe phase.
 const frame=$('scene').getBoundingClientRect(),stage=$('stage').getBoundingClientRect();
 if(stage.top<0||stage.bottom>innerHeight){
   const top=scrollY+Math.min(frame.top,$('go').getBoundingClientRect().bottom+8-innerHeight);
   window.scrollTo({top:Math.max(0,top),behavior:'instant'})
 }
}
function jump(direct){
 if(r.mode!==prevMode){
   prevMode=r.mode;
   if(r.activeAlarm){
     $('diagnosis').value='';tab('workorder');curve(({C:'temp',F:'cusum',V:'cusum',G:'apc',R:'rf',O:'oes',H:'he',P:'vac',T:'vac'})[r.alarm[0]]||'vac',false);
     deadline=0
   }else if(r.maintenance||r.mode==='check'){tab('repair');if(r.mode==='check')curve('vac',false)}
 }
 if(r.pass&&!prevPass){tab('repair');curve('oes',false);deadline=0}
 prevPass=r.pass;
 if(prev!==r.busy){
   if(r.justDone&&!r.busy&&performance.now()>tracePin)curve('oes',false);
   prev=r.busy;
   if(r.started>=9&&page==='startup'&&r.mode==='work'&&['lid','load','close'].includes(r.busy))tab('operate');
   if(r.busy==='power'&&page==='operate')tab('startup');
   followStep(direct);
   const j=({power:'vac',ll:'vac',vac:'vac',chuck:'he',gas:'gas',strike:'rf',main:'oes',purge:'pressure',test:'vac'})[prev];
   if(j&&performance.now()>tracePin&&r.mode!=='alarm')curve(j,false)
 }
}
function snapshot(){
 const s=r.capture;
 if(!s||r.mode!=='alarm')return '';
 const a=r.settled||(r.hold?r.read():null);
 return `<b>${r.severity}　${s.alarm}　${plain(s.t,2)} s</b><br>首报　PC ${pr(s.pc)} / 前级 ${pr(s.fore)} ${units()}　TMP ${Math.round(s.rpm)} rpm<br>F-01 设定 / 回读　${plain(s.sp[0])} / ${plain(s.flow[0])} sccm<br>阀位 指令 / 反馈 / 基线　${[s.cmd,s.v,s.baseline].map(x=>plain(x)).join(' / ')} %<br>He ${plain(s.he)} Torr · ${plain(s.heFlow)} sccm　光强 ${plain(s.oes)}<br>源 ${plain(s.rf)} / ${plain(s.ref)} W　偏置 ${plain(s.bias)} / ${plain(s.bref)} W<br>中心 ${plain(s.zoneC)} °C　外圈 ${plain(s.zoneE)} °C　ESC ${plain(s.esc_V,0)} V`+
 (a?`<hr>${r.hold?'观察中 '+Math.ceil(r.hold)+' s':'观察末值'}　回读 ${plain(a.flow[0])} sccm · ${pr(a.pc)} ${units()}<br>APC ${plain(a.v)}%　健康基线 ${plain(a.baseline)}%`:'')+(r.hyp?'<br>已提交初判 · '+defects[r.hyp][0]:'')
}

const slotLabels={raw:'待加工',pending:'已预订 · 待取片',returning:'已回槽 · 待确认',run:'在途',done:'已完成',hold:'隔离待判',check:'验证片'};
$('pathline').onclick=()=>{tab('lot');lotUI()};
markup('slots',r.slots.map((_,i)=>`<button data-slot="${i}">${String(i+1).padStart(2,'0')}</button>`).join(''));
markup('bays',r.bays.map((_,i)=>`<div><button id="pm${i}" data-bay="${i}"></button><button data-svc="${i}"></button></div>`).join(''));
function lotUI(){
 const left=r.slots.filter(x=>x==='raw').length;
 markup('pathline',`<b>${r.wid}</b><span>${r.lockId}　›　${r.label}</span><span>${r.place}</span><span>ESC ${Math.round(r.escV)} V</span><span>${plain(r.tc)} / ${plain(r.te)} °C</span><small>${r.batch?'剩余 '+r.batch+' 片':'片盒调度　↗'}</small>`);
 if(page!=='lot')return;
 const physical=r.carrierSlots;
 write('lotId',`LP01 · 批 ${r.lot}　在盒 ${physical.filter(x=>x!=='run').length}/25`);$('batch').disabled=!r.idle||left<3;$('swap').disabled=!r.idle;
 els('[data-slot]').forEach((b,i)=>{b.className=physical[i]+(i===r.slot&&physical[i]==='raw'?' selected':'');b.title=slotLabels[physical[i]];b.disabled=!r.idle||r.slots[i]!=='raw'});
 els('[data-ll]').forEach((b,i)=>{b.className=r.lock===i?'selected':'';b.disabled=!r.idle});
 els('[data-bay]').forEach((b,i)=>{
  const m=r.bays[i];b.className=r.pm===i?'selected':'';b.disabled=!r.idle||!m.enabled;
  markup(b.id||('pm'+i),`PM0${i+1}　${m.done} 片<br>${!m.enabled?'已隔离':i===r.pm?'当前路径':r.on?'待机':'未上电'}`)
 });
 els('[data-svc]').forEach((b,i)=>{b.disabled=!r.idle||r.pm===i;b.className=r.bays[i].enabled?'':'svc';b.textContent=r.bays[i].enabled?'隔离':'恢复'});
 markup('routeNote',`${r.mapped?'映射完成':'待映射'}　TM ${pr(r.tm)} ${units()}　LL 内阀 ${r.llGate?'开':'关'}　PM 阀 ${r.pmGate?'开':'关'}<br>${r.batch?'轮转中，故障后停止派片。':r.idle?'选白色槽位、锁室和腔，按自动单片。三片轮转会跳过隔离腔。':'晶圆在途或工单锁定，完成后可更换路径。'}`)
}
function travelLog(){
 const lines=r.routeLog.map(x=>`<tr><td>${x.wafer}</td><td>${x.lock}</td><td>${x.pm}</td><td>${slotLabels[x.kind]}</td><td>${x.time}</td></tr>`).join('');
 modal('最近 50 片 · 回槽记录','<p>计时从外门对接到原槽回片。隔离片不计入正常完片。</p><table><tr><th>晶圆</th><th>锁室</th><th>工艺腔</th><th>回槽状态</th><th>秒</th></tr>'+lines+'</table>')
}

function refresh(direct=false){
 const choice=$('speed').value;
 speed=playbackRate(r,fleet,choice);
 write('autoRate',choice==='auto'?'自动调速 '+speed+'×':'自动调速');
 lotUI();
 jump(direct===true&&!fleet);if(!mimic&&hmi.display==='solid')model.update(r,0,speed,!isEng()&&!hmi.parts);startUI();
 const a=r.config,s=r.status,now=performance.now(),b=r.busy,alarm=r.activeAlarm,ready=r.ready,service=r.maintenance&&ready,manual=r.mode==='work'&&!r.trip;
 const live=r.read(),unit=units(),n=r.next,off=!r.on;
 write('tm',timing(r.t));write('state',alarm&&r.hold?'限时观察':s);write('mode',paused?'已暂停':r.mode==='check'?'验证片':r.blind?'盲测中':r.auto?'自动':'手动');
 write('eq',r.state);$('eq').title=stateLabels[r.state];write('rf',r.rf?'RF ON':'RF OFF');$('rf').className=r.rf?'on':'';
 $('status').className=r.trip||alarm?'warn':ready?'run':'';
 $('power').disabled=r.on||r.trip;$('power').classList.toggle('on',r.on);$('auto').disabled=!manual||b==='down';$('stop').disabled=r.trip;
 write('pause',paused?'继续':'暂停');$('pause').classList.toggle('on',paused);$('pause').disabled=off;
 $('auto').querySelector('b').textContent=r.auto&&manual?'转手动':'自动单片';$('auto').querySelector('i').textContent=r.auto&&manual?'Ⅱ':'▶';
 $('boot').hidden=!r.boot||(!isEng()&&!fleet&&!hmi.parts&&(view==='panel'&&hmi.display==='solid'||off3D()&&hmi.display==='map'));
 if(r.boot)markup('boot',`CONTROL  /  STARTUP<br>${['操作面板与时钟','泵阀反馈与片位','射频许可与气路隔离'].map((x,i)=>(r.boot<=4-2*i?'✓ ':r.boot<=6-2*i?'› ':'· ')+x).join('<br>')}<progress max="6" value="${6-r.boot}"></progress>`);
 const step=b||n,idx=sequence.indexOf(step),stage=ri.findLastIndex(v=>idx>=v);
 const stageTitle=recipeKeys.includes(b)?'配方 '+(recipeKeys.indexOf(b)+1)+' / 6　'+phaseNames[b]:b?'执行中　'+phaseNames[b]:r.pass?'恢复验收通过':r.justDone?'本片已完成':r.trip?'急停锁定':service?'维修工单':alarm?'故障联锁':'下一步　'+phaseNames[n];
 write('step',manual&&startup.includes(step)&&!r.justDone&&!r.pass?(startup.indexOf(step)+1)+'/9　'+phaseNames[step]:stageTitle);write('hint',paused?'仿真时钟已暂停。可切换视角，按「继续」恢复。':r.hint+(b?'　'+Math.floor(r.elapsed)+' s':''));
 write('go',paused?'继续':b?'执行中':n==='safe'&&!r.utilitiesOK?'检查供给':n==='safe'&&!r.hyp&&!/^[EU]/.test(r.alarm)?'提交初判':n==='service'?'选择检修':phaseNames[n]||'下一步');
 $('go').disabled=!!b&&!paused;
 els('#rails span').forEach((x,i)=>x.className=(!off&&(r.pass||r.justDone))||stage>i?'past':stage===i&&r.on?'now':'');
 let data=[['PC / '+unit,pr(r.pc)],['LL / '+unit,pr(r.ll)],['TMP / rpm',Math.round(r.rpm)],['APC / %',plain(r.v*100)],
 ['F-01 / sccm',plain(r.pv[0],2)],['He / Torr',plain(r.heP,2)],['源 / 反射 W',plain(r.forward,0)+' / '+plain(r.reflected,0)],['光强 / a.u.',plain(r.oes)]];
 data.forEach(([l,v],i)=>{write('label'+i,l);write('val'+i,off?'—':String(v))});
 write('piece',`完成 ${r.cycles} 片　·　${({empty:'空载',pc:'工艺腔 '+waferMM+' mm',ll:'装载锁 '+waferMM+' mm'})[r.wafer]}`);
 els('[data-act]').forEach(o=>{
 const hit=(alias[n]||n)===o.dataset.act&&ready&&manual&&!b;
 o.classList.toggle('match',!!hit);o.disabled=!ready||!manual||!!b;
 });
 const disabled={pm:!ready||!!b||!manual||n!=='lid'||!!r.fault,down:!ready||!!b||!manual||r.wafer!=='empty'||r.lid||r.gate||r.ll<atm-1,ack:!alarm||r.ack,safe:!alarm||!r.ack,check:!service||!r.choice||!!b,exit:!service||!!b||!!r.choice||!!r.alarm};
 for(const [k,v] of Object.entries(disabled))document.querySelector('[data-do="'+k+'"]').disabled=v;
 document.querySelector('[data-ui="abort"]').disabled=!ready||!(manual||r.mode==='check')||!(b||r.wafer!=='empty'||r.lid)||b==='down';
 document.querySelector('[data-ui="ror"]').disabled=!service||!!b;
 const loc=r.llPump?'抽气':r.lid?'开门':'隔离';
 markup('cond',`LL ${loc}　GV ${r.gate?'开':'关'}　顶针 ${plain(r.pinsLift*100,0)}%　ESC ${plain(r.escV,0)} V　He ${plain(r.heFlow)} sccm<br>偏置 ${plain(r.bforward,0)} / ${plain(r.breflected)} W　DC ${plain(r.vbias,0)} V　C1 / C2　${plain(r.c1,0)} / ${plain(r.c2,0)}%`);
 const under=!!r.fault||r.mode!=='work'||r.trip;
 $('guess').hidden=!alarm||!r.ack||/^[EU]/.test(r.alarm)||!!r.hyp;
 document.querySelector('[data-do=safe]').disabled=!alarm||!r.ack||!r.utilitiesOK||!r.hyp&&!/^[EU]/.test(r.alarm);
 $('blind').disabled=under||!!b||!startup.includes(n);els('#injects button').forEach(x=>x.disabled=under||!!b||!startup.includes(n));
 $('injects').hidden=under;write('orderTitle',r.blind?'盲测工单 · 原因隐藏':under?'当前工单':'故障练习');
 $('alarmcard').className=alarm?'warn':'';
 markup('alarmcard',snapshot()||(r.trip?'急停锁定。复位后再上电。':r.pass?'验证完成。可以开启新的练习。':r.mode==='check'?'验证中。切到维修页查看验收窗口。':service?'已隔离。可查阅事件记录和冻结趋势。':r.fault?'已建立'+(r.blind?'盲测工单':defects[r.fault][0]+'练习')+'。'+(r.auto?'等待设备反馈。':'点击「自动单片」观察运行。'):'先选故障，再按「自动单片」。盲测会随机设置一项故障并直接启动。'));
 $('review').className=r.pass?'pass':'';
 markup('review',r.mode==='check'||r.pass?`<b>${r.pass?'通过　'+r.scored.score+' 分 · 检修 '+r.scored.attempts+' 次':'恢复验证 · 主刻蚀 3 × 10 s'}</b><br>阀位均值容差 ±${plain(valveWindowLimit(r.config.noise),2)} 个百分点<br>窗口　F-01　PC (${unit})　阀位　反射比　结论<br>${[0,1,2].map(i=>{const q=r.windows[i];return q?`0${i+1}　 ${plain(q.flow)}　 ${pr(q.p)}　 ${plain(q.v)}%　 ${plain(q.ref*100)}%　 ${q.ok?'通过':'超差'}`:`0${i+1}　 ${i===r.windows.length?r.block.length+' / 10 s':'等待'}`}).join('<br>')}<br>${r.pass?'验证片已卸载。仅教学验收，未考核实片工艺质量。':'窗口通过后仍需达到终点并完成退片。'}`:
 service?(r.choice?'已执行「'+(r.choice==='review'?'复核片位与联锁':r.choice==='part'?componentNames[r.inquiry.fix]:defects[r.choice][1])+'」。使用验证片确认结果。':(r.alarm||'例行检查')+'　·　检修后须重新验证。'):r.mode==='safe'?'正在隔离并退出晶圆，等待到位信号。':'故障时先确认报警并隔离退片。例检请在抽气完成、尚未开门时从操作页进入。');
 $('repbody').hidden=r.mode==='check'||r.pass;
 document.querySelector('[data-fix="review"]').hidden=!service||!/^[EU]/.test(r.alarm);
 els('[data-fix]').forEach(o=>o.disabled=!service||!!r.choice||!!b);
 markup('rep',reportBox());
  write('saved',`80 L　${rnd(r.total)} sccm　${pr(a.press)} ${unit}　${a.source} / ${a.bias} W · ${a.duty}%　需 ${plain(demand(r.total,a.press))} L/s　噪声 ${a.noise}×　k=${a.k}`);
 if(page==='log'){
   markup('stats',Object.keys(stateLabels).map(k=>`<span title="${stateLabels[k]}">${k} ${Math.floor(r.stats[k])}s</span>`).join('　'));
   markup('events',r.events.filter(eventVisible).map(x=>`<div class="${['INT','ALM'].includes(x.type)?'error':''}"><time>${timing(x.t)} ${x.type}</time>${x.msg}</div>`).join(''))
 }
 if(mimic)diagram();$('cap').hidden=mimic;
 write('cap',$('views').hidden?'二维简图 · WebGL 未启用':({all:cut?'内部结构示意　·　拖动旋转，点击腔体查看内部':'拖动旋转　·　滚轮缩放　·　点剖视看内部',face:'LP01 在用　·　LP02 / 03 / 04 预留',ll:'EFEM　'+r.wid+'　'+r.place,transfer:r.lockId+' 内阀 '+(r.llGate?'开':'关')+'　TM '+pr(r.tm)+' '+unit+'　'+r.label+' 阀 '+(r.pmGate?'开':'关'),pc:r.label+'　ESC '+plain(r.escV,0)+' V　直流偏置 '+plain(live.dc,0)+' V　'+(r.epd?'EPD '+plain(r.epdSeconds,2)+' s':r.lit?'等离子体开启':'RF 待机'),bay:'回读 sccm　'+gasNames.map((s,i)=>s+' '+plain(r.pv[i])).join('　'),panel:'本机操作面板 · 可点击上电与急停',pump:'前级 '+pr(r.fore)+' '+unit+'　TMP '+Math.round(r.rpm)+' rpm　APC '+plain(live.v)+'%'})[view]);
 const transit=!isEng()&&!fleet&&((view==='ll'&&['load','take'].includes(b))||(view==='transfer'&&r.moving));
 $('cap').classList.toggle('transport',transit);
 const showing=!isEng()&&!fleet&&!hmi.parts&&b&&actionCamera[b]===view&&hmi.display==='solid';
 $('cap').classList.toggle('stepped',!!showing&&!transit);
 if(showing&&!transit){
   const [name,reading,progress]=motionLabel(r);
   write('cap',name+'　'+reading);
   $('cap').style.setProperty('--progress',clamp(progress))
 }
 if(transit){
   const t=r.travel;
   const action=b==='load'&&t>=.85?'机械手收回':r.place;
   write('cap',r.wid+'　'+action+'　'+Math.floor(t*100)+'%');
   $('cap').style.setProperty('--progress',t)
 }
 const isToast=deadline>now&&toast&&!r.trip;
 write('message',r.trip?'EMO　急停锁定，故障历史保留':isToast?toast:alarm?alarm+(r.ack?' · 已确认':' · 待确认'):r.pass?'PASS　验证通过 · 已停止自动循环':r.events[0].msg);
 $('message').className=alarm||r.trip||isToast&&negative?'warn':r.pass?'pass':'';
 teamUI();labPanels();paintExercise();paintHMI();paintStrip();updateInstrument();if(!showTable)plot();
 if(direct===true&&showingStart)revealStep()
}

function doAction(k){
 if(fleet&&['stop','reset'].includes(k)){fleetStop(k);return}
 if(['stop','reset','power'].includes(k))paused=false;
 if(k==='stop'){deadline=0;tab('operate')}
 if(k==='pm')tab('repair');
 const idle=!r.busy;
 const ok=result(r.action(k));
 refresh(ok&&idle&&!!r.busy)
}
function modal(title,body){
 $('dialog').classList.toggle('wide',title.includes('参数依据')||title.includes('进阶实验'));write('title',title);markup('body',body);if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0
}
function download(events,measurement=false){
 const rows=measurement?r.reports.flatMap(s=>s.points.map(x=>({end_s:s.t,branch:s.ch===4?'reference':s.ch+1,sp_sccm:s.sp,volume_L:s.volume??V,inlet_index:s.inlet??'',loss_index:s.loss??'',nominal_sccm:s.nominal??s.flow??'',t:x.t,pc:x.p,pv_sccm:x.pv??'',estimate_sccm:s.flow??'',rr_mTorr_min:s.rr}))):events?r.events.slice().reverse():r.rows;
 if(!rows.length)return result(r.deny('暂无采样，请先上电'));
 const flatten=x=>Object.fromEntries(Object.entries(x).flatMap(([k,v])=>Array.isArray(v)?v.map((y,i)=>[k+(i+1),y]):[[k,v]]));
 const names={pc:'pc_Pa',ll:'ll_Pa',fore:'fore_Pa',ps:'target_Pa',he:'He_Torr',heFlow:'He_sccm',t:'t_s',rf:'source_W',ref:'reflected_W',bias:'bias_W',bref:'bias_reflected_W',dc:'dc_V',v:'apc_pct',cmd:'cmd_pct',baseline:'base_pct'};
 const cell=x=>typeof x==='number'?rnd(x,8):'"'+String(x).replaceAll('"','""')+'"';
 const csv=[Object.keys(flatten(rows[0])).map(k=>names[k]||(/^(flow|sp)/.test(k)?k+'_sccm':k)).join(','),...rows.map(x=>Object.values(flatten(x)).map(cell).join(','))].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='ETCH300_3.4.0_'+(measurement?'measure':events?'events':'signals')+'_'+Math.floor(r.t)+'s.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('speed').onchange=()=>{last=performance.now();refresh()};
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn||btn.disabled||btn.type==='submit'&&btn.form)return;
 const d=btn.dataset;
 if(hmiHandle(d,btn)){refresh();return}
 if(d.task){deskAction(d);return}
 if(handlePro(d,btn)){refresh();return}
 if(d.slot!=null)result(r.select(r.pm,r.lock,+d.slot));
 if(d.ll!=null)result(r.select(r.pm,+d.ll,r.slot));
 if(d.bay!=null)result(r.select(+d.bay,r.lock,r.slot));
 if(d.svc!=null)result(r.servicePM(+d.svc));
 if(d.start){if(d.start==='lid'&&r.next==='lid')tab('operate');doAction(d.start)}
 if(d.util)result(r.utility(d.util,!r.util[d.util]));
 if(d.view)selectView(d.view);
 if(d.chart)curve(d.chart);
 if(d.tab)tab(d.tab);
 if(d.do)doAction(d.do);
 if(d.act)doAction((alias[r.next]||r.next)===d.act?r.next:d.act);
 if(d.arm&&result(r.arm(d.arm),'工单已建立')&&d.arm==='blind')doAction('auto');
 if(d.fix)result(r.repair(d.fix));
 switch(d.ui){
 case 'propose':if(result(r.propose($('diagnosis').value),'已记录初判，等待复核'))$('guess').hidden=true;break;
 case 'component':if(partAction==='set')tab('set');else doAction(partAction);break;
 case 'pen':if(r.gauges.pen===null)result(r.deny('保护锁定 · 未就绪或工艺腔压力超过 10 mTorr'));else result(true,'Penning 允许 · '+pr(r.gauges.pen)+' '+units());break;
 case 'reports':reportDialog();break;
 case 'measureCSV':download(false,true);break;
 case 'swap':modal('更换片盒','<p>当前盒会离开 LP01，保留回槽记录。载入新盒的 25 片未加工晶圆。</p><button data-ui="newLot" class="primary">确认更换</button>');break;
 case 'newLot':result(r.nextLot());$('dialog').close();break;
 case 'travelLog':travelLog();break;
 case 'unit':{
   let x=+$('xpress').value/factor();r.unitPa=!r.unitPa;write('unit',units());write('labpress','腔压 '+units());if(x)$('xpress').value=rnd(x*factor(),6);break
 }
 case 'default':fill(defaults);result(true,'已填默认值，按写入设定后生效');break;
 case 'pause':paused=!paused;break;
 case 'go':if(paused)paused=false;else if(r.next==='safe'&&!r.utilitiesOK)tab('startup');else if(r.next==='safe'&&!r.hyp&&!/^[EU]/.test(r.alarm)){tab('workorder');$('diagnosis').focus()}else if(r.next==='service')tab('repair');else doAction(r.next);break;
 case 'mimic':setDisplay(mimic?(isEng()?'map':'solid'):'pipe');break;
 case 'cut':hmi.parts='';cut=!cut;model.cut(cut);showView();break;
 case 'in':case 'out':model.zoom(d.ui==='in'?.85:1.18);break;
 case 'live':archiveView=archiveView?null:r.archive;break;
 case 'csv':case 'log':download(d.ui==='log');break;
 case 'ror':if(result(r.test(+$('branch').value))){curve('vac',false);refresh(true)}break;
 case 'abort':r.fail('E020 · 人工中止');break;
 case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>result(r.deny('浏览器未允许全屏，可按 F11')));break;
 case 'close':$('dialog').close();break;
 case 'hideIntro':
   $('fourIntro').hidden=true;
   $('quick').focus({preventScroll:true});
   break;
 case 'startOver':
 case 'reset':modal('重新开始','<p>清空单片、四腔和进阶实验的全部进度与记录，回到未上电状态。需要留档请先导出。</p><button class="primary" data-ui="confirm">清空并重新开始</button>');break;
 case 'confirm':{
   const fromDemo = !!fleet && location.hash==='#four';
   $('fourIntro').hidden=true;
   hmi.parts='';hmi.log='all';hmi.display=isEng()?'map':'solid';hmi.follow=!isEng();$('dialog').close();resetDesk();resetPro();r=new Station();fill(r.config);paused=false;cut=mimic=false;model.cut(false);selectView('all',false);pinTime=tracePin=deadline=0;write('unit',units());tab('startup');curve('vac',false);
   if(fromDemo){
     $('speed').value='auto';
     setMode(false);
     window.scrollTo(0,0);
   }
   break
 }
 case 'steps':{
 const a=r.config;
 const phases=[
 ['稳气稳压',1,0,0,'达到连续稳压条件'],
 ['起辉匹配',1,.62,0,'确认起辉，至少 4 s'],
 ['表面预处理',.95,1,1.15,rig300.btTime+' s'],
 ['主刻蚀',1,1,1,'光强判定，参考 '+a.main+' s'],
 ['过刻',.88,.84,.7,a.over+' s'],
 ['吹扫松夹',0,0,0,'N₂ 5 s，释放背氦后退片']];
 modal('P300　已生效配方',`<p>中心 / 外圈 ${a.center} / ${a.edge} °C　偏置占空比 ${a.duty}%（按脉冲平均功率计算）</p><p>稳压目标 ${pr(a.press)} ${units()}。各段设定值如下，实际读数随动态响应变化。</p>
 <table><thead><tr><th>阶段</th><th>sccm</th><th>源 / 偏置 W</th><th>结束条件</th></tr></thead><tbody>${phases.map(([name,q,f,b,end],i)=>`<tr class="${r.busy===recipeKeys[i]?'active':''}"><td>${i+1} ${name}</td><td>${q?rnd(q*r.total,1):'N₂ '+rig300.purge}</td><td>${rnd(f*a.source,1)} / ${rnd(b*a.bias,1)}</td><td>${end}</td></tr>`).join('')}</tbody></table><p>主刻气体设定（sccm）<br>${gasNames.map((x,i)=>x+' '+(a.open[i]?a.flows[i]:'关闭')).join('　')}。</p><p>手动模式下，稳压后需单独点击启动配方，吹扫后需手动解除夹持。数值仅供本模型练习。</p>`);break
 }
 case 'guide':modal('操作指南',operatorSteps()+`<details class="helpMore"><summary>更多功能与进阶练习</summary><p><b>两种模式 · 保留同一片晶圆</b><br>教学模式可以跟随晶圆、旋转和剖视。点「部件导览」逐个认识部件。教学模式会随下一条有效指令切换镜头。点「自动跟随」可锁定视角，再点「自由观察」恢复跟随。默认自动调速，顶栏显示当前倍率。黄圈标出在途晶圆，虚拟光点表示气流，转速为慢放示意。左下角显示当前动作与读数，短条跟随行程或所示变量变化。主刻蚀显示模型余量，不代表实际膜厚。工程模式从设备总览进入，读工步和联锁状态，用右侧指令操作。两边使用同一台仿真机，切换不会复位。<br>总览中选腔只查看状态。单片改派请到「片盒」页。LP01 有效，其余前端位置为备用示意。</p><p><b>扩展练习</b>　点「进阶实验」，选择「微漂移」「共用气路」「维护放行」。默认配方逐步运行，三项独立，不会改变主机状态。<br><b>四腔并行</b><br>点左上「四腔并行」。先选「正常批次」看生产，或选故障练习。在「并行调度」点「返回单片」可接着练。切换只暂停另一项练习，刷新会清空两边的进度。点表格里的腔号可查看该腔报警。稳气和主刻各取同阶段快照。流量和阀位比设定与模型基线。悬停查看对照值和可用的上次完片读数。实时页仅巡检。检修时其余腔继续生产，验证片合格后点人工放行。仅停派片会让在途片走完。<br>下列单片练习在重新开始后可用。</p><p><b>01　先看一片</b><br>按「自动单片」即可从冷机启动。默认自动调速。取片、对准、传片、开关门阀和顶针动作按 1× 播放，抽气加快到 8×，回压、稳气和主刻蚀用 4×。四腔共用同一时钟，优先照顾较慢的工步。点顶栏倍率可改用固定速度，再选「自动调速」即可恢复。固定速度下上电自检最高 2×。蓝色进度条标出当前环节。点击工艺腔看剖面，点管路图查看四路供气。暂停可定格读数，完片后可回看波形。</p><p><b>片盒与轮转</b><br>「片盒」页按槽位选片、选锁室及腔体。自动单片沿当前路径，三片轮转会跳过隔离腔。绿色已完成，橙色待判，紫色验证片。点击批次记录看回槽路径。</p>
 <p><b>02　动手操作</b><br>在教学模式点「控制上电」，再按下一步提示操作，或在工艺页选对应指令。错误顺序会记录联锁拒绝。启动配方后自动执行到吹扫结束。配方修改需按「写入设定」。</p>
 <p><b>03　独立排查</b><br>下一片开始前打开故障页，按「随机盲测工单」。比较报警前的设定、反馈和阀位基线。确认后先提交初判，再隔离退片并查看维修页。想做部件级练习，请从冷机点「进阶实验」再点「开始部件盲测」。例检在手动抽气结束、未开门时进入。</p>
 <p><b>04　复核维修</b><br>F101 先测 F-01，P203 先测空腔，选择一项检修，再运行验证片。误修会复现报警。三段窗口合格、达到终点并退片才放行。每多一次检修扣 20 分。</p>
 <p>上方可换压力单位。趋势每秒采样，导出压力统一用 Pa，背氦用 Torr。面板与波形均为模拟值。此教学机无实体连接，禁止用作真实设备规程。</p></details>`);break
 }
 refresh()
});
let last=performance.now(),lastPaint=0,debt=0;
function frame(now){
 const delta=clamp((now-last)/1000,0,.32);last=now;
 // Present the first pose before advancing the clock, even on a busy GPU.
 if(showingStart)showingStart=false;
 else if(r.on&&!paused&&!$('novice').open&&!($('dialog').open&&$('helpSteps'))){
   const choice=$('speed').value;
   debt=advancePlayback(delta,debt,r,fleet,choice);
   if(prev!==r.busy||speed!==playbackRate(r,fleet,choice)||now-lastPaint>95||!r.on){lastPaint=now;refresh()}else if(!mimic&&hmi.display==='solid')model.update(r,debt,speed,!isEng()&&!hmi.parts)
 }else if(deadline&&now>deadline){deadline=0;refresh()}
 requestAnimationFrame(frame)
}
window.addEventListener('resize',refresh);
// Explicit new-tab exercise only. Run the normal startup commands and all their
// interlocks on the new instance. The optional lock preset includes the normal pickup sequence.
function pickupLesson(fromLock){
 for(const step of fromLock?[...startup,'load']:startup){
   if(!r.action(step))return;
   for(let i=0;r.busy&&i<4000&&!r.activeAlarm;i++)r.tick();
   if(r.busy||r.activeAlarm)return
 }
 tab('operate');selectView('ll',false,true);
 if(fromLock){
   r.record('关门练习 · 已模拟完成开机、取片与对准，晶圆已在 LL-A','SYS');
   result(true,'晶圆已在 LL-A。点击「关闭外门」，观察靠近机械手一侧的门板。');return
 }
 r.record('取片练习 · 已模拟完成开机和开外门，等候手动取片','SYS');
 result(true,'点「取片对准送入」，看黄圈从左侧片盒移动到对准器，再进入装载锁。')
}
tab('startup');curve('vac',false);showView();
if(['#pickup','#close'].includes(location.hash))pickupLesson(location.hash==='#close');
openExercise(location.hash);
refresh();requestAnimationFrame(frame)
