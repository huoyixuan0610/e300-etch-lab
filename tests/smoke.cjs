// Real UI on the local HTML. Wait for the animation loop first, then advance
// the same engine deterministically between interactions, independent of GPU speed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run']});
const p=await b.newPage({viewport:{width:1440,height:900},offline:true});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,330))});
p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,125))});
p.setDefaultTimeout(12000);
await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='frame'&&window.freezeTest?0:raf(fn)});
const click=s=>p.locator(s).first().click(),photo=async n=>{if(!process.argv.includes('--photos')&&n!=='error')return;await p.waitForTimeout(420);await p.screenshot({path:path.join(__dirname,n+'.png')})};
const step=async mode=>p.evaluate(k=>{
 let until=()=>({gas:fleet.t>372,isolated:r.maintenance,test:!r.busy,pass:r.fixed,progress:fleet.t>122,empty:!fleet.raw,finish:fleet.freeToChange})[k];
 let i=0;for(;i<75000&&!until();i++)fleet.tick();
 refresh();if(!until())throw Error(k+' '+r.mode+' '+r.status+' '+r.lastBlock);
 return [fleet.t,r.mode,r.busy,page,fleet.finished]
},mode);
try{
 await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);
 await p.waitForTimeout(350);assert.deepEqual(errors,[]);
 console.log('3D',await p.evaluate(()=>!!document.querySelector('#scene canvas')&&!document.querySelector('#backup')));
 await photo('cold');await click('#sections [data-tab=set]');
 assert.deepEqual(await p.evaluate(()=>['f0','f1','f2','f3','xsource','xbias','xpress','k'].map(id=>+document.getElementById(id).value)),[180,120,10,0,800,100,20,.5]);
 assert(!await p.isChecked('#en3'));await photo('recipe');
 await p.fill('#xpress','15');await click('#form [type=submit]');
 assert(await p.evaluate(()=>r.lastBlock.includes('280 L/s')&&Math.abs(r.config.press*mt-20)<.0001));
 await p.fill('#xpress','20');await p.fill('#f0','170');await click('#form [type=submit]');
 assert(await p.evaluate(()=>r.total===300));await click('#unit');
 assert(Math.abs(+await p.inputValue('#xpress')-2.66645)<.00001);await click('#unit');
 await click('#form [data-ui=default]');await click('#form [type=submit]');
 assert(await p.evaluate(()=>r.total===310&&Math.abs(r.config.press*mt-20)<.0001));
 await click('#sections [data-tab=startup]');await click('#origins');assert((await p.locator('#dialog table tbody tr').count())>=12);
 assert.equal(await p.locator('#dialog a[href$="#p-0007"]').first().innerText(),'US20130203259A1 · 第 0006 段 ↗');
 assert((await p.locator('.checkmath').innerText()).includes('217.76 L/s'));await click('#dialog summary');assert((await p.locator('.uncertain').innerText()).includes('360.00 sccm'));await photo('evidence');await click('#dialog [data-ui=close]');await click('#proLaunch');await click('[data-pro=start]');
 await p.waitForFunction(()=>fleet&&fleet.t>.3);await p.evaluate(()=>window.freezeTest=true);await p.waitForTimeout(150);
 console.log(await step('progress'));await photo('running');
 console.log(await step('gas'));await click('#pmNav [data-pick="1"]');
 console.log(await p.locator('#mrows').innerText());assert(await p.locator('#mrows td.out').count()>=2);
 await photo('matched');await p.setViewportSize({width:1366,height:768});await photo('small');
 await click('[data-do=ack]');await p.selectOption('#diagnosis','supply');await click('[data-ui=propose]');
 await click('[data-do=safe]');console.log(await step('isolated'));
 await p.selectOption('#branch','0');await click('[data-ui=ror]');console.log(await step('test'));
 assert(await p.evaluate(()=>Math.abs(r.reports[0].flow-126)<.04));
 await click('[data-fix=supply]');await click('[data-do=check]');console.log(await step('pass'));await photo('pass');
 await click('#freePM');assert(await p.evaluate(()=>!r.retired&&!r.fixed));
 const dl=p.waitForEvent('download');await click('#matching [data-pro=export]');const file=await dl;
 const str=require('fs').readFileSync(await file.path(),'utf8');assert(str.includes('人工放行')&&str.includes('隔离')&&str.includes('反算'));
 await click('#stop');assert(await p.evaluate(()=>fleet.trip&&fleet.mods.every(m=>m.trip&&!m.rf)));
 await click('#go');await click('button[data-ui=confirm]');assert(await p.evaluate(()=>!fleet&&!r.on));
 await click('#auto');assert(await p.evaluate(()=>r.on&&r.auto));
 await click('[data-ui=reset]');await click('[data-ui=confirm]');
 await click('#proLaunch');await p.selectOption('#fchoice','zero');await click('[data-pro=start]');await step('gas');
 await click('#mrows [data-pick="1"]');assert(await p.evaluate(()=>Math.abs(r.match.gas.flow-126)<.1&&r.match.gas.v>48&&r.alarm.startsWith('F101')));
 await click('[data-pro=trace]');assert(await p.isVisible('#trace'));await click('#reTable');
 await click('#stopFeed');assert(await p.evaluate(()=>!fleet.dispatch));await click('#stopFeed');
 await click('[data-cmp=live]');assert.equal(await p.locator('#mrows td.out').count(),0);
 await click('#pmNav [data-pick="2"]');assert(await p.evaluate(()=>r.pm===2));assert.deepEqual(errors,[]);
 // Repair while the other chambers consume the last slots. Do not discard the work order.
 await click('#pmNav [data-pick="1"]');await click('[data-do=ack]');await p.selectOption('#diagnosis','zero');await click('[data-ui=propose]');
 await click('[data-do=safe]');await step('isolated');await p.selectOption('#branch','0');await click('[data-ui=ror]');await step('test');
 assert(await p.evaluate(()=>Math.abs(r.reports[0].flow-180)<.04));
 await click('[data-fix=zero]');await step('empty');
 const swap='#dialog [data-pro=swap]';
 await click('[data-do=check]');assert(await p.isDisabled(swap));
 assert((await p.innerText('#lotAdvice')).includes('在途'));assert((await p.innerText('#body')).includes('无待加工晶圆'));
 await click('#dialog [data-ui=close]');await click('#pause');await click('[data-do=check]');
 assert((await p.innerText('#lotAdvice')).includes('暂停'));await click('#dialog [data-ui=close]');await click('#pause');
 await click('#go');assert(await p.isDisabled(swap));
 await step('finish');assert(await p.isEnabled(swap));assert((await p.innerText('#lotAdvice')).includes('运行验证片'));
 await photo('换盒提示');await click(swap);
 assert(await p.evaluate(()=>fleet.lot===2&&fleet.raw===25&&r.pm===1&&r.maintenance&&r.choice==='zero'&&!document.querySelector('#dialog').open));
 await click('[data-do=check]');await step('pass');
 assert(await p.evaluate(()=>r.windows.length===3&&r.windows.every(w=>w.ok)&&r.lot===2&&r.epd));
 await click('#freePM');assert(await p.evaluate(()=>!r.retired&&!r.fixed));assert.deepEqual(errors,[]);
 console.log('PASS FOUP empty, paused, in transit, ready, swap, L2 verification and release');
 console.log('PASS browser controls, source table, release, export, stop/reset & single');
} catch(e){await photo('diagnostic');console.log(await p.evaluate(()=>document.body.innerText.slice(-530)));throw e}finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,720));process.exitCode=1});
