const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run']});
const p=await b.newPage({viewport:{width:1440,height:900},offline:true});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,330))});
p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,125))});
p.setDefaultTimeout(12000);
await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='frame'&&window.freezeTest?0:raf(fn)});
const click=s=>p.locator(s).first().click(),photo=async(n,selector)=>{if(process.argv.includes('--photos')){await p.waitForTimeout(180);await(selector?p.locator(selector):p).screenshot({path:path.join(__dirname,n+'.png')})}};
async function advance(mode){return p.evaluate(k=>{
 const done=()=>({match:fleet?.t>=372,alarm:r.activeAlarm&&!r.hold,safe:r.maintenance,idle:!r.busy,end:r.pass})[k];
 for(let n=0;n<18000&&!done();n++)(fleet||r).tick();
 refresh();if(!done())throw Error([k,r.lastBlock,r.alarm,r.next]);return [r.t,r.status,r.next]
},mode)}
const lab=k=>click('[data-lab="'+k+'"]');
const reset=async()=>{await click('[data-ui=reset]');await click('[data-ui=confirm]')};
const meas=async n=>{await click('[data-lab=pulse][data-n="'+n+'"]');await advance('idle')};
try{
 await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);
 await p.waitForTimeout(420);await p.evaluate(()=>window.freezeTest=true);await p.waitForTimeout(260);
 await click('#labOpen');await photo('实验首页','#dialog');await lab('power');await photo('功率','#dialog');
 assert((await p.innerText('.bars')).includes('52.05'));await lab('vol');assert((await p.innerText('#volResult')).includes('144.0'));
 await click('[data-lab=size][data-n="60"]');assert((await p.innerText('#volResult')).includes('240.0'));
 await lab('quiz');assert(await p.isDisabled('#gradeBtn'));
 for(const [i,k] of [1,0,2,0,1].entries())await p.check('input[name="q'+i+'"][value="'+k+'"]');
 await lab('grade');assert((await p.innerText('h3:visible')).includes('5 / 5'));await lab('repeat');assert(await p.isDisabled('#gradeBtn'));
 await click('[data-ui=close]');console.log('PASS isolated power, volume, quiz');
 for(const [key,n] of [['pair',2],['all',4]]){
   await click('#labOpen');await lab('many');await p.selectOption('#fchoice',key);await click('[data-pro=start]');
   await advance('match');assert.equal(await p.locator('#mrows td:nth-child(5).out').count(),n);
   assert.equal(await p.locator('#mrows td:nth-child(6).out').count(),n);
   console.log('pass',key,await p.innerText('#matchInfo'));await photo(key,'#matching');
   await reset()
 }
 // Test actual user-facing text and downloads before a learner submits a hypothesis.
 const exported=async take=>{
   const waiting=p.waitForEvent('download');
   await take();
   const file=await waiting;
   return fs.readFileSync(await file.path(),'utf8');
 };
 const hiddenOrder=text=>{
   assert.match(text,/未知故障工单已建立/);
   assert.doesNotMatch(text,/故障练习 · |F-01 (供气衰减|回读偏低)|F-05/);
 };
 for(const [cause,draw] of [['inlet',.01],['gain',.60],['readout',.9],['filter',.32]]){
   await click('#labOpen');
   await p.evaluate(v=>{
     const orig=Math.random,vals=[v,.91];
     try{
       Math.random=()=>vals.length?vals.shift():orig();
       document.querySelector('[data-lab=hide]').click();
     }finally{Math.random=orig}
   },draw);
   assert.equal(await p.evaluate(()=>r.inquiry.cause),cause);
   assert.equal(await p.evaluate(()=>r.fault),cause==='readout'?'zero':'supply');
   await click('#sections [data-tab=workorder]');
   assert.equal(await p.innerText('#mode'),'盲测中');
   assert.match(await p.innerText('#orderTitle'),/原因隐藏/);
   assert.match(await p.innerText('#alarmcard'),/已建立盲测工单/);
   await click('#sections [data-tab=log]');hiddenOrder(await p.innerText('#events'));
   await advance('alarm');assert.match(await p.innerText('#alarmcard'),/F101/);
   assert.doesNotMatch(await p.innerText('#alarmcard'),/供气衰减|回读偏低/);
   await click('#sections [data-tab=log]');hiddenOrder(await p.innerText('#events'));
   hiddenOrder(await exported(()=>click('[data-ui=log]')));
   console.log('PASS hidden order, alarm and exported events',cause);
   if(cause!=='filter')await reset();
 }
 await click('#sections [data-tab=workorder]');
 await click('[data-do=ack]');await p.selectOption('#diagnosis','supply');await click('[data-ui=propose]');await click('[data-do=safe]');await advance('safe');
 await meas(100);
 assert.match(await p.locator('#rep').textContent(),/独立标准/);
 await click('#labRepair [data-ui=reports]');assert.match(await p.innerText('#dialog'),/独立标准 100 sccm/);
 assert.doesNotMatch(await p.innerText('#dialog'),/F-05/);await click('[data-ui=close]');
 const measured=await exported(()=>p.evaluate(()=>download(false,true)));
 assert.match(measured,/,"reference",100,/);
 await click('#sections [data-tab=log]');
 for(const log of [await p.innerText('#events'),await exported(()=>click('[data-ui=log]'))]){
   assert.match(log,/独立标准 估算 100 sccm/);assert.doesNotMatch(log,/F-05/);
 }
 await click('#sections [data-tab=repair]');
 await meas(90);await meas(180);
 const pending=await exported(()=>lab('ticket'));
 assert.match(pending,/教学验收未完成/);assert.doesNotMatch(pending,/模拟工单对应措施|处理过滤支路|F-05/);
 console.log('PASS reference in summary, curve, events, CSV and unfinished ticket');
 console.log(await p.innerText('#labRepair'));await photo('两档测量','#labRepair');
 const fix=key=>click('[data-key="'+key+'"][data-lab=fix]');
 await fix('gain');assert(await p.isDisabled('[data-lab=final]'));await meas(180);assert(await p.isDisabled('[data-lab=final]'));
 await fix('filter');await meas(180);await lab('final');await advance('end');assert.equal(await p.evaluate(()=>r.scored.score),80);
 const dl=p.waitForEvent('download');await lab('ticket');const file=await dl;
 const ticket=fs.readFileSync(await file.path(),'utf8');
 assert(ticket.includes('教学验收通过')&&ticket.includes('模拟工单对应措施 处理过滤支路'));
 assert.equal(await p.evaluate(()=>r.blind),false);
 console.log('PASS wrong part, corrected, 3 windows, ticket');
 await photo('工单通过');await reset();
 await p.setViewportSize({width:390,height:844});await click('#labOpen');await lab('vol');
 await photo('移动端实验');assert(await p.evaluate(()=>$('dialog').scrollWidth<=$('dialog').clientWidth+2));
 assert.deepEqual(errors,[]);console.log('PASS narrow layout, no page errors')
} catch(e){await photo('实验错误');console.log(await p.evaluate(()=>document.body.innerText.slice(-460)));throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
