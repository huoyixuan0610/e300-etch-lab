// Use the actual web controls, no writes to the engine or simulated clock.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const site=process.env.LAB_SITE || pathToFileURL(path.join(__dirname,'../docs/etch.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-webgl']});
 try{
  const session=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,offline:site.startsWith('file:')});
  await Promise.all([['measure','supply',126,40.64],['compare','zero',180,48.75]].map(async([entry,fix,expected,apc])=>{
   const page=await session.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(45000);
   try{
    await page.goto(site+'#'+entry);
    await page.locator('#rep').filter({hasText:'估算'}).waitFor();
    const [flow,pv,opening]=await page.evaluate(()=>[r.reports[0].flow,r.captured.gas.flow,r.captured.gas.v]);
    console.log(entry,'report',flow,pv,opening);
    assert(Math.abs(flow-expected)<0.05&&Math.abs(pv-126)<0.1&&Math.abs(opening-apc)<0.2);
    assert(await page.locator('#freePM').isHidden());
    assert(await page.locator('[data-do=check]').isDisabled());
    await page.click('[data-fix='+fix+']');
    await page.selectOption('#speed',{label:'32×'});
    await page.click('[data-do=check]');
    await page.locator('#freePM').waitFor();
    const check=await page.evaluate(()=>[r.windows.map(w=>w.ok),!!r.epd,r.wafer,r.retired]);
    assert.deepEqual(check,[[true,true,true],true,'empty',true]);
    await page.click('#freePM');
    await page.locator('#savePractice').waitFor();
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#savePractice')]);
    const csv=fs.readFileSync(await download.path(),'utf8');
    const rows=csv.split(/\r?\n/).filter(s=>s.includes('"PM02"'));
    if (process.env.LAB_QA_DIR) await download.saveAs(path.join(process.env.LAB_QA_DIR,'QA-only-'+entry+'.csv'));
    assert.equal(rows.filter(s=>s.includes('验证回片')&&s.includes('合格')).length,3);
    assert(rows.some(s=>s.startsWith('"报警稳气"')));
    for(const text of ['续练起点','初判','隔离','反算',fix==='supply'?'恢复供气支路':'检修回读通道','验证片回槽','人工放行','放行后已接收生产任务'])assert(rows.some(s=>s.includes(text)),text);
    assert.deepEqual(errors,[]);
    console.log('PASS',entry,check,await page.innerText('#body'));
   }catch(e){console.log(entry,errors,await page.evaluate(()=>[r.mode,r.busy,r.t,r.fixed,r.reports[0]?.flow,document.querySelector('#message').textContent,document.querySelector('#exerciseNote').textContent]));throw e}
  }));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
