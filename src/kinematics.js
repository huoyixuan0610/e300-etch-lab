const actionCamera={
 power:'panel',utils:'panel',vac:'pump',gauges:'pump',llinit:'ll',home:'transfer',base:'pump',approve:'panel',
 lid:'ll',load:'ll',close:'ll',ll:'ll',gate:'transfer',send:'transfer',isolate:'transfer',
 chuck:'pc',gas:'bay',strike:'pc',bt:'pc',main:'pc',over:'pc',purge:'pc',release:'pc',
 backgate:'transfer',back:'transfer',seal:'transfer',vent:'ll',open:'ll',take:'ll',shut:'ll',
 safe:'pc',down:'pump',test:'pump'
};
// 3.0.3. Read-only instructional cutaways. All phases are evaluated on the
// station clock, including the procedural motion. Never sample the FDC RNG.
const logGas=p=>clamp((Math.log10(Math.max(.1,p))+1)/6);
const stroke=u=>clamp(u)**2*(3-2*clamp(u));
function motionLabel(m){
 const k=m.busy,t=m.elapsed,g=m.gauges,P=x=>pr(x)+' '+units(),pc=P(m.pc),ll=m.lockId,
       time=n=>plain(t,1)+' / '+n+' s',pcVac=1-clamp((Math.log10(Math.max(m.pc,1e-5))+5)/10);
 switch(k){
  case 'power':return ['上电自检',t<2?'面板与时钟':t<4?'泵阀与片位':'射频许可与气路隔离',t/6];
  case 'utils':return ['公用工程',Object.values(utilities)[Math.min(3,Math.floor(2*t))]+' · 检查反馈',t/2];
  case 'vac':return [m.io,'PC '+pc+' · '+Math.round(m.rpm)+' rpm',pcVac];
  case 'gauges':return ['真空规检查','CM 预热 '+Math.floor(m.warm)+' / 900 s',m.warm/900];
  case 'llinit':return [ll+' 初始化','扫描 '+Math.min(25,Math.floor(t*12.5)+1)+' / 25 槽 · 门阀联锁',t/2];
  case 'home':return ['机械手归零',t<1.5?'EFEM 检查原点':'TM 收臂 · 核对顶针下位',t/3];
  case 'base':return ['本底确认',g.pen==null?'高真空规保护':'PEN '+P(g.pen)+' · '+plain(m.baseOK,1)+' / 2 s',m.baseOK/2];
  case 'approve':return ['核对 P300',m.total+' sccm · '+P(m.config.press)+' · '+m.config.source+' W',t];
  case 'lid':case 'close':case 'open':case 'shut':case 'gate':case 'isolate':case 'backgate':case 'seal':{
   const unit=['backgate','isolate'].includes(k)?m.label:ll;
   const opening=['lid','open','gate','backgate'].includes(k);
   const label=({gate:'内阀',seal:'内阀',isolate:'传片阀',backgate:'传片阀'})[k]||'外门';
   return [unit+' · '+label+(opening?'开启':'关闭'),(opening?'门板下降':'门板升起')+' '+Math.floor(stroke(m.travel)*100)+'%',stroke(m.travel)]
  }
  case 'll':case 'vent':return [ll+' · '+m.io.replace(/^LL /,''),P(m.ll)+(k==='ll'?' ↓':' ↑'),k==='ll'?1-logGas(m.ll):logGas(m.ll)];
  case 'chuck':case 'release':case 'safe':return [m.io,'ESC '+Math.round(m.escV)+' V · He '+plain(m.heP,1)+' Torr',k==='safe'?m.pinsLift:t/(k==='chuck'?8:5)];
  case 'gas':return ['进气稳压',pc+' · 稳定 '+plain(m.steady)+' s',m.steady/m.stableTime];
  case 'strike':return [m.lit?'起辉成功 · 匹配中':'起辉中','前向 '+Math.round(m.forward)+' W · 反射 '+plain(m.reflected)+' W',t/4];
  case 'bt':return ['表面预处理',time(rig300.btTime)+' · 偏置 '+Math.round(m.bforward)+' W',t/rig300.btTime];
  case 'main':return ['主刻蚀','模型余量 '+plain(m.film)+'% · 光强 '+plain(m.oes),1-m.film/100];
  case 'over':return ['终点后过刻',time(m.config.over)+' · 源 '+Math.round(m.forward)+' W',t/m.config.over];
  case 'purge':return [t<5?'N₂ 吹扫':'抽空 · 释放背氦',(t<5?m.n2+' sccm · ':'')+'PC '+pc,t/8];
  case 'test':return [m.io,pc+' · '+plain(t,1)+' s',t/(m.inTest?.ch<0?43:75)];
  case 'down':return ['分子泵降速',Math.round(m.rpm)+' rpm',1-m.rpm/rig300.rpm];
  default:return [phaseNames[k]||m.io,plain(t)+' s',m.travel]
 }
}

// Additional teaching cameras are poses within the existing eight views.
// Explicit pan, zoom or part selection still overrides the followed pose.
function actionPose(m,k,locks,pms){
 if(!m||!k)return;
 const [x,z]=locks[m.lock],[px,pz]=pms[m.pm],side=Math.sign(px);
 switch(k){
  case 'llinit':return [-1.95,2.71,4.56,.41,.34,4.72];
  case 'home':return [0,2.05,1.1,.05,1.36,14.6];
  case 'lid':case 'open':case 'shut':case 'close':return [x,2.32,z+.55,.24,.5,4.56];
  case 'll':case 'vent':return [x,2.26,z,.12,.92,5.39];
  case 'gate':case 'seal':return [x,2.29,z-.51,Math.PI-.28,.52,4.45];
  case 'isolate':case 'backgate':return [px-side*1.33,2.34,pz,-side*1.23,.5,4.76];
  case 'chuck':case 'release':case 'safe':return [px,2.38,pz,-side*.26,.24,3.61];
  case 'main':case 'strike':case 'bt':case 'over':case 'purge':return [px,2.68,pz,.24,.29,4.75];
  case 'vac':case 'gauges':case 'base':case 'test':case 'down':return [px+.19,1.09,pz,.23,.36,5.06];
  case 'gas':return [px,2.62,pz-1.14,Math.PI+.05,.08,4.57];
  case 'utils':case 'approve':case 'power':return [4.81,3.53,4.17,.045,.04,3.19];
 }
}

function drawController(g,m){
 const k=m.busy,t=m.elapsed,c=m.config;
 const post=k==='power',facility=k==='utils';
 const rows=post?['操作面板与时钟','泵阀反馈与片位','射频许可与气路隔离']:
   facility?Object.entries(utilities).map(([id,name])=>name+'     '+(m.util[id]?'OK':'NG')):
   ['气体总量    '+m.total+' sccm','目标压力    '+(c.press*mt).toFixed(2)+' mTorr',
    '源 / 偏置    '+c.source+' / '+c.bias+' W','工艺许可    '+(m.vacOK&&m.liftReady&&m.switchOK?'OK':'等待')];
 const a=clamp(t/(post?6:facility?2:1)),head=post?'POST':facility?'FACILITY':'P300';
 g.fillStyle='#0a2134';g.fillRect(0,0,512,380);g.fillStyle='#14384d';g.fillRect(0,0,512,71);
 g.font='bold 30px Microsoft YaHei, sans-serif';g.fillStyle='#e4f4ff';g.fillText(phaseNames[k],22,47);
 g.fillStyle='#65eacc';g.textAlign='right';g.fillText(head,489,47);g.textAlign='left';
 rows.forEach((label,i)=>{
   const y=91+i*59,at=a*rows.length-i;
   g.fillStyle=at>0&&at<=1?'#1a5263':'#112f40';g.fillRect(20,y,472,53);
   g.fillStyle=at>=1?'#61ecc3':at>0?'#ffcb61':'#648293';
   g.fillRect(32,y+15,6,22);
   g.fillStyle=at>0?'#f5fbff':'#93aabe';g.font='26px Microsoft YaHei, sans-serif';g.fillText(label,54,y+35,400);
   if(at>0){g.fillStyle='#50e0cb';g.fillRect(21,y+49,470*clamp(at),3)}
 });
 g.fillStyle='#557383';g.fillRect(21,349,470,9);g.fillStyle='#62efc6';g.fillRect(21,349,470*a,9)
}

function animatedHardware({T,scene,locks,pms,parts,doors,steel,edge,flat,inox,brass,teal,blue,white,rubber}){
 // The callout geometry is local, not a second process model. Reuse resources on every frame.
 const group=(par,x=0,y=0,z=0)=>{const q=new T.Group();par.add(q);q.position.set(x,y,z);return q};
 const boxGeo=new T.BoxGeometry(1,1,1),roundGeo=new T.CylinderGeometry(1,1,1,48),dotGeo=new T.SphereGeometry(1,8,6);
 function put(par,geo,mat,x,y,z){
   const q=new T.Mesh(geo,mat);par.add(q);q.position.set(x,y,z);return q
 }
 function bar(par,x,y,z,w,h,d,m){const q=put(par,boxGeo,m,x,y,z);q.scale.set(w,h,d);return q}
 function drum(par,x,y,z,r,h,m){const q=put(par,roundGeo,m,x,y,z);q.scale.set(r,h,r);return q}
 function ring(par,x,y,z,r,t,m){
   const q=put(par,new T.TorusGeometry(r,t,8,56),m,x,y,z);q.rotation.x=Math.PI/2;return q
 }
 function trace(par,pts,width,mat){
   const v=pts.map(p=>new T.Vector3(...p)),curve=new T.CurvePath();
   for(let i=1;i<v.length;i++)curve.add(new T.LineCurve3(v[i-1],v[i]));
   put(par,new T.TubeGeometry(curve,24,width,8,false),mat,0,0,0)
 }
 const mint=flat(0x42ffe0),gold=flat(0xffc138),sky=flat(0x41cfff),cold=flat(0x1669ac),bright=flat(0xf1ffff);
 function alpha(color,opacity){
   const m=flat(color);m.transparent=true;m.depthWrite=false;m.opacity=opacity;return m
 }
 function stream(par,pts,mat,n,size=.032){
   const v=pts.map(p=>new T.Vector3(...p)),beads=group(par);
   const chain=Array.from({length:n},()=>put(beads,dotGeo,mat,0,0,0));
   return (phase,strength)=>{
     beads.visible=strength>.001;
     if(!beads.visible)return;
     chain.forEach((p,i)=>{
       const u=((i/n+phase)%1)*(v.length-1),j=Math.floor(u);
       p.position.lerpVectors(v[j],v[j+1],u-j);p.scale.setScalar(size*(.47+.53*clamp(strength)))
     })
   }
 }
 // Both door faces are independent. The bright edge is attached to the moving blade.
 function slit(parent,x,y,z,side){
   const frame=group(parent,x,y,z);if(side)frame.rotation.y=Math.PI/2;
   for(const d of [-1,1]){
     bar(frame,.687*d,.026,0,.087,.55,.147,steel);
     bar(frame,.688*d,.026,0,.032,.47,.178,rubber)
   }
   bar(frame,0,.262,0,1.43,.093,.148,edge);
   const lamp=flat(0x66737b);
   bar(frame,0,.267,0,.62,.034,.165,lamp);
   bar(frame,0,.312,0,.62,.012,.052,lamp);
   return lamp
 }
 const lamps=[];
 doors.forEach(({external,internal},i)=>{
   const [x,z]=locks[i];
   for(const [panel,h] of [[external,z+.782],[internal,z-.792]]){
     const l=slit(panel.parent,x,2.32,h,false);
     const band=bar(panel,0,.30,0,.94,.105,1.16,brass);
     lamps.push({panel,l,band,y:2.32})
   }
 });
 parts.forEach(({slit:panel},i)=>{
   const l=slit(panel.parent,panel.position.x,2.37,0,true);
   const band=bar(panel,0,.30,0,1.16,.105,.94,brass);
   lamps.push({panel,l,band,y:2.37})
 });
 const scan=group(scene,-2.7,0,4.99);
 for(const d of [-1,1]){
    bar(scan,d*.625,2.85,0,.074,1.41,.16,edge);
    bar(scan,d*.625,2.85,.084,.028,1.33,.01,steel)
 }
 const head=group(scan);
 for(const d of [-1,1])bar(head,d*.625,0,0,.146,.10,.205,blue);
 bar(head,0,0,.005,1.22,.013,.024,mint);ring(head,0,0,0,.519,.015,mint);
 const found=Array.from({length:25},(_,i)=>bar(scan,.75,2.245+i*.048,.06,.101,.023,.06,mint));
 const lock=group(scene);
 const walls=alpha(0x7ad8ff,.17);
 for(const side of [-1,1])bar(lock,side*.763,2.485,0,.033,.581,1.527,walls);
 const cloudGeo=new T.BufferGeometry(),count=146,xyz=new Float32Array(count*3);
 cloudGeo.setAttribute('position',new T.BufferAttribute(xyz,3));
 const cloud=new T.Points(cloudGeo,new T.PointsMaterial({size:.047,color:0x40efff,depthWrite:false,toneMapped:false}));
 cloud.frustumCulled=false;lock.add(cloud);
 const inlet=[[-1.36,2.76,-.35],[-.935,2.76,-.35],[-.745,2.59,-.35],[-.49,2.59,-.35]];
 const drain=[[.442,2.56,.17],[.86,2.56,.17],[1.15,2.56,.17],[1.15,2.15,.17]];
 trace(lock,inlet,.047,edge);trace(lock,drain,.055,edge);
 const intake=stream(lock,inlet,mint,6,.072),exhaust=stream(lock,drain,gold,6,.078);
 const level=ring(lock,0,2.223,0,.604,.017,sky);
 const pivotMark=group(scene);
 const targets=[[-.72,3.44],[0,-1.09]].map(([x,z])=>ring(pivotMark,x,2.405,z,.42,.022,gold));

 // Pump cutaway with a rotor and foreline, two separate pressure gauges.
 const pump=group(scene),rotor=group(pump,0,1.952,0);
 drum(rotor,0,0,0,.39,.045,rubber);
 drum(rotor,0,.039,0,.112,.053,steel);
 for(let i=0;i<15;i++){
    const axle=group(rotor);axle.rotation.y=i*Math.PI*2/15;
    bar(axle,.228,.035,0,.255,.032,.054,i===0?gold:steel).rotation.x=.52
 }
 const fore=group(pump,.86,.602,.943);fore.rotation.x=Math.PI/2;
 drum(fore,0,0,0,.183,.037,rubber);
 const fan=group(fore);
 for(let i=0;i<6;i++){
   const q=group(fan);q.rotation.y=i*Math.PI/3;bar(q,.086,.027,0,.14,.011,.043,i===0?mint:inox)
 }
 const roughPts=[[-.625,2.02,0],[-.625,1.71,0],[-.625,1.25,0],[-.625,.855,0],[-.625,.43,0],[-.625,.43,.54],[.42,.43,.54]];
 trace(pump,roughPts,.052,edge);
 const roughFlow=stream(pump,roughPts,mint,13,.07);
 const highFlow=stream(pump,[[0,2.36,0],[0,2.21,0],[0,2.04,0]],sky,3,.038);
 const backing=stream(pump,[[0,.64,0],[0,.435,0],[-.625,.435,0],[-.625,.435,.54],[.43,.435,.54]],gold,10,.098);
 // The dial faces use log scale, and stop at the range limit like the readouts.
 function dial(x,tag){
   trace(pump,[[x,1.648,.792],[x,1.648,.23],[x,2.24,.23],[0,2.24,.23],[0,2.24,0]],.029,steel);
   const g=group(pump,x,1.648,.86);
   const mount=drum(g,0,0,-.07,.306,.124,edge);mount.rotation.x=Math.PI/2;
   const c=document.createElement('canvas');c.width=256;c.height=256;
   const a=c.getContext('2d');a.translate(128,128);
   a.fillStyle='#10283d';a.beginPath();a.arc(0,0,126,0,7);a.fill();
   for(let i=0;i<=24;i++){a.save();a.rotate(-2.23+i*4.46/24);
      a.fillStyle=i<21?'#d7edf1':'#eeab53';a.fillRect(-2,-117,4,i%4?11:21);a.restore()}
   a.textAlign='center';a.font='bold 38px Arial';a.fillStyle='#f2ffff';a.fillText(tag,0,65);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
   put(g,new T.CircleGeometry(.293,48),new T.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}),0,0,0);
   const needle=group(g);bar(needle,0,.097,.015,.019,.227,.013,gold);
   return q=>{needle.visible=q!==null;needle.rotation.z=2.23-4.46*clamp(q||0)}
 }
 // Confirmation arc is driven by the measured time inside the base pressure limit.
 const dwell=ring(pump,-.60,1.648,.868,.312,.013,mint);dwell.rotation.x=0;
 const dialRing=ring(pump,.79,1.648,.868,.312,.013,sky);dialRing.rotation.x=0;
 const drawFraction=(o,u)=>{o.visible=u>0;o.geometry.setDrawRange(0,48*Math.max(1,Math.round(56*clamp(u))))};
 const pen=dial(-.60,'PEN'),cm=dial(.79,'CM');
 const warmBar=bar(pump,.8,1.288,.866,.51,.038,.015,mint);
 for(const side of [-1,1])bar(pump,side*.413,2.04,0,.065,.284,.184,steel);
 bar(pump,.76,2.124,0,.799,.096,.212,edge);
 bar(pump,0,2.183,0,.93,.066,.32,steel);
 const gate=bar(pump,0,2.12,0,.79,.048,.226,brass);
 const gas=group(scene);
 const rails=Array.from({length:4},(_,j)=>{
   const x=-.88+.58*j;
   const run=stream(gas,[[x,3.243,-.295],[x,2.965,-.31],[x,2.771,-.427],[x,2.509,-.427],[x,2.281,-.35],[x,2.03,-.30]],j%2?sky:mint,6,.032);
   bar(gas,x+.173,2.62,-.412,.046,.498,.016,rubber);
   const meter=bar(gas,x+.173,2.62,-.426,.035,.49,.019,mint);
   const knob=bar(gas,x,2.16,-.403,.135,.036,.03,gold);
   return m=>{
     const q=clamp(m.pv[j]/rig300.mfcMax[j]);
     meter.scale.y=.49*q;meter.position.y=2.371+.245*q;
     knob.rotation.z=m.valves[j]?Math.PI/2:0;
     run(m.t*.68,m.valves[j]?q:0)
   }
 });

 // Removable cutaway over the active ESC. A section of the top and rear wall
 // remains to make the relative positions of coil, inlet, plasma and wafer clear.
 const chamber=group(scene),roof=group(chamber);
 const wall=new T.CylinderGeometry(1.008,1.008,1.00,48,1,true,Math.PI*.58,Math.PI*.85);
 const liner=new T.MeshStandardMaterial({color:0x465567,metalness:.62,roughness:.41,side:T.DoubleSide});
 put(roof,wall,liner,0,2.76,0);
 for(let j=0;j<3;j++){
   const hoop=put(roof,new T.TorusGeometry(.97,.029,8,48,Math.PI*.83),brass,0,2.52+.207*j,0);
   hoop.rotation.x=Math.PI/2;hoop.rotation.z=Math.PI*1.09
 }
 drum(roof,0,3.272,0,.873,.086,white);drum(roof,0,3.207,0,.753,.044,edge);
 drum(roof,0,3.512,0,.106,.376,steel);
 const coilMat=flat(0x976640);
 for(let i=0;i<3;i++)ring(roof,0,3.33+i*.076,0,.794,.031,coilMat);
 // Vertical glow gradient and changing light flux; brightness is illustrative.
 const haze=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{tick:{value:0},watts:{value:0},bias:{value:0}},
   vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 uv0;uniform float tick,watts,bias;void main(){float y=uv0.y;float h=sin(3.14159*y);float wave=.91+.05*sin(44.*uv0.x+tick*3.)+.04*cos(19.*y-tick*4.);vec3 c=mix(vec3(.38,.25,.94),vec3(.62,.84,1.),h*h);c+=vec3(.28,.03,.12)*bias*(1.-y);gl_FragColor=vec4(c,wave*(.23+.50*h)*watts);}'
 });
 put(roof,new T.CylinderGeometry(.59,.556,.81,64,1,true),haze,0,2.748,0);
 const impinge=[],inflow=[];
 for(let j=0;j<18;j++){
   const a=j*2.4,q=.106*Math.sqrt(j+1),x=q*Math.cos(a),z=q*Math.sin(a);
   drum(roof,x,3.18,z,.022,.012,rubber);
   impinge.push(stream(roof,[[x,2.731,z],[x,2.32,z]],bright,2,.013));
   if(j%2===0)inflow.push(stream(roof,[[x,3.17,z],[1.45*x,2.72,z*1.45],[1.5*x,2.43,z*1.5],[1.73*x,2.26,z*1.73]],sky,4,.021))
 }
 const escBar=ring(chamber,0,2.231,0,.548,.028,flat(0x464b57));
 const heMat=alpha(0x32f5fc,.65);
 const heBand=drum(chamber,0,2.268,0,.52,.016,heMat);
 const pins=Array.from({length:3},(_,i)=>drum(chamber,Math.cos(2.094*i)*.376,2.226,Math.sin(2.094*i)*.376,.024,.10,gold));
 const cooling=Array.from({length:8},(_,j)=>{
   const a=j*Math.PI/4,x=.517*Math.cos(a),z=.517*Math.sin(a);
   return stream(chamber,[[0,2.131,0],[x*.8,2.19,z*.8],[x,2.256,z]],sky,3,.018)
 });
 const exhaustPM=Array.from({length:10},(_,j)=>{
   const a=j*Math.PI/5,x=Math.cos(a),z=Math.sin(a);
   return stream(roof,[[x*.48,2.65,z*.48],[x*.68,2.44,z*.68],[x*.76,2.29,z*.76],[x*.76,2.21,z*.76]],mint,3,.02)
 });
 // A non-dimensional film index is shown as a separate section in the teaching HUD.
 const waferEdge=ring(chamber,0,2.298,0,.499,.008,flat(0x7da2d8));
 const processStage=['gas','strike','bt','main','over','purge'];
 const markers=group(scene);
 const markerLight=flat(0x40efff);
 const moving=ring(markers,0,0,0,.78,.018,markerLight);moving.material.depthTest=false;moving.material.depthWrite=false;moving.renderOrder=8;

 return function update(m,view,open,teaching,focus){
   const k=m.busy,t=m.t,j=m.lock,[x,z]=locks[j],[px,pz]=pms[m.pm];
   const teach=teaching&&!m.team;
   const live=teach&&view===focus;
   lamps.forEach(({panel,l,band,y})=>{
     const d=y-panel.position.y;
     l.color.set(!m.on?0x33414d:d>.3?0x20f5ad:d<.002?0x284b67:0xffbd45);
     band.material=d>0&&d<=.3?gold:brass
   });
   scan.visible=live&&k==='llinit';
   if(scan.visible){
     const u=clamp(m.elapsed/2);head.position.y=2.245+u*1.152;
     found.forEach((b,i)=>{b.visible=i<=u*24;b.material=m.slots[i]==='raw'?mint:gold})
   }
   pivotMark.visible=live&&k==='home';
   if(pivotMark.visible)targets.forEach((p,i)=>{
     const u=clamp((m.elapsed-1.5*i)/1.5);p.material=u>=.998?mint:gold;p.scale.setScalar(1.12-.76*stroke(u))
   });
   markers.visible=live&&['gate','seal','isolate','backgate','lid','close','shut','open'].includes(k);
   if(markers.visible){
     const atPM=['isolate','backgate'].includes(k);
     const plate=atPM?parts[m.pm].slit:['gate','seal'].includes(k)?doors[j].internal:doors[j].external;
     moving.position.copy(plate.getWorldPosition(new T.Vector3()));
     moving.rotation.set(0,atPM?Math.PI/2:0,0);
     moving.scale.set(.918,.177,1);markerLight.color.setHex(0xffcc47);
   }
   lock.visible=live&&['ll','vent'].includes(k);lock.position.set(x,0,z);
   if(lock.visible){
     const fill=logGas(m.ll),vent=k==='vent',phase=t*(vent?1:.91);
     const n=Math.round(count*fill);
     for(let i=0;i<n;i++){
       const u=(i*.618+phase*.27)%1;
       xyz[3*i]=(u-.5)*1.32;
       xyz[3*i+1]=2.31+.42*(.5+.48*Math.cos(i*6.9+t*2.2));
       xyz[3*i+2]=.645*Math.sin(i*1.713+t*1.33)
     }
     cloudGeo.setDrawRange(0,n);cloudGeo.attributes.position.needsUpdate=true;
     intake(phase,vent?1:0);exhaust(phase,vent?0:.2+.8*fill);
     level.position.y=2.225+.49*fill;level.material=vent?mint:sky
   }
   gas.visible=view==='bay';gas.position.set(px,0,pz-1.14);
   if(gas.visible)rails.forEach(f=>f(m));
   pump.visible=view==='pump';pump.position.set(px,0,pz);
   if(pump.visible){
     // Stylised slow motion; rotation follows the time integral of the RPM ramp.
     const u=clamp(m.rpm/rig300.rpm);
     rotor.rotation.y=m.turbo?-5.6*(t-6.1*u):5.6*3.5*u;
     fan.rotation.y=m.pump?-t*5.8:0;
     roughFlow(t*.55,m.bypass?1:0);backing(t*.46,m.backing?1:0);highFlow(t*.98,m.hv?1:0);
     const g=m.gauges;
     pen(g.pen===null?null:(Math.log10(Math.max(1e-5,g.pen*mt))+5)/6);
     cm(g.cm===null?null:(Math.log10(Math.max(1e-4,g.cm*mt))+4)/7);
     drawFraction(dwell,k==='base'?m.baseOK/2:0);
     drawFraction(dialRing,k==='gauges'?m.warm/900:0);
     warmBar.scale.x=.508*m.warm/900;warmBar.position.x=.546+warmBar.scale.x/2;
     gate.position.x=m.hv?.64:0;gate.material=m.hv?mint:brass
   }
   chamber.visible=view==='pc'&&open;chamber.position.set(px,0,pz);
   if(chamber.visible){
     roof.visible=processStage.includes(k)||m.lit||m.gas;
     const power=m.lit?clamp(m.net/800,0,1.25):0;
     const liveRF=m.lit&&m.rf;
     haze.uniforms.tick.value=t;haze.uniforms.watts.value=power;haze.uniforms.bias.value=m.bnet/130;
     coilMat.color.setHex(liveRF?0xff9950:0x906441);
     const voltage=clamp(m.escV/800);
     escBar.material.color.setRGB(.075+voltage,.14+.49*voltage,.16-.13*voltage);
     waferEdge.visible=m.occupied;waferEdge.position.y=2.286+.121*m.pinsLift;
     heMat.opacity=.86*clamp(m.heP/10);
     heBand.visible=m.occupied&&m.heP>.02;
     pins.forEach(p=>{p.visible=m.pinsLift>.02;p.scale.y=.121*m.pinsLift;p.position.y=2.27+p.scale.y/2});
     cooling.forEach((f,i)=>f(t*.97+i*.153,m.heOn?m.heP/10:0));
     if(roof.visible){
       impinge.forEach((f,i)=>f(t*1.27+i*.718,liveRF?m.bnet/100:0));
       inflow.forEach((f,i)=>f(t*.79+i*.373,m.n2?1:m.gas?.52:0));
       exhaustPM.forEach((f,i)=>f(t*.86+i*.633,k==='purge'&&m.hv?clamp(m.pc/.9,.2,1):0))
     }
   }
 }
}

// In-view readouts for quantities the camera cannot see. Use only public
// measurements, never the injected fault, the true flow, or hidden quiz data.
function instrumentSVG(m,fallbackOnly){
 const k=m.busy,t=m.elapsed,C=m.config,T=m.t;
 const green='#5ce4c7',gold='#ffce65',cyan='#74cffd',ice='#e7f4fd',gray='#385565';
 const text=(x,y,a,size=13,fill=ice,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" text-anchor="'+anchor+'">'+a+'</text>';
 const rect=(x,y,w,h,fill,r=1)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" rx="'+r+'" fill="'+fill+'"/>';
 const circle=(x,y,r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
 const lineSVG=(d,color,width=1.5)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>';
 const row=(y,label,value,q,c=green)=>text(10,y,label,13)+text(170,y,value,14,c,'end')+rect(10,y+6,160,5,gray)+rect(10,y+6,160*clamp(q),5,c);
 const vane=(x,y,p)=>circle(x,y,21,'#567387')+circle(x,y,18,'#081d2d')+'<path d="M-17 0H17" transform="translate('+x+' '+y+') rotate('+p*90+')" stroke="'+gold+'" stroke-width="4"/>';
 const press=x=>pr(x)+' '+units();
 const pLog=p=>clamp((Math.log10(Math.max(p,1e-5))+5)/10);
 let head='',body='';
 if(['ll','vent'].includes(k)){
   const up=k==='vent',p=logGas(m.ll);
   head=up?'N₂ 回压示意':'锁室抽气示意';
   body=rect(33,38,115,47,gray,6)+rect(36,41,109,41,'#0b2232',5)+rect(49,75,84,3,cyan);
   for(let i=0;i<42*p;i++)body+=circle(40+((i*17+T*26)%99),46+i*31%24,1.65,cyan);
   for(let n=0;n<4;n++)body+=circle((up?5:144)+(n*8+T*22)%32,59,2.7,up?green:gold);
   body+=row(108,'压力',press(m.ll),p,cyan)
 }else if(['vac','gauges','base','test','down'].includes(k)){
   head=k==='test'?'压升复核':k==='base'?'本底确认':k==='gauges'?'真空规反馈':'抽气路径';
   if(k==='gauges'||k==='base'){
     body=row(47,'CM 预热',Math.floor(m.warm)+' s',m.warm/900)+
       row(80,'PEN',m.gauges.pen===null?'保护':press(m.gauges.pen),m.gauges.pen===null?0:1-pLog(m.pc),cyan)+
       row(112,'本底保持',plain(m.baseOK||0)+' / 2 s',(m.baseOK||0)/2,gold)
   }else if(k==='test'&&m.inTest){
     const u=m.inTest,q=u.flow.length?u.flow:u.base,max=Math.max(1e-6,...q.map(a=>a.p-q[0].p));
     body=text(10,46,branchLabel(u.ch),13)+text(170,46,m.hv?'抽气':'隔离',13,m.hv?green:gold,'end')+
       lineSVG('M12 56V97H168',gray)+text(10,118,'PC  '+press(m.pc),13);
     if(q.length>1)body+=lineSVG(q.map((a,i)=>(i?'L':'M')+(13+153*i/(q.length-1))+','+(95-36*(a.p-q[0].p)/max)).join(''),green,2)
   }else{
     body=text(10,47,m.bypass?'粗抽旁路':m.hv?'高真空阀开启':m.turbo?'分子泵升速':m.pump?'前级泵运行':'待机',14,green)+
       row(78,'TMP',Math.round(m.rpm)+' rpm',m.rpm/rig300.rpm,cyan)+row(110,'前级',press(m.fore),pLog(m.fore),gold)
   }
 }else if(k==='gas'){
   const j=Math.max(0,m.target.findIndex(v=>v>0));
   head='F-0'+(j+1)+'  /  APC';
   body=row(46,'设定',plain(m.target[j])+' sccm',m.target[j]/rig300.mfcMax[j],cyan)+
        row(77,'回读',plain(m.pv[j])+' sccm',m.pv[j]/rig300.mfcMax[j])+
        vane(32,105,m.v)+text(66,110,'开度 '+plain(m.v*100)+'%',14,gold)
 }else if(['chuck','release','safe'].includes(k)){
   head='夹持剖面示意';
   const lift=m.pinsLift*19;
   body=rect(21,67,138,13,gray)+rect(25,67,130,3,m.escV>10?gold:gray)+rect(29,58-lift,122,5,cyan);
   for(const x of [49,86,123])body+=rect(x,63-lift,5,20+lift,gold);
   if(m.heP>.1)for(let i=0;i<12;i++)body+=circle(34+(i*10+T*10)%112,65,1.9,green);
   body+=text(10,100,'ESC',13)+text(170,100,Math.round(m.escV)+' V',15,gold,'end')+
         text(10,120,'背氦',13)+text(170,120,plain(m.heP,2)+' Torr',14,green,'end')
 }else if(k==='strike'){
   head='射频匹配';
   body=row(46,'前向',plain(m.forward)+' W',m.forward/C.source)+
     row(78,'反射',plain(m.reflected)+' W',m.reflected/Math.max(1,m.forward),gold)+
     text(10,109,'C1 / C2',13)+text(170,109,plain(m.c1,0)+' / '+plain(m.c2,0)+' %',14,cyan,'end')
 }else if(['bt','main','over'].includes(k)){
   head=k==='bt'?'预处理功率':k==='main'?'主刻蚀 · 余量示意':'过刻 · 降低功率';
   if(k==='main'){
     const h=clamp(m.film/100)*30;
     body=rect(11,74,158,9,'#8aadc3')+rect(11,44,31,30,'#5f8ebc')+rect(75,44,31,30,'#5f8ebc')+
      rect(139,44,30,30,'#5f8ebc')+rect(42,74-h,33,h,cyan,0)+rect(106,74-h,33,h,cyan,0);
     for(const x of [11,75,139])body+=rect(x,36,30,8,gold);
     for(const x of [59,122]){
       const y=37+(T*19)%Math.max(1,30-h);
       body+=lineSVG('M'+x+' '+(y-6)+'v6m-3 -3l3 3 3 -3',green,1.8)
     }
     body+=row(108,'光强',plain(m.oes)+' a.u.',m.oes/100,green)
   }else body=row(46,'源功率',plain(m.forward,0)+' W',m.forward/C.source,cyan)+
        row(78,'偏置',plain(m.bforward,0)+' W',m.bforward/(C.bias*1.15),gold)+
        row(110,k==='bt'?'预处理':'过刻',plain(t)+' s',t/(k==='bt'?rig300.btTime:C.over))
 }else if(k==='purge'){
   head='关气与吹扫';
   body=row(46,'N₂',plain(m.n2,0)+' sccm',m.n2/rig300.purge)+row(78,'背氦',plain(m.heP,2)+' Torr',m.heP/10,cyan)+row(110,'腔压',press(m.pc),pLog(m.pc),gold)
 }else if(['lid','open','close','shut','gate','seal','isolate','backgate'].includes(k)){
   const pm=k==='isolate'||k==='backgate',inner=k==='gate'||k==='seal';
   const going=['lid','open','gate','backgate'].includes(k);
   const pos=stroke(going?m.travel:1-m.travel);
   head=(pm?m.label:m.lockId)+(pm?' 传片阀':inner?' 内阀':' 外门');
   body=rect(26,43,128,31,green)+rect(22,39,136,4,ice)+rect(22,43,4,64,gray)+rect(154,43,4,64,gray)+
        rect(26,43+31*pos,128,31,'#6c899d')+rect(26,43+31*pos,128,4,gold)+
        text(90,121,going?'↓ 下降让出通道':'↑ 升起隔离',13,ice,'middle')
 }else if(fallbackOnly){
   head=phaseNames[k];
   if(['load','take','back','send'].includes(k)){
     const atm=k==='load'||k==='take',q=k==='load'||k==='send'?m.travel:1-m.travel;
     body=text(10,50,atm?'FOUP':m.lockId)+text(170,50,atm?m.lockId:m.label,13,ice,'end')+
       lineSVG('M24 74H156',gray,4)+circle(24+132*stroke(q),74,12,gold)+text(90,111,m.place,13,ice,'middle')
   }else{
     const [title,value,q]=motionLabel(m);
     body=text(10,54,title,14,cyan)+text(10,84,value,12)+rect(10,103,160,7,gray)+rect(10,103,160*clamp(q),7,green)
   }
 }
 if(!head)return '';
 return '<svg viewBox="0 0 180 132" role="img" aria-label="'+head+'">'+rect(0,0,180,132,'#0e293df5',4)+
  rect(0,0,180,28,'#18405a')+text(10,19,head,14)+body+'</svg>'
}
function updateInstrument(){
 const mapOnly=off3D()&&hmi.display==='map';
 const visible=!isEng()&&!fleet&&!hmi.parts&&r.busy&&!!actionCamera[r.busy]&&
    (mapOnly||hmi.display==='solid'&&view===actionCamera[r.busy]);
 const svg=visible?instrumentSVG(r,mapOnly):'';
 $('instrument').hidden=!svg;
 if(svg)markup('instrument',svg);
 $('stage').classList.toggle('animMap',!!svg&&mapOnly);
 $('freeze').hidden=!visible;
 if(visible)write('freeze',(paused?'▶ 继续':'Ⅱ 暂停')+' · '+speed+'×')
}
