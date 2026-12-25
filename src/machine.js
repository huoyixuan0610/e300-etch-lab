// VC-ICP. Units are schematic, not fabrication dimensions.
function makeMachine(host,input,alternate=fallback){
 const T=THREE;
 const canvas=document.createElement('canvas');
 let renderer;
 try{
  if(!canvas.getContext('webgl2',{antialias:true,alpha:true}))return alternate(host,input);
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 }catch{return alternate(host,input)}
 host.append(canvas);
 renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.3),1.75));
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.08,90);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.99;
 function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
 }
 // Procedural light panels and dark seams reflected on the steel parts.
 const env=texture(1024,512,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h);
  [[0,'#ced6ed'],[.24,'#f0f5ff'],[.34,'#778798'],[.48,'#32404b'],[.54,'#c2ced3'],[.59,'#405675'],[.85,'#91a3aa'],[1,'#afbace']].forEach(([v,s])=>grad.addColorStop(v,s));
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=128){
   g.fillStyle='#f8ffff';g.fillRect(x+2,42,93,70);g.fillRect(x+48,120,16,200);
   g.fillStyle='#101d27';g.fillRect(x+69,123,17,212);g.fillRect(x+22,80,4,274);
  }
 });
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
 scene.add(new T.HemisphereLight(0xf4faff,0x87919b,1.45));
 function lamp(x,y,z,col,v){const d=new T.DirectionalLight(col,v);d.position.set(x,y,z);scene.add(d)}
 lamp(-4,9,5,0xfff9f2,1.03);lamp(4,3,-4,0xcce9ff,1.71);lamp(2,2,5,0xdceaff,.32);
 const keyLight=new T.DirectionalLight(0xfffaf5,1.89);
 keyLight.position.set(-6,11,9);scene.add(keyLight);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);
 Object.assign(keyLight.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:36});
 keyLight.shadow.camera.updateProjectionMatrix();
 keyLight.shadow.bias=-.00028;keyLight.shadow.normalBias=.022;
 let shadowMode='';
 const metal=(color,m=.16,r=.42)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
 const flat=(color)=>new T.MeshBasicMaterial({color,toneMapped:false});
 const steel=metal(0xc6cacc,.95,.19),brushed=metal(0x909ba6,.89,.29),edge=metal(0x4b5964,.87,.31),
   white=metal(0xc4cbd0),shell=metal(0xb3bec5),black=metal(0x15202a,.37),gasket=metal(0x14191d,.04,.72),blue=metal(0x184e80,.48,.35),
   cobalt=metal(0x1a3859),red=metal(0xc31d15),brass=metal(0xc18f49,.8,.23),yellow=metal(0xffbd0d,.06),aqua=metal(0x0f777e);
 let part='',parent=scene;
 const items=[];
 function obj(geo,m,x,y,z){
   const b=new T.Mesh(geo,m);b.position.set(x,y,z);parent.add(b);
   if(m.isMeshStandardMaterial&&!m.transparent){
     b.castShadow=!!part;b.receiveShadow=true
   }
   if(part){b.userData.area=part;items.push(b)}
   return b;
 }
 const cube=new T.BoxGeometry(1,1,1);
 function B(x,y,z,w,h,d,m){const o=obj(cube,m,x,y,z);o.scale.set(w,h,d);return o}
 const geos=new Map();
 function C(x,y,z,r,h,m,axis='y',sides=48){
   if(!geos.has(sides))geos.set(sides,new T.CylinderGeometry(1,1,1,sides));
   const o=obj(geos.get(sides),m,x,y,z);o.scale.set(r,h,r);
   if(axis==='z')o.rotation.x=Math.PI/2;if(axis==='x')o.rotation.z=Math.PI/2;return o;
 }
 function G(x,y,z){const group=new T.Group();group.position.set(x,y,z);scene.add(group);return group}
 function loop(x,y,z,r,w,m,axis='y'){
   const o=obj(new T.TorusGeometry(r,w,8,56),m,x,y,z);if(axis==='y')o.rotation.x=Math.PI/2;
   if(axis==='x')o.rotation.y=Math.PI/2;return o;
 }
 function line(points,r,m,smooth=false){
   const a=points.map(v=>new T.Vector3(...v)),path=new T.CurvePath();
   for(let i=1;i<a.length;i++)path.add(new T.LineCurve3(a[i-1],a[i]));
   const tube=smooth?new T.CatmullRomCurve3(a):path;
   obj(new T.TubeGeometry(tube,a.length*12,r,10,false),m,0,0,0);
   if(!smooth)for(const v of a.slice(1,-1))obj(new T.SphereGeometry(r*1.01,10,8),m,v.x,v.y,v.z);
 }
 function label(x,y,z,w,h,text,bg='#182536',ink='#f4faff',top=false){
    const tex=texture(512,96,g=>{
      g.fillStyle=bg;g.fillRect(0,0,512,96);g.fillStyle=ink;g.font='bold 64px Arial';g.textAlign='center';g.fillText(text,256,72,476)
    });
    const o=obj(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}),x,y,z);
    if(top)o.rotation.x=-Math.PI/2;return o;
 }
 function bolts(x,y,z,r,count,axis='y',size=.042){
    for(let i=0;i<count;i++){
      const a=(i+.5)*Math.PI*2/count;
      const v=r*Math.cos(a),u=r*Math.sin(a);
      const pt=[x+v,y+(axis==='z'?u:0),z+(axis==='y'?u:0)];
      C(...pt,size,.049,edge,axis,6);
      if(size>.039)C(pt[0],pt[1]+(axis==='y'?.025:0),pt[2]+(axis==='z'?.025:0),size*.45,.009,gasket,axis,6);
    }
 }
 function grille(x,y,z,w,n,s=.056){for(let i=0;i<n;i++)B(x,y+i*s,z,w,.018,.015,edge)}
 function panel(x,y,z,w,h,m,vent=true){
   B(x,y,z,w,h,.055,m);for(const a of [-1,1])for(const b of [-1,1])C(x+a*(w/2-.069),y+b*(h/2-.075),z+.029,.021,.018,edge,'z',8);
   if(vent)grille(x,y-h*.38,z+.032,w*.62,6,.055);
 }
 function handle(x,y,z,h){line([[x,y-h/2,z],[x,y-h/2,z+.146],[x,y+h/2,z+.146],[x,y+h/2,z]],.035,black)}
 function warning(x,y,z,w=.36){
   B(x,y,z,w,.168,.018,white);B(x,y+.057,z+.012,w,.055,.008,yellow);
   label(x,y+.058,z+.017,w*.83,.044,'!  CAUTION','#fabe13','#1d1d14');
   for(let i=0;i<3;i++)B(x-.01,y+.005-i*.026,z+.012,w*.78,.011,.009,edge);
 }
 function shadow(x,y,z,w,d,opacity){
   const map=texture(128,128,g=>{const f=g.createRadialGradient(64,64,0,64,64,65);
     f.addColorStop(0,'#000');f.addColorStop(.52,'#000a');f.addColorStop(1,'#0000');g.fillStyle=f;g.fillRect(0,0,128,128)});
   const p=obj(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}),x,y,z);
   p.rotation.x=-Math.PI/2;
 }

 // Layout units are for the illustration. The 300 mm wafer spans one unit.
 const foup=[-2.7,4.99],align=[1.83,3.43],vm=[0,-1.66],em=[0,2.88];
 const locks=[[-.91,1.52],[.91,1.52]],pms=[[-3.11,-.67],[3.11,-.67],[-3.11,-3.78],[3.11,-3.78]];
 const ceramic=metal(0xf8fbff,.08,.3),inox=metal(0xb9c3d0,.54,.36),teal=metal(0x006e75,.36),amber=metal(0xfb9136,.16,.34),silicon=metal(0x333a73,.88,.18);
 const floorTex=texture(512,512,(g,w,h)=>{
  g.fillStyle='#becbd1';g.fillRect(0,0,w,h);g.strokeStyle='#748a97';g.lineWidth=5;g.strokeRect(0,0,w,h);
  for(let i=15;i<500;i+=22)for(let j=15;j<500;j+=22){g.fillStyle='#7e94a2';g.fillRect(i,j,7,7)}
 });
 floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(25,25);floorTex.anisotropy=8;
 obj(new T.PlaneGeometry(58,58),new T.MeshStandardMaterial({map:floorTex}),0,-.025,0).rotation.x=-Math.PI/2;
 scene.background=new T.Color('#d6e2e9');scene.fog=new T.FogExp2(0xc5d5de,.008);
 const frameWall=metal(0x80909a);for(let i=-8;i<=8;i++){
   B(2.38*i,6,-13.5,2.34,12,.09,white);B(-13.5,6,i*2.38,.09,12,2.34,white);
   B(2.38*i,0.33,-13.425,2.36,.66,.07,frameWall);B(-13.425,.33,i*2.38,.07,.66,2.36,frameWall);
   B(2.38*i,4.31,-13.435,2.355,.044,.063,frameWall);B(-13.435,4.31,i*2.38,.063,.044,2.355,frameWall);
   B(2.38*i,1.05,-13.44,2.37,.047,.02,teal);
   grille(i*2.38,6.38,-13.42,1.85,8,.08)
 }
 for(const s of [-1,1]){B(s*6.135,0,0,.073,.008,13.6,yellow);B(0,0,s*6.8,12.34,.008,.073,yellow)}
 shadow(0,.001,0,16,18,.26);shadow(0,.002,3.2,14,7,.21);for(const x of [-3,-1,1,3])shadow(x,.006,4.96,3.3,2.06,.45);for(const x of [-4.32,4.32])shadow(x,.007,-1.25,2.8,11,.36);
 function cabinet(x,z,w,d,h){
  B(x,.19,z,w-.18,.29,d-.14,black);B(x,h/2+.13,z,w,h-.24,d,shell);B(x,h,z,w+.06,.084,d+.065,edge);
  for(const s of [-1,1]){C(x+s*(w*.4),.112,z+d*.4,.093,.21,edge);panel(x+s*w*.245,h/2+.1,z+d*.5+.033,w*.48,h-.4,white,false)}
 }
 // Front end. A carrier is docked only at LP01. The three reserved stations
 // are parked shutters with dark indicators, never duplicate wafer inventories.
 const enamel=metal(0xe4e6e5,.15,.42),edgeWhite=metal(0xecf0f1,.28,.35),
       seam=metal(0x566572,.56,.46),plinth=metal(0x384550,.48,.45),
       rubber=metal(0x131b23,.08,.65),frame=metal(0xadb6bc,.52,.26);
 const glass=new T.MeshPhysicalMaterial({color:0x94bac9,transparent:true,depthWrite:false,opacity:.29,roughness:.13,metalness:.14});
 const ports=[-2.7,-.9,.9,2.7],portLED=flat(0x334748),protect=G(0,0,0),rear=G(0,0,0);
 function axle(x,y,z,r,m){return C(x,y,z,r,.027,m,'z',12)}
 function screw(x,y,z){axle(x,y,z,.021,edge)}
 function face(x,y,z,w,h,words,tones=['#f2f4f5','#142e45']){
   return label(x,y,z,w,h,words,...tones)
 }
 function latch(x,y,z){
   B(x,y,z,.09,.27,.046,edge);B(x,y,z+.026,.035,.18,.025,brushed);
 }
 function cautionBand(x,y,z,w){
   B(x,y,z,w,.062,.016,edgeWhite);B(x-w*.318,y,z+.012,w*.36,.06,.009,red);
   face(x+w*.12,y,z+.02,w*.45,.049,'   CAUTION   /   MOVING PARTS   ');
 }
 function sideDecal(x,y,z,w,h,t,dir=1){
   const o=label(x,y,z,w,h,t,'#e8ecf1','#173448');o.rotation.y=dir*Math.PI/2;
 }
 part='load';
 const frontBase=G(0,0,0);parent=frontBase;
 B(0,.098,4.71,7.14,.192,1.28,plinth);
 B(0,.12,3.48,7.66,.24,2.05,plinth);B(0,1,3.31,7.89,1.76,1.94,seam);
 const front=G(0,0,0);parent=front;
 B(0,4.56,3.28,7.91,5.23,2.03,seam);
 // Upper air plenum, service access panels, reveal gaps and filter bank.
 for(const s of [-1,1]){
  B(3.95*s,3.61,3.26,.059,6.94,2.047,white);
  for(const [y,h] of [[1.01,1.69],[3.09,2.44],[5.18,1.69],[6.60,1.11]]){
    B(3.99*s,y,3.26,.027,h,2.009,enamel)
  }
  B(3.815*s,2.218,4.30,.28,4.11,.141,enamel);
  for(const y of [1.52,3.69,5.36,6.55])B(4.022*s,y,3.96,.044,.171,.066,brushed);
  for(let j=0;j<11;j++)B(4.019*s,.48+j*.068,3.24,.03,.024,1.39,brushed);
  B(s*1.95,7.21,3.305,3.89,.14,2.07,enamel);
  B(s*1.95,7.29,3.305,3.57,.03,1.724,frame);
  for(let j=-7;j<=7;j++)B(1.95*s,7.318,3.29+j*.101,3.41,.026,.074,white)
 }
 for(const [y,h] of [[5.177,1.69],[6.6,1.11]]){
   B(0,y,4.314,7.938,h,.091,enamel);
   for(const x of [-3.8,-1.26,1.26,3.8])screw(x,y-h/2+.11,4.364)
 }
 face(2.81,6.72,4.364,1.71,.32,'ETCH  300',['#eceff0','#0c507b']);
 face(2.81,6.48,4.365,1.64,.121,'PLASMA   PROCESS   SYSTEM',['#eceff0','#325168']);
 B(0,4.288,4.33,7.93,.064,.17,edgeWhite);
 B(0,4.241,4.344,7.89,.032,.058,frame);
 const portDoors=[];
 ports.forEach((x,i)=>{
   part=i?'spare':'load';
   B(x,3.14,4.295,1.783,2.16,.131,enamel);
   B(x,2.965,4.377,1.476,1.678,.064,brushed);
   B(x,2.968,4.419,1.39,1.61,.036,rubber);
   portDoors.push(B(x,2.962,4.449,1.327,1.533,.027,shell));
   for(const sign of [-1,1]){
      B(x+sign*.555,2.937,4.469,.076,.271,.037,edge);
      axle(x+sign*.555,2.936,4.491,.019,steel)
   }
   cautionBand(x,4.16,4.366,1.573);
   B(x,3.963,4.375,1.132,.15,.027,gasket);
   label(x-.2,3.964,4.391,.62,.12,'LP-0'+(i+1),'#203449');
   for(let l=0;l<3;l++)axle(x+.182+l*.125,3.966,4.4,.038,l===0&&!i?portLED:brushed);
   if(i)label(x,3.05,4.47,.775,.123,'OFFLINE','#41505e');
 });
 parent=frontBase;part='load';
 for(const [i,x] of ports.entries()){
   part=i?'spare':'load';
   B(x,1.014,4.753,1.734,1.812,1.162,white);
   B(x,1.082,5.35,1.705,1.623,.047,enamel);
   B(x,1.92,4.985,1.72,.188,1.483,white);
   B(x,2.038,4.992,1.642,.072,1.376,frame);
   B(x,2.088,4.994,1.518,.044,1.302,rubber);
   for(const s of [-1,1]){
     B(x+s*.485,2.115,4.983,.112,.038,.914,brushed);
     C(x+s*.49,2.143,5.32,.035,.056,brass)
   }
   B(x,1.916,5.737,1.666,.12,.05,plinth);
   face(x-.47,1.917,5.766,.628,.094,i?'SPARE   0'+(i+1):'CARRIER   01',['#253849','#eff9fd']);
   latch(x+.654,1.58,5.387);
   for(let j=0;j<4;j++)B(x,.39+.044*j,5.382,1.06,.013,.011,frame);
   for(const u of [-.73,.73])screw(x+u,.38,5.391);
 }
 part='load';const pod=G(foup[0],0,4.99);parent=pod;
 const smoke=metal(0xb44909,.26,.22);smoke.transparent=true;smoke.opacity=.62;smoke.depthWrite=false;
 const resin=metal(0x6e2f0d,.41,.29);
 B(0,2.166,0,1.354,.091,1.261,rubber);
 B(0,2.872,0,1.306,1.308,1.194,smoke);
 for(const s of [-1,1]){
   B(.63*s,2.847,.586,.055,1.239,.06,resin);
   B(.674*s,2.84,0,.05,.572,.826,plinth);B(.744*s,2.858,0,.103,.166,.763,rubber);
   for(let j=0;j<9;j++)B(s*.329,2.36+.116*j,.607,.61,.013,.021,smoke)
 }
 B(0,3.546,0,1.309,.072,1.18,resin);B(0,3.608,0,1.198,.055,1.047,smoke);
 C(0,3.67,0,.179,.095,edge);B(0,3.74,0,.719,.06,.709,black);
 B(-.077,2.91,.648,.418,.677,.045,edgeWhite);
 face(-.077,3.097,.673,.376,.088,'A  001');for(let j=0;j<18;j++)B(-.225+.017*j,2.898,.674,j%3?.009:.014,.201,.009,gasket);
 face(-.077,2.672,.673,.34,.08,'300   mm');
 parent=protect;
 for(const s of [-1,1]){
   part='guard';
   const x=s*3.788;
   B(x,3.332,5.104,.033,2.785,1.482,glass);
   for(const z of [4.416,5.832])B(x,3.332,z,.055,2.89,.066,brushed);
   for(const y of [1.911,4.768])B(x,y,5.104,.077,.068,1.493,steel);
   for(const y of [2.08,4.57])B(x,y,4.418,.147,.214,.076,edge);
   B(x,2.002,5.292,.081,.09,1.13,black);
   part='stop';B(x-.14*s,3.615,4.51,.235,.283,.154,yellow);axle(x-.14*s,3.615,4.615,.089,red);
   part='guard';sideDecal(x+.026*s,3.88,5.181,.69,.11,'GUARD',s)
 }
 parent=scene;part='load';const stock=[];
 for(let i=0;i<25;i++){
   const disc=C(foup[0],2.245+.048*i,4.99,.5,.013,silicon,'y',48);
   disc.name='FOUP-slot-'+(i+1);stock.push(disc)
 }
 // Operator console on a column; commands are routed through the same interlocks.
 part='screen';const console3=G(4.81,0,3.12);parent=console3;
 B(-.366,1.609,0,1.094,3.06,1.391,enamel);B(-.342,.14,0,.978,.156,1.346,edge);
 B(-.288,3.583,.241,1.138,1.917,1.04,white);
 B(0,3.581,.843,1.937,1.596,.253,frame);
 B(0,3.588,.989,1.866,1.52,.113,rubber);
 const screen=texture(512,380,()=>{});obj(new T.PlaneGeometry(1.703,1.264),new T.MeshBasicMaterial({map:screen,toneMapped:false}),0,3.596,1.051);
 B(0,2.272,1.169,1.965,.09,.851,brushed);
 B(-.069,2.348,1.195,1.435,.056,.557,rubber);
 for(let j=0;j<5;j++)B(-.069,2.39,.983+.102*j,1.393,.039,.079,edge);
 B(0,2.631,.859,1.956,.402,.278,enamel);
 for(const [i,k] of ['power','auto','stop'].entries()){
   part=k;const x=-.648+i*.649;C(x,2.635,1.025,.13,.15,i===2?yellow:edge,'z');
   C(x,2.636,1.126,i===2?.107:.077,.123,[aqua,blue,red][i],'z')
 }
 part='';parent=protect;
 C(-3.878,4.855,4.387,.052,.71,brushed);C(-3.88,4.561,4.371,.157,.174,edge);
 const stack=[flat(0x124837),flat(0x724417),flat(0x7d191b)];
 stack.forEach((m,i)=>{C(-3.878,5.106+i*.173,4.387,.109,.158,m);C(-3.878,5.19+i*.173,4.387,.107,.016,rubber)});
 // Closed process deck. Visual covers leave the instrument and wafer geometry intact.
 parent=rear;part='chamber';
 B(0,2.38,-1.37,9.48,4.568,7.084,plinth);
 for(const s of [-1,1]){
    B(s*4.27,2.445,2.209,.908,4.381,.13,white);warning(s*4.311,4.26,2.288,.456);
    B(s*2.375,4.738,-1.386,4.73,.201,7.159,enamel);
    for(let j=0;j<4;j++){
     part='pm'+((s===1?1:0)+(j>=2?2:0));
     const z=1.31-1.765*j;
     const x=4.765*s;
     B(x,2.57,z,.102,4.456,1.747,white);B(x+s*.056,2.61,z,.019,4.314,1.709,enamel);
     B(x+s*.082,2.89,z+.56,.057,.404,.082,edge);
     for(const y of [1.202,4.05])B(x+s*.086,y,z-.786,.074,.318,.087,brushed);
     for(let v=0;v<10;v++)B(x+s*.083,.64+v*.042,z,.028,.013,1.17,brushed);
     if(j===1||j===3){
       B(x+s*.085,3.203,z,.034,.887,.965,edge);
       B(x+s*.108,3.203,z,.032,.748,.831,metal(0x67322c,.45,.23));
       sideDecal(x+s*.112,3.93,z,1.013,.227,'PM-0'+(s===1?j+1:j),s);
     }else sideDecal(x+s*.092,3.49,z,.856,.137,'!    INTERLOCK',s)
    }
    for(let j=0;j<3;j++){
     part='chamber';const x=s*(.775+j*1.573);
     B(x,2.551,-4.964,1.544,4.338,.075,enamel);
     B(x+.53,2.68,-5.027,.062,.412,.075,edge);
     for(let v=0;v<9;v++) B(x,3.7+.052*v,-5.017,1.16,.017,.02,brushed)
    }
 }
 parent=scene;
 const aligner=G(0,0,0);parent=aligner;part='load';C(...[align[0],2.119,align[1]],.595,.177,edge);C(align[0],2.218,align[1],.446,.044,brushed);loop(align[0],2.247,align[1],.431,.02,teal);
 label(3.16,1.885,align[1],1.21,.22,'ALIGNER','#194055','#f0fafc',true);
 // Twin load locks and linear vacuum transfer chamber
 const tunnel=G(0,0,0);parent=tunnel;part='gate';cabinet(0,-1.89,3.063,5.95,1.65);B(0,1.906,-1.91,3.08,.428,5.91,steel);
 const lid=G(0,0,0);parent=lid;
 B(0,2.389,-1.929,3.13,.563,5.96,inox);
 for(let n=0;n<3;n++){
   const z=-.07-1.88*n;B(0,2.71,z,2.994,.104,1.807,brushed);loop(0,2.807,z,.68,.038,steel);C(0,2.756,z,.654,.09,edge);bolts(0,2.815,z,.82,12,'y',.032)
 }
 label(0,2.88,-1.97,1.05,.229,'TM  /  VACUUM','#123343','#fff',true);
 parent=scene;const llParts=[],pmParts=[];
 for(let i=0;i<2;i++){
  parent=tunnel;part='lid';const [x,z]=locks[i];cabinet(x,z,1.727,1.658,1.83);B(x,2.01,z,1.684,.38,1.608,steel);
  const top=G(x,2.578,z);parent=top;B(0,0,0,1.711,.533,1.634,inox);B(0,.295,0,1.668,.088,1.56,steel);
  bolts(0,.352,0,.675,10,'y',.03);label(0,.35,0,1.024,.269,i?'LL-B':'LL-A','#135062','#fff',true);parent=scene;
  parent=tunnel;const external=B(x,2.32,z+.782,1.302,.269,.062,edge),internal=B(x,2.32,z-.792,1.302,.269,.062,edge);
  const led=flat(0x344958);B(x,2.224,z+.683,1.213,.038,.084,led);
  label(x,2.206,z-.59,.92,.153,i?'LL-B':'LL-A','#194055','#f0fafc',true);
  llParts.push({top,external,internal,led})
 }
 // Four independent visual PM assemblies around the TM. Cutaway shows the selected module.
 for(let i=0;i<4;i++){
  part='pm'+i;const [x,z]=pms[i],sgn=Math.sign(x);
  const body=G(x,0,z);parent=body;
  cabinet(0,0,2.83,2.86,1.74);
  B(0,1.835,0,2.867,.127,2.88,cobalt);B(0,1.93,0,2.862,.052,2.88,teal);
  C(0,2.067,0,1.034,.284,steel);C(0,2.16,0,.66,.151,edge);
  C(0,2.237,0,.542,.066,ceramic);loop(0,2.266,0,.539,.017,aqua);
  label(0,1.966,1.226,1.37,.279,'PM 0'+(i+1),'#10344c','#fff',true);
  const pins=[0,1,2].map(j=>C(.378*Math.cos(2.094*j),2.2,.378*Math.sin(2.094*j),.023,.29,brass));
  const slit=B(-1.49*sgn,2.37,0,.087,.315,1.19,edge);
  const plasma=flat(0x8963ff);plasma.transparent=true;plasma.opacity=.47;
  const glow=C(0,2.739,0,.567,.832,plasma);
  const casework=G(x,0,z);parent=casework;
  C(0,2.746,0,1.024,1.116,inox);for(const y of [2.27,3.26]){
    C(0,y,0,1.134,.132,steel);bolts(0,y+.078,0,1.049,16,'y',.027)
  }
  C(0,2.804,1.01,.349,.246,edge,'z');C(0,2.804,1.132,.303,.094,steel,'z');
  const sight=flat(0x18242e);C(0,2.804,1.191,.219,.031,sight,'z');bolts(0,2.804,1.193,.269,10,'z',.025);
  C(0,3.534,0,.891,.464,ceramic);for(let j=0;j<3;j++)loop(0,3.416+.113*j,0,.913,.037,brass);
  B(0,3.977,0,1.864,.477,1.668,white);grille(0,3.875,.845,.89,4,.066);
  label(0,4.228,.24,1.38,.313,'PM 0'+(i+1),'#184354','#fff',true);
  for(let j=0;j<3;j++){
    const zz=-.73+j*.334,xx=sgn*(1.018+.12*j);line([[xx,1.86,zz],[xx,4.454,zz],[sgn*(.345+j*.16),4.454,zz],[sgn*(.345+j*.16),4.148,zz]],.052,[steel,teal,blue][j])
  }
  const led=flat(0x425669);B(.794,4.015,.845,.176,.057,.039,led);
  label(-.889,1.833,1.452,.88,.18,'PM 0'+(i+1));warning(.91,1.457,1.482);
  part='bay';const gas=G(x,0,z-1.14);parent=gas;
  B(0,2.6,0,2.68,1.912,.27,white);
  B(0,2.604,.24,2.757,2.011,.324,edge);
  for(const d of [-1,1]){
    B(1.34*d,2.6,-.26,.071,2.008,.775,brushed);
    B(0,2.6+d*.964,-.26,2.686,.079,.775,brushed);
    for(const j of [1.86,2.57,3.34])C(1.23*d,j,-.16,.029,.08,edge,'z',8);
  }
  B(0,1.05,.01,2.674,1.126,.39,white);
  B(0,3.932,.07,2.674,.688,.39,enamel);
  for(const j of [-1,1])B(1.103*j,2.606,-.154,.04,1.673,.068,frame);
  B(0,1.985,-.223,2.388,.085,.08,brushed);
  label(.44,3.406,-.16,1.18,.136,'GAS BOX    /   PM-0'+(i+1)).rotation.y=Math.PI;
  for(let j=0;j<7;j++)B(-.766,3.375-j*.017,-.157,.469,.008,.01,edge);
  const meters=[];
  for(let n=0;n<4;n++){
    part='mfc'+n;const xx=-.88+n*.58;B(xx,2.62,-.256,.432,.582,.259,edge);C(xx,2.897,-.255,.083,.211,steel);
    const led=flat(0x22413e);B(xx,2.774,-.416,.26,.056,.069,led);meters.push(led);
    label(xx,2.551,-.41,.41,.116,'F-0'+(n+1)).rotation.y=Math.PI;
    B(xx,2.416,-.39,.39,.09,.035,white);
    label(xx,2.423,-.413,.312,.066,['SF6','O2','Ar','CHF3'][n],'#dce9ed','#142337').rotation.y=Math.PI;
    for(const yy of [2.16,3.115]){C(xx,yy,-.23,.073,.127,brushed,'y',6);C(xx,yy,-.318,.062,.133,brass,'z');}
    line([[xx,2,-.23],[xx,3.251,-.23],[.173,3.251,-.23]],.032,steel)
  }
  part='pump';const pump=G(x,0,z);parent=pump;
  C(0,1.22,0,.395,1.42,steel);for(let j=0;j<7;j++)loop(0,.7+j*.129,0,.407,.019,edge);
  C(0,1.41,.428,.306,.402,brushed,'z');const disk=B(0,1.41,.657,.034,.503,.039,brass);
  B(.86,.663,.189,.773,.93,1.442,cobalt);B(.86,1.128,.189,.79,.067,1.45,white);
  line([[0,.683,0],[0,.433,0],[-.65,.433,0],[-.65,.433,.54],[.47,.433,.54]],.084,steel);
  label(.864,.875,.916,.599,.141,'BACKING');label(0,.711,.422,.47,.149,'TMP');
  parent=scene;pmParts.push({body,casework,gas,meters,led,sight,slit,disk,pump,pins,glow})
 }

 part='gate';
 function robot(at,len,flip){
  let [x,z]=at;
  const pivot=C(x,1.961,z,.326,.44,edge),ring=C(x,2.159,z,.278,.082,white);
  if(flip<0){
   B(0,1.92,z,5.71,.07,.49,edge);
   for(const side of [-1,1])B(0,1.962,z+side*.17,5.6,.024,.034,inox);
  }
  const a=B(0,0,0,1,.104,.221,white),b=B(0,0,0,1,.085,.164,blue),bearing=C(0,0,0,.131,.135,brushed),wrist=C(0,0,0,.094,.105,steel);
  const blade=B(0,0,0,1,.042,.135,ceramic),fork=[-1,1].map(()=>B(0,0,0,.58,.018,.048,inox));
  function rod(o,i,j,h){const dx=j[0]-i[0],dz=j[1]-i[1];o.position.set(i[0]+dx/2,h,i[1]+dz/2);o.scale.x=Math.hypot(dx,dz);o.rotation.y=-Math.atan2(dz,dx)}
  return function(to,y){
   if(flip<0){
    // Mount both links on the translating carriage, above the EFEM deck.
    x=clamp(to[0]*.60-.05,-1.84,.86);pivot.position.x=ring.position.x=x;
    ring.position.y=y-.28;pivot.scale.y=ring.position.y-1.91;pivot.position.y=1.91+pivot.scale.y/2;
   }
   const dx=to[0]-x,dz=to[1]-z,d=Math.max(.01,Math.hypot(dx,dz)),u=dx/d,v=dz/d;
   const q=Math.max(.08,d-.75),h=flip*Math.sqrt(Math.max(0,len*len-q*q/4));
   const pt=[x+q/2*u-h*v,z+q/2*v+h*u],w=[x+q*u,z+q*v];
   rod(a,[x,z],pt,y-.224);rod(b,pt,w,y-.126);rod(blade,w,[to[0]-.26*u,to[1]-.26*v],y-.061);
   bearing.position.set(pt[0],y-.164,pt[1]);wrist.position.set(w[0],y-.095,w[1]);
   fork.forEach((o,i)=>{const t=i?.215:-.215;o.rotation.y=-Math.atan2(dz,dx);o.position.set(to[0]-v*t-.032*u,y-.022,to[1]+u*t-.032*v)})
  }
 }
 const hands=G(0,0,0);parent=hands;const vacBot=robot(vm,1.56,1),airBot=robot(em,.888,-1);parent=scene;const wafer=C(0,2.29,0,.5,.018,silicon,'y',72);
 const notch=B(0,0,0,.046,.012,.054,ceramic);
 const path=(q,frames)=>{
    const j=frames.findIndex(v=>q<=v[0]);if(j<=0)return frames[j===0?0:frames.length-1][1];
    const [t1,p1]=frames[j-1],[t2,p2]=frames[j],u=clamp((q-t1)/(t2-t1)),s=u*u*(3-2*u);
    return p1.map((x,i)=>x+(p2[i]-x)*s)
 };
 const animate=animatedHardware({T,scene,locks,pms,parts:pmParts,doors:llParts,steel,edge,flat,inox,brass,teal,blue,white,rubber});
 const pieces=[[wafer,notch],...Array.from({length:3},()=>[wafer,notch].map(src=>{
   const copy=src.clone();src.parent.add(copy);copy.visible=false;return copy
 }))];
 pieces.forEach(([disc],i)=>{disc.name='Transfer-wafer-'+(i+1)});
 // Teaching overlay, anchored to the same disc as the 3D transfer.
 const marker=new T.Mesh(new T.TorusGeometry(.534,.023,8,64),new T.MeshBasicMaterial({
   color:0xffca28,toneMapped:false,depthTest:false,depthWrite:false
 }));
 marker.name='Active-wafer-marker';marker.rotation.x=Math.PI/2;marker.renderOrder=9;marker.visible=false;
 scene.add(marker);
 const positions=(r,[wafer,notch],focus,selected)=>{

   const pm=pms[r.pm],ll=locks[r.lock],inlet=r.busy==='load',reverse=r.busy==='back',t=r.travel;
   const vp=[0,-1.09],ep=[-.72,3.44],src=reverse?pm:ll,dest=reverse?ll:pm;
   const via=p=>[Math.sign(p[0])*.78,p[1]<0?p[1]:.06];
   let v=vp,a=ep,p=r.occupied?pm:ll,y=r.occupied?2.28+.121*r.pinsLift:2.376,ay=2.37,visible=r.wafer!=='empty';
   if(r.busy==='home'){
     a=path(clamp(r.elapsed/1.5),[[0,ep],[.43,[.43,3.28]],[.70,[-.16,3.58]],[1,ep]]);
     v=path(clamp((r.elapsed-1.5)/1.5),[[0,vp],[.40,[.48,-2.52]],[.72,[-.36,-2.33]],[1,vp]])
   }else if(r.moving){
    const f=via(src),g=via(dest),h=[0,-1.73];
    v=path(t,[[0,vp],[.085,f],[.18,src],[.27,src],[.398,f],[.5,h],[.601,g],[.74,dest],[.823,dest],[.921,g],[1,vp]]);
    p=t<.225?src:t>.779?dest:v;y=2.39
   }else if(inlet||r.busy==='take'){
    const q=inlet?t:1-t,slot=2.245+.048*r.slot;
    a=path(q,[[0,ep],[.13,foup],[.23,foup],[.31,[foup[0],3.45]],[.46,align],[.61,align],[.77,[ll[0],3.45]],[.81,ll],[.87,ll],[1,ep]]);
    p=q<.18?foup:q>.85?ll:a;
    ay=path(q,[[0,[2.37]],[.13,[slot]],[.31,[slot]],[.46,[2.27]],[.61,[2.27]],[.77,[2.377]]])[0];y=ay;
    visible=!r.atPort
   }
   if(!r.team||r.team.res.tm===r||!r.team.res.tm&&!r.pm)vacBot(v,2.393);
   if(!r.team||r.team.res.efem===r||!r.team.res.efem&&!r.pm)airBot(a,ay);
   wafer.position.set(p[0],y,p[1]);
   // Turn the visible notch on the aligner, leaving the command time untouched.
   const angle=inlet?2*Math.PI*clamp((t-.46)/.15):0;
   notch.position.set(p[0]+.482*Math.cos(angle),y+.012,p[1]+.482*Math.sin(angle));notch.rotation.y=-angle;
   wafer.visible=notch.visible=visible&&(!focus||selected&&view==='pc'&&r.occupied);
   if(!r.team||r.team.res.efem===r||!r.team.res.efem&&!r.pm){
     const slots=r.carrierSlots;
     stock.forEach((o,i)=>{
       o.visible=!focus&&slots[i]!=='run'&&!(r.team?.trip&&r.team.mods.some(m=>m.reserved&&m.slot===i))
     })
   }
 };
 let view='all',guided='',cut=false,state,drag,stamp='',renderId=0,which=-1;
 let cur=[.19,3.22,.61,.606,.218,23.65],dst=cur.slice();
 function aim(){
   const i=state?.rig.pm||0,[x,z]=pms[i];which=i;
   dst=actionPose(state?.rig,guided,locks,pms)||({all:cut?[0,1.84,0,.39,.888,23.7]:[.19,3.22,.61,.606,.218,23.65],ll:[-.31,2.53,3.71,.06,1.19,10.37],transfer:[0,2,-1.15,0,1.39,14.93],pc:[x,2.46,z,Math.sign(x)*.71,.51,6.46],bay:[x,2.62,z-1.14,Math.PI+.14,.23,4.73],pump:[x,1.19,z,.06,.1,4.24],panel:[4.85,3.328,4.18,.24,.092,4.79],face:cut?[0,1.91,3.26,.002,.81,11.62]:[.65,3.536,4.48,.003,.073,14.9]})[view];
 }
 function draw(){
  if(renderId)return;renderId=requestAnimationFrame(render)
 }
 function render(){
  renderId=0;if(!state||!host.clientWidth||!host.clientHeight)return;
  const r=state.rig;if(which!==r.pm)aim();
  cur=cur.map((v,i)=>Math.abs(v-dst[i])<.005?dst[i]:v+.34*(dst[i]-v));
  if(cur.some((v,i)=>v!==dst[i]))draw();
  const [x,y,z,az,el,dist]=cur;
  // Reserve space for the inset without cutting the 3D canvas into two panels.
  const w=host.clientWidth,h=host.clientHeight;
  const inset=w<630&&state.teaching&&!r.team&&actionCamera[r.busy]===view&&
      !['panel'].includes(view)&&!['home','llinit','load','take','send','back'].includes(r.busy);
  cam.aspect=w/h;
  if(inset)cam.setViewOffset(w,h,-w*.088,0,w,h);
  else {if(cam.view)cam.view.enabled=false;cam.updateProjectionMatrix()}
  const d=dist*Math.max(1,(view==='all'?1.36:view==='face'?1.49:inset?1.94:1.57)/cam.aspect);
  cam.position.set(x+d*Math.sin(az)*Math.cos(el),y+d*Math.sin(el),z+d*Math.cos(az)*Math.cos(el));cam.lookAt(x,y,z);
  const open=cut||view==='ll'||view==='transfer',focus=['pc','bay','pump'].includes(view);
  const mode=view+' ' +open+' '+r.pm;
  if(shadowMode!==mode){renderer.shadowMap.needsUpdate=true;shadowMode=mode}
  frontBase.visible=!focus;front.visible=pod.visible=!open&&!focus;
  aligner.visible=tunnel.visible=hands.visible=!focus;
  rear.visible=protect.visible=front.visible;console3.visible=(!focus&&!open)||view==='panel';
  lid.visible=!open&&!focus;
  portLED.color.set(!r.on?0x26303a:r.trip||r.activeAlarm?0xf6462d:r.mapped?0x33f2b3:0xffca48);
  const atmArm=r.team?.res.efem||r;
  // Actuator travel is visible during the command. Limit switches still change
  // only on completion in the engine.
  function opening(m,flag,start,end){
    if(!m)return 0;
    if(start.includes(m.busy))return stroke(m.travel);
    if(end.includes(m.busy))return 1-stroke(m.travel);
    // Travel subphases illustrate the two switch events at 42% and 58%.
    if(m.moving&&flag!=='lid'){
      const leaving=(flag==='llGate')===(m.busy==='send');
      return leaving?1-stroke((m.travel-.397)/.023):stroke((m.travel-.58)/.023)
    }
    return Number(m[flag])
   }
  const outer=m=>opening(m,'lid',['lid','open'],['close','shut']);
  portDoors[0].position.y=2.962-1.872*outer(atmArm);
  llParts.forEach((o,i)=>{const q=r.team?r.team.locks[i].owner:r.lock===i?r:null;o.top.visible=!open&&!focus;o.led.color.set(q?.on?0x16d6b0:0x364453);
    o.external.position.y=2.32-.394*outer(q);o.internal.position.y=2.32-.394*opening(q,'llGate',['gate'],['seal'])});
  pmParts.forEach((o,i)=>{
    const selected=i===r.pm,show=selected||!focus,m=r.team?.mods[i]||r,active=selected||!!r.team;
    o.body.visible=!rear.visible&&show&&view!=='pump'&&view!=='bay';
    o.casework.visible=!rear.visible&&show&&!open&&view!=='pump'&&view!=='bay';
    o.gas.visible=selected&&view==='bay';o.pump.visible=selected&&view==='pump';
    o.slit.position.y=2.37-(active ? .417*opening(m,'pmGate',['backgate'],['isolate']):0);o.disk.rotation.z=m.v*1.57;
    o.pins.forEach(p=>p.position.y=2.126+(active?m.pinsLift*.12:0));
    o.glow.visible=active&&m.lit&&!(view==='pc'&&open);o.glow.material.opacity=.25+.45*m.config.duty/100;
    o.led.color.set(active&&m.activeAlarm?0xff5632:(r.team?m.retired:!r.bays[i].enabled)?0xd68531:active&&m.on?0x27edb1:0x344359);
    o.sight.color.set(active&&m.lit?0xb68bff:0x172630);
    o.meters.forEach((l,j)=>l.color.set(active&&m.valves[j]?0x17e6a3:0x202c3c))
  });
  if(r.team)r.team.mods.forEach((m,i)=>positions(m,pieces[i],focus,m===r));
  else{positions(r,pieces[0],focus,true);for(const pair of pieces.slice(1))for(const mesh of pair)mesh.visible=false}
  marker.visible=!!state.teaching&&!r.team&&((view==='ll'&&['load','take'].includes(r.busy))||(view==='transfer'&&r.moving));
  if(marker.visible)marker.position.copy(r.atPort?stock[r.slot].position:wafer.position);
  stack.forEach((v,i)=>v.color.set((r.trip||r.activeAlarm||r.team?.mods.some(m=>m.activeAlarm)?2:r.on?(r.rf||r.team?.mods.some(m=>m.rf))?0:1:-1)===i?[0x21fcb5,0xffac22,0xff372b][i]:[0x185641,0x735723,0x712c23][i]));
  animate(r,view,open,state.teaching,actionCamera[r.busy]);
  const scanPanel=view==='panel'&&['power','utils','approve'].includes(r.busy);
  const tag=[r.on,r.status,r.label,r.wid,Math.floor(r.t),r.unitPa,scanPanel?r.n:''].join();
  if(stamp!==tag){
   stamp=tag;const g=screen.image.getContext('2d');g.fillStyle='#081827';g.fillRect(0,0,512,380);
   if(scanPanel)drawController(g,r);
   else if(r.on){
    g.fillStyle='#00d9b1';g.font='bold 39px Arial';g.fillText('ETCH 300   /   '+r.label,30,62);
    g.font='34px Microsoft YaHei';g.fillStyle='#f4fdff';
    [r.status,r.wid+'   '+r.lockId,'PC   '+(r.unitPa?r.pc.toPrecision(4)+' Pa':(r.pc*mt).toPrecision(4)+' mTorr'),'ICP   '+Math.round(r.forward)+' W','ESC   '+Math.round(r.escV)+' V'].forEach((s,i)=>g.fillText(s,30,126+i*54,454))
   }
   screen.needsUpdate=true
  }
  renderer.render(scene,cam)
 }
 function zoom(scale){dst[5]=Math.max(2.65,Math.min(29,dst[5]*scale));draw()}
 host.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.095:.914)},{passive:false});
 host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,target:cur.slice(),moved:false}};
 host.onpointermove=e=>{
   if(!drag)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)>4)drag.moved=true;
   if(drag.moved){dst[3]=drag.target[3]-dx*.009;dst[4]=clamp(drag.target[4]+dy*.006,.039,1.32);draw()}
 };
 host.onpointercancel=()=>drag=null;
 host.onpointerup=e=>{
   if(!drag||drag.moved){drag=null;return}
   drag=null;
   const b=host.getBoundingClientRect(),ray=new T.Raycaster();
   ray.setFromCamera(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height),cam);
   const hit=ray.intersectObjects(items,false).find(x=>{for(let p=x.object;p;p=p.parent)if(!p.visible)return false;return true});
   if(hit)input(hit.object.userData.area);
 };
 new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight);draw()}).observe(host);
 return {update(rig,frac,speed,teaching=false){state={rig,frac,speed,teaching};draw()},
   setView(k,instant=false,pose=''){view=k;guided=pose;aim();if(instant)cur=dst.slice();draw()},zoom,
   cut(on){cut=on;aim();draw()}};
}

function fallback(host){
 host.innerHTML='<div id="backup"></div>';document.getElementById('views').hidden=true;
 return {update(r){
  const pm=(i)=>'<b class="'+(i===r.pm?'lit':'')+'">PM0'+(i+1)+'<br>'+(r.team?statusPM(r.team.mods[i]):r.bays[i].enabled?(i===r.pm?r.status:'待机'):'隔离')+'</b>';
  document.getElementById('backup').innerHTML=pm(2)+'<b>TM<br>'+r.place+'</b>'+pm(3)+pm(0)+'<b>'+r.lockId+'<br>'+r.wid+'</b>'+pm(1)+'<b style="grid-column:1/4">EFEM　／　FOUP　300 mm　·　'+r.place+'</b>'
 },cut(){},setView(){},zoom(){}}
}
