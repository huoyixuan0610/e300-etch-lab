// Run the packed simulation and its real Three.js scene graph without a GPU.
// Only texture drawing and pixel output are stubbed. One sample per 50 ms tick.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8').replace(/\r\n/g,'\n').trim();
const app=read('docs/etch.html'),code=['engine','fleet','kinematics','machine'].map(n=>read('src/'+n+'.js'));
for(const js of code)assert(app.includes(js),'Rebuild docs/etch.html before running');
let scene,frame;
const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})});
const THREE={...require('../vendor/three.r160.min.js'),WebGLRenderer:class{
 constructor(){this.shadowMap={}} setPixelRatio(){} render(s){scene=s}
}};
const sandbox={THREE,devicePixelRatio:1,requestAnimationFrame(fn){frame=fn;return 1},
 ResizeObserver:class{observe(){}},document:{createElement:()=>({getContext:()=>ctx})}};
const {makeMachine,Fleet,Station,atm}=vm.runInNewContext(
 code.join('\n')+'\n;({makeMachine,Fleet,Station,atm})',sandbox);
const host={append(){},addEventListener(){},clientWidth:960,clientHeight:480};
const machine=makeMachine(host,()=>{});
machine.cut(true);
function render(r){machine.update(r,0,1);frame()}
render(new Station());
const stock=Array.from({length:25},(_,i)=>scene.getObjectByName('FOUP-slot-'+(i+1)));
const discs=Array.from({length:4},(_,i)=>scene.getObjectByName('Transfer-wafer-'+(i+1)));
assert([...stock,...discs].every(Boolean));
function run(mode,count){
 const par=mode==='normal',t=par?new Fleet():new Station(),mods=par?t.mods:[t];
 assert(par?t.begin():t.action(mode));
 let up=0,down=0,emptyUp=0,emptyDown=0,maxPM=0,picks=0,returns=0,first=0;
 const vacuum=[false,false],seen=stock.map(()=>true);
 for(let tick=0;tick<65000;tick++){
  t.tick();render(mods[0]);
  if(!first&&t.finished)first=t.t;
  let outside=0;
  for(let i=0;i<4;i++){
   const disc=discs[i],m=mods[i];
   if(!disc.visible)continue;
   outside++;
   assert(m&&!stock[m.slot].visible,'Moving wafer also present in slot');
   assert(Number.isFinite(disc.position.y));
  }
  let inside=0;
  for(let i=0;i<stock.length;i++){
   const present=stock[i].visible;
   if(present)inside++;
   if(seen[i]===present)continue;
   const owner=mods.find(m=>m.slot===i&&m.busy===(present?'take':'load'));
   assert(owner,'Slot changed while no corresponding fork was moving at '+t.t);
   const q=present?1-owner.travel:owner.travel;
   assert(Math.abs(q-.175)<.007,'Slot changed before the handoff');
   if(present)returns++;else picks++;
   seen[i]=present;
  }
  assert.equal(inside+outside,25,'Missing or duplicate wafer at '+t.t);
  if(par){
   maxPM=Math.max(maxPM,mods.filter(m=>m.occupied).length);
   // Count completed pressure transitions with hysteresis, not pump commands.
   t.locks.forEach(({p,owner},i)=>{
    const full=owner?.wafer==='ll';
    if(!vacuum[i]&&p<.4){vacuum[i]=true;down++;if(!full)emptyDown++}
    if(vacuum[i]&&p>=atm-1){vacuum[i]=false;up++;if(!full)emptyUp++}
   });
  }
  if(par?t.freeToChange:t.justDone&&!t.batch)break;
 }
 const rows=par?t.routes:t.routeLog;
 assert.equal(new Set(rows.map(x=>x.wafer)).size,count);
 assert.equal(t.slots.filter(x=>x==='done').length,count);
 assert.equal(t.slots.filter(x=>x==='raw').length,25-count);
 assert.equal(picks,count);assert.equal(returns,count);
 assert(stock.every(x=>x.visible)&&discs.every(x=>!x.visible));
 if(par){
   assert(t.freeToChange&&t.finished===25&&maxPM===4);
   assert.equal(down-emptyDown,count);assert.equal(up-emptyUp,count);
   assert(emptyDown<=2&&emptyUp<=2,'Redundant empty lock pressure cycles');
   assert(t.t<2000,'Default batch exceeded the transport regression bound');
   console.log('PASS pressure cycles',{down,up,emptyDown,emptyUp,maxPM,first});
 }
 console.log('PASS '+mode,{seconds:t.t,picks,returns});
}
run('auto',1);run('batch',3);run('normal',25);
