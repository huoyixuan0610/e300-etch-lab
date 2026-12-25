// Check the training/engineering HMI against the very same simulator instance.
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors=[],net=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',x=>{if(/^https?:/.test(x.url()))net.push(x.url())});
  p.setDefaultTimeout(12000);
  const click=s=>p.locator(s).first().click();
  const state=()=>p.evaluate(()=>({n:r.t,slot:r.slot,wafer:r.wafer,phase:r.busy,work:r.rows.length,alarm:r.alarm,config:r.config,pm:r.pm,rf:r.rf}));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);
  assert(await p.isVisible('#world canvas'));
  await click('#learnParts');
  for(const [i,k] of ['all','face','ll','transfer','pc','bay','pump','panel'].entries()){
   if(i)await click('#parts [data-learn='+k+']');
   assert((await p.innerText('#parts')).includes('0'+(i+1)+' / 08'));
   assert.equal(await p.evaluate(()=>view),k);
   if(k==='bay')for(let j=0;j<4;j++){
    await click('#branchKeys [data-learn=mfc'+j+']');
    assert((await p.innerText('#parts strong')).includes('F-0'+(j+1)));
   }
  }
  await click('[data-hmi=finishLearn]');
  assert(!await p.isVisible('#parts'));
  console.log('PASS 8 WebGL stations and 4 gas controllers');
  await click('#power');await click('#pause');
  const startup=await state();
  await click('#engMode');
  assert.deepEqual(await state(),startup);
  assert(await p.isVisible('#plant')&&!await p.isVisible('#guide'));
  await click('#permits');
  assert.equal(await p.locator('#permitRows .ioRow').count(),13);
  await click('#dialog [data-ui=close]');
  await click('#stop');assert(await p.evaluate(()=>r.trip&&!r.rf));
  await click('#intervene');assert(await p.evaluate(()=>!r.trip&&!r.on));
  await click('#auto');
  await p.evaluate(()=>{paused=true;for(let i=0;i<15000&&!(r.busy==='main'&&r.elapsed>2);i++)r.tick();refresh()});
  const running=await state();
  assert(running.rf&&running.phase==='main');
  await click('[data-hmi=process]');
  assert.match(await p.innerText('#gasRow0'),/180/);
  assert.match(await p.innerText('#loopRow2'),/800/);
  await click('#gasRow5');assert.equal(await p.evaluate(()=>chart),'he');
  await click('#loopRow2');assert.equal(await p.evaluate(()=>chart),'rf');
  await click('#expand');
  assert.equal(await p.getAttribute('#expand','aria-pressed'),'true');
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('#expand','aria-pressed'),'false');
  await click('#schematic');assert(await p.isVisible('#diagram'));
  await click('#teachMode');assert(await p.isVisible('#guide'));
  assert.deepEqual(await state(),running);
  console.log('PASS self-test, permits, reset, live wafer, RF, process channels and P&ID');
  await click('#proLaunch');await click('[data-pro=start]');
  const until=sec=>p.evaluate(t=>{paused=true;while(fleet.t<t&&!fleet.trip)fleet.tick();refresh()},sec);
  await until(77);await click('#engMode');
  assert.match(await p.innerText('#mapLP'),/在盒 25\/25/);
  assert.equal(await p.locator('#mapLP .pending').count(),1);
  assert.match(await p.innerText('#lotMini'),/未派 24/);
  await until(83);
  assert.match(await p.innerText('#mapLP'),/在盒 24\/25/);
  assert.equal(await p.locator('#mapLP .run').count(),1);
  console.log('PASS FOUP reservation vs physical pickup in the engineering view');
  await until(310);await click('#panel1');
  const stopped=await state();assert.match(stopped.alarm,/F101/);
  await click('#panel2');assert.equal((await state()).pm,2);
  await click('#panel1');await click('#teachMode');await click('#engMode');
  assert.deepEqual(await state(),stopped);
  // Select PM01 by its physical location in the cutaway. Merely inspecting it must not reroute the wafer.
  await click('[data-hmi=solid]');await click('[data-view=all]');await click('#cut');
  await p.waitForTimeout(1150);
  const rect=await p.locator('#world canvas').boundingBox();
  await p.mouse.click(rect.x+rect.width*.395,rect.y+rect.height*.414);
  await p.waitForFunction(()=>view==='pc'&&r.pm===0);
  await click('[data-hmi=map]');await click('#panel1');
  assert.deepEqual(await state(),stopped);
  console.log('PASS direct 3D chamber pick and preserved PM02 alarm');
  await click('#stop');assert(await p.evaluate(()=>fleet.trip&&fleet.mods.every(m=>m.trip&&!m.rf)));
  await click('#intervene');await click('[data-ui=confirm]');
  assert(await p.evaluate(()=>!fleet&&!r.on&&!r.trip&&!r.alarm&&isEng()));
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  console.log('PASS PM02 active alarm retained, PM selection, 4-PM EMO and cold reset, offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
