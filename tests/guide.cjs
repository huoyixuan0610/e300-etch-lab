// Run against the offline build or set LAB_SITE to the deployed etch.html.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const site = process.env.LAB_SITE || pathToFileURL(path.resolve(__dirname, '../docs/etch.html')).href;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-webgl']});
  try {
    for (const mobile of [true, false]) {
      const ctx = await browser.newContext({
        viewport:mobile ? {width:390,height:844} : {width:1366,height:820},
        hasTouch:mobile, isMobile:mobile, offline:site.startsWith('file:')
      });
      const p = await ctx.newPage(), errors = [];
      p.on('pageerror', e=>errors.push(e.message));
      p.setDefaultTimeout(15000);
      const press = s => mobile ? p.tap(s) : p.click(s);
      await p.goto(site+'#four',{waitUntil:'domcontentloaded',timeout:45000});
      await p.locator('#lotMini').filter({hasText:'4/4'}).waitFor();
      const intro = p.locator('#fourIntro');
      assert(await intro.isVisible());
      assert.match(await intro.innerText(),/PM02.*暂停.*重新开始/);
      assert.equal(await p.innerText('#quick'),'操作指南');
      await press('#quick');
      await p.waitForSelector('#helpSteps');
      const stopped = await p.innerText('#tm');
      await p.waitForTimeout(1250);
      assert.equal(await p.innerText('#tm'),stopped);
      assert.match(await p.innerText('#helpSteps'),/未派 21/);
      for (const [i,file] of ['start.html','guide.pdf'].entries()) {
        const link = p.locator('.helpReading a').nth(i);
        assert.equal(await link.getAttribute('href'),file);
        assert.equal(await link.getAttribute('target'),'_blank');
      }
      const [book] = await Promise.all([ctx.waitForEvent('page'),p.locator('.helpReading a').first().click()]);
      await book.locator('#firstLook').waitFor({timeout:30000});
      assert.match(await book.innerText('#firstLook'),/PM02[\s\S]*从头操作/);
      assert(await book.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await book.close();
      await press('#dialog [data-ui=close]');
      await p.waitForFunction(old=>document.querySelector('#tm').innerText!==old,stopped);
      await press('#pause');
      await press('#pmNav [data-pick="1"]');
      assert.equal(await p.innerText('#hpm'),'PM02');
      await press('#quick');
      assert.match(await p.innerText('#helpSteps'),/当前已暂停/);
      await press('#dialog [data-ui=close]');
      assert.equal(await p.innerText('#pause'),'继续');
      await press('[data-ui=startOver]');
      await press('#dialog [data-ui=close]');
      assert.equal(await p.innerText('#hpm'),'PM02');
      assert(await intro.isVisible());
      assert.equal(await p.innerText('#pause'),'继续');
      if (mobile) {
        for (const width of [320,360,390,430,844]) {
          await p.setViewportSize({width,height:width===844?390:844});
          assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          assert(await p.isVisible('#quick'));
        }
        await p.setViewportSize({width:390,height:844});
        await press('[data-ui=startOver]');
      } else {
        await press('[data-ui=hideIntro]');
        assert(await intro.isHidden());
        assert(await p.isVisible('#quick'));
        await press('footer [data-ui=reset]');
      }
      await press('[data-ui=confirm]');
      assert(await intro.isHidden());
      assert.equal(await p.innerText('#state'),'未上电');
      assert.equal(await p.innerText('#go'),'控制上电');
      assert.equal(await p.inputValue('#speed'),'auto');
      assert(await p.isVisible('#go'));
      await press('#go');
      await p.waitForFunction(()=>document.querySelector('#state').innerText!=='未上电');
      console.log('PASS',mobile?'mobile':'desktop','guide, pause, PM02, cancel, reset, power on');
      for(const hash of ['','#fault','#measure','#compare']) {
        // A new tab starts a new exercise. A fragment change alone does not restart the simulator.
        const tab = await ctx.newPage();
        await tab.goto(site+hash,{waitUntil:'domcontentloaded',timeout:45000});
        assert(await tab.isHidden('#fourIntro'));
        assert(await tab.isVisible('#quick'));
        await tab.close();
      }
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
