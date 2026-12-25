// Compare model pixels (not the caption) between two instants of each step.
// No wall-clock assumptions: advance the real simulator ticks while display time is paused.
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const files=process.argv.includes('--photos');
const url=pathToFileURL(path.resolve(__dirname,'../docs/etch.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:process.argv.includes('--phone')?390:840,height:840}});
  const errors=[],shots=[];
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,options){
      return orig.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
    }
  });
  await p.goto(url+'#manual');await p.waitForSelector('#world canvas',{timeout:5000});
  await p.evaluate(()=>{
    if(speed!==1||r.on)throw Error('bad cold preset');
    window.snap=()=>{
     const c=document.createElement('canvas');c.width=400;c.height=200;
     const g=c.getContext('2d');g.drawImage(document.querySelector('#world canvas'),0,0,400,200);
     const pix=g.getImageData(0,0,400,200).data;
     let diff=0;
     if(window.lastPicture)for(let i=0;i<pix.length;i+=4){
       const color=Math.abs(pix[i]-lastPicture[i])+Math.abs(pix[i+1]-lastPicture[i+1])+Math.abs(pix[i+2]-lastPicture[i+2]);
       if(color>30)diff++
     }
     window.lastPicture=pix;return diff
    }
  });
  const run=async(key,early,late)=>{
    const at=async stop=>p.evaluate(async([key,stop])=>{
      paused=true;
      if(!r.busy){if(key!==r.next&&key!=='down')throw Error(key+' expected, got '+r.next);
        if(key==='down')doAction('down');else{paused=false;document.querySelector('#go').click()}
        paused=true
      }
      if(r.busy!==key)throw Error('expected '+key+' got '+r.busy+' / '+r.next);
      while(r.busy===key&&r.elapsed<stop)r.tick();
      if(r.busy!==key)throw Error('early exit '+key+' / '+r.next+' @ '+stop);
      refresh();
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      if(view!==actionCamera[key]||$('cap').hidden||!$('cap').matches('.transport,.stepped'))throw Error('wrong camera '+key);
      return [snap(),$('cap').innerText];
    },[key,stop]);
    await at(early);
    const [changed,caption]=await at(late);
    console.log(key,changed,caption);
    if(changed<12||changed===80000)errors.push('invisible motion: '+key);
    if(files)shots.push([key,(await p.locator('#stage').screenshot({path:path.join(__dirname,(process.argv.includes('--phone')?'mini-':'motion-')+key+'.png')})).toString('base64')]);
    await p.evaluate(async key=>{
      await new Promise(done=>requestAnimationFrame(done));
      if(snap()!==0)throw Error('movement during pause '+key);
      for(let n=0;r.busy===key&&n<5000;n++)r.tick();
      refresh();
      if(r.busy===key||r.activeAlarm)throw Error('stuck '+key+' '+r.activeAlarm)
    },key);
  };
  const times={
    power:[.5,3.1],utils:[.15,1.33],vac:[4,31],gauges:[.15,1.8],llinit:[.05,1.5],home:[.3,2],base:[.12,1.45],
    approve:[.1,.73],lid:[.15,2.58],load:[1,5],close:[.05,2.67],ll:[2,16],gate:[.1,1.63],send:[.5,8.7],
    isolate:[.1,1.65],chuck:[.35,5.75],gas:[.2,6.5],strike:[.1,1.94],bt:[1,17.38],main:[1,27.55],over:[.3,4.35],
    purge:[.1,2.4],release:[.3,4.43],backgate:[.2,1.5],back:[1,5.33],seal:[.15,1.35],vent:[.2,7.5],
    open:[.05,2.5],take:[1,6],shut:[.1,2.36],down:[.1,6.7]
  };
  assert.deepEqual(await p.evaluate(()=>sequence),Object.keys(times).slice(0,-1));
  for(const [k,interval] of Object.entries(times))await run(k,...interval);
  assert(await p.evaluate(()=>!r.on&&r.cycles===1&&r.slots[0]==='done'));
  if(files){
    const sheet=await browser.newPage({viewport:{width:1230,height:2230}});
    await sheet.setContent('<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(3,1fr);gap:6px">'+shots.map(([k,png])=>'<img width="406" src="data:image/png;base64,'+png+'">').join(''));
    await sheet.screenshot({path:path.join(__dirname,process.argv.includes('--phone')?'mini-grid.png':'motion-grid.png'),fullPage:true})
  }
  await p.goto(url+'#close');await p.reload();
  assert.deepEqual(await p.evaluate(()=>[speed,r.next,r.wafer,r.lid,r.cycles]),[1,'close','ll',true,0]);
  await p.click('#go');
  await p.waitForFunction(()=>r.busy==='close'&&r.elapsed>.3);
  await p.click('#freeze');
  const now=await p.evaluate(()=>[r.elapsed,paused,$('cap').innerText]);
  assert.equal(now[1],true);
  await p.waitForTimeout(220);
  assert.deepEqual(await p.evaluate(()=>[r.elapsed,paused,$('cap').innerText]),now);
  await p.click('#freeze');
  await p.waitForFunction(()=>r.next==='ll'&&!r.busy);
  assert(await p.evaluate(()=>!r.lid&&!r.llGate&&r.wafer==='ll'));
  await p.click('#go');await p.waitForFunction(()=>r.busy==='ll'&&r.elapsed>.25);
  await p.click('#stop');
  assert(await p.evaluate(()=>r.trip&&$('freeze').hidden&&$('instrument').hidden));
  assert.deepEqual(errors,[]);
  console.log('PASS motion and pause: all 30 wafer phases, shutdown, 1x lock preset')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
