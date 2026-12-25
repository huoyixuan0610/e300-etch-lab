// Offline UI regression for synchronized manual actions, with real WebGL output.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=name=>pathToFileURL(path.resolve(__dirname,'../docs',name+'.html')).href;
const photos=process.argv.includes('--photos');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader','--no-first-run']});
 const ctx=await b.newContext({offline:true,viewport:{width:840,height:643}});
 const errors=[];
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 ctx.on('request',x=>{if(/^https?:/.test(x.url()))errors.push(x.url())});
 try{
  const s=await ctx.newPage();
  await s.goto(url('start'));
  const [p]=await Promise.all([ctx.waitForEvent('page'),s.click('a[href="etch.html#pickup"]')]);
  p.setDefaultTimeout(18000);
  await p.waitForSelector('#world canvas');
  const click=sel=>p.locator(sel).click();
  const view=()=>p.evaluate(()=>[hmi.display,view]);
  const expectView=async name=>assert.deepEqual(await view(),['solid',name]);
  const photo=async(name,area='#scene')=>{
    if(photos)await p.locator(area).screenshot({path:path.join(__dirname,name+'.png')})
  };
  assert.deepEqual(await p.evaluate(()=>[r.next,r.lid,r.wafer,r.auto,speed,r.approved]),['load',true,'empty',false,1,true]);
  assert.equal(await p.inputValue('#speed'),'auto');
  // Try an invalid action, then the real Next key. Observe a full 1x transport.
  await click('[data-view=bay]');
  await click('[data-act=gate]');
  await expectView('bay');
  assert(await p.evaluate(()=>!r.busy&&!!r.lastBlock));
  await click('#go');
  await expectView('ll');
  const see=async()=>p.evaluate(()=>{const box=$('stage').getBoundingClientRect();return [box.top,box.bottom,innerHeight,r.elapsed]});
  const [top,bottom,h,t]=await see();
  assert(top>=-1&&bottom<=h+1&&t<4,JSON.stringify([top,bottom,h,t]));
  await p.waitForFunction(()=>r.busy==='load'&&r.elapsed>1);
  await click('#pause');
  const before=await p.evaluate(()=>r.elapsed);
  await p.selectOption('#speed','12×');
  assert.equal(await p.evaluate(()=>speed),12);
  await p.selectOption('#speed','auto');
  assert.equal(await p.evaluate(()=>speed),1);
  assert(await p.isVisible('#cap.transport'));
  await click('[data-view=pc]');await expectView('pc');
  assert.equal(await p.evaluate(()=>r.elapsed),before);
  await click('[data-view=ll]');await click('#pause');
  await p.waitForFunction(()=>$('cap').innerText.includes('对准器'));
  await p.waitForFunction(()=>$('cap').innerText.includes('Aligner'));
  await p.waitForFunction(()=>$('cap').innerText.includes('送入 LL-A'));
  await p.waitForFunction(()=>r.next==='close'&&!r.busy);
  assert.deepEqual(await p.evaluate(()=>[r.wafer,r.place,$('go').textContent]),['ll','LL-A','关闭外门']);
  console.log('PASS 1x pickup, aligned, LL-A, narrow screen, rejected command, pause and inspection');
  // Exercise the remaining manual route. Only the idle waiting is accelerated.
  const finish=()=>p.evaluate(()=>{
    for(let i=0;r.busy&&i<5500&&!r.activeAlarm;i++)r.tick();
    refresh();
    if(r.busy||r.activeAlarm)throw Error(r.busy||r.activeAlarm);
  });
  await p.setViewportSize({width:1440,height:900});
  await click('[data-view=pump]');await click('#follow');
  await click('[data-act=close]');await expectView('pump');
  await click('#follow');await expectView('ll');await finish();
  for(const [key,angle] of Object.entries({ll:'ll',gate:'transfer',send:'transfer',isolate:'transfer',chuck:'pc',gas:'bay',strike:'pc',release:'pc',backgate:'transfer',back:'transfer',seal:'transfer',vent:'ll',open:'ll',take:'ll',shut:'ll'})){
    assert.equal(await p.evaluate(()=>r.next),key);
    if(key==='ll')await click('[data-hmi=map]');
    if(key==='send')await click('#schematic');
    if(key==='chuck')await click('#learnParts');
    if(key==='back')await click('[data-hmi=process]');
    await click(key==='send'?'[data-act=send]':'#go');
    await expectView(angle);
    assert(await p.evaluate(()=>!hmi.parts));
    const rate=({ll:8,gas:4,vent:4})[key]||1;
    assert.equal(await p.innerText('#autoRate'),'自动调速 '+rate+'×',key);
    assert.match(await p.innerText('#freeze'),new RegExp(rate+'×$'),key);
    if(key==='send'&&photos){
      await p.evaluate(()=>{paused=true;while(r.elapsed<6)r.tick();refresh()});
      await photo('tm-transfer');
      await p.evaluate(()=>{paused=false});
    }
    await finish()
  }
  assert(await p.evaluate(()=>r.cycles===1&&r.justDone));
  console.log('PASS camera lock, rejoin, all manual transfers and return, original slot');
  const navigate=async suffix=>{
    await p.goto(url('start'));await p.goto(url('etch')+suffix);
    await p.waitForSelector('#world canvas');
  };
  await navigate('#pickup');
  await click('#engMode');await click('[data-act=load]');
  assert(await p.evaluate(()=>hmi.display==='map'&&r.busy==='load'));
  await navigate('');
  assert(await p.evaluate(()=>!r.on&&r.next==='power'));
  await click('#learnParts');await click('[data-learn=face]');await click('#power');
  await expectView('panel');assert(await p.evaluate(()=>!hmi.parts));
  for(const [key,angle] of Object.entries({utils:'panel',vac:'pump',gauges:'pump',llinit:'ll',home:'transfer',base:'pump',approve:'panel',lid:'ll'})){
    await finish();await click('[data-start='+key+']');await expectView(angle);
  }
  await finish();assert(await p.evaluate(()=>r.next==='load'));
  console.log('PASS engineering view preserved, normal cold startup, nine guided cameras');
  await navigate('#pickup');
  await p.setViewportSize({width:390,height:744});await click('[data-hmi=map]');await click('[data-act=load]');
  await expectView('ll');
  const [a,z,height]=await see();assert(a>=-1&&z<=height+1,JSON.stringify([a,z,height]));
  await p.evaluate(()=>{paused=true;refresh()});
  await photo('efem-phone');
  await p.setViewportSize({width:840,height:840});
  if(photos)for(const [time,name] of [[4.1,'efem-sample'],[7.35,'efem-align'],[10.7,'efem-in'],[13.7,'efem-placed']]){
    await p.evaluate(stop=>{while(r.busy&&r.elapsed<stop)r.tick();refresh()},time);
    await photo(name);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS phone layout, no script errors or web requests');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
