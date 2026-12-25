const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run']});
try{
const p=await b.newPage({viewport:{width:1440,height:900},offline:true,deviceScaleFactor:1.25});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,330))});
p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,125))});
p.setDefaultTimeout(12000);
const lab=k=>p.click('[data-lab="'+k+'"]'),act=k=>p.click('[data-task="'+k+'"]'),pick=(k,t)=>p.selectOption('#sel-'+k,t);
const has=async s=>{const body=await p.innerText('#course21');assert(body.includes(s),s+' missing '+body)};
const block=async s=>assert(await p.isDisabled('[data-task="'+s+'"]'),s);
async function dump(){const [f]=await Promise.all([p.waitForEvent('download'),act('save21')]);return fs.readFileSync(await f.path(),'utf8')}
async function snap(n,s){if(process.argv.includes('--photos'))await p.locator(s).screenshot({path:path.join(__dirname,n+'.png')})}
await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);
await p.click('#labOpen');await lab('drift');await pick('drift','short');await act('newDrift');await has('F101');
await pick('drift','masked');await act('newDrift');await has('全片未报警');await block('guess');await act('measure');
console.log(await p.innerText('.main21'));
await snap('drift21','.main21');await snap('desk21','#dialog');
await pick('temp','2');await pick('ref','1');await act('measure');await has('第 2 轮');
await pick('guess','masked');await act('guess');await has('初判符合');await act('correct');await has('对照通过');
assert((await dump()).includes('恢复基准复测 通过'));
await pick('drift','blind');await pick('secs','90');await pick('pct','0.5');await act('newDrift');await act('measure');
assert.equal(await p.inputValue('#sel-drift'),'blind');assert(!(await dump()).includes('题目 '));assert(!/工单为/.test(await p.innerText('#course21')));
await lab('line');await pick('line','both');await act('newLine');await act('isolate');await act('probe');await block('validateLine');
await pick('part','0');await act('repairLine');await act('probe');await block('releaseLine');await has('68.75');
await pick('part','up');await act('repairLine');await act('probe');await has('113.2');await block('validateLine');await snap('line21','#lineDiagram');
await pick('part','1');await act('repairLine');await act('probe');await block('releaseLine');await act('validateLine');await has('3/3 回槽');await act('releaseLine');await has('复产');
assert((await dump()).includes('工单 两处叠加'));
await lab('qual');await pick('qual','leak');await act('newQual');await act('clean');await act('checkLeak');await has('超限');await block('monitor');await act('reseal');await act('checkLeak');await act('monitor');
await has('质量未通过');await has('3/3');await has('88.00');await block('releaseQual');await snap('qual21','#qualSheet');
await act('season');await block('releaseQual');await act('monitor');await has('98.95');await act('releaseQual');await has('已恢复生产');assert((await dump()).includes('新增一片正常回槽'));
await p.setViewportSize({width:390,height:844});
for(const [k,str] of [['drift','第 1 轮'],['line','复产'],['qual','已恢复生产']]){
 await lab(k);await has(str);const w=await p.evaluate(()=>['#dialog','#course21','.main21','.side21'].map(s=>{const x=document.querySelector(s);return [s,x.clientWidth,x.scrollWidth]}));
 console.log(k,w);assert(w.every(([,a,b])=>b<=a+1));
}
assert(await p.evaluate(()=>!r.on&&!fleet));assert.deepEqual(errors,[]);
console.log('PASS offline Chrome, exercises, action gates, blind export, state, narrow layout, no page/console errors')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
