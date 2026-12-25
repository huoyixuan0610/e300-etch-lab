const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined,args:[process.argv.includes('--webgl')?'--enable-unsafe-swiftshader':'--disable-webgl','--no-first-run']});
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:760}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(12000);
 const click=s=>p.locator(s).first().click(),dialog=()=>p.locator('#dialog').isVisible();
 const fresh=async()=>{await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);await p.waitForSelector('#power')};
 for(const key of ['power','auto']){
   await fresh();if(process.argv.includes('--webgl'))assert(await p.evaluate(()=>!document.querySelector('#backup')&&!!document.querySelector('#world canvas')));await click('#'+key);await click('#proLaunch');
   console.log(key,await dialog(),await p.innerText(await dialog()?'#title':'#message'));

   assert(await dialog());await click('#dialog [data-ui=close]');assert(await p.evaluate(()=>!fleet&&r.on&&!paused));
   await click('#pause');await click('[data-tab=set]');await p.fill('#f0','144');await click('[data-tab=lot]');await click('#lotPro button');
   assert(await dialog());await p.evaluate(()=>{window.singleTest=r;window.atTest=r.t});
   await click('[data-pro=normal]');
   assert(await p.evaluate(()=>fleet&&r!==singleTest&&fleet.mods.every(x=>!x.fault)));
   await p.selectOption('#speed','4×');
   await p.evaluate(()=>{for(let i=0;i<8000;i++)fleet.tick();refresh();window.batchTest=fleet});
   await click('#proLaunch');await click('[data-pro=single]');
   assert(await p.evaluate(()=>!fleet&&r===singleTest&&r.t===atTest&&paused&&page==='lot'&&document.getElementById('f0').value==='144'));
   assert.equal(await p.inputValue('#speed'),'auto');
   await click('#proLaunch');await click('[data-pro=resumeFleet]');
   assert.equal(await p.inputValue('#speed'),'4×');
   assert(await p.evaluate(()=>fleet===batchTest&&fleet.t>=400));
   await click('#proLaunch');await click('[data-pro=single]');
   await click('#pause');await p.waitForFunction(()=>r===singleTest&&r.t>atTest);
   await click('[data-ui=reset]');await click('[data-ui=confirm]');
   assert(await p.evaluate(()=>!fleet&&!shelvedFleet&&!shelvedSingle&&!r.on))
 }

 await fresh();await click('#auto');await p.evaluate(()=>{paused=true;for(let i=0;i<6000&&r.wafer!=='pc';i++)r.tick();refresh();window.oldSingle=r;window.oldN=r.n;window.oldRows=r.rows.length});assert(await p.evaluate(()=>r.wafer==='pc'));
 await click('#proLaunch');await click('[data-pro=start]');
 await p.evaluate(()=>{paused=true;for(let i=0;i<8000;i++)fleet.tick();refresh()});
 assert(await p.evaluate(()=>fleet.mods[1].alarm.startsWith('F101')));await click('#proLaunch');await click('[data-pro=single]');
 assert(await p.evaluate(()=>r===oldSingle&&r.n===oldN&&r.wafer==='pc'&&r.rows.length===oldRows&&paused));
 await click('#proLaunch');await click('[data-pro=resumeFleet]');assert(await p.evaluate(()=>fleet.mods[1].alarm.startsWith('F101')&&paused));
 await fresh();await click('#supplies [data-util]');await click('#proLaunch');assert.match(await p.innerText('#dialog'),/公用工程/);await fresh();await p.setViewportSize({width:390,height:844});await click('#power');await click('#proLaunch');
 assert(await p.evaluate(()=>{const d=document.querySelector('dialog');return d.open&&d.scrollWidth<=d.clientWidth+1}));
 if(process.argv.includes('--photos'))await p.locator('#dialog').screenshot({path:path.join(__dirname,'切换四腔.png')});
 await click('[data-pro=normal]');assert(await p.evaluate(()=>fleet&&fleet.mods.length===4));
 await fresh();await click('#power');await click('#stop');await click('#proLaunch');
 assert(await dialog());assert.match(await p.innerText('#dialog'),/急停/);assert.equal(await p.locator('#dialog [data-pro=normal]').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS warm switching, cold reset, pause, in-process wafer, fault, EMO, narrow screen',process.argv.includes('--webgl')?'3D':'no WebGL');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
