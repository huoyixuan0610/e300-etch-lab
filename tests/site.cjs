const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:850}});
  const home=process.env.LAB_HOME || pathToFileURL(path.resolve(__dirname,'../docs/index.html')).href;
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,115))});
  await p.goto(home,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
  const v=await p.locator('video').first().evaluate(async vid=>{await vid.play();return [vid.duration,vid.videoWidth]});
  assert(v[0]>41&&v[0]<42&&v[1]===1600);
  await p.waitForFunction(()=>document.querySelector('video').currentTime>.2);
  console.log('Video PASS',v);
  const demo=await p.locator('#replay video').evaluate(async video=>{
   await video.play();
   return [video.duration,video.videoWidth,video.videoHeight];
  });
  assert(demo[0]>89&&demo[0]<91&&demo[1]===1440&&demo[2]===1020);
  await p.waitForFunction(()=>document.querySelector('#replay video').currentTime>.2);
  console.log('Repair replay PASS',demo);
  await p.locator('header a[href="report.html"]').click();
  assert.equal(await p.locator('.sheet').count(),3);
  assert.equal(await p.locator('table').last().locator('tbody tr').count(),6);
  const diagram=await p.locator('figure img').evaluate(async el=>{
    await el.decode();
    return [el.naturalWidth,el.naturalHeight];
  });
  assert.deepEqual(diagram,[1000,320]);
  console.log('Report and flow diagram PASS',diagram);
  for (const width of [1280,390]){
   await p.setViewportSize({width,height:850});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(home);
  for(const width of [1280,390]){
   await p.setViewportSize({width,height:850});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.LAB_QA_DIR)await p.screenshot({path:path.join(process.env.LAB_QA_DIR,'site-'+width+'.jpg'),quality:89,fullPage:true});
  }
  await p.setViewportSize({width:1366,height:830});
  await p.click('a[href$="#four"]');
  await p.locator('#lotMini').filter({hasText:'4/4'}).waitFor();
  console.log('4/4 PASS',await p.innerText('#lotMini'));
  await p.goto(home);await p.click('a[href$="#fault"]');
  await p.locator('#mrows').filter({hasText:'126.0'}).waitFor();
  assert(await p.evaluate(()=>r.pm===1&&r.activeAlarm&&!r.ack));
  assert.deepEqual(errors,[]);console.log('PASS landing, four occupied chambers and PM02 alarm');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
