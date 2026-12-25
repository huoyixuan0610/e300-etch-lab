// Fresh seeds and full cycles. Keep every outcome, including spurious alarms.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../docs/etch.html'),'utf8');
const {Station,mt,defaults}=vm.runInNewContext(html.slice(html.indexOf('// Offline teaching model.'),html.indexOf('// VC-ICP.'))+';({Station,mt,defaults})');
assert(defaults.k===.5);
const rows=[];
const advance=(s,end)=>{
 for(let i=0;i<12000;i++){
  if(end())return;
  s.tick();
  assert(s.pc>=0&&Number.isFinite(s.pc));
  if(s.lit)assert(s.gas&&s.occupied&&s.escV>750&&s.heP>9);
 }
 throw Error([s.status,s.busy,s.t,s.alarm].join(' / '));
};
function run(seed,noise,kind,flow,o2,pressure,source,bias){
 const s=new Station(seed);
 assert(s.set({flows:[flow,o2,10,0],press:pressure/mt,source,bias,noise}));
 if(kind)assert(s.arm(kind));
 assert(s.action('auto'));
 advance(s,()=>s.justDone||s.activeAlarm&&!s.hold);
 const first=s.alarm.slice(0,4),alarmAt=s.capture?.t||'',want=kind?'F101':'';
 let measured='',stage=kind?'故障检出':'正常完片';
 if(first!==want)stage=kind?'故障未正确检出':'正常误报';
 else if(kind){
  assert(s.action('ack')&&s.propose(kind)&&s.action('safe'));
  advance(s,()=>s.maintenance);assert(s.test(0));
  advance(s,()=>!s.busy);measured=s.reports[0].flow;
  assert(Math.abs(measured-(kind==='supply'?126:180))<.05);
  assert(s.repair(kind)&&s.action('check'));
  advance(s,()=>s.pass||s.activeAlarm);
  stage=s.pass&&s.windows.length===3&&s.windows.every(q=>q.ok)&&s.epd?'维修复测通过':'复测未通过';
 }
 const ok=stage==='正常完片'||stage==='维修复测通过';
 rows.push([seed,noise,kind||'normal',flow,o2,pressure,source,bias,first,alarmAt,measured,stage,s.windows.filter(w=>w.ok).length,s.alarm.slice(0,4),s.t,ok?1:0]);
}
for(const [f,o,p,src,b] of [[170,130,18,600,60],[180,120,20,800,100],[185,115,24,1000,140]])
 for(const n of [1,2])for(const seed of [8101,8102,8103])for(const k of ['','supply','zero'])run(seed,n,k,f,o,p,src,b);
assert.equal(rows.length,54);
const tally={};for(const row of rows)tally[row[11]]=(tally[row[11]]||0)+1;
console.log('Holdout',tally,'exceptions',rows.filter(x=>!x.at(-1)));
assert.equal(rows.filter(x=>x.at(-1)).length,54);
