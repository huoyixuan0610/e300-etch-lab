// Local development snapshots of this offline build only.
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader','--no-first-run']});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(6500);
 await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href);
 const click=s=>p.locator(s).first().click();
 const photo=async(name,el='')=>{
  await p.waitForTimeout(620);const loc=el?p.locator(el):p;
  await loc.screenshot({path:path.join(__dirname,name+'.png')});
  console.log(name,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('#world canvas')?.width]));
 };
 await photo('teach');
 assert(await p.locator('#world canvas').isVisible());
 if(process.argv.includes('--first'))return;
 await click('#learnParts');await click('[data-learn=face]');await photo('book','#scene');
 await click('[data-hmi=exitLearn]');await click('[data-view=bay]');await photo('bay','#stage');
 await click('[data-view=all]');await click('#cut');await photo('open','#stage');
 await click('#engMode');await photo('eng');await click('[data-hmi=process]');await photo('process','#stage');await click('[data-hmi=map]');
 await click('#proLaunch');await click('[data-pro=start]');
 await p.evaluate(()=>{paused=true;for(let i=0;i<6200;i++)fleet.tick();refresh()});
 await photo('four');
 await click('#teachMode');await p.setViewportSize({width:688,height:665});await photo('small');
 await p.setViewportSize({width:390,height:844});await photo('phone');
 await click('#engMode');await photo('phone-eng');
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
