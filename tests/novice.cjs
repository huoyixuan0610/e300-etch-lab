// Run on the offline build, or set LAB_SITE to the published etch.html.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'), assert=require('node:assert/strict');
const site=process.env.LAB_SITE||pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href;
const gl=process.argv.includes('--webgl');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:[gl?'--enable-unsafe-swiftshader':'--disable-webgl']});
  try{
    const view=gl?{width:1366,height:840}:{width:390,height:844};
    const ctx=await browser.newContext({viewport:view,hasTouch:!gl,isMobile:!gl,offline:site.startsWith('file:')});
    const page=await ctx.newPage(),errors=[],external=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
    page.setDefaultTimeout(18000);
    const q=s=>page.locator('#courseRoot '+s);
    const act=async k=>{
      const b=q('[data-do="'+k+'"]').first();
      if(gl)await b.click();else await b.tap();
    };
    const shot=async name=>{
      assert(await page.locator('#novice').evaluate(d=>d.scrollWidth<=d.clientWidth+1),name+' overflow');
      if(process.env.LAB_QA_DIR){
        await page.waitForTimeout(350);
        await page.screenshot({path:path.join(process.env.LAB_QA_DIR,(gl?'':'m-')+name+'.png')});
      }
    };
    await page.goto(site+'#learn',{waitUntil:'domcontentloaded',timeout:50000});
    await q('#question').waitFor();
    await shot('before');await act('after');await shot('after');await act('next');
    if(gl)await q('#rig canvas').waitFor();else {await q('#rig svg').waitFor();await q('[data-part="1"] text').tap();assert.match(await q('#question').innerText(),/两道门/)}
    for(let i=1;i<=6;i++){await act('part-'+i);if(i===3)await shot('parts')}
    await act('next');
    for(let i=0;i<7;i++){if(i===3)await shot('route');await act('next')}
    console.log('PASS intro, parts & route',gl?'WebGL':'fallback');
    for(let i=0;i<30;i++){
      await q('[data-do="run"]').waitFor();
      if([0,9,12,15,19].includes(i))await shot('run'+i);
      await act('run');
    }
    await q('[data-do="next"]').waitFor();
    assert.match(await q('#meters').innerText(),/W01/);
    await shot('return');await act('next');
    console.log('PASS 30 stages, W01 back');
    for(let i=0;i<3;i++){
      assert.equal(await q('[data-do="next"]').count(),0);
      await act('plus');await act('minus');
      assert.equal(await q('[data-do="next"]').count(),0);
      await q('#dial').fill(['220','28','1000'][i]);
      if(!i)assert.match(await q('#graph').innerText(),/55\.8%/);
      await shot('adjust'+i);await act('next');
    }
    for(const k of ['supply','zero']){
      const other=k==='zero'?'supply':'zero';
      await shot(k);await act('ack');await act('guess-'+other);await act('isolate');
      await act('measure');await shot(k+'test');
      assert.match(await q('#graph').innerText(),k==='supply'?/125\.99/:/179\.99/);
      await act('fix-'+other);
      assert.match(await q('#reply').innerText(),/再看/);
      await act('fix-'+k);await act('next');
      assert.equal(await q('[data-do="release"]').count(),0);
      await act('check');await shot(k+'pass');
      assert.equal(await q('tbody tr').count(),3);
      await act('release');
      assert.match(await q('#why').innerText(),/W\d+/);
      await shot(k+'dispatch');await act(k==='supply'?'other':'next');
    }
    console.log('PASS 3 parameters, 2 repairs, validation & dispatch');
    await act('answer-0');await shot('quiz');
    for(const i of [1,0,1,0,1]){await act('answer-'+i);await act('next')}
    assert.match(await q('#why').innerText(),/4 题/);
    assert.equal(await q('nav button').filter({hasText:'✓'}).count(),8);
    await shot('finish');await act('exit');
    await page.goto(site.split('#')[0]+'?practice#four',{waitUntil:'domcontentloaded',timeout:50000});
    await page.locator('#fourIntro [data-course]').click();
    const before=await page.locator('#tm').textContent();
    await act('go-6');assert.match(await q('#reply').innerText(),/检修/);
    await page.waitForTimeout(1100);assert.equal(await page.locator('#tm').textContent(),before);
    await act('exit');await page.locator('#quick').click();
    await page.locator('#helpSteps [data-course]').click();await act('exit');
    await page.locator('#lotMini').filter({hasText:'4/4'}).waitFor();
    assert.deepEqual(errors,[]);
    if(site.startsWith('file:'))assert.deepEqual(external,[]);
    console.log('PASS quiz, entry, freeze, resume, clean console');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
