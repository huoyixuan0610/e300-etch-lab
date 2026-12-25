// Each lesson owns its Station or Fleet. Never modify the operator's running lot.
;(() => {
  const dialog = $('novice'), root = $('courseRoot').attachShadow({mode:'open'});
  const find = id => root.getElementById(id);
  const lessons = ['认识刻蚀','认清部件','跟着晶圆走','亲手跑一片','调参数','查流量报警','验证与放行','随堂自测'];
  const num = n => String(n).padStart(2,'0');
  const btn = (id, label, cls='') => '<button data-do="'+id+'" class="'+cls+'">'+label+'</button>';
  const next = label => btn('next',label+'　→','primary');
  const readout = pairs => '<div class="meters">'+pairs.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>';
  root.innerHTML = '<div class="mast"><div><strong>ETCH 300</strong><span>新手教学</span></div><button data-do="exit">返回实训台 ×</button></div>'+
    '<main><nav aria-label="选课"></nav><section><article><div class="strip"><i></i><span id="label"></span><small>教学仿真</small></div>'+
    '<div id="rig" hidden></div><div id="graph"></div><div id="meters"></div></article>'+
    '<aside><div id="mark"></div><h1 id="question" tabindex="-1"></h1><div id="why"></div><div id="watch"></div>'+
    '<div id="reply" role="status"></div><div id="actions"></div><div id="foot"></div></aside></section>'+
    '<footer><span>只用于理解模拟过程，不能用于操作真实设备。退出后实训台恢复原状态，刷新会清空练习。</span>'+
    '<a href="guide.pdf" target="_blank" rel="noopener">教学指导书 PDF ↗</a></footer></main>';
  root.prepend($('courseStyle').content.cloneNode(true));
  const nav=root.querySelector('nav');
  let lesson=0, step=0, seen=new Set(), done=new Set(), unit, station, model, flat=false;
  let team, pm, variant='supply', snapshot, trial, variable, guess, locked=false;
  let feedback='', wrong=false, answers=[], misses=new Set(), completedCases=new Set();
  const names=['片盒','装载锁','真空机械臂','工艺腔','供气柜','泵组','操作屏'];
  const keys=['face','ll','transfer','pc','bay','pump','panel'];
  const parts=[
    ['晶圆从哪里来？','晶圆是用来制作芯片的圆片。片盒像带编号的抽屉，机械手从指定槽位取片。','看机柜正面。片盒也叫 FOUP。本练习只用第一个装载位 LP01，第一片叫 W01。'],
    ['为什么需要两道门？','片盒这边是常压（约 1 atm），工艺腔里气体很少。装载锁（LL）像过渡间，先关外门、抽气，再开内门。','找常压区和真空区之间的小室。两道门分开开，外面的空气就不会直接冲进真空区。'],
    ['谁把晶圆送到指定的腔？','真空传送腔（TM）里的机械臂从装载锁取片，转向空闲的工艺腔。','中间的机械臂服务四个工艺腔。加工完，它还要把晶圆接回来。'],
    ['晶圆在哪里加工？','工艺腔（PM）里有托住晶圆的静电吸盘。气体和射频能量在这里共同起作用。','找圆形腔体。PM01 到 PM04 是四个并列工位，一片只去其中一个。'],
    ['气体怎么定量送进去？','供气柜内的质量流量控制器（MFC）按设定值送气，并把测到的流量显示出来。','记住第一路气体叫 F-01。设定是希望送多少，回读是表上显示多少。两者可能不同。'],
    ['气体进来后往哪儿走？','泵组抽走气体和部分反应产物。排气路上的节流阀调节抽走的速度，帮助维持压力。','想象水池一边进水一边排水。流入变小，排出也跟着变小，水位仍可能不变。'],
    ['操作员盯着什么？','操作屏把看不见的状态变成数字和提示。先确认选中了哪个腔，再看它正在做哪一步。','看到报警先记下腔号、工序和读数。切错腔，看到的可能全是正常值。']
  ];
  const trip=[
    [0,'片盒取片','常压机械手从片盒拿出 W01，经过对准器，让晶圆方向和位置对得上。','先记下原槽位，做完还要送回这里。'],
    [1,'关外门，抽气','晶圆进入装载锁。关上外门后，泵把里面的空气抽走。','等压力接近真空侧，内门才允许打开。'],
    [2,'在真空中转运','真空机械臂接过晶圆，转向这次分配到的工艺腔。','本次只去 PM01。其余三腔可以同时加工别的片。'],
    [3,'夹紧后刻蚀','静电吸盘固定晶圆。通气、稳压、开启射频后，等离子体参与去除薄膜。','加工结束要先停射频、吹扫，再解除吸附。'],
    [2,'真空机械臂接回','加工结束的晶圆仍在真空里，机械臂按原路把它接回来。','要先隔开工艺腔，再让装载锁恢复常压。'],
    [1,'关内门，恢复常压','装载锁接收晶圆，关内门后充气，慢慢恢复到外面的压力。','两侧压力接近后，才可以打开外门。'],
    [0,'回到原槽','常压机械手把 W01 放回片盒。关门后，这片晶圆的路线才算走完。','回想一下，同一间装载锁，进片时抽气，出片时回压。']
  ];
  const moves={
    power:[6,'先让控制器自检，后面的泵、阀和机械手才有控制信号。','看下一项是否变成「核验公用工程」。'],
    utils:[6,'机器需要压缩空气、冷却水、排风和氮气。缺一项，后面的动作可能被拦住。','四项都通过，才轮到启动泵组。'],
    vac:[5,'工艺腔要先抽走空气，才能在低压环境中控制气体。','看腔压下降，泵转速升高。'],
    gauges:[5,'真空规就是测压力的表。先确认读数可用，才能据此判断是否开阀。','抽气完成和测量有效是两件事。'],
    llinit:[1,'装载锁连接两个压力环境，需要先检查门、阀和压力。','确认装载锁在常压侧待命。'],
    home:[2,'机械手先回到已知位置，之后才能准确找槽位。','还没有取片，晶圆应留在片盒。'],
    base:[3,'没有通工艺气体时的压力叫本底。先看它，后面才好判断气体带来的变化。','看此刻的工艺腔压力，和进气后的压力对比。'],
    approve:[6,'配方就是这次加工要用的设置。确认后，本片按这组条件运行。','流量 180、压力 20、源功率 800。sccm、mTorr 和 W 分别是这三项的单位。'],
    lid:[0,'片盒对接后，先打开装载锁靠外的一道门。','外门开启，内门保持关闭。'],
    load:[0,'常压机械手取出第一片，对准后放进过渡间。','晶圆位置会从 FOUP（片盒）变成 LL-A（装载锁）。'],
    close:[1,'外门敞开时，空气不断进入，装载锁抽不下去。','先看门合拢，下一步才开始抽气。'],
    ll:[1,'把装载锁的压力降到接近真空传送腔，避免开门时气流突变。','看锁室压力下降。晶圆暂时还在 LL-A。'],
    gate:[1,'两边压力接近后，打开通向真空传送腔的内阀。','阀打开只是让出通道，晶圆还没走。'],
    send:[2,'真空机械臂从装载锁取片，送往分配好的工艺腔。','晶圆位置应变成 PM01。'],
    isolate:[3,'将工艺腔与传送区隔开，才能单独控制加工环境。','观察晶圆仍在 PM01，通道已关闭。'],
    chuck:[3,'静电吸盘把晶圆固定住，背面的氦气帮助传热。','晶圆落到吸盘上，随后可以进气。'],
    gas:[4,'先让进气和抽气达到平衡，给后面的放电一个稳定环境。','看 F-01 接近 180 sccm、腔压接近 20 mTorr。'],
    strike:[3,'射频给气体提供能量，形成含活性粒子和离子的等离子体。','接下来四段由配方自动执行。这里会逐段停住，方便看清楚。'],
    bt:[3,'先处理表面，让主刻蚀从比较一致的状态开始。','这一段结束后进入主刻蚀。'],
    main:[3,'等离子体作用在露出的薄膜上。模型用光信号的变化判断是否到达终点。','看剩余膜量下降和终点状态变化。膜量是模型中的相对数。'],
    over:[3,'有些区域可能去得慢。模型在主刻蚀后多留一小段时间，用来清除残留。','时间过长也可能影响下面的材料，实际工艺需要另外验证。'],
    purge:[4,'停止放电和工艺进气，用吹扫和抽气带走残余气体。','看流量回落，等到可以解除吸附。'],
    release:[3,'静电吸盘（ESC）松开晶圆，顶针抬起，机械臂才能接片。','解除吸附后，位置仍在 PM01。'],
    backgate:[3,'工艺腔和传送腔压力重新接近后，才打开回程通道。','接下来由真空机械臂接片。'],
    back:[2,'机械臂将晶圆从 PM01 送回装载锁。','看位置变回 LL-A，外门仍然关着。'],
    seal:[1,'关内阀，把装载锁和真空传送腔分隔开。','下一步只给装载锁回压。'],
    vent:[1,'向装载锁充气，让它重新接近外部压力。','看锁室压力回升，工艺腔仍保持低压。'],
    open:[1,'装载锁已经回到常压，可以打开外门。','常压机械手现在能接近晶圆。'],
    take:[0,'晶圆回到出发的片盒槽位，方便追溯它的加工记录。','看晶圆回到 FOUP，还要关门收尾。'],
    shut:[0,'关闭外门，完成本次传片循环。','查看本片的路线记录和模拟用时。']
  };
  const svg = (inside,label) => '<svg viewBox="0 0 560 310" role="img" aria-label="'+label+'">'+inside+'</svg>';
  function sectionView(after){
    const holes=[150,260,370];
    return svg('<text x="36" y="39">晶圆局部剖面　/　'+(after?'刻蚀后':'刻蚀前')+'</text>'+
      '<rect x="62" y="209" width="436" height="53" fill="#526c82"/><text x="280" y="242" text-anchor="middle">晶圆基底</text>'+
      '<rect x="62" y="132" width="436" height="77" fill="#65b6e2"/><rect x="62" y="104" width="436" height="28" fill="#f3bd56"/>'+
      holes.map(x=>'<rect x="'+x+'" y="104" width="40" height="'+(after?105:28)+'" fill="#102a3c"/>'+
        '<path d="M'+(x+20)+' 65v'+(after?115:50)+'m-7 -7 7 7 7 -7" stroke-width="3" fill="none" stroke="#e3f5ff"/>').join('')+
      '<text x="280" y="292" text-anchor="middle" fill="#afd2e6">'+(after?'开口下方留下凹槽':'箭头对准没有被保护的区域')+'</text>','刻蚀'+(after?'后':'前')+'的薄膜剖面示意');
  }
  function mapView(index,route=false){
    const xy=[[10,130],[151,130],[292,130],[433,130],[433,23],[433,237],[10,23]];
    return svg('<path d="M70 65v85h419V45v218" fill="none" stroke="#7294ab" stroke-width="4" stroke-dasharray="7 6"/>'+
      xy.map(([x,y],i)=>'<g '+(lesson===1?'data-part="'+i+'"':'')+' transform="translate('+x+' '+y+')"><rect width="117" height="57" rx="6" fill="'+(i===index?'#ffcc68':'#23465d')+'" stroke="#789db4"/><text x="58.5" y="35" text-anchor="middle" fill="'+(i===index?'#112c3d':'white')+'">'+names[i]+'</text></g>').join('')+
      (route?'<g style="transform:translate('+(xy[index][0]+58)+'px,104px)"><ellipse rx="24" ry="9" fill="#70daec" stroke="white" stroke-width="2"/></g><text x="20" y="246">W01　'+(lesson===3||step===6?'已回槽':step<3?'进片　→':step===3?'加工中':'←　回片')+'</text>':'<text x="20" y="269">设备位置示意'+(lesson===1?' · 可点选':'')+'</text>'),'机台功能示意，当前为'+names[index]);
  }
  let viewIndex;
  function choosePart(i){
    if(lesson!==1||i<0||i>=parts.length)return;
    step=i;seen.add(i);feedback='';render();
  }
  function machine(i,sim,pose=''){
    viewIndex=i;
    const rig=find('rig');
    rig.hidden=false;
    if(!model)model=makeMachine(rig,area=>{
      const j=/^pm/.test(area)?3:/^mfc/.test(area)?4:({lid:1,load:0,gate:2,screen:6,power:6,auto:6,stop:6,pump:5,bay:4,chamber:3})[area];
      if(j!==undefined)choosePart(j);
    },host=>{
      flat=true;
      return {update(){host.innerHTML=mapView(viewIndex)},cut(){},setView(){}};
    });
    model.update(sim,0,1,true);
    model.cut([1,2,3].includes(i));
    model.setView(keys[i],true,pose);
    find('label').textContent=names[i]+'　/　'+(flat?'平面示意':lesson===1?'可拖动旋转':'三维演示');
  }
  const fmtP = p=>p>100000?'约 1 atm':p>100?Math.round(p)+' Pa':p*mt<.005?'＜0.01 mTorr':(p*mt).toFixed(2)+' mTorr';
  function live(){
    const m=station,k=sequence[step],phase=step<12?'起步':step<17?'进片':step<22?'加工':'回片';
    let values=[['晶圆',m.place],['工艺腔压',fmtP(m.pc)],['锁室压力',fmtP(m.ll)]];
    if(k==='vac')values[2]=['泵转速',Math.round(m.rpm)+' rpm'];
    if(k==='gas'||k==='purge'||k==='strike')values[2]=['F-01',m.pv[0].toFixed(1)+' sccm'];
    if(['bt','main','over'].includes(k))values=[['晶圆',m.place],['剩余膜量',m.film.toFixed(1)+'%'],['终点',m.epd?'已确认':'等待中']];
    if(k==='approve')values=[['流量',m.config.flows[0]+' sccm'],['压力',Math.round(m.config.press*mt)+' mTorr'],['源功率',m.config.source+' W']];
    if(k==='utils')values=Object.entries(m.util).map(([key,val])=>[utilities[key].split(' ').at(-1),val?'正常':'待查']);
    if(!k)values=[['原槽',m.routeLog[0].wafer],['工艺腔',m.routeLog[0].pm],['模拟用时',m.routeLog[0].time+' s']];
    find('meters').innerHTML=readout(values);
    if(k)find('label').textContent=phase+'　/　'+names[viewIndex]+'　·　'+(locked?'执行中':'等待操作');
  }
  function operate(){
    const k=sequence[step],m=station;
    if(!k||locked)return;
    if(m.busy!==k&&!m.action(k))return fail('这一步没有获准。请从本课开头重试。');
    locked=true;render();
    let count=0;
    const batch=motion[k]?Math.max(4,Math.round(motion[k][1]*20/30)):k==='vac'?130:26;
    function advance(){
      if(!dialog.open){locked=false;return}
      for(let i=0;i<batch&&m.busy===k&&count<18000;i++,count++)m.tick();
      live();if(!flat)model.update(m,0,1,true);
      if(m.busy===k&&count<18000)return setTimeout(advance,28);
      locked=false;
      if(m.busy===k||m.activeAlarm||m.trip||(k==='shut'&&m.routeLog[0]?.kind!=='done'))return fail('本次没有正常完成，请重做本课。');
      feedback='已完成「'+phaseNames[k]+'」'+({
        vac:'，泵转速 '+Math.round(m.rpm)+' rpm',load:'，晶圆在 '+m.place,ll:'，锁室压力 '+fmtP(m.ll),
        send:'，已到 '+m.place,gas:'，流量 '+m.pv[0].toFixed(1)+' sccm',main:m.epd?'，终点已确认':'，未确认终点',
        back:'，已回 '+m.place,take:'，晶圆已回槽'
      }[k]||'')+'。';
      step++;render();
    }
    advance();
  }
  const variables=[
    ['F-01 流量','sccm',140,220,10,180,'流量是每分钟送进多少气体。保持目标压力不变，多送些气体，排气阀会怎么动？','气体进得多，要排得更快，阀门开大。进得少时，阀就关小。'],
    ['目标压力','mTorr',16,28,2,20,'现在固定进气量。想让腔里多留一些气体、提高压力，排气阀应该怎样动？','目标压力越高，阀门关得越小，排出的气体也就越慢。'],
    ['源功率','W',600,1000,100,800,'源功率给放电提供能量。只改这一项，同样刻蚀 15 秒后，膜还剩多少？','本模型中，源功率越高，同一时间里去掉的膜越多。仅凭这一项还判断不了产品质量。']
  ];
  const readings=new Map();
  function sample(index,value){
    const key=index+'-'+value;
    if(readings.has(key))return readings.get(key);
    const m=new Station(),vals=[180,20,800];
    vals[index]=value;
    if(!m.set({...m.config,flows:[vals[0],120,10,0],press:vals[1]/mt,source:vals[2]})||!m.action('auto'))throw Error('sample settings');
    for(let n=0;n<16000;n++){
      if(m.busy==='main'&&m.elapsed>=15){
        const result=[m.pv[0],m.pc*mt,m.v*100,m.film];
        readings.set(key,result);return result;
      }
      m.tick();
    }
    throw Error('sample timed out');
  }
  const table=(head,rows)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  function experiment(){
    const [name,u,min,max,inc,ref]=variables[step];
    const base=sample(0,180),now=sample(step,variable);
    find('graph').innerHTML='<div class="sheet"><h2>主刻蚀第 15 秒</h2>'+table(['观察项','原来','这一次'],
      ['流量 / sccm','腔压 / mTorr','排气阀开度','剩余膜量'].map((s,i)=>[s,...[base,now].map(x=>x[i].toFixed(i===1?2:1)+(i>1?'%':''))]))+
      '<div class="bars">'+[base,now].map((x,i)=>'<div><span>'+(i?'本次':'原来')+'</span><i style="width:'+x[step===2?3:2]+'%"></i></div>').join('')+'</div>'+
      '<small>横条表示'+(step===2?'剩余膜量':'排气阀开度')+'。每次只改一个设定，其余恢复默认。</small></div>';
    return '<div class="knob"><label for="dial">'+name+'　<b id="value">'+variable+' '+u+'</b></label>'+
      '<div>'+btn('minus','−')+'<input type="range" id="dial" min="'+min+'" max="'+max+'" step="'+inc+'" value="'+variable+'">'+btn('plus','＋')+'</div></div>';
  }
  function runTo(condition){
    for(let i=0;i<20000&&!team.trip;i++){
      if(condition())return true;
      team.tick();
    }
    return false;
  }
  function prepareCase(){
    team=new Fleet();pm=team.mods[1];guess='';snapshot=null;
    if(!team.begin(1,variant)||!runTo(()=>pm.activeAlarm&&!pm.hold))throw Error('no training alarm');
    trial={...pm.captured.gas};
  }
  function record(verified=false){
    const test=pm.reports.at(-1);
    if(verified){
      return '<div class="sheet"><h2>PM02　/　同一片的三个观察窗口</h2>'+
        table(['窗口','流量','腔压','结果'],snapshot.rows.map((w,i)=>['0'+(i+1),w.flow.toFixed(1),(w.p*mt).toFixed(2),w.ok?'合格':'复查']))+
        '<p>流量用 sccm，腔压用 mTorr。判定还会检查其他信号。</p><div class="stamp">'+(snapshot.epd?'终点已确认':'待确认')+'　·　'+(snapshot.back?'验证片已回槽':'未回槽')+'</div></div>';
    }
    const f=x=>x.toFixed(2);
    return '<div class="sheet"><h2>PM02　/　稳气时的记录</h2>'+
      table(['观察项','参照','报警时'],[['F-01 / sccm',trial.set,f(trial.flow)],['腔压 / mTorr',f(trial.ps*mt),f(trial.pc*mt)],['排气阀开度',f(trial.base)+'%',f(trial.v)+'%']])+
      '<p>流量和压力对照设定值，阀门对照正常估计值。</p>'+
      '<div class="stamp">压升反算　'+(test?f(test.flow)+' sccm':'待测量')+'</div></div>';
  }
  const hypotheses = [ ['supply','实际送气偏少'], ['zero','表上的数偏低'] ];
  function diagnosis(){
    const q=pm.reports.at(-1);
    const low=q&&Math.abs(q.flow-trial.flow)<Math.abs(q.flow-trial.set);
    const tasks=[
      ['两处读数对得上吗？','F-01 是第一路进气。要求送 180，仪表只显示约 126。先确认自己看到了哪一条报警。','确认只会记录你已看到它。故障依然存在。',btn('ack','确认报警','primary')],
      ['先猜一猜，问题在哪边？','气量真的少了，或者流量表报低了，都能得到这个数。先记下猜想，稍后用另一种测法核对。','腔压看起来正常，因为排气阀也在调节。比较一下阀门开度。', hypotheses.map(([k,v])=>btn('guess-'+k,v)).join('')],
      ['先把异常片退出来','记录的初判是「'+(hypotheses.find(a=>a[0]===guess)?.[1]||'待定')+'」。继续加工会让更多晶圆受到影响。','暂停给 PM02 派片并退回异常片。等到检修隔离，才允许测量。',btn('isolate','隔离与退片','primary')],
      ['换一个办法量进气量','模型暂时隔开排气，在已知容积里观察压力上升有多快。气体进得越多，压力升得越快。','用这段压升估算流量，再和 126、180 对照。这样就不用只信原来的流量表。',btn('measure','开始测量 F-01','primary')],
      ['现在该修哪里？','反算约 '+(q?q.flow.toFixed(2):'—')+' sccm。更接近原来的显示值 126，还是想送进去的 180？','如果两种测法都偏低，查供气。如果只有表上偏低，查回读通道。',hypotheses.map(([k])=>btn('fix-'+k,defects[k][1])).join('')],
      ['检修已完成，还差一次验证',q?(low?'两种测法都接近 126，支持实际供气不足。':'反算接近 180，只有表上偏低，支持回读异常。'):'','初判'+(guess===variant?'和复测一致。':'已按测量结果修正。')+'接下来用一片新的晶圆检查修复效果。',next('去跑验证片')]
    ];
    return tasks[step];
  }
  function qualification(){
    if(step===0)return ['修完就能继续生产吗？','先让 PM02 单独跑一片验证片。验证片用来检查检修后的表现，暂时还不能接正常任务。','要看同一片的三段数据、刻蚀终点和回槽状态。这个练习会加速跑完整片。',btn('check','运行验证片','primary')];
    if(step===1)return ['三个窗口都合格了吗？','三个窗口是同一片在不同时间的观察记录。只看一瞬间，可能错过后面的波动。','再看下方是否同时写着「终点已确认」「验证片已回槽」。都满足后，允许系统重新派片。',btn('release','人工放行','primary')];
    return ['PM02 已重新接到任务','放行后，PM02 收到了 '+pm.wid+'。看到新的片号，才能确认它真的回到了派片队列。','你已完成'+completedCases.size+' 种故障。两次报警的显示很像，能把它们区分开的是压升复测。',next('做随堂自测')+btn('other','换另一种故障再练')];
  }
  const quiz=[
    ['干法刻蚀要在薄膜上做什么？',['给整片再加一层膜','去掉指定位置的材料'],'保护层上开口的位置露出了薄膜，刻蚀后这里形成凹槽。',1],
    ['装载锁为什么先关外门再抽气？',['防止外面空气不断进来','为了多装一片晶圆'],'关门后才能把过渡间的压力降到接近真空侧。',0],
    ['一片晶圆要依次走过四个工艺腔吗？',['四个都要走','本练习只去分配到的一个腔'],'四个工艺腔可以并行加工不同的晶圆。',1],
    ['设定 180，显示 126，腔压正常。能直接判定供气坏了吗？',['还要用另一种方法复测','能，流量表已经说明了原因'],'排气阀能调节压力，回读也可能出错。对照压升反算，才能区分两个案例。',0],
    ['什么时候能人工放行？',['检修按钮点完就行','三段合格、终点确认且验证片回槽后'],'检修动作和检修结果需要分开验证。放行后还应确认收到新任务。',1]
  ];
  function testPage(){
    const q=quiz[step];
    if(!q){
      done.add(7);
      return ['答完了，能讲一遍自己的判断吗？','你有 '+(quiz.length-misses.size)+' 题第一次就答对，'+misses.size+' 题经过复习后答对。','试着说清楚，为什么同样显示 126，两次检修却不一样？'+(done.size<8?' 顶部没打勾的课可以继续补。':''),btn('exit','返回实训台','primary')+btn('retry','重做自测')+btn('other','再练一次排障')];
    }
    const selected=answers[step],correct=selected===q[3],attempt=selected!==undefined;
    return [q[0],attempt?q[2]:'先按自己的理解选。答错后会提示原因，可以再选一次。',correct?'答对了。':attempt?'再想一下，换一个答案。':'',correct?next(step===quiz.length-1?'查看结果':'下一题'):q[1].map((s,i)=>btn('answer-'+i,s,selected===i?'bad':'')).join('')];
  }
  function lessonInfo(){
    let label='',graph='',meters='',data,index='',show=null;
    if(lesson===0){
      label='干法刻蚀　/　局部放大示意'; graph=sectionView(step);
      meters='<div class="legend"><i></i>保护层<i></i>要刻的薄膜</div>';
      data=step?['图案怎么留在晶圆上？','看三处凹槽。开口下面的薄膜被去掉，遮住的地方保留下来。实际轮廓会受材料和工艺影响。','这就是这台机器要完成的事。下一课去找送片、供气和抽气的部件。',next('去机台找部件')+btn('before','再看刻蚀前')]:
        ['刻蚀机到底在做什么？','做芯片时，要在晶圆表面的薄膜上刻出图案。黄色保护层像一张开了孔的模板。','先看三个箭头。机器在低压下给气体加能量，形成等离子体，帮助去掉开口下方的蓝色薄膜。',btn('after','看看刻蚀后的变化','primary')];
    }else if(lesson===1){
      show=[step,unit];index='已看 '+seen.size+' / 7';
      graph='<div class="parts">'+names.map((name,i)=>btn('part-'+i,(seen.has(i)?'✓ ':num(i+1)+' ')+name,i===step?'chosen':'')).join('')+'</div>';
      const k=names.findIndex((_,i)=>!seen.has(i));
      data=[...parts[step],k===-1?next('跟一片晶圆走一遍'):btn('part-'+k,'下一处 · '+names[k]+'　→','primary')];
    }else if(lesson===2){
      const [i,title,why,look]=trip[step];
      label='W01　/　位置示意';index=(step+1)+' / 7';graph=mapView(i,true);
      meters='<div class="trail">'+trip.map(([n],j)=>'<span class="'+(j===step?'here':'')+'">'+['片盒','锁室','转运','加工'][n]+'</span>').join('')+'</div>';
      data=[title,why,look,next(step===6?'自己跑一片':'跟到下一站')+(step?btn('prev','上一站'):'')];
    }else if(lesson===3){
      const k=sequence[step],auto=['bt','main','over','purge'].includes(k);
      index=k?num(step+1)+' / '+sequence.length:'已回槽';
      if(k){
        const [i,why,look]=moves[k];show=[i,station,k];
        data=[phaseNames[k],why,look,locked?'<button disabled>模拟执行中…</button>':btn('run',(auto?'继续看 · ':'')+phaseNames[k]+'　→','primary')];
        graph='<div class="meterline"><i style="width:'+100*step/sequence.length+'%"></i></div>';
        if(auto)index+=' · 配方自动段';
      }else{
        label='W01　/　加工完成';graph=mapView(0,true);
        data=['第一片已回到原槽','你从控制上电开始，把一片晶圆送进 PM01 加工，再送回了原槽。','这里记录的是仿真用时。下一课保持同一个比较时刻，只改变一个设定。',next('试着调参数')];
      }
    }else if(lesson===4){
      label='对照实验　/　模拟读数';index=(step+1)+' / 3';
      const [name,u,min,max,inc,ref,q,why]=variables[step];
      const dial=experiment();
      data=['改变'+name,q,variable===ref?'拖动滑条或点加减键，试一个不同的数。':why,dial+(variable!==ref?next(step===2?'去查报警':'试下一个参数'):'')];
    }else if(lesson===5||lesson===6){
      index=lesson===5?(step+1)+' / 6':(step+1)+' / 3';
      label='PM02　/　模拟工单 '+(variant==='supply'?'A':'B');
      graph=record(lesson===6&&step>0);
      data=lesson===5?diagnosis():qualification();
      if(lesson===5&&step===0)data[3]+=btn('other','换到工单 '+(variant==='supply'?'B':'A'));
    }else{
      label='随堂自测　/　答题记录';index=step<quiz.length?(step+1)+' / '+quiz.length:'已完成';
      data=testPage();
      graph='<div class="sheet score">'+quiz.map(([title,, ,key],i)=>'<p><b>'+num(i+1)+'</b>'+['刻蚀目的','装载锁','晶圆路线','流量复测','恢复派片'][i]+'<span>'+(answers[i]===key?(misses.has(i)?'重答正确':'正确'):i===step?'本题':'待答')+'</span></p>').join('')+'</div>';
    }
    if(lesson===0&&step||lesson===1&&seen.size===7||lesson===2&&step===6||lesson===3&&!sequence[step]||lesson===4&&step===2&&variable!==800||lesson===5&&step===5||lesson===6&&step===2)done.add(lesson);
    find('rig').hidden=!show;find('label').textContent=label;
    find('graph').innerHTML=graph;find('meters').innerHTML=meters;
    if(show)machine(...show);
    if(lesson===3)live();
    const [heading,why,look,actions]=data;
    find('mark').textContent='第 '+num(lesson+1)+' 课　'+lessons[lesson]+(index?'　·　'+index:'');
    find('question').textContent=heading;
    find('why').textContent=why;
    find('watch').textContent=look;
    find('reply').textContent=feedback;
    find('reply').className=wrong?'wrong':'';
    find('actions').innerHTML=actions;
    find('foot').innerHTML=locked?'':btn('retry',lesson===6?'从排障重练':'重做本课')+(lesson&&lesson!==6?btn('back','上一课'):'');
  }
  function render(){
    lessonInfo();
    nav.innerHTML=lessons.map((s,i)=>'<button data-do="go-'+i+'" '+(lesson===i?'aria-current="step"':'')+(locked?' disabled':'')+'><small>'+(done.has(i)?'✓':num(i+1))+'</small>'+s+'</button>').join('');
    const active=nav.children[lesson];
    nav.scrollLeft=active.offsetLeft-nav.offsetLeft-(nav.clientWidth-active.clientWidth)/2;
  }
  function enter(n){
    if(n===6&&!(lesson===5&&step===5)){
      if(lesson===6)return render();
      if(lesson===5){feedback='先在第 6 课完成检修，才能运行验证片。';render();return}
      n=5;feedback='验证片需要接着工单做。先完成本课的排查和检修。';
    }
    lesson=n;step=0;
    if(n===1){unit=new Station();seen=new Set([0])}
    if(n===3)station=new Station();
    if(n===4)variable=variables[0][5];
    if(n===5)prepareCase();
    if(n===7){answers=[];misses=new Set()}
    render();dialog.scrollTop=0;
  }
  function fail(message){wrong=true;feedback=message;render()}
  function adjust(value){
    const [,,min,max]=variables[step];
    variable=Math.min(max,Math.max(min,value));
    experiment();
    find('value').textContent=variable+' '+variables[step][1];
    find('dial').value=variable;
    const changed=variable!==variables[step][5];
    find('watch').textContent=changed?variables[step][7]:'拖动滑条或点加减键，试一个不同的数。';
    const cta=find('actions').querySelector('.primary');
    if(changed&&!cta)find('actions').insertAdjacentHTML('beforeend',next(step===2?'去查报警':'试下一个参数'));
    if(!changed&&cta)cta.remove();
    if(changed&&step===2)done.add(4);
  }
  function handle(id){
    if(id==='exit'){dialog.close();return}
    if(locked)return;
    const [action,key]=id.split('-');
    feedback='';wrong=false;
    if(action==='go')return Number(key)===lesson?render():enter(+key);
    if(id==='retry')return enter(lesson===6?5:lesson);
    if(id==='back')return enter(lesson-1);
    if(id==='before')step=0;
    if(id==='after')step=1;
    if(action==='part')return choosePart(+key);
    if(id==='prev')step--;
    if(id==='next'){
      if(lesson===2&&step<6||lesson===7)step++;
      else if(lesson===4&&step<2)variable=variables[++step][5];
      else return enter(lesson+1);
    }
    if(id==='run')return operate();
    if(id==='plus'||id==='minus')return adjust(variable+(id==='plus'?1:-1)*variables[step][4]);
    if(id==='other'){variant=variant==='supply'?'zero':'supply';return enter(5)}
    if(action==='answer'){
      answers[step]=+key;
      if(+key!==quiz[step][3])misses.add(step);
    }
    if(lesson===5&&['ack','guess','isolate','measure','fix'].includes(action)){
      if(action==='ack'&&!pm.action('ack'))return fail('请先核对当前报警。');
      if(action==='guess'){
        if(!pm.propose(key))return fail('初判未记录。');
        guess=key;
      }
      if(action==='isolate'){
        if(!pm.action('safe')||!runTo(()=>pm.maintenance))return fail('未完成退片，请重做本课。');
        feedback='异常片已退回，PM02 已隔离。';
      }
      if(action==='measure'&&(!pm.test(0)||!runTo(()=>!pm.busy&&pm.reports.length)))return fail('没有取得完整读数，请重新排查。');
      if(action==='fix'){
        const result=pm.reports.at(-1).flow;
        const actual=Math.abs(result-trial.set)<Math.abs(result-trial.flow)?'zero':'supply';
        if(key!==actual)return fail(actual==='zero'?'再看反算值，接近设定的 180。哪一个读数偏低了？':'再看反算值，它和仪表都只有约 126。只修表能补足气量吗？');
        if(!pm.repair(key))return fail('检修没有完成，请重新排查。');
        feedback='已模拟执行「'+defects[key][1]+'」。';
      }
      step++;
    }
    if(id==='check'){
      if(!pm.action('check')||!runTo(()=>pm.pass&&pm.wafer==='empty'&&pm.fixed))return fail('验证未通过，请从排障重练。');
      snapshot={rows:pm.windows.slice(),epd:pm.epd,back:pm.wafer==='empty'};
      if(snapshot.rows.length!==3||!snapshot.rows.every(w=>w.ok)||!snapshot.epd)return fail('验证记录不完整，不能放行。');
      step++;
    }
    if(id==='release'){
      if(!team.release(pm)||!runTo(()=>pm.reserved&&!pm.retired))return fail('尚未确认派片，请从排障重练。');
      completedCases.add(variant);step++;
    }
    render();
  }
  root.addEventListener('input',e=>{if(e.target.id==='dial')adjust(+e.target.value)});
  root.addEventListener('click',e=>{
    e.stopPropagation();
    const item=e.target.closest('[data-do],[data-part]');
    if(!item)return;
    if(item.hasAttribute('data-part'))choosePart(+item.dataset.part);
    else handle(item.dataset.do);
    if(!locked&&dialog.open&&!['plus','minus'].includes(item.dataset.do)){
      find('question').focus({preventScroll:true});
      dialog.scrollTop=0;
    }
  });
  function openCourse(){
    if(dialog.open)return;
    if($('dialog').open)$('dialog').close();
    dialog.showModal();
    if(!locked)render();
    find('question').focus({preventScroll:true});dialog.scrollTop=0;
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-course]'))return;
    e.stopImmediatePropagation();openCourse();
  },true);
  window.addEventListener('hashchange',()=>{if(location.hash==='#learn')openCourse()});
  if(location.hash==='#learn')openCourse();
})();
